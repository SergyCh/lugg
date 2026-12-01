/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-list-model
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-list-model', (require, exports, module) => {
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');
	const { withCurrentDomain } = require('utils/url');
	const { DateHelper } = require('stafftrack/date-helper');

	const markerTypeFromKind = (kind) => (kind === MarkerKind.STAY ? MarkerType.AUTO_CHECK_IN : MarkerType.CHECK_IN);

	// entityType of a manually made check-in, as the read path reports it. Everything else is automatic.
	const ENTITY_TYPE_MANUAL = 1;

	/**
	 * Applies a check-in push to the employee list: inserts a new employee or updates the existing
	 * one (newest lastCheckIn by dateCreateTs, check-in count). Mutates and returns the affected
	 * employee; the map side effect stays with the caller.
	 * @param {Array<object>} employees
	 * @param {{ userId: number, marker: object, cnt: number, user: object }} push
	 * @returns {object} the inserted or updated employee
	 */
	const upsertEmployeeInList = (employees, { userId, marker, cnt, user }) => {
		const date = DateHelper.parseCheckInDate(marker.dateCreate);
		const lastCheckIn = {
			coords: [marker.lat, marker.lon],
			address: marker.address || '',
			time: DateHelper.formatTime(date),
			type: markerTypeFromKind(marker.kind),
			dateCreateTs: date.getTime(),
			ts: Math.floor(date.getTime() / 1000),
		};

		const existing = employees.find((employee) => employee.id === userId);
		if (!existing)
		{
			const employee = {
				id: userId,
				checkInId: marker.id,
				name: user?.name || '',
				firstName: '',
				lastName: '',
				secondName: '',
				position: '',
				avatar: user?.avatar ? withCurrentDomain(user.avatar) : '',
				lastCheckIn,
				checkIns: [],
				checkInsCount: Number.isFinite(cnt) ? cnt : 1,
			};
			employees.push(employee);

			return employee;
		}

		if (lastCheckIn.dateCreateTs >= (existing.lastCheckIn?.dateCreateTs ?? 0))
		{
			existing.lastCheckIn = lastCheckIn;
			// A check-in is the later word on where the employee is: it arrived after every technical
			// point already applied. Which of the two is fresher cannot be asked of their timestamps -
			// a point is dated in epoch seconds, a check-in by a local calendar - so the order the
			// pushes arrive in is what decides between them.
			existing.livePosition = null;
		}

		if (Number.isFinite(cnt))
		{
			existing.checkInsCount = cnt;
		}

		return existing;
	};

	/**
	 * Puts a technical track point of an employee on their list marker as a live position. Such a point
	 * is not a check-in: it produced no marker on the server, it is counted in no daily total and the
	 * timeline never shows it - so it is kept out of lastCheckIn, which owns the address, the time and
	 * the type of the employee's card, and moves the marker alone.
	 *
	 * Nobody is materialised out of a technical point: an employee the list does not hold yet joins it
	 * on a check-in, the same rule the team map applies to a newcomer. A point older than the one
	 * already held is dropped - both are dated in epoch seconds, so here the two can be compared.
	 *
	 * @param {Array<object>} employees
	 * @param {{ userId: number, point: ?{ lat: number, lon: number, time: number } }} push
	 * @returns {?object} the employee that moved, or null when nothing did
	 */
	const applyLivePoint = (employees, { userId, point }) => {
		if (!point)
		{
			return null;
		}

		const employee = employees.find((item) => item.id === userId);
		if (!employee)
		{
			return null;
		}

		const timeSec = Number.isFinite(point.time) ? point.time : 0;
		if (timeSec < (employee.livePosition?.timeSec ?? 0))
		{
			return null;
		}

		employee.livePosition = { coords: [point.lat, point.lon], timeSec };

		return employee;
	};

	/**
	 * Latest known position of a loaded route: its last significant marker, or - on a day of nothing
	 * but technical move points, which yields no markers at all - the last track vertex. Track
	 * vertices carry epoch seconds and no address of their own, unlike a marker.
	 * @param {{ markers?: Array<object>, track?: Array<object> }} routeData
	 * @returns {{ coords: [number, number], address: string, date: Date } | null}
	 */
	const lastRoutePosition = ({ markers, track } = {}) => {
		const lastMarker = Array.isArray(markers) && markers.length > 0 ? markers[markers.length - 1] : null;
		if (lastMarker && Number.isFinite(lastMarker.lat) && Number.isFinite(lastMarker.lon))
		{
			return {
				coords: [lastMarker.lat, lastMarker.lon],
				address: lastMarker.address || '',
				date: DateHelper.parseCheckInDate(lastMarker.dateCreate),
			};
		}

		const lastPoint = Array.isArray(track) && track.length > 0 ? track[track.length - 1] : null;
		if (lastPoint && Number.isFinite(lastPoint.lat) && Number.isFinite(lastPoint.lon))
		{
			return {
				coords: [lastPoint.lat, lastPoint.lon],
				address: '',
				date: new Date(Number.isFinite(lastPoint.time) ? lastPoint.time * 1000 : 0),
			};
		}

		return null;
	};

	/**
	 * The freshest check-in of a batch by dateCreate, or null when the batch holds nothing usable
	 * (empty, or every entry without geo). Kept apart from applySelfCheckIns so the caller can tell a
	 * batch worth materialising a self employee for from one that must leave the list as it is.
	 *
	 * @param {Array<object>} addedCheckIns
	 * @returns {?object}
	 */
	const pickLatestSelfCheckIn = (addedCheckIns) => {
		const latest = (Array.isArray(addedCheckIns) ? addedCheckIns : []).reduce((acc, checkIn) => {
			const ts = DateHelper.parseCheckInDate(checkIn.dateCreate).getTime() || 0;

			return ts >= acc.ts ? { ts, checkIn } : acc;
		}, { ts: -1, checkIn: null }).checkIn;

		return (latest && latest.latitude && latest.longitude) ? latest : null;
	};

	/**
	 * What the user's own newly added check-ins make of their list employee: the freshest of the batch by
	 * dateCreate wins, and it counts only when it is not older than what lastCheckIn already holds - own
	 * adds reach the slice out of order, and an older one must never pull the employee back to a point
	 * they have already left. Null means "leave the employee as it is".
	 *
	 * lastCheckIn describes the check-in and nothing else: address, time, type and the dateCreateTs this
	 * very guard runs on. A live geoposition is NOT a check-in and never lands here - the marker takes it
	 * at render time (see live-position), so following the live position cannot corrupt the guard, and a
	 * check-in arriving mid-tracking refreshes the card without moving the marker off the live point.
	 *
	 * @param {{ lastCheckIn?: { dateCreateTs?: number } }} employee
	 * @param {Array<object>} addedCheckIns raw own check-ins: id, latitude, longitude, dateCreate,
	 *   address, entityType
	 * @returns {?{ checkInId: number, lastCheckIn: object }}
	 */
	const nextSelfCheckIn = (employee, addedCheckIns) => {
		const latest = pickLatestSelfCheckIn(addedCheckIns);
		if (!latest)
		{
			return null;
		}

		const date = DateHelper.parseCheckInDate(latest.dateCreate);
		const dateCreateTs = date.getTime() || 0;

		if (dateCreateTs < (employee?.lastCheckIn?.dateCreateTs ?? 0))
		{
			return null;
		}

		return {
			checkInId: latest.id,
			lastCheckIn: {
				coords: [latest.latitude, latest.longitude],
				address: latest.address || '',
				time: DateHelper.formatTime(date),
				type: latest.entityType === ENTITY_TYPE_MANUAL ? MarkerType.CHECK_IN : MarkerType.AUTO_CHECK_IN,
				dateCreateTs,
			},
		};
	};

	module.exports = {
		upsertEmployeeInList,
		applyLivePoint,
		lastRoutePosition,
		pickLatestSelfCheckIn,
		nextSelfCheckIn,
		ENTITY_TYPE_MANUAL,
	};
});
