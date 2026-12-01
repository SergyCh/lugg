/**
 * @module stafftrack/check-in-v3/presence/src/presence-aha
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-aha', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Tourist } = require('tourist');
	const { MemoryStorage } = require('native/memorystore');
	const { AhaMoment } = require('ui-system/popups/aha-moment');
	const {
		LaunchPopup,
		markShownInThisLaunch,
		wasShownInThisLaunch,
	} = require('stafftrack/check-in-v3/launch-popups');
	const { loadOnboardingConfig, markEmployeeState } = require('stafftrack/check-in-v3/onboarding/api');
	const {
		EmployeeOnboardingStage,
		ONBOARDING_TOURIST_EVENT,
		EMPLOYEE_ONBOARDING_TOURIST_EVENT,
		ONBOARDING_RUN_RESULT_EVENT,
		ONBOARDING_RUN_RESULT_KEY,
		ONBOARDING_RUN_RESULT_STORAGE_ID,
		OnboardingRunResult,
	} = require('stafftrack/check-in-v3/onboarding/const');

	const TEST_ID = 'presence-aha';

	// the delay the presence list itself waits before it asks again after a failure
	const CONFIG_RETRY_DELAY_MS = 60000;

	const RUN_RESULTS = new Set(Object.values(OnboardingRunResult));

	/**
	 * @param {*} value
	 * @return {?OnboardingRunResultValue}
	 */
	const readRunResult = (value) => (RUN_RESULTS.has(value) ? value : null);

	// What the background announced in this start of the application. A screen that was already up hears
	// the announcement; one that came up after it reads the record below instead.
	let announcedRunResult = null;

	BX.addCustomEvent(ONBOARDING_RUN_RESULT_EVENT, (runResult) => {
		announcedRunResult = readRunResult(runResult);
	});

	/**
	 * @return {?OnboardingRunResultValue}
	 */
	const readPublishedRunResult = () => {
		try
		{
			const stored = new MemoryStorage(ONBOARDING_RUN_RESULT_STORAGE_ID).getSync(ONBOARDING_RUN_RESULT_KEY);

			return readRunResult(stored);
		}
		catch (error)
		{
			console.error(error);

			return null;
		}
	};

	/**
	 * How the decision about the tour ended in this start of the application, as far as the screen knows.
	 * A start that published nothing - the background never ran, or has not settled the tour yet - is a
	 * start where the decision is unknown, and an unknown decision makes the popup yield.
	 *
	 * @return {OnboardingRunResultValue}
	 */
	const lastOnboardingRunResult = () => (
		announcedRunResult ?? readPublishedRunResult() ?? OnboardingRunResult.UNKNOWN
	);

	// Whether a tour keeps the popup out of this start of the application, by the very predicate the drawer
	// of the geo permission is kept out by. The tour this start has handed to the queue does, whatever tours
	// are remembered; a tour that is not shown is not waited for; and a start that could not decide waits
	// for a tour seen before, so the popup never gets ahead of a tour the manager may still be owed.
	const isPopupKeptOutByATour = (onboardingRunResult) => {
		if (onboardingRunResult === OnboardingRunResult.QUEUED)
		{
			return true;
		}

		return onboardingRunResult !== OnboardingRunResult.NOT_NEEDED
			&& Tourist.firstTime(ONBOARDING_TOURIST_EVENT)
			&& Tourist.firstTime(EMPLOYEE_ONBOARDING_TOURIST_EVENT);
	};

	// One popup of the check-in to a start of the application: where the drawer of the geo permission, the popup
	// about the auto check-ins switched on or the hint by the button of three dots was shown in this start, the
	// popup waits for the next one.
	const isLaunchTakenByAnotherPopup = () => wasShownInThisLaunch(
		LaunchPopup.GEO_PERMISSION_DRAWER,
		LaunchPopup.AUTO_CHECK_INS_ENABLED,
		LaunchPopup.ACCESS_HINT,
	);

	/**
	 * The popup about the presence list, hung on the collapsed card: where there is no card, there is
	 * nothing to tell about.
	 *
	 * A window of the start of the application is told by the published result of the tour, another popup
	 * of the check-in shown in the same start by the marks of the start, a moment on the screen by
	 * `AhaMoment.isShown`. `AhaMomentsOrchestrator` is not used: it serves the tour of an employee only,
	 * and the audience here is a manager.
	 */
	class PresenceAha
	{
		// the layout of the card is reported more than once, and one attempt runs at a time
		static #isRunning = false;

		// Shown, not owed by the server, or put off to the next start by another popup of the check-in, in
		// this start of the application: the layout of the card is reported again and again, and the server
		// is not asked on every report.
		static #isDecidedInThisLaunch = false;

		// a failed answer decides nothing: the server is asked again after CONFIG_RETRY_DELAY_MS
		static #failedAtMs = null;

		/**
		 * @public
		 * @param {?object} targetRef the element of the collapsed card
		 * @param {OnboardingRunResultValue} [onboardingRunResult=OnboardingRunResult.UNKNOWN]
		 * @param {() => boolean} [canShow] asked again right before the show: the screen the popup was offered
		 *   on may have closed while the answer about it was on its way. A no leaves the popup owed.
		 * @return {Promise<void>}
		 */
		static async showIfNeeded(targetRef, onboardingRunResult = OnboardingRunResult.UNKNOWN, canShow = null)
		{
			if (!targetRef || PresenceAha.#isRunning || !PresenceAha.#isAttemptDue())
			{
				return;
			}

			// another moment holds the screen: not drawn and not marked, so it is still owed
			if (AhaMoment.isShown)
			{
				return;
			}

			PresenceAha.#isRunning = true;

			try
			{
				await PresenceAha.#run(targetRef, onboardingRunResult, canShow);
			}
			finally
			{
				PresenceAha.#isRunning = false;
			}
		}

		static #isAttemptDue()
		{
			if (PresenceAha.#isDecidedInThisLaunch)
			{
				return false;
			}

			return PresenceAha.#failedAtMs === null
				|| Date.now() - PresenceAha.#failedAtMs >= CONFIG_RETRY_DELAY_MS;
		}

		static async #run(targetRef, onboardingRunResult, canShow)
		{
			// put off, not marked: the next start owes it still
			if (isLaunchTakenByAnotherPopup())
			{
				PresenceAha.#isDecidedInThisLaunch = true;

				return;
			}

			await Tourist.ready();

			if (isPopupKeptOutByATour(onboardingRunResult))
			{
				return;
			}

			// the only condition that costs a request goes last
			const config = await PresenceAha.#loadConfig();

			if (config === null)
			{
				PresenceAha.#failedAtMs = Date.now();

				return;
			}

			PresenceAha.#failedAtMs = null;

			if (config.shouldShowPresenceAha !== true)
			{
				PresenceAha.#isDecidedInThisLaunch = true;

				return;
			}

			await PresenceAha.#show(targetRef, canShow);
		}

		/**
		 * @return {Promise<?object>} null where the answer could not be had
		 */
		static async #loadConfig()
		{
			try
			{
				return await loadOnboardingConfig();
			}
			catch (error)
			{
				console.error('PresenceAha.showIfNeeded: loadOnboardingConfig failed', error);

				return null;
			}
		}

		/**
		 * Settles on the show, not on the close: nothing waits for the manager to read the popup. The popup is
		 * marked on the close, though: the report of the show says nothing about the popup reaching the screen.
		 *
		 * @return {Promise<void>}
		 */
		static #show(targetRef, canShow)
		{
			return new Promise((resolve) => {
				AhaMoment.show({
					testId: TEST_ID,
					targetRef,
					title: Loc.getMessage('M_STAFFTRACK_PRESENCE_ONBOARDING_TITLE'),
					description: Loc.getMessage('M_STAFFTRACK_PRESENCE_ONBOARDING_TEXT'),
					disableHideByOutsideClick: false,
					// another moment or another popup of the check-in may have come up, or the screen closed, while
					// the config was on its way
					canShow: () => !AhaMoment.isShown && !isLaunchTakenByAnotherPopup() && canShow?.() !== false,
					// Reported at the end of every show the moment went through with, whether or not the spotlight was
					// put up: a moment that took the screen while the target was measured drops this show, and the
					// report comes all the same. Until the close the popup holds the semaphore itself.
					onShow: () => resolve(),
					// The popup the manager closed is a popup they saw, and this is the only report that says so: it
					// comes off the native spotlight, which cannot be hidden unless it was shown.
					onHide: () => PresenceAha.#markShown(),
					// not shown, so not marked: it is still owed
					onShowSkipped: () => resolve(),
				});
			});
		}

		static #markShown()
		{
			PresenceAha.#isDecidedInThisLaunch = true;
			void markShownInThisLaunch(LaunchPopup.PRESENCE_AHA);
			void markEmployeeState(EmployeeOnboardingStage.PRESENCE_AHA);
		}
	}

	module.exports = { PresenceAha, lastOnboardingRunResult };
});
