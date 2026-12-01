/**
 * @module timeman/workday-intent/src/check-log
 */
jn.define('timeman/workday-intent/src/check-log', (require, exports, module) => {
	const { BackgroundUIManager } = require('background/ui-manager');
	const { requireLazy } = require('require-lazy');
	const {
		CHECK_EVENT,
		CHECK_TRIGGER,
		CLIENT_REASON,
		buildClientSkipData,
		buildServerSkipData,
		buildShownData,
		resolveNextCheckAt,
	} = require('timeman/workday-intent/src/check-record');

	// The manager opens after a debounce of three seconds, so an open not started within ten seconds is lost.
	const SLOT_OPEN_TIMEOUT_MS = 10 * 1000;

	// A load of an extension the app does not have asks the portal, and a check comes with every return
	// of the app from the background, so a load that gave no journal is tried again after this pause.
	const DIAGNOSTIC_LOG_RETRY_DELAY_MS = 10 * 60 * 1000;

	const EMPTY_ERROR_CODES = new Set([undefined, null, '']);

	/**
	 * The checks of the workday-start box in the diagnostic log: a check ends in one record,
	 * the show or the skip with its reason.
	 */
	class CheckLog
	{
		static TRIGGER = CHECK_TRIGGER;

		#getTimerAt;
		#getPauseUntil;
		#diagnosticLogPromise = null;
		#diagnosticLogRetryAt = 0;

		/**
		 * @param {{ getTimerAt: function(): number, getPauseUntil: function(): number }} moments in ms:
		 *   the timer of the checks by time and the end of the pause after an unknown rollout
		 */
		constructor({ getTimerAt, getPauseUntil })
		{
			this.#getTimerAt = getTimerAt;
			this.#getPauseUntil = getPauseUntil;
		}

		/**
		 * @param {string} trigger CheckLog.TRIGGER
		 * @return {WorkdayIntentCheck} the state the steps of the check share
		 */
		startCheck(trigger)
		{
			return { trigger, isSettled: false, isOpenStarted: false, slotTimer: null };
		}

		/**
		 * The pause after an unknown rollout holds a navigation as the timer does, so a navigation within it
		 * is no check and writes nothing; the launch and the return from the background are checks that end at once.
		 *
		 * @param {string} trigger CheckLog.TRIGGER
		 */
		recordRolloutPause(trigger)
		{
			if (trigger === CHECK_TRIGGER.NAVIGATION)
			{
				return;
			}

			this.#recordClientSkip(this.startCheck(trigger), CLIENT_REASON.ROLLOUT_PAUSE);
		}

		recordRolloutUnknown(check)
		{
			this.#recordClientSkip(check, CLIENT_REASON.ROLLOUT_UNKNOWN);
		}

		/**
		 * @param {WorkdayIntentCheck} check
		 * @param {WorkdayIntentBoxData} boxData the answer that does not open the box
		 */
		recordServerSkip(check, boxData)
		{
			this.#writeRecord(check, CHECK_EVENT.SKIPPED, buildServerSkipData({
				trigger: check.trigger,
				boxData,
				nextCheckAt: this.#getNextCheckAt(),
			}));
		}

		/**
		 * Only the codes of the errors go to the journal: their texts may carry personal data.
		 *
		 * @param {WorkdayIntentCheck} check
		 * @param {Array<{ code?: string|number }>} errors
		 */
		recordRequestFailed(check, errors)
		{
			const errorCodes = (Array.isArray(errors) ? errors : [])
				.map((error) => error?.code)
				.filter((code) => !EMPTY_ERROR_CODES.has(code))
			;

			this.#recordClientSkip(check, CLIENT_REASON.REQUEST_FAILED, { errorCodes });
		}

		/**
		 * The manager drops a call silently while another component holds its only slot.
		 *
		 * @param {WorkdayIntentCheck} check
		 * @param {Function} openCallback the callback given to the manager
		 */
		watchSlot(check, openCallback)
		{
			const hasSlot = check.isOpenStarted || BackgroundUIManager.currentComponent?.openCallback === openCallback;
			if (!hasSlot)
			{
				this.#recordClientSkip(check, CLIENT_REASON.SLOT_BUSY, {
					busyWith: BackgroundUIManager.currentComponent?.componentName ?? '',
				});

				return;
			}

			if (!check.isOpenStarted)
			{
				// eslint-disable-next-line no-param-reassign -- the steps of a check share its state
				check.slotTimer = setTimeout(() => {
					this.#recordClientSkip(check, CLIENT_REASON.SLOT_LOST);
				}, SLOT_OPEN_TIMEOUT_MS);
			}
		}

		markOpenStarted(check)
		{
			// eslint-disable-next-line no-param-reassign -- the steps of a check share its state
			check.isOpenStarted = true;
			clearTimeout(check.slotTimer);
		}

		recordAlreadyOpen(check)
		{
			this.#recordClientSkip(check, CLIENT_REASON.ALREADY_OPEN);
		}

		recordLayoutNotLoaded(check)
		{
			this.#recordClientSkip(check, CLIENT_REASON.LAYOUT_NOT_LOADED);
		}

		/**
		 * @param {WorkdayIntentCheck} check
		 * @param {{ variant: string }} family the family of the box shown
		 * @param {{ variant: string }} requestedFamily the family the rollout flag asked for
		 */
		recordShown(check, family, requestedFamily)
		{
			this.#writeRecord(check, CHECK_EVENT.SHOWN, buildShownData({
				variant: family.variant,
				isFallback: family !== requestedFamily,
				trigger: check.trigger,
			}));
		}

		#recordClientSkip(check, reason, details)
		{
			this.#writeRecord(check, CHECK_EVENT.SKIPPED, buildClientSkipData({
				trigger: check.trigger,
				reason,
				nextCheckAt: this.#getNextCheckAt(),
				details,
			}));
		}

		/**
		 * A check ends in one record, and an outcome after it is not written: if the manager still starts
		 * the open after slotLost, the box opens as before, and the journal keeps slotLost. The record
		 * is not awaited, and its failure stays here.
		 */
		#writeRecord(check, name, data)
		{
			if (check.isSettled)
			{
				return;
			}

			// eslint-disable-next-line no-param-reassign -- the steps of a check share its state
			check.isSettled = true;
			void this.#getDiagnosticLog()
				.then((diagnosticLog) => diagnosticLog?.record(name, data))
				.catch(console.error)
			;
		}

		/**
		 * A soft dependency loaded once: an app without the diagnostic-log extension records nothing.
		 * A load that gives no journal is not kept, as it may fail for a while with the network or the server:
		 * the first check after the pause loads it again, and the checks within the pause record nothing.
		 *
		 * @return {Promise<?object>} DiagnosticLog, null without the extension
		 */
		#getDiagnosticLog()
		{
			if (!this.#diagnosticLogPromise && Date.now() < this.#diagnosticLogRetryAt)
			{
				return Promise.resolve(null);
			}

			this.#diagnosticLogPromise ??= requireLazy('diagnostic-log', false)
				.then((extension) => extension?.DiagnosticLog ?? null)
				.catch(() => null)
				.then((diagnosticLog) => {
					if (!diagnosticLog)
					{
						this.#diagnosticLogPromise = null;
						this.#diagnosticLogRetryAt = Date.now() + DIAGNOSTIC_LOG_RETRY_DELAY_MS;
					}

					return diagnosticLog;
				})
			;

			return this.#diagnosticLogPromise;
		}

		#getNextCheckAt()
		{
			return resolveNextCheckAt({
				timerAt: this.#getTimerAt(),
				pauseUntil: this.#getPauseUntil(),
				now: Date.now(),
			});
		}
	}

	module.exports = { CheckLog };
});
