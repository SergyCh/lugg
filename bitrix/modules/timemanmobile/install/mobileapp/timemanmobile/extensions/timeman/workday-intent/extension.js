/**
 * @module timeman/workday-intent
 */
jn.define('timeman/workday-intent', (require, exports, module) => {
	const { BackgroundUIManager } = require('background/ui-manager');
	const { requireLazy } = require('require-lazy');
	const { ComponentHelper } = require('helpers/component');
	const { StorageCache } = require('storage-cache');
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { DialogOpener } = require('im/messenger/api/dialog-opener');
	const { CheckLog } = require('timeman/workday-intent/src/check-log');

	/** @type {?typeof import('stafftrack/feature').Feature} */
	let Feature = null;
	try
	{
		Feature = require('stafftrack/feature').Feature;
	}
	catch (error)
	{
		console.error(error);
	}

	// Two box families coexist; the check-in rollout flag picks one before every show. The name of the
	// component is the whole answer of that flag: nothing downstream is told it a second time.
	const BOX_FAMILY = {
		BASE: {
			componentName: 'timeman:workday-intent-box',
			layoutExtension: 'timeman:layout/workday-intent-box',
			variant: 'base',
		},
		V3: {
			componentName: 'timeman:workday-intent-box-v3',
			layoutExtension: 'timeman:layout/workday-intent-box-v3',
			variant: 'v3',
		},
	};

	const BOX_FAMILY_BY_ROLLOUT_VERDICT = {
		enabled: BOX_FAMILY.V3,
		disabled: BOX_FAMILY.BASE,
	};

	// Each of the navigation triggers would otherwise ask the data and the flag again while the flag
	// stays unknown; a minute keeps the popup responsive without asking on every navigation event.
	const UNKNOWN_ROLLOUT_RETRY_DELAY_MS = 60 * 1000;

	class WorkdayIntent
	{
		#checkLog = null;

		constructor()
		{
			this.storage = new StorageCache('timeman', 'workdayIntent');
			this.storage.setDefaultData({ timestampToOpenAt: Date.now() });

			this.lastPeriodKey = null;
			this.lastRetryIntervalSeconds = 3600;

			this.isComponentOpen = false;
			this.isComponentTryingToOpen = false;
			this.sessionHasTargetAction = false;
			this.unknownRolloutRetryAt = 0;
			this.isLastRolloutUnknown = false;

			this.#checkLog = new CheckLog({
				// The timer of another account counts as due, as in the check by time.
				getTimerAt: () => (this.#isReadyToOpenByTime() ? 0 : this.storage.get().timestampToOpenAt),
				getPauseUntil: () => this.unknownRolloutRetryAt,
			});

			this.#subscribeToBoxEvents();
			this.#subscribeToOpenEvents();

			void this.#tryToOpenComponent(true, CheckLog.TRIGGER.LAUNCH);
		}

		#subscribeToBoxEvents()
		{
			BX.addCustomEvent('workday-intent-box.onViewRemoved', () => {
				const wasOpen = this.isComponentOpen;

				this.isComponentOpen = false;
				this.isComponentTryingToOpen = false;

				if (wasOpen && !this.sessionHasTargetAction)
				{
					void this.#registerOutcome('dismiss');
				}

				BX.postComponentEvent('BackgroundUIManager::onCloseActiveComponent');
			});
			BX.addCustomEvent('workday-intent-box.onChatOpen', ({ dialogId }) => {
				void DialogOpener.open({ dialogId });
			});
			// The EVENT-01 payload { intentId } is intentionally ignored here:
			// the outcome is the same for every intent — targetAction.
			BX.addCustomEvent('workday-intent-box.onTargetAction', () => {
				this.sessionHasTargetAction = true;

				void this.#registerOutcome('targetAction');
			});
		}

		#subscribeToOpenEvents()
		{
			const events = [
				'onTabsSelected',

				'DetailCard::onClose_Global',
				'livefeed.postform::onClose',
				'calendar.event:onClosed',
				'tasks.view-new:onClosed',
				'tasks.create-new:onClosedAfterSave',

				'callList:onTabSelected',
				'mail.message-grid:onTabSelected',
				'sign.grid:onTabSelected',
				'stream.tabs:onTabSelected',
				'crm.tabs:onTabSelected',
				'disk.tabs:onTabSelected',
				'catalog.store.document.list:onTabSelected',
				'tasks.tabs:onTabSelected',
				'stafftrack.check-in-v2.tabs:onTabSelected',
			];
			// Wrapper ignores the event payload so it is not passed as the `force` argument.
			const handler = () => {
				void this.#tryToOpenComponent(false, CheckLog.TRIGGER.NAVIGATION);
			};

			events.forEach((event) => BX.addCustomEvent(event, handler));

			// App returning to foreground is an authoritative trigger: ask the backend
			// bypassing the local timer, which may be stuck in the future.
			BX.addCustomEvent('onAppActive', () => {
				void this.#tryToOpenComponent(true, CheckLog.TRIGGER.FOREGROUND);
			});

			BX.addCustomEvent('Comments.UploadQueue::setItem', (data) => {
				if (data.formId === 'bitrix:socialnetwork.blog.post.comment')
				{
					handler();
				}
			});

			void requireLazy('im:messenger/api/event-handler', false)
				.then(({ navigationHandler, dialogHandler }) => {
					navigationHandler.onTabChanged(() => handler());
					dialogHandler.onClosed(() => handler());
				})
			;
		}

		/**
		 * The early exits of a navigation are not checks and write nothing; a check ends in one record.
		 *
		 * @param {boolean} force past the timer: true for every trigger but the navigation
		 * @param {string} trigger CheckLog.TRIGGER
		 */
		async #tryToOpenComponent(force, trigger)
		{
			if (this.isComponentTryingToOpen && !force)
			{
				return;
			}

			if (Date.now() < this.unknownRolloutRetryAt)
			{
				this.#checkLog.recordRolloutPause(trigger);

				return;
			}

			this.isComponentTryingToOpen = true;

			if (!force && !this.#isReadyToOpenByTime())
			{
				this.isComponentTryingToOpen = false;

				return;
			}

			const check = this.#checkLog.startCheck(trigger);

			// After an unknown rollout the flag goes first, so the server does not build the data of a box
			// that would be skipped again.
			let family = null;
			if (this.isLastRolloutUnknown)
			{
				family = await this.#resolveBoxFamily();
				if (!family)
				{
					this.#skipShowOnUnknownRollout(check);

					return;
				}
			}

			const { data, errors } = await this.#requestWorkdayIntentBoxData();
			if (data?.canOpen)
			{
				// Only #openComponent (the real show) and #registerShow (backend reschedule) advance the timer.
				// Here we just remember the schedule: if the show is cancelled (app backgrounded, screen left),
				// timestampToOpenAt stays "ready" and the retry happens on the next trigger.
				this.#rememberSchedule(data.schedule);

				if (!family)
				{
					family = await this.#resolveBoxFamily();
				}

				if (!family)
				{
					this.#skipShowOnUnknownRollout(check);

					return;
				}

				this.#requestSlot(data, family, check);

				return;
			}

			this.#skipOnAnswer(check, data, errors);
		}

		// Unknown rollout: skip this show. The timer stays ready, and any trigger after the pause asks again.
		#skipShowOnUnknownRollout(check)
		{
			this.unknownRolloutRetryAt = Date.now() + UNKNOWN_ROLLOUT_RETRY_DELAY_MS;
			this.isComponentTryingToOpen = false;
			this.#checkLog.recordRolloutUnknown(check);
		}

		/**
		 * The answer does not open the box: the server refused it, or the request failed.
		 *
		 * @param {WorkdayIntentCheck} check
		 * @param {?WorkdayIntentBoxData} data
		 * @param {Array<{ code?: string|number }>} errors
		 */
		#skipOnAnswer(check, data, errors)
		{
			if (data)
			{
				this.#planNextAttempt(data.schedule);
				this.#checkLog.recordServerSkip(check, data);
			}
			else
			{
				this.#planNextAttempt();
				this.#checkLog.recordRequestFailed(check, errors);
			}

			this.isComponentTryingToOpen = false;
		}

		#requestSlot(data, family, check)
		{
			// Defensive (Android lifecycle): a previously scheduled open can latch BackgroundUIManager
			// (currentComponent set, openCallback never fired because JS timers were suspended while the
			// app was backgrounded during the debounce). A latched slot with an equal priority blocks every
			// new open. Release our own stuck slot before retrying; guarded so we never cancel another
			// feature's pending component.
			if (
				!this.isComponentOpen
				&& this.#isOwnComponent(BackgroundUIManager.currentComponent?.componentName)
				&& !BackgroundUIManager.isComponentOpened
			)
			{
				BackgroundUIManager.onCloseActiveComponent();
			}

			const openCallback = this.#openComponent.bind(this, data, family, check);
			BackgroundUIManager.openComponent(family.componentName, openCallback, 10000);
			this.#checkLog.watchSlot(check, openCallback);
			setTimeout(() => {
				this.isComponentTryingToOpen = false;
			}, 3000);
		}

		/**
		 * @return {Promise<?object>} null when the rollout is unknown
		 */
		async #resolveBoxFamily()
		{
			// Older stafftrackmobile has no verdict, only a boolean.
			if (Feature?.getCheckInRolloutVerdict)
			{
				const verdict = await Feature.getCheckInRolloutVerdict();
				const family = BOX_FAMILY_BY_ROLLOUT_VERDICT[verdict] ?? null;
				this.isLastRolloutUnknown = family === null;

				return family;
			}

			const isCheckInRolloutEnabled = (await Feature?.isCheckInRolloutEnabled()) === true;

			return isCheckInRolloutEnabled ? BOX_FAMILY.V3 : BOX_FAMILY.BASE;
		}

		#isOwnComponent(componentName)
		{
			return Object.values(BOX_FAMILY).some((family) => family.componentName === componentName);
		}

		async #openComponent(data, requestedFamily, check)
		{
			this.#checkLog.markOpenStarted(check);

			if (this.isComponentOpen)
			{
				this.#setToOpenInMinutes(this.lastRetryIntervalSeconds / 60);
				this.#checkLog.recordAlreadyOpen(check);

				return;
			}

			const loaded = await this.#loadBoxFamily(requestedFamily);
			if (!loaded)
			{
				this.#setToOpenInMinutes(10);
				this.#checkLog.recordLayoutNotLoaded(check);

				return;
			}

			const { WorkdayIntentBox, family } = loaded;

			this.#setToOpenInMinutes(this.lastRetryIntervalSeconds / 60);

			this.isComponentOpen = true;
			this.sessionHasTargetAction = false;

			ComponentHelper.openLayout(
				{
					name: family.componentName,
					object: 'layout',
					canOpenInDefault: true,
					componentParams: {
						intentList: data.intentList,
						shifts: data.shifts,
						preselectedIntentId: data.preselectedIntentId,
						chatIdWithAiAdvice: data.chatIdWithAiAdvice,
						isDayStartCheckInEnabled: data.isDayStartCheckInEnabled,
					},
					widgetParams: WorkdayIntentBox.getWidgetParams(data),
				},
				PageManager,
			);

			this.#checkLog.recordShown(check, family, requestedFamily);
			void this.#registerShow();
		}

		/**
		 * The rollout flag belongs to another module than the V3 family, and that family requires
		 * extensions of that module statically: a portal with the flag already on may still run a
		 * version of it without them, and there the family never resolves. One step back to the base
		 * family keeps the start of the day reachable instead of leaving the employee with no box at
		 * all. The step is a decision of this attempt alone - the flag is read anew before every
		 * show, so a family that becomes loadable after an update is taken on the next one.
		 *
		 * The slot of the show stays registered under the name the flag asked for: the guard of a
		 * latched slot counts both names as its own, and either family publishes the same event of
		 * the closing, so the slot is released the same way.
		 * @param {object} family descriptor the flag picked
		 * @return {Promise<?object>} the box and the descriptor it belongs to, null when neither
		 *   family resolves
		 */
		async #loadBoxFamily(family)
		{
			const { WorkdayIntentBox } = await requireLazy(family.layoutExtension, false) ?? {};
			if (WorkdayIntentBox)
			{
				return { WorkdayIntentBox, family };
			}

			if (family === BOX_FAMILY.BASE)
			{
				return null;
			}

			const { WorkdayIntentBox: baseBox } = await requireLazy(BOX_FAMILY.BASE.layoutExtension, false) ?? {};

			return baseBox ? { WorkdayIntentBox: baseBox, family: BOX_FAMILY.BASE } : null;
		}

		async #registerShow()
		{
			const periodKey = this.lastPeriodKey;
			if (!periodKey)
			{
				return;
			}

			const response = await this.#registerShowApi(periodKey);
			if (response === null)
			{
				this.#setToOpenInMinutes(this.lastRetryIntervalSeconds / 60);

				return;
			}

			const errors = response.errors ?? [];
			const isPeriodMismatchOrLimit = errors.some(
				(error) => error?.code === 'period_mismatch_or_limit',
			);
			if (isPeriodMismatchOrLimit)
			{
				const data = await this.#getWorkdayIntentBoxData();
				this.#planNextAttempt(data ? data.schedule : undefined);

				return;
			}

			this.#planNextAttempt(response.data?.schedule);
		}

		async #registerOutcome(outcome)
		{
			const periodKey = this.lastPeriodKey;
			if (!periodKey)
			{
				return;
			}

			const response = await this.#registerOutcomeApi(periodKey, outcome);
			if (response === null)
			{
				this.#setToOpenInMinutes(this.lastRetryIntervalSeconds / 60);

				return;
			}

			const errors = response.errors ?? [];
			const isPeriodMismatchOrLimit = errors.some(
				(error) => error?.code === 'period_mismatch_or_limit',
			);
			if (isPeriodMismatchOrLimit)
			{
				const data = await this.#getWorkdayIntentBoxData();
				this.#planNextAttempt(data ? data.schedule : undefined);

				return;
			}

			this.#planNextAttempt(response.data?.schedule);
		}

		#rememberSchedule(schedule)
		{
			if (schedule)
			{
				this.lastPeriodKey = schedule.periodKey;
				this.lastRetryIntervalSeconds = schedule.retryIntervalSeconds;
			}
		}

		#planNextAttempt(schedule)
		{
			const now = Date.now();
			const nowSec = Math.floor(now / 1000);

			// An undefined schedule repeats the attempt in ten minutes.
			let openAtMs = now + 10 * 60 * 1000;
			if (schedule === null)
			{
				openAtMs = this.#startOfNextLocalDayMs();
			}
			else if (schedule !== undefined)
			{
				const s = schedule;

				this.lastPeriodKey = s.periodKey;
				this.lastRetryIntervalSeconds = s.retryIntervalSeconds;

				if (s.targetStartTimestamp === 0)
				{
					openAtMs = this.#startOfNextLocalDayMs();
				}
				else if (
					s.suppressedUntilTimestamp > nowSec
					|| s.hasTargetAction
					|| s.showCount >= s.maxShows
					|| s.dismissCount >= s.maxDismisses
				)
				{
					openAtMs = Math.max(s.suppressedUntilTimestamp, s.periodEndTimestamp) * 1000;
				}
				else if (nowSec < s.targetStartTimestamp)
				{
					openAtMs = s.targetStartTimestamp * 1000;
				}
				else
				{
					openAtMs = now + s.retryIntervalSeconds * 1000;
				}
			}

			this.#setTimestampToOpenAt(openAtMs);
		}

		#startOfNextLocalDayMs()
		{
			const tomorrow = new Date();
			tomorrow.setDate(tomorrow.getDate() + 1);
			tomorrow.setHours(0, 0, 0, 0);

			return tomorrow.getTime();
		}

		#setToOpenInMinutes(minutes)
		{
			this.#setTimestampToOpenAt(Date.now() + minutes * 60 * 1000);
		}

		#setTimestampToOpenAt(timestampMs)
		{
			this.storage.set({ timestampToOpenAt: timestampMs, userId: env.userId, portal: currentDomain });
		}

		#isReadyToOpenByTime()
		{
			const { timestampToOpenAt, userId, portal } = this.storage.get();
			// The stored timer belongs to another account (storage is not per-user on all platforms),
			// so treat it as ready and let a fresh getData decide. The same user ID on another portal is
			// another account, and so is a timer saved without the portal.
			if (String(userId) !== String(env.userId) || portal !== currentDomain)
			{
				return true;
			}

			return timestampToOpenAt <= Date.now();
		}

		async #getWorkdayIntentBoxData()
		{
			const { data } = await this.#requestWorkdayIntentBoxData();

			return data;
		}

		/**
		 * A request that never reached the server calls no handler and rejects the call instead:
		 * it ends as a failed answer without errors.
		 *
		 * @return {Promise<{ data: ?WorkdayIntentBoxData, errors: Array<{ code?: string|number }> }>}
		 */
		#requestWorkdayIntentBoxData()
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('timemanmobile.WorkdayIntent.getWorkdayIntentBoxData')
					.setHandler((response) => {
						if (response?.status === 'success')
						{
							resolve({ data: response.data, errors: [] });

							return;
						}

						resolve({ data: null, errors: response?.errors ?? [] });
					})
					.call()
					.catch((error) => {
						console.error(error);
						resolve({ data: null, errors: [] });
					})
				;
			});
		}

		#registerShowApi(periodKey)
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('timemanmobile.WorkdayIntent.registerShow', { periodKey })
					.setHandler((response) => {
						if (!response)
						{
							resolve(null);

							return;
						}

						resolve({
							data: response.data,
							errors: response.data?.errors ?? response.errors ?? [],
						});
					})
					.call()
				;
			});
		}

		#registerOutcomeApi(periodKey, outcome)
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('timemanmobile.WorkdayIntent.registerOutcome', { periodKey, outcome })
					.setHandler((response) => {
						if (!response)
						{
							resolve(null);

							return;
						}

						resolve({
							data: response.data,
							errors: response.data?.errors ?? response.errors ?? [],
						});
					})
					.call()
				;
			});
		}
	}

	module.exports = { WorkdayIntent };
});
