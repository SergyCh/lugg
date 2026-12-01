/**
 * @module stafftrack/geo-access/src/hint
 */
jn.define('stafftrack/geo-access/src/hint', (require, exports, module) => {
	const { Loc } = require('loc');
	const { AhaMoment } = require('ui-system/popups/aha-moment');
	const { CheckInV3Analytics } = require('stafftrack/check-in-v3/analytics');
	const {
		LaunchPopup,
		markShownInThisLaunch,
		wasShownInThisLaunch,
	} = require('stafftrack/check-in-v3/launch-popups');
	const { readAccessState } = require('stafftrack/geo-access/src/access-state');
	const {
		isAccessHintDue,
		forgetAccessHintDue,
		markAccessHintShown,
	} = require('stafftrack/geo-access/hint-marks');

	const HINT_TEST_ID = 'stafftrack-access-hint';

	/**
	 * The button of three dots is drawn by the native side of the navigation panel, and the target
	 * of the popup is measured there too - a moment asked for in the same tick as the button is
	 * described would be measured against a button the panel has not laid out yet.
	 */
	const HINT_SHOW_DELAY_MS = 500;

	/**
	 * How long a show that reported itself is waited out before it is written off as one that never
	 * happened.
	 *
	 * The moment reports onShow unconditionally: it fires at the end of the show whether or not the
	 * native spotlight was actually put up, so a moment the semaphore turned away between the early
	 * check and the show itself - the two are whole ticks apart, the target is measured natively in
	 * between - calls onShow and nothing else. No onHide, because nothing was ever on the screen to
	 * be closed, and no onShowSkipped, because the show did not decline: the promise below would
	 * wait for an answer that never comes, the attempt in the shell would stay in the air for the
	 * rest of the session and the employee would never be asked again.
	 *
	 * Long enough that a hint the employee is reading is never mistaken for that silence - it is
	 * closed by any tap and holds nothing back - and short enough that the screen gets its next
	 * chance within the same visit.
	 */
	const HINT_SHOW_WATCHDOG_MS = 30000;

	// One popup of the check-in to a start of the application: the popup about the presence list shown in this start
	// keeps the hint for the next one.
	const isLaunchTakenByPresencePopup = () => wasShownInThisLaunch(LaunchPopup.PRESENCE_AHA);

	const AccessHintResult = Object.freeze({
		SHOWN: 'shown',
		// nothing is owed, or the employee has the access by now: this screen stops asking
		SKIPPED: 'skipped',
		// the show did not reach the screen; the mark of the debt stands and the next chance retries
		DEFERRED: 'deferred',
	});

	/**
	 * @param {string|object} targetRef
	 * @param {?function(): boolean} canShow asked again right before the show
	 * @returns {Promise<boolean>} whether the popup actually reached the screen
	 */
	const showHint = (targetRef, canShow) => new Promise((resolve) => {
		let watchdog = null;

		const settle = (isShown) => {
			if (watchdog)
			{
				clearTimeout(watchdog);
				watchdog = null;
			}

			resolve(isShown);
		};

		AhaMoment.show({
			testId: HINT_TEST_ID,
			targetRef,
			description: Loc.getMessage('STAFFTRACK_GEO_ACCESS_HINT_DESCRIPTION'),
			// no cross of its own: the hint closes on any action of the employee and holds nothing
			// back while it is up (AC-017)
			closeButton: false,
			disableHideByOutsideClick: false,
			delay: HINT_SHOW_DELAY_MS,
			// The delay above and the reads before it put whole ticks between the decision to show
			// and the show itself, and the employee can leave the tab inside any of them. This is
			// the question asked last, right before the native show, so a moment that no longer
			// belongs on the screen is declined instead of landing on the panel of another tab.
			canShow,
			// Not the answer, only the start of the wait for it: this fires at the end of the show
			// whether or not the spotlight was put up, so on its own it says nothing about the
			// popup reaching the screen. All it is good for is the watchdog - the one report that
			// comes back from a show dropped in silence.
			onShow: () => {
				watchdog = setTimeout(() => settle(false), HINT_SHOW_WATCHDOG_MS);
			},
			// The popup the employee closed is a popup they saw, and this is the only report that
			// says so: it comes off the native spotlight, which cannot be hidden unless it was
			// shown. The single show the employee ever gets is written off this and nothing else.
			onHide: () => settle(true),
			// A moment declined up front - no target, the semaphore of the tour, canShow saying no -
			// or one the native side could not put up at all. Nothing reached the screen, so the
			// single show is kept for the next chance.
			onShowSkipped: () => settle(false),
		});
	});

	/**
	 * Shows the hint about where the geo access is granted, once and only where it is owed. The
	 * state of the access is re-read right before the show: an employee who granted it in the
	 * meantime - from the drawer or from the settings - is asking about nothing, and the hint
	 * would point them at a row that already says the access is there (AC-016). A start of the
	 * application the popup about the presence list was shown in puts the hint off to the next
	 * start, and the debt stands.
	 *
	 * @param {{
	 *     targetRef: string|object,
	 *     grantedMarker: string,
	 *     canShow?: function(): boolean,
	 * }} params
	 * @returns {Promise<string>} one of AccessHintResult
	 */
	async function showAccessHintIfDue({ targetRef, grantedMarker, canShow })
	{
		if (!await isAccessHintDue())
		{
			return AccessHintResult.SKIPPED;
		}

		const state = await readAccessState({ grantedMarker });

		if (state === null)
		{
			// The build cannot say whether the permission is there, so the settings of the check-in
			// show no row of the access at all - and there is nothing to point the employee at.
			// Postponed and not skipped: the state is unreadable for now and not for good, and a
			// screen told to stop asking would owe the hint for the rest of its life.
			return AccessHintResult.DEFERRED;
		}

		if (state.hasAccess)
		{
			await forgetAccessHintDue();

			return AccessHintResult.SKIPPED;
		}

		if (isLaunchTakenByPresencePopup())
		{
			return AccessHintResult.DEFERRED;
		}

		// the popup about the presence list may come up within the delay of the show as well
		if (!await showHint(targetRef, () => !isLaunchTakenByPresencePopup() && canShow?.() !== false))
		{
			return AccessHintResult.DEFERRED;
		}

		// Written off the show that happened and not off the attempt: a mark left by an attempt
		// would spend the only show the employee has on a popup they never saw. The show is only
		// known to have happened once the popup is closed, so the marks and the report below are
		// left at that moment - late by the length of the show, and about a show that was real.
		void markShownInThisLaunch(LaunchPopup.ACCESS_HINT);
		await markAccessHintShown();

		CheckInV3Analytics.sendAccessHintShow();

		return AccessHintResult.SHOWN;
	}

	module.exports = {
		AccessHintResult,
		showAccessHintIfDue,
	};
});
