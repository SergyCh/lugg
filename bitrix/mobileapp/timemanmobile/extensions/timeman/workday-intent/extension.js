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

	const COMPONENT_NAME = 'timeman:workday-intent-box';

	class WorkdayIntent
	{
		constructor()
		{
			this.storage = new StorageCache('timeman', 'workdayIntent');
			this.storage.setDefaultData({ timestampToOpenAt: Date.now() });

			this.isComponentOpen = false;
			this.isComponentTryingToOpen = false;

			this.#subscribeToBoxEvents();
			this.#subscribeToOpenEvents();

			void this.#tryToOpenComponent();
		}

		#subscribeToBoxEvents()
		{
			BX.addCustomEvent('workday-intent-box.onViewRemoved', () => {
				this.isComponentOpen = false;
				this.isComponentTryingToOpen = false;

				BX.postComponentEvent('BackgroundUIManager::onCloseActiveComponent');
			});
			BX.addCustomEvent('workday-intent-box.onChatOpen', ({ dialogId }) => {
				void DialogOpener.open({ dialogId });
			});
			BX.addCustomEvent('workday-intent-box.onAbsenceAdded', () => this.#setToOpenAtNextDay());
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
			const handler = this.#tryToOpenComponent.bind(this);

			events.forEach((event) => BX.addCustomEvent(event, handler));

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

		async #tryToOpenComponent()
		{
			if (this.isComponentTryingToOpen)
			{
				return;
			}

			this.isComponentTryingToOpen = true;

			if (!this.#isReadyToOpenByTime())
			{
				this.isComponentTryingToOpen = false;

				return;
			}

			const data = await this.#getWorkdayIntentBoxData();
			if (data?.canOpen)
			{
				BackgroundUIManager.openComponent(COMPONENT_NAME, this.#openComponent.bind(this, data), 10000);
				setTimeout(() => {
					this.isComponentTryingToOpen = false;
				}, 3000);

				return;
			}

			if (data)
			{
				this.#setToOpenAtNextDay();
			}
			else
			{
				this.#setToOpenInMinutes(10);
			}

			this.isComponentTryingToOpen = false;
		}

		async #openComponent(data)
		{
			if (this.isComponentOpen)
			{
				this.#setToOpenInMinutes(60);

				return;
			}

			const { WorkdayIntentBox } = await requireLazy(
				'timeman:layout/workday-intent-box',
				false,
			);
			if (!WorkdayIntentBox)
			{
				this.#setToOpenInMinutes(10);

				return;
			}

			this.#setToOpenInMinutes(60);

			this.isComponentOpen = true;

			ComponentHelper.openLayout(
				{
					name: COMPONENT_NAME,
					object: 'layout',
					canOpenInDefault: true,
					componentParams: {
						intentList: data.intentList,
						shifts: data.shifts,
						chatIdWithAiAdvice: data.chatIdWithAiAdvice,
						isDayStartCheckInEnabled: data.isDayStartCheckInEnabled,
					},
					widgetParams: WorkdayIntentBox.getWidgetParams(),
				},
				PageManager,
			);
		}

		#setToOpenInMinutes(minutes)
		{
			this.storage.set({ timestampToOpenAt: Date.now() + minutes * 60 * 1000 });
		}

		#setToOpenAtNextDay()
		{
			const tomorrow = new Date();
			tomorrow.setDate(tomorrow.getDate() + 1);
			tomorrow.setHours(0, 0, 0, 0);

			this.storage.set({ timestampToOpenAt: tomorrow.getTime() });
		}

		#isReadyToOpenByTime()
		{
			return this.storage.get().timestampToOpenAt <= Date.now();
		}

		#getWorkdayIntentBoxData()
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('timemanmobile.WorkdayIntent.getWorkdayIntentBoxData')
					.setHandler((response) => (response?.status === 'success' ? resolve(response.data) : resolve(null)))
					.call()
				;
			});
		}
	}

	module.exports = { WorkdayIntent };
});
