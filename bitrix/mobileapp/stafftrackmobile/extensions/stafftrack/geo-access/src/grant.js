/**
 * @module stafftrack/geo-access/src/grant
 */
jn.define('stafftrack/geo-access/src/grant', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { CheckInV3Analytics, AccessFailReasonEnum } = require('stafftrack/check-in-v3/analytics');
	const { Tourist } = require('tourist');
	const { Geo, GeoStatus } = require('utils/geo');

	const REGISTER_GRANTED_ACTION = 'stafftrackmobile.v2.CheckIn.Settings.registerLocationPermissionGranted';

	/**
	 * Geo resolves the request of a position for a refusal and for an unavailable location only.
	 * A request the employee cancelled another way - and any native error besides those two -
	 * leaves the promise pending forever, so the row would stay under a spinner for the rest of
	 * the session. The bound is deliberately longer than a cold native fix on Android.
	 */
	const POSITION_REQUEST_TIMEOUT_MS = 15000;

	const WATCHDOG_EXPIRED = Symbol('geo-access:watchdog-expired');

	const GrantOutcome = Object.freeze({
		SUCCESS: 'success',
		DENIED: 'denied',
		UNAVAILABLE: 'unavailable',
		TIMEOUT: 'timeout',
		// A tap that arrived over an attempt already standing. It raises nothing of its own: the
		// answer of that attempt is what settles this employee, so the screen says nothing here.
		PENDING: 'pending',
	});

	/**
	 * Whether the application stands in front of the employee right now, as the platform reads it.
	 * Asked at the moment the answer is needed rather than remembered from an event: no order of
	 * arrival can make the answer stale.
	 *
	 * A build that does not answer at all - and a native call that throws instead of answering -
	 * is read as standing in front, which is the reading that ends a wait instead of holding it
	 * open. An exception thrown out of here would otherwise leave the wait neither re-armed nor
	 * resolved, and the attempt behind it standing for the rest of the session.
	 *
	 * @returns {boolean}
	 */
	const readsAsInFront = () => {
		try
		{
			return Application.isBackground?.() !== true;
		}
		catch (error)
		{
			console.error(error);

			return true;
		}
	};

	/**
	 * The wait of the caller, bounded but counted only while the employee is looking at it. The
	 * trip to the settings of the phone is a part of the scenario of the recovery - the alert
	 * with the link, `Application.openSettings()` and the second try after `onAppActive`, all of
	 * them inside `requestPosition()` - and it takes as long as the employee takes. A bound that
	 * ran through that walk would call the fifteenth second a timeout while the access is being
	 * granted right then, and would say so with a toast onto a screen nobody is looking at.
	 *
	 * So the bound lapses in one place only: with the application in front of the employee. It
	 * finds them away and simply asks again later, and every return to the front starts it anew,
	 * so the second try after the return gets the whole of it.
	 *
	 * @param {Promise} promise
	 * @param {number} ms
	 * @returns {Promise<*|Symbol>} WATCHDOG_EXPIRED when the bound lapsed in front of the employee
	 */
	const withWatchdog = (promise, ms) => new Promise((resolve, reject) => {
		let timer = null;
		let isSettled = false;
		// named before they are written: the release of the wait has to unsubscribe the very
		// handlers that arm it, and they would otherwise have to be declared in a circle
		let onAppActive = null;
		let onAppPaused = null;
		// Memory of the walk itself, kept because nothing promises an order between the answer of
		// the platform and the return of the application. A process the phone put to sleep behind
		// its own settings wakes with the bound already overdue, and that overdue timer can run
		// either before the native flag goes out or after it. Asked together with the platform,
		// the memory makes the reading the same on both orders.
		let hasWalkedOff = false;

		// Away either because the platform says so, or because the walk was announced to us and
		// the return has not been yet.
		const isAway = () => hasWalkedOff || !readsAsInFront();

		const release = () => {
			isSettled = true;
			clearTimeout(timer);
			BX.removeCustomEvent('onAppActive', onAppActive);
			BX.removeCustomEvent('onAppPaused', onAppPaused);
		};

		const arm = () => {
			clearTimeout(timer);
			timer = setTimeout(() => {
				if (isSettled)
				{
					return;
				}

				if (isAway())
				{
					// Away in the settings of the phone the employee is not being kept waiting by
					// anything, so the bound is not spent on them - it is asked again later.
					arm();

					return;
				}

				release();
				resolve(WATCHDOG_EXPIRED);
			}, ms);
		};

		onAppPaused = () => {
			hasWalkedOff = true;
		};

		onAppActive = () => {
			hasWalkedOff = false;
			arm();
		};

		BX.addCustomEvent('onAppActive', onAppActive);
		BX.addCustomEvent('onAppPaused', onAppPaused);
		arm();

		void Promise.resolve(promise)
			.then((result) => {
				if (!isSettled)
				{
					release();
					resolve(result);
				}
			})
			.catch((error) => {
				if (isSettled)
				{
					// the abandoned request may still reject long after the wait is over
					return;
				}

				release();
				reject(error);
			})
		;
	});

	/**
	 * Service record of the outcome, the same one the popup of the permission writes. A request
	 * that failed is swallowed: the caller is answered either way and the marker is already on
	 * the device.
	 * @returns {Promise<void>}
	 */
	const registerLocationPermissionGranted = () => new Promise((resolve) => {
		void new RunActionExecutor(REGISTER_GRANTED_ACTION)
			.setHandler(() => resolve())
			.call()
			.catch(() => resolve())
		;
	});

	/**
	 * The permission of the phone as it stood before the request, read the way the predicate of
	 * the row reads it. A native call that rejects is not allowed to swallow the whole tap: the
	 * scenario runs on either answer, and an unknown state is reported as no permission - the
	 * conservative half of the funnel, and the one the employee is about to be asked about.
	 *
	 * @returns {Promise<boolean>}
	 */
	const readPermissionBeforeRequest = async () => {
		try
		{
			return Geo.isLocationPermissionGranted(await Geo.getLocationStatus());
		}
		catch (error)
		{
			console.error(error);

			return false;
		}
	};

	/**
	 * Answer of an attempt that did not end with a position, reported on the way out: every branch
	 * of a failure leaves through here, so none of them can forget the report.
	 *
	 * @param {string} outcome
	 * @param {boolean} hadPermission
	 * @param {AccessFailReasonEnum} reason
	 * @param {function(): boolean} claimReport
	 * @returns {GeoAccessGrantResult}
	 */
	const fail = (outcome, hadPermission, reason, claimReport) => {
		if (claimReport())
		{
			CheckInV3Analytics.sendAccessGrantError(hadPermission, reason);
		}

		return { outcome, hadPermission };
	};

	/**
	 * One terminal event of the funnel per attempt and no more. The wait of the caller and the
	 * answer of the request both end the attempt, and after a wait given up on they end it twice:
	 * whichever comes first is the one that reports.
	 *
	 * @returns {function(): boolean} true for the first caller and false for every one after it
	 */
	const singleReport = () => {
		let isReported = false;

		return () => {
			if (isReported)
			{
				return false;
			}

			isReported = true;

			return true;
		};
	};

	/**
	 * Completion of a request that answered. Hung on the answer of the request itself and not on
	 * the wait of the caller, so an answer that arrived after the wait was given up on still gets
	 * to write the marker: the employee who granted the access away in the settings of the phone
	 * has it granted, and the signal below starts the collection for them.
	 *
	 * The marker is written on a position actually received and nowhere else: an employee whose
	 * marker stands without the permission behind it is an employee the row promises a collection
	 * that never starts.
	 *
	 * @param {Object} result answer of the native request
	 * @param {{
	 *     grantedMarker: string,
	 *     grantedEventName: string,
	 *     hadPermission: boolean,
	 *     claimReport: function(): boolean,
	 * }} params
	 * @returns {Promise<GeoAccessGrantResult>}
	 */
	const completeRequest = async (result, { grantedMarker, grantedEventName, hadPermission, claimReport }) => {
		if (result?.status === GeoStatus.UNAVAILABLE)
		{
			return fail(GrantOutcome.UNAVAILABLE, hadPermission, AccessFailReasonEnum.FAIL_UNAVAILABLE, claimReport);
		}

		if (result?.status !== GeoStatus.SUCCESS)
		{
			return fail(GrantOutcome.DENIED, hadPermission, AccessFailReasonEnum.FAIL_DENIED, claimReport);
		}

		await Tourist.remember(grantedMarker);

		// Reported off the marker and not off the permission: the collection starts on the marker,
		// and a success counted a step earlier would count employees the tracker never picked up.
		if (claimReport())
		{
			CheckInV3Analytics.sendAccessGrantSuccess(hadPermission);
		}

		void registerLocationPermissionGranted();
		BX.postComponentEvent(grantedEventName, []);

		return { outcome: GrantOutcome.SUCCESS, hadPermission };
	};

	/**
	 * One attempt to grant the access, from the report of the attempt to the answer handed back
	 * to the screen. The system alert of the phone, the alert of the application with a link to
	 * the settings and the second try after the return from them all live inside
	 * `requestPosition()` and need no code of their own here.
	 *
	 * @param {{ grantedMarker: string, grantedEventName: string }} params
	 * @returns {Promise<GeoAccessGrantResult>}
	 */
	const runAttempt = async ({ grantedMarker, grantedEventName }) => {
		// Read before the request and reported with every event of the attempt: it is the one
		// thing the system alert of the phone destroys by answering.
		const hadPermission = await readPermissionBeforeRequest();
		const claimReport = singleReport();

		CheckInV3Analytics.sendAccessGrantAttempt(hadPermission);

		try
		{
			const request = new Geo({ shouldShowAlert: true }).requestPosition()
				.then((result) => completeRequest(
					result,
					{ grantedMarker, grantedEventName, hadPermission, claimReport },
				));

			const result = await withWatchdog(request, POSITION_REQUEST_TIMEOUT_MS);

			if (result !== WATCHDOG_EXPIRED)
			{
				return result;
			}

			// The bound lapses in front of the employee and nowhere else, so a request that came
			// back with nothing by now is a request the native side has dropped without a word.
			// The employee is told so and the attempt is over: a tap that cannot even be tried
			// again is worse than the second request the attempt is guarded against (AC-019).
			return fail(GrantOutcome.TIMEOUT, hadPermission, AccessFailReasonEnum.FAIL_SETTINGS, claimReport);
		}
		catch (error)
		{
			// A rejection ends the attempt as surely as an answer does. Without a report here the
			// attempt above would keep a step in the funnel that no step ever follows, and the
			// share of successful grants would be paid out of employees nothing ever happened to.
			if (claimReport())
			{
				CheckInV3Analytics.sendAccessGrantError(hadPermission, AccessFailReasonEnum.FAIL_NETWORK);
			}

			throw error;
		}
	};

	/**
	 * The attempt standing right now, or null. One native request is raised at a time, and the
	 * flag of the screen is not enough on its own: the screens live in two copies and a drawer
	 * closed and opened again brings a new instance with a flag of its own.
	 *
	 * @type {?Promise<GeoAccessGrantResult>}
	 */
	let standingAttempt = null;

	/**
	 * Grants the geo access for the auto check-ins.
	 *
	 * @param {{ grantedMarker: string, grantedEventName: string }} params
	 * @returns {Promise<GeoAccessGrantResult>}
	 */
	async function grantAccess(params)
	{
		if (standingAttempt !== null)
		{
			// The tap arrived over an attempt that is still standing: it raises nothing and is not
			// an attempt of its own - counting it would count one request twice in the funnel -
			// and the answer of the standing attempt settles this employee either way. No event
			// carries a permission from here, so the phone is not asked about one and none is
			// handed back: a `false` here would be an answer about the phone that nobody read.
			return { outcome: GrantOutcome.PENDING };
		}

		// Raised and claimed in the same turn: with an await between the two, taps of one tick
		// would both find the way free and both ask the phone about the same permission.
		const attempt = runAttempt(params);

		standingAttempt = attempt;

		try
		{
			return await attempt;
		}
		finally
		{
			// The attempt ends with the answer of the request or with a bound lapsed in front of
			// the employee, and it always ends: whatever the native side does or fails to do, the
			// next tap of the row is an attempt of its own.
			standingAttempt = null;
		}
	}

	module.exports = { grantAccess, GrantOutcome };
});
