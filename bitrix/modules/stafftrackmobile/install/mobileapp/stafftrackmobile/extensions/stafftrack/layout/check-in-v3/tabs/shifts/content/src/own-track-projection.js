/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/own-track-projection
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/own-track-projection', (require, exports, module) => {
	const { DateHelper } = require('stafftrack/date-helper');
	const { MAX_POINT_AGE_SEC, SEND_COORD_PRECISION } = require('stafftrack/check-in-v3/auto-check-in/const');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');
	const {
		DEFAULT_GAP_THRESHOLD_SEC,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');

	const PointSource = Object.freeze({
		SERVER: 'server',
		STORE: 'store',
		QUEUE: 'queue',
	});

	// The type of a point the tracker makes, as the read path reports it (CheckInTypeEnum.AUTOMATIC).
	// Inlined the way employee-list-model keeps its manual twin: a require of the enum would drag its
	// whole class hierarchy into this leaf.
	const ENTITY_TYPE_AUTOMATIC = 2;

	// The two labels the tracker writes into `description` of the points it queues, the ends of a stay
	// (GeoEvent of stafftrack/check-in-v3/auto-check-in/geo-state-machine). Inlined the way the type above
	// is: a require of the state machine would drag the whole tracker into this leaf of the map.
	const EVENT_STAY_ENTER = 'ENTER';
	const EVENT_STAY_LEAVE = 'LEAVE';

	/**
	 * Stands in for a start of a shift that cannot be read AT ALL: a portal with no timeman module hands
	 * the screen no record of the working day. The queue is then bounded by its window and its day alone,
	 * the way ALG-04 has it. Null keeps its own meaning - a bound that CAN be read and says no day is open.
	 */
	const SHIFT_BOUND_UNKNOWN = Symbol('shiftBoundUnknown');

	function pad(value)
	{
		return `0${value}`.slice(-2);
	}

	/**
	 * A local id (temp_*) belongs to an optimistic manual check-in: it carries the local time of the device
	 * and disappears from the store when the server refuses it, so it takes no part in the projection.
	 * @param {*} id
	 * @returns {boolean}
	 */
	function isNumericId(id)
	{
		if (typeof id === 'number')
		{
			return Number.isFinite(id);
		}

		return typeof id === 'string' && id.trim() !== '' && Number.isFinite(Number(id));
	}

	// The store keeps an id now as a number and now as a string, the way selectCheckInIdSet of the slice
	// already accounts for, so the sets of this module are keyed by its string form.
	function idKey(id)
	{
		return String(Number(id));
	}

	// The names of the coordinates disagree between the sources: the route answers with lat/lon, the
	// queue and the store with latitude/longitude.
	function coordsOf(point, source)
	{
		return source === PointSource.SERVER
			? [point.lat, point.lon]
			: [point.latitude, point.longitude];
	}

	// Coordinates of a marker are optional (CheckInMarkerNormalizer hands them over as null), and a
	// check-in can be stored with no geo at all. Such a point gives no key - coerced to numbers a pair of
	// nulls reads as (0, 0), which would both match a foreign key and draw a vertex in the ocean.
	function hasCoords(point, source)
	{
		const [latitude, longitude] = coordsOf(point, source);

		return Number.isFinite(latitude) && Number.isFinite(longitude);
	}

	// Whole seconds of UTC, and only ever out of a numeric field. The string `dateCreate` of the store is
	// shifted by the time zone of the point itself and holds no `userTimezone` to undo the shift with, so
	// it serves as a source of time nowhere in this module.
	function timeSecOf(point, source)
	{
		if (source === PointSource.QUEUE)
		{
			return point.dateCreate;
		}

		if (source === PointSource.STORE)
		{
			return point.dateCreateSec;
		}

		return point.time;
	}

	/**
	 * A point of any of the three sources in the one shape the collapsing is done in.
	 * @param {object} point
	 * @param {string} source - one of PointSource
	 * @returns {{ id: ?number, lat: string, lon: string, timeSec: number, key: string, source: string, event: ?string }}
	 */
	function normalize(point, source)
	{
		const [latitude, longitude] = coordsOf(point, source);
		const lat = Number(latitude).toFixed(SEND_COORD_PRECISION);
		const lon = Number(longitude).toFixed(SEND_COORD_PRECISION);
		const timeSec = Number(timeSecOf(point, source));

		return {
			id: isNumericId(point.id) ? Number(point.id) : null,
			lat,
			lon,
			timeSec,
			// The type of the event is out of the key on purpose: the server splits one and the same row
			// between `track` and `markers`, and in `track` there is no type of an event at all.
			key: `${lat}:${lon}:${timeSec}`,
			source,
			// The queue and the store hold it in the same field; a point of the server track carries none.
			event: source === PointSource.SERVER ? null : (point.description ?? null),
		};
	}

	function localDateOf(normalized)
	{
		return DateHelper.getLocalDateFromTimestamp(normalized.timeSec);
	}

	function isWithinWindow(normalized, nowSec)
	{
		return nowSec - normalized.timeSec <= MAX_POINT_AGE_SEC;
	}

	// The point standing exactly on the start of the shift belongs to it: the tracker makes its first
	// point at the very second the day is opened. A bound of null is no bound at all - see shiftBoundOf.
	function isWithinShift(normalized, shiftStartSec)
	{
		return shiftStartSec === null || normalized.timeSec >= shiftStartSec;
	}

	/**
	 * The start of the shift bounds the day it was opened on and no other day: the queue window reaches a
	 * day back (MAX_POINT_AGE_SEC), so yesterday's points measured against today's start would all fall
	 * before it and yesterday's line would lose them. On any other day the day itself is the bound.
	 *
	 * @param {?number} shiftStartSec
	 * @param {string} viewedLocalDate
	 * @returns {?number}
	 */
	function shiftBoundOf(shiftStartSec, viewedLocalDate)
	{
		if (shiftStartSec === null)
		{
			return null;
		}

		return DateHelper.getLocalDateFromTimestamp(shiftStartSec) === viewedLocalDate ? shiftStartSec : null;
	}

	/**
	 * Back to the shape of a track point that buildRoutePoints, the segmenter and the line builder read.
	 * The coordinates are NUMBERS here: the normalized shape keeps them as strings for the sake of the key,
	 * and a string travelling into fitBounds and into the polyline breaks both the frame and the geometry.
	 * @param {Array<object>} items - normalized points
	 * @returns {Array<{ id: ?number, lat: number, lon: number, time: number, gapBefore: boolean, address: string }>}
	 */
	function toTrackPoints(items)
	{
		return items.map((item) => ({
			id: item.id,
			lat: Number(item.lat),
			lon: Number(item.lon),
			time: item.timeSec,
			// counted by applyGaps against the neighbour the point actually lands next to; false until then,
			// and false it stays for a point that heads the line. The event of a stay stays OUT of the shape:
			// an inserted point is told from another by these six fields alone (isSamePoint).
			gapBefore: false,
			// an unconfirmed point has no address
			address: '',
		}));
	}

	/**
	 * Stays the answer of the server already carries, in the shape a gap is counted against
	 * (CheckInProvider::collectStayIntervals). A STAY is closed by its own duration, a MERGED one by the
	 * duration of the stay the manual check-in swallowed and dated by the automatic point of it.
	 *
	 * @param {Array<object>} markers
	 * @returns {Array<{ from: number, to: number }>}
	 */
	function markerStayIntervals(markers)
	{
		const intervals = [];

		markers.forEach((marker) => {
			const duration = Math.max(0, Number(marker?.duration) || 0);

			if (marker?.kind === MarkerKind.STAY && Number.isFinite(marker.time))
			{
				intervals.push({ from: marker.time, to: marker.time + duration });
			}
			else if (marker?.kind === MarkerKind.MERGED && Number.isFinite(marker?.auto?.time))
			{
				intervals.push({ from: marker.auto.time, to: marker.auto.time + duration });
			}
		});

		return intervals;
	}

	/**
	 * The stays the server has not been told of yet: an ENTER of the queue opens one and the next LEAVE
	 * closes it. A stay still open ends nowhere - the server closes such a one at the close of the day,
	 * past every point a day can hold, so the line stays solid for as long as the employee stands.
	 *
	 * @param {Array<object>} items - normalized points, in no order of their own
	 * @returns {Array<{ from: number, to: number }>}
	 */
	function insertedStayIntervals(items)
	{
		const intervals = [];
		let openFrom = null;

		[...items].sort((first, second) => first.timeSec - second.timeSec).forEach((item) => {
			if (item.event === EVENT_STAY_ENTER && openFrom === null)
			{
				openFrom = item.timeSec;
			}
			else if (item.event === EVENT_STAY_LEAVE && openFrom !== null)
			{
				intervals.push({ from: openFrom, to: item.timeSec });
				openFrom = null;
			}
		});

		if (openFrom !== null)
		{
			intervals.push({ from: openFrom, to: Number.POSITIVE_INFINITY });
		}

		return intervals;
	}

	function isCoveredByStay(fromSec, toSec, stayIntervals)
	{
		return stayIntervals.some((interval) => interval.from <= fromSec && toSec <= interval.to);
	}

	/**
	 * The rule of the server, repeated (CheckInProvider::buildTrack): silence STRICTLY longer than the
	 * threshold is missing recording unless a stay accounts for it. No distance takes part - the server
	 * stopped counting one, and a client counting one of its own would draw a line the next read of the
	 * day redraws.
	 */
	function isGapBetween(prevTimeSec, timeSec, stayIntervals)
	{
		return (timeSec - prevTimeSec) > DEFAULT_GAP_THRESHOLD_SEC
			&& !isCoveredByStay(prevTimeSec, timeSec, stayIntervals);
	}

	// A new array made of the very same objects: the elements of the server track travel by reference, so
	// the cache of the raw answer stays as it was. With nothing to insert the array ITSELF is handed back;
	// an insertion keeps the identity through holdTrackIdentity below.
	function sortByTime(track, insertedPoints)
	{
		if (insertedPoints.length === 0)
		{
			return track;
		}

		return [...track, ...insertedPoints].sort((first, second) => first.time - second.time);
	}

	function isSamePoint(first, second)
	{
		return first === second
			|| (first.id === second.id
				&& first.lat === second.lat
				&& first.lon === second.lon
				&& first.time === second.time
				&& first.gapBefore === second.gapBefore
				&& first.address === second.address);
	}

	// Identity first and the values only then: a point of the server track travels by reference through
	// every pass, so the whole of an unchanged track is compared by reference and the values are read
	// for the inserted ones alone.
	function isSameTrack(first, second)
	{
		return first === second
			|| (Array.isArray(first)
				&& first.length === second.length
				&& first.every((point, index) => isSamePoint(point, second[index])));
	}

	/**
	 * The fan-out cache tells one team geometry from another by the IDENTITY of a lane's track array
	 * (extension.js #fanoutByLane), so rebuilding that array on every pass cost the map an O(N^2) detection.
	 * The projection is still computed from scratch on every call - only the ARRAY is handed back unchanged,
	 * and only while it holds the very same points.
	 */
	const heldTracks = new WeakMap();

	function holdTrackIdentity(answer, track)
	{
		if (!answer || typeof answer !== 'object')
		{
			return track;
		}

		const held = heldTracks.get(answer);
		if (held !== undefined && isSameTrack(held, track))
		{
			return held;
		}

		heldTracks.set(answer, track);

		return track;
	}

	/**
	 * The leading gap of every point the insertion left with a predecessor no one counted its flag
	 * against: an inserted point, which reaches here with no flag of its own, and the point standing
	 * behind one, whose flag the server counted against a predecessor that is no longer the neighbour.
	 * Counted, not cleared - an hour of silence stays an hour of silence with a point of the queue in
	 * front of it. A server point behind a server point keeps the flag of the answer: the server counted
	 * it over the whole day and knows the stays of it.
	 *
	 * The inserted ones are told apart BY THE IDENTITY of the object: a record of the store carries a
	 * numeric id, so "id == null" would miss half of them.
	 *
	 * @param {Array<object>} track - the union, sorted by time
	 * @param {Array<object>} insertedPoints
	 * @param {Array<{ from: number, to: number }>} stayIntervals
	 * @returns {Array<object>}
	 */
	function applyGaps(track, insertedPoints, stayIntervals)
	{
		if (insertedPoints.length === 0)
		{
			return track;
		}

		const inserted = new Set(insertedPoints);

		return track.map((point, index) => {
			const prev = index > 0 ? track[index - 1] : null;
			if (!inserted.has(point) && (prev === null || !inserted.has(prev)))
			{
				return point;
			}

			const gapBefore = prev !== null && isGapBetween(prev.time, point.time, stayIntervals);

			return gapBefore === point.gapBefore ? point : { ...point, gapBefore };
		});
	}

	function collectBaseIds(basePoints)
	{
		const ids = new Set();

		basePoints.forEach((point) => {
			if (isNumericId(point.id))
			{
				ids.add(idKey(point.id));
			}
		});

		return ids;
	}

	function collectBaseKeys(basePoints)
	{
		const keys = new Set();

		basePoints.forEach((point) => {
			if (hasCoords(point, PointSource.SERVER))
			{
				keys.add(normalize(point, PointSource.SERVER).key);
			}
		});

		return keys;
	}

	/**
	 * The own track of the current user as it is drawn: the answer of the route, the records of the store
	 * and the queue waiting to be sent, laid over one another so a point present in several is drawn once.
	 * A record of the store meets the route BY THE ID, a point of the queue (which has no id yet) by the key
	 * of its coordinates AND its time. Only the line is drawn over - the markers are handed back as given.
	 * Where an insertion changed who stands in front of whom, the leading gap is counted by the rule of the
	 * server (applyGaps), so the line breaks where the day read back from it would break.
	 *
	 * @param {{ track: Array<object>, markers: Array<object>, isDayClosed: boolean }} routeData
	 *        the raw answer of getEmployeeRoute; it is never mutated
	 * @param {Array<object>} selfStoreCheckIns - ALL records of the store of the current user, with no
	 *        filter by day of any kind: the day is cut off here, by one rule for all three sources
	 * @param {Array<object>} queuedPoints - the queue of the device as the sender left it
	 * @param {string} viewedLocalDate - the day on screen, 'YYYY-MM-DD'
	 * @param {number} nowSec - whole seconds of UTC the window of the projection is measured from
	 * @param {?number|symbol} shiftStartSec - whole seconds of UTC the current shift was opened at, or null
	 *        when none is open, and then nothing of the queue is projected at all, or SHIFT_BOUND_UNKNOWN
	 *        where no start can be read. It bounds the queue on the day it was opened on and on that day
	 *        alone (shiftBoundOf)
	 * @returns {{ track: Array<object>, markers: Array<object>, isDayClosed: boolean }}
	 */
	function project(routeData, selfStoreCheckIns, queuedPoints, viewedLocalDate, nowSec, shiftStartSec)
	{
		const isShiftKnown = shiftStartSec !== SHIFT_BOUND_UNKNOWN;
		const shiftStart = Number.isFinite(shiftStartSec) ? shiftStartSec : null;
		const shiftBound = shiftBoundOf(shiftStart, viewedLocalDate);
		const data = routeData || {};
		const track = Array.isArray(data.track) ? data.track : [];
		const markers = Array.isArray(data.markers) ? data.markers : [];
		const basePoints = [...track, ...markers];
		const baseIds = collectBaseIds(basePoints);
		const baseKeys = collectBaseKeys(basePoints);

		const extra = [];
		const keep = (normalized) => {
			extra.push(normalized);
			baseKeys.add(normalized.key);
		};

		(Array.isArray(selfStoreCheckIns) ? selfStoreCheckIns : []).forEach((checkIn) => {
			if (!checkIn || !isNumericId(checkIn.id))
			{
				return;
			}

			// A record that reached the store together with the route carries no time of its own, and it
			// needs none: it is already in the base and is no second source. A check-in saved with no geo
			// at all has nothing to draw either - and coerced to numbers its empty pair reads as (0, 0).
			if (!Number.isFinite(checkIn.dateCreateSec) || !hasCoords(checkIn, PointSource.STORE))
			{
				return;
			}

			if (baseIds.has(idKey(checkIn.id)))
			{
				return;
			}

			const normalized = normalize(checkIn, PointSource.STORE);
			if (!isWithinWindow(normalized, nowSec) || localDateOf(normalized) !== viewedLocalDate)
			{
				return;
			}

			keep(normalized);
		});

		// Nothing of the queue is laid over the track while no shift is open: the sender goes on filling it
		// between shifts, and a point made outside one belongs to no track of a working day. A start that
		// cannot be read at all is not that case - the queue is kept there, bounded by the window alone.
		const isBetweenShifts = isShiftKnown && shiftStart === null;
		const queue = isBetweenShifts || !Array.isArray(queuedPoints) ? [] : queuedPoints;

		// ALL the points of the queue, the events of a stay among them: the server puts ENTER and LEAVE
		// into `track` with the very same elements as the technical points, and a line drawn without them
		// would part with the server one at the moment of the confirmation.
		queue.forEach((queued) => {
			if (!queued || !hasCoords(queued, PointSource.QUEUE))
			{
				return;
			}

			const normalized = normalize(queued, PointSource.QUEUE);
			// The window is measured for the point of a departure as well: it is left in the queue past its age
			// for the sake of the delivery, and a route a day old drawn over today is a defect. The start of the
			// shift bounds what the window and the day leave open: an earlier point would head the line and pull
			// the drawn track back to wherever the device stood before the work began (shiftBoundOf).
			if (!isWithinShift(normalized, shiftBound)
				|| !isWithinWindow(normalized, nowSec)
				|| localDateOf(normalized) !== viewedLocalDate)
			{
				return;
			}

			// exact comparison, with no tolerance: both sides give whole seconds of UTC of one origin
			if (baseKeys.has(normalized.key))
			{
				return;
			}

			keep(normalized);
		});

		const insertedPoints = toTrackPoints(extra);
		const stayIntervals = [...markerStayIntervals(markers), ...insertedStayIntervals(extra)];
		const drawnTrack = applyGaps(sortByTime(track, insertedPoints), insertedPoints, stayIntervals);

		return {
			track: holdTrackIdentity(routeData, drawnTrack),
			markers,
			isDayClosed: data.isDayClosed,
		};
	}

	/**
	 * 'YYYY-MM-DD HH:mm:ss' in the calendar of the DEVICE and out of the local getters alone: the reader
	 * takes it back apart with `new Date(String(v).replace(' ', 'T'))`, a form carrying no offset. A string
	 * written in UTC would come back short by the device offset and the monotonic guard would drop the point.
	 * @param {number} timeSec - whole seconds of UTC
	 * @returns {string}
	 */
	function toLocalDateTimeString(timeSec)
	{
		const date = new Date(timeSec * 1000);
		const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
		const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

		return `${day} ${time}`;
	}

	/**
	 * A point of the projected track in the shape the list model reads (nextSelfCheckIn): coordinates as
	 * numbers under other names, the time as a string, the type of the check-in as entityType. The id
	 * travels as it is - null while the point is queued - and written over the id an employee already
	 * carries it would take them out of the candidates of the initial focus.
	 *
	 * @param {{ id: ?number, lat: number, lon: number, time: number, address: string }} point
	 * @returns {{ id: ?number, latitude: number, longitude: number, dateCreate: string,
	 *   entityType: number, address: string }}
	 */
	function toSelfCheckInEntry(point)
	{
		return {
			id: point.id ?? null,
			latitude: point.lat,
			longitude: point.lon,
			dateCreate: toLocalDateTimeString(point.time),
			entityType: ENTITY_TYPE_AUTOMATIC,
			address: point.address || '',
		};
	}

	module.exports = {
		project,
		toSelfCheckInEntry,
		isNumericId,
		SHIFT_BOUND_UNKNOWN,
	};
});
