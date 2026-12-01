jn.define('stafftrack/check-in-v3/significant-events', (require, exports, module) => {
	const { DateHelper } = require('stafftrack/date-helper');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');

	// COINCIDE_METERS is catalogued as #6 in the TPL-02 map-thresholds registry
	// (layout/check-in-v3/tabs/shifts/content/src/map-thresholds.js), which lists its consumers. It stays
	// here on purpose: moving it into content would make significant-events import from content and
	// create a content <-> significant-events extension cycle.
	const COINCIDE_METERS = 60;

	// How long a silence has to run before the day reads differently for it. Two surfaces ask exactly this,
	// and they have to ask one question: the ribbon writes a label onto a silence of at least this length
	// (stafftrack/check-in-v3/timeline/src/gap-duration), and an endpoint refuses to fold the check-in beside
	// it into one row across such a silence (buildRoutePoints below). Answered apart, the two would put a
	// label on a row that no longer exists, or fold two labels onto a row that can only carry one.
	//
	// The single definition lives here, and the formatter reads it from this extension. The timeline bundle
	// already depends on significant-events, while a require the other way would close an extension cycle -
	// the same reason COINCIDE_METERS stays here rather than moving into the content registry that catalogues
	// it. gap-duration.test.js loads both modules for real and holds the threshold against what the formatter
	// actually speaks at, so a number moved on one side cannot quietly stay put on the other.
	const SIGNIFICANT_SILENCE_SEC = 1800;

	const EventType = Object.freeze({
		MANUAL: 'manual',
		AUTO: 'auto',
		MERGED: 'merged',
	});

	const RoutePointKind = Object.freeze({
		START: 'start',
		EVENT: 'event',
		END: 'end',
		LIVE: 'live',
	});

	// Whether the employee is still on the place the base point marks. Absent from a fresh state, where
	// there is no previous verdict to hold on to - see nextStayVerdict.
	const StayVerdict = Object.freeze({
		INSIDE: 'inside',
		OUTSIDE: 'outside',
	});

	// The live row is not a check-in and stands on no track point, so it carries an id of its own. The
	// map resolves the camera target by it, and it is what a tap on the "you are here" overlay asks for.
	const LIVE_ROUTE_POINT_ID = 'live-position';

	// How far past the tip of the track the employee has to be for the route to gain a row for where
	// they are now. Measured against the TRACK and not the last significant check-in: the distance to a
	// check-in grows through any walk, so the row would be up almost always.
	const LIVE_ROW_MIN_METERS = 20;

	// The band the live fix is judged against the base point by. Its floor is where the tracker starts its
	// own stillness radius (STAY_STILL_RADIUS_METERS of check-in-v3/auto-check-in/geo-state-machine), but
	// the factor and the absent ceiling are this surface's own and deliberately not the tracker's: a series
	// of runs on the virtual stand rejected the factor of 2 the tracker follows, and every ceiling tried
	// cut the threshold exactly where the declared error - and so the risk of a false exit - is largest.
	// Catalogued as #8 in the TPL-02 map-thresholds registry, which lists the consumers of the verdict.
	const SAME_PLACE_MIN_METERS = 25;
	const SAME_PLACE_ACCURACY_FACTOR = 3;

	// The floor of the way back. One step of fix delivery (WATCH_DISTANCE_FILTER_METERS of
	// check-in-v3/current-location): a band narrower than a single step is crossed by one fix and stops
	// being a band at all.
	const RETURN_MIN_METERS = 10;

	// Fixes running past the exit threshold before the verdict turns over. Hysteresis is not free - it
	// holds the verdict until the employee is back inside a narrower band, and so turns a short false
	// episode into a long one. Three confirmations are the price of it: with fewer, the pair measured
	// worse on the stand than the plain radius it replaces.
	const EXIT_CONFIRMATIONS = 3;

	// Whether a stretch was silent long enough for the ribbon to say so. The length is asked and the flag is
	// not: a day pruned by the retention rules brings the flag without the seconds, and nothing is drawn over
	// such a stretch - so there is nothing for two rows to compete over and no reason to hold them apart.
	const isSignificantSilence = (gapSec) => Number.isFinite(gapSec) && gapSec >= SIGNIFICANT_SILENCE_SEC;

	const hasCoords = (marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lon);

	// The two events of the work day - the moment it was started and the moment it was stopped - travel in
	// the common markers[] array and are named the way every other element of it is named (the server
	// builds them in WorktimeMarkerBuilder, contract presence.route.v1): one array must not speak two
	// dialects, and the zone of the day is read off the raw `time` + `dateCreate` pair of whichever element
	// carries one. Check-ins they are not: no row of the database stands behind them (`id` is null) and no
	// place either (`lat` / `lon` are null).
	//
	// The kind is spelled out here rather than added to the MarkerKind of check-in-v3/enums on purpose.
	// That enum is the taxonomy of the CHECK-IN markers - the one eventTypeFromKind maps onto the types of
	// a significant event - and an event of the work day is none of them; it never reaches that mapping at
	// all, because it is told apart before the markers are turned into events.
	const WORKTIME_KIND = 'worktime';

	const WorktimeSubKind = Object.freeze({
		DAY_START: 'day_start',
		DAY_END: 'day_end',
	});

	const isWorktimeMarker = (marker) => marker?.kind === WORKTIME_KIND;

	// One significant event per check-in with coordinates (manual/stay/merged; technical points are
	// filtered on the server, start/end come from the track, not the marker set).
	//
	// Being a check-in is asked outright instead of being left to the coordinates to answer by coincidence.
	// The two came to the same thing while everything in markers[] was a check-in, and the number this
	// returns is the number it always returned; but it feeds the counter beside the map button
	// ("Check-ins N", content/src/open-route-check-ins-count), and read off the coordinates alone that
	// counter would start counting the work day among the check-ins the day an event of it arrived with a
	// place on it.
	const countSignificantEvents = (markers) => (
		Array.isArray(markers)
			? markers.filter((marker) => !isWorktimeMarker(marker) && hasCoords(marker)).length
			: 0
	);

	const eventTypeFromKind = (kind) => {
		if (kind === MarkerKind.STAY)
		{
			return EventType.AUTO;
		}

		if (kind === MarkerKind.MERGED)
		{
			return EventType.MERGED;
		}

		return EventType.MANUAL;
	};

	/**
	 * The gap a row inherits from the stretch of track behind it. A stretch can hold several of them,
	 * and the row takes the longest: a sum would describe a silence that never happened. The pause comes
	 * along with the gap it covers - torn apart, they would read as "on a break" over a stranger's length.
	 *
	 * The presence of a gap is answered apart from its length. A day whose geo data has been pruned by
	 * retention arrives with the flag and without the seconds, and its rail stays dashed all the same.
	 *
	 * @param {Array<{ time: number, gapBefore?: boolean, gapBeforeSec?: number, pausedBeforeSec?: number }>} track
	 * @param {number} prevTime exclusive lower bound
	 * @param {number} curTime inclusive upper bound
	 * @returns {{ hasGap: boolean, gapSec: number, pausedSec: number }}
	 */
	const longestGapIn = (track, prevTime, curTime) => {
		let hasGap = false;
		let gapSec = 0;
		let pausedSec = 0;

		for (const point of track)
		{
			if (point.gapBefore === true && point.time > prevTime && point.time <= curTime)
			{
				hasGap = true;

				const sec = Number.isFinite(point.gapBeforeSec) ? point.gapBeforeSec : 0;
				if (sec > gapSec)
				{
					gapSec = sec;
					pausedSec = Number.isFinite(point.pausedBeforeSec) ? point.pausedBeforeSec : 0;
				}
			}
		}

		return { hasGap, gapSec, pausedSec };
	};

	// The silence a row already stands for, read off that row (or off the event a row is built from) in
	// the shape longerGap compares.
	const gapOf = (row) => ({
		gapBefore: row.gapBefore === true,
		gapBeforeSec: Number.isFinite(row.gapBeforeSec) ? row.gapBeforeSec : 0,
		pausedBeforeSec: Number.isFinite(row.pausedBeforeSec) ? row.pausedBeforeSec : 0,
	});

	/**
	 * The longer of two silences one row stands for. Where the ribbon ends, a single row answers for two
	 * stretches at once: the merged END for the track behind the event it folded in as well as for the
	 * track past that event, and the live row for the track past the last event as well as for the wait
	 * since the track went quiet. Neither pair is summed, for the reason several gaps of one stretch are
	 * not - a sum describes a silence that never happened. The longer one is named, and the pause travels
	 * with the very gap it covers rather than over a stranger's length.
	 *
	 * Only on the live row does the comparison still decide a label. The merged END is asked about the stretch
	 * past the check-in it folded in before it is built at all - a stretch long enough to be named refuses the
	 * fold - so what the comparison settles there is the flag and lengths the ribbon draws nothing for.
	 *
	 * The flag rides apart from the length, exactly as it does within a stretch: a day pruned by retention
	 * arrives with the flag and without the seconds, so a rail dashed by either of the two stays dashed
	 * however the lengths compare.
	 *
	 * @param {{ gapBefore?: boolean, gapBeforeSec: number, pausedBeforeSec: number }} a
	 * @param {{ gapBefore?: boolean, gapBeforeSec: number, pausedBeforeSec: number }} b
	 * @returns {{ gapBefore: boolean, gapBeforeSec: number, pausedBeforeSec: number }}
	 */
	const longerGap = (a, b) => {
		const longer = b.gapBeforeSec > a.gapBeforeSec ? b : a;

		return {
			gapBefore: a.gapBefore === true || b.gapBefore === true,
			gapBeforeSec: longer.gapBeforeSec,
			pausedBeforeSec: longer.pausedBeforeSec,
		};
	};

	/**
	 * The stretch of track lying past the last significant event, as the row closing the route inherits it.
	 * Nothing else measures that stretch: markersToEvents walks the markers and closes its last interval at
	 * the last of them, so a silence past it would belong to no row at all and the rail would run solid
	 * over it. The row that closes the route takes it the way any row takes the stretch behind it - the
	 * longest gap in it, with the pause covering that very gap. A day with no markers is one such stretch,
	 * the whole track, and its silence lands there rather than being drawn as an unbroken run.
	 *
	 * Which row that is depends on how the route ends, and it is always exactly one of them (buildRoutePoints
	 * hands the stretch to it): the synthetic END, the merged END standing on the tip of the track, or - when
	 * the terminal gives way to the row for where the employee is now - the live row.
	 *
	 * The length only: the two edges of the day are a different silence, written by withDayEdges into
	 * fields of their own.
	 *
	 * @param {Array<Object>} track
	 * @param {?{ time: ?number }} lastEvent the last significant event, absent on a day with no markers
	 * @param {?number} endTime time of the track point the END stands on
	 * @returns {{ gapBefore: boolean, gapBeforeSec: number, pausedBeforeSec: number }}
	 */
	const gapBehindEnd = (track, lastEvent, endTime) => {
		const from = Number.isFinite(lastEvent?.time) ? lastEvent.time : -Infinity;
		const gap = longestGapIn(track, from, Number.isFinite(endTime) ? endTime : Infinity);

		return { gapBefore: gap.hasGap, gapBeforeSec: gap.gapSec, pausedBeforeSec: gap.pausedSec };
	};

	/**
	 * How much of that stretch the row for where the employee is now stands for. The row drawn at the tip of
	 * the track is the one the stretch belongs to: a terminal that folded a real stop in is still drawn
	 * there and carries it itself, and the live row then answers for the wait past the tip alone. Only where
	 * the bare tip gives way to the live row does that row take the stretch as well - with no terminal left,
	 * the silence would otherwise belong to no row at all, and named on both it would be read as two.
	 *
	 * @param {{ gapBefore: boolean, gapBeforeSec: number, pausedBeforeSec: number }} gapPastLastEvent
	 * @param {boolean} endStandsOnTrackTip whether a terminal row was drawn at the tip
	 * @returns {?{ gapBefore: boolean, gapBeforeSec: number, pausedBeforeSec: number }}
	 */
	const gapBehindLiveRow = (gapPastLastEvent, endStandsOnTrackTip) => (
		endStandsOnTrackTip ? null : gapPastLastEvent
	);

	// The zone the whole day is printed in - every row of the timeline, not only the synthetic ones. A
	// track point and a live fix carry no zone of their own (only UTC seconds), so the day borrows one
	// from its records: the first marker with a readable pair names it. Absent (a day of technical points
	// alone), the rows stay in the zone of the device, which is what they showed before this anchor
	// existed.
	const dayZoneOffset = (markers) => {
		for (const marker of (Array.isArray(markers) ? markers : []))
		{
			const offset = DateHelper.zoneOffsetOfCheckIn(marker);
			if (offset !== null)
			{
				return offset;
			}
		}

		return null;
	};

	// Every row of the day reads by the anchor of the day, this one included - not by the zone of its own
	// record. An employee who changed zone mid-day would otherwise put two clocks back into one timeline,
	// which is the very defect the anchor exists against. Without an anchor - or without a numeric time to
	// shift - the row takes the shifted string the server sent, exactly as it did before.
	const eventTimeLabel = (marker, dayZoneOffsetSec) => {
		if (dayZoneOffsetSec === null || !Number.isFinite(marker.time))
		{
			return DateHelper.formatTime(DateHelper.parseCheckInDate(marker.dateCreate));
		}

		return DateHelper.formatTimeInZone(marker.time, dayZoneOffsetSec);
	};

	const markersToEvents = (markers, track, dayZoneOffsetSec) => {
		const ordered = markers.filter(hasCoords).slice().sort((a, b) => a.time - b.time);
		const events = [];
		let prevTime = -Infinity;

		for (const marker of ordered)
		{
			const type = eventTypeFromKind(marker.kind);
			const isNumbered = type === EventType.MANUAL || type === EventType.MERGED;
			const gap = longestGapIn(track, prevTime, marker.time);

			events.push({
				id: marker.id,
				// The ordinal is assigned later, in buildRoutePoints, once the endpoint-merge decision is
				// known: a manual/merged event folded into START/END must not burn a number, so the
				// remaining pins run 1..k without a hole.
				num: null,
				type,
				lat: marker.lat,
				lng: marker.lon,
				time: Number.isFinite(marker.time) ? marker.time : null,
				timeLabel: eventTimeLabel(marker, dayZoneOffsetSec),
				durationSec: Number.isFinite(marker.duration) ? marker.duration : 0,
				// How much of that duration the day has records for. Absent from a server that does not
				// count it yet, and null is that absence: it is not the same as nothing being observed.
				observedDurationSec: Number.isFinite(marker.observedDuration) ? marker.observedDuration : null,
				address: marker.address || '',
				note: isNumbered ? (marker.description || '') : '',
				files: Array.isArray(marker.files) ? marker.files : null,
				gapBefore: gap.hasGap,
				gapBeforeSec: gap.gapSec,
				pausedBeforeSec: gap.pausedSec,
			});

			prevTime = marker.time;
		}

		return events;
	};

	const routeDistanceMeters = (track = []) => {
		let total = 0;
		for (let i = 1; i < track.length; i++)
		{
			total += distanceMeters([track[i - 1].lat, track[i - 1].lon], [track[i].lat, track[i].lon]);
		}

		return total;
	};

	// The length of a track up to each of its vertices, and the shares already found on it by place. Kept by the
	// track array itself: the day's track is replaced by a new array when it changes and is never mutated, and the
	// timeline asks for the shares of its rows on every redraw - each ask would walk the whole day again.
	const pathLengthsByTrack = new WeakMap();

	const pathLengthsOf = (track) => {
		let lengths = pathLengthsByTrack.get(track);
		if (!lengths)
		{
			const cumulative = [0];
			// The track comes in the order of time - the order its line is drawn and painted in - and that order is
			// what lets a moment be found on it by halving. A vertex with no time, or with one earlier than the
			// vertex before it, takes the order away.
			let isOrderedByTime = Number.isFinite(track[0].time);
			for (let i = 1; i < track.length; i++)
			{
				cumulative.push(
					cumulative[i - 1] + distanceMeters([track[i - 1].lat, track[i - 1].lon], [track[i].lat, track[i].lon]),
				);
				isOrderedByTime = isOrderedByTime && Number.isFinite(track[i].time) && track[i].time >= track[i - 1].time;
			}

			lengths = { cumulative, total: cumulative[cumulative.length - 1], isOrderedByTime, shares: new Map() };
			pathLengthsByTrack.set(track, lengths);
		}

		return lengths;
	};

	// The length a track had covered by a moment: all of it up to the vertex the moment stands at, and on along
	// the leg out of that vertex by the part of the leg's time already gone. The leg is drawn as one straight
	// line between two fixes, and nothing says how the way along it was spread over its time, so it is spread
	// evenly. Found by halving, so a row costs the logarithm of the day rather than a walk over it. At the first
	// vertex and before it nothing is covered yet; at the last one and past it, all of it is.
	//
	// A moment can be stamped on several vertices at once - a burst the receiver wrote inside one second, whose
	// fixes stand far apart after a cold start - and the moment stands at the FIRST of them: a day opening on
	// such a burst has covered nothing at all, the way every day starts at nothing, and the stretch the track
	// says took no time is covered as that one second passes. The leg out of a burst is measured from its LAST
	// vertex instead, the only one of them with time left to spread a way over.
	const lengthCoveredBy = (track, cumulative, time) => {
		const last = track.length - 1;
		if (time <= track[0].time)
		{
			return 0;
		}

		if (time >= track[last].time)
		{
			return cumulative[last];
		}

		// The first vertex standing at the moment or past it. One exists, the tip standing past it, and it is
		// never the first vertex of the track, which stands before it - so the leg below is always a real leg.
		let low = 0;
		let high = last;
		while (low < high)
		{
			const middle = Math.floor((low + high) / 2);
			if (track[middle].time >= time)
			{
				high = middle;
			}
			else
			{
				low = middle + 1;
			}
		}

		if (track[low].time === time)
		{
			return cumulative[low];
		}

		const legTimeGone = (time - track[low - 1].time) / (track[low].time - track[low - 1].time);

		return cumulative[low - 1] + ((cumulative[low] - cumulative[low - 1]) * legTimeGone);
	};

	/**
	 * How far along the day's path a row stands: the length of the track covered by the moment of the row, as a
	 * share of the whole length - 0 where the track starts and 1 where it ends. The one reading of "the share of
	 * the way covered" the day gradient is painted by on both surfaces: the map tints the points standing on its
	 * line with it (route-assets) and the timeline paints its rail with it (timeline-view-model), so a check-in
	 * wears one colour in the list and on the map.
	 *
	 * By the moment and not by the place. A day comes back to where it has been - out of the office in the
	 * morning, back into it at night - and a place is then two moments of the day at once: read off the vertex
	 * nearest to it, the evening check-in took the share of the morning, and the rail went back to the colour of
	 * the start halfway through the day. Time runs in the order the line is drawn and painted in, and it only ever
	 * runs forward.
	 *
	 * One rule for the whole day, and the track is what chooses it. Where the track is in the order of time the
	 * day is read by moments end to end, and a row bringing no moment of its own is left without a share: found
	 * for that one row by its place alone, the share would stand among the others out of the day's order -
	 * backwards on a day that comes back to where it has been. Both surfaces paint a row with no share in the
	 * route's own colour, so such a row leaves the gradient instead of breaking its order. The place is the rule
	 * of a day whose track has no order of time to read - the vertex nearest to it, which for a row of the track
	 * is the row itself.
	 *
	 * Null where there is no length to take a share of - a track of fewer than two vertices, or of vertices all
	 * standing on one spot - and null where no place was handed in to take it for.
	 *
	 * @param {Array<{ lat: number, lon: number, time?: number }>} track in the order of time
	 * @param {[number, number]} coords as [lat, lng]
	 * @param {?number} [time] unix seconds of the row
	 * @returns {?number}
	 */
	const pathShareAt = (track, coords, time = null) => {
		if (!Array.isArray(track) || track.length < 2 || !Array.isArray(coords))
		{
			return null;
		}

		const lengths = pathLengthsOf(track);
		if (!Number.isFinite(lengths.total) || lengths.total <= 0)
		{
			return null;
		}

		if (lengths.isOrderedByTime)
		{
			return Number.isFinite(time)
				? lengthCoveredBy(track, lengths.cumulative, time) / lengths.total
				: null;
		}

		const key = `${coords[0]},${coords[1]}`;
		if (!lengths.shares.has(key))
		{
			let nearest = 0;
			let nearestMeters = Number.POSITIVE_INFINITY;
			for (const [index, point] of track.entries())
			{
				const meters = distanceMeters(coords, [point.lat, point.lon]);
				if (meters < nearestMeters)
				{
					nearestMeters = meters;
					nearest = index;
				}
			}

			lengths.shares.set(key, lengths.cumulative[nearest] / lengths.total);
		}

		return lengths.shares.get(key);
	};

	// Purely geometric on purpose. An endpoint now carries the address of its own track point, which
	// arrives later by pull; letting it decide the merge would rebuild the row set the moment the patch
	// lands (an endpoint 200m away but sharing a street-level address would suddenly fold into the event).
	const coincident = (endpoint, event) => {
		if (!endpoint || !event)
		{
			return false;
		}

		return distanceMeters([endpoint.lat, endpoint.lng], [event.lat, event.lng]) <= COINCIDE_METERS;
	};

	/**
	 * Whether an end of the route folds the check-in standing beside it into one row.
	 *
	 * Standing on the same place was once the whole question, and the answer put a morning of silence and the
	 * check-in that ended it onto a single row - which can name a single silence. At the head that silence was
	 * then overwritten outright: the edge of the day is written into the first row by assignment
	 * (withDayEdges), so a fold made the check-in that row and two minutes of morning took the place of three
	 * hours of quiet. The stretch between the two is therefore the second half of the question. Held apart,
	 * each row names the silence that is its own, and the check-in keeps its ordinal rather than burning it.
	 *
	 * Below the threshold the ribbon draws nothing over that stretch, so there is nothing for two rows to
	 * carry and the fold stands exactly as it always has.
	 *
	 * @param {?{ lat: number, lng: number }} endpoint absent where the day has no track
	 * @param {?{ lat: number, lng: number }} event absent where the day has no significant events
	 * @param {?number} betweenSec the longest silence lying between the two
	 * @returns {boolean}
	 */
	const foldsIntoEndpoint = (endpoint, event, betweenSec) => (
		coincident(endpoint, event) && !isSignificantSilence(betweenSec)
	);

	const endpointFromTrack = (point, role, dayZoneOffsetSec) => ({
		// Role-based endpoint id (`track-start` / `track-end`), stable regardless of how many points a
		// given track snapshot carries. The live map and the timeline are rebuilt from independently
		// sampled snapshots; an index-based id (`track-N`) drifted between them, so a tap on the END could
		// not resolve its coordinate. The role is fixed, so the lookup stays consistent across surfaces.
		id: `track-${role}`,
		// The technical check-in the endpoint stands on: the address queue and the address pull patch are
		// both keyed by it, so it is what makes an endpoint show a real address instead of a static label.
		checkInId: Number.isFinite(point.id) && point.id > 0 ? point.id : null,
		lat: point.lat,
		lng: point.lon,
		address: typeof point.address === 'string' ? point.address : '',
		time: Number.isFinite(point.time) ? point.time : null,
		timeLabel: DateHelper.formatTimeInZone(point.time, dayZoneOffsetSec),
	});

	/**
	 * An event of the work day as an end of the route. Started reads as the head of the day and stopped as
	 * its end, which is what the two are: the day is the only thing such a row stands for.
	 *
	 * It stands on no place and on no record. The id is therefore its own - a string no check-in can ever
	 * be quoted as - so that everything keyed by check-ins passes it by: the address pull has nothing to
	 * deliver here (the row reads as "no address", the existing reading of a row nothing will ever name),
	 * and the map resolves no coordinate by it.
	 *
	 * @param {{ subKind: string, time: number, dateCreate: string }} marker
	 * @param {?number} dayZoneOffsetSec the single clock every row of this day is printed by
	 * @returns {{ id: string, checkInId: null, lat: null, lng: null, address: null, time: ?number, timeLabel: string }}
	 */
	const endpointFromWorktimeMarker = (marker, dayZoneOffsetSec) => ({
		id: `worktime-${marker.subKind}`,
		checkInId: null,
		lat: null,
		lng: null,
		address: null,
		time: Number.isFinite(marker.time) ? marker.time : null,
		// The same label an event of the day gets, fallback and all: with no anchor to the zone the label
		// falls back to the string the server shifted, exactly as a check-in's does.
		timeLabel: eventTimeLabel(marker, dayZoneOffsetSec),
	});

	// An endpoint stands on a real (technical) check-in, so its own address is delivered by the same pull
	// patch as any event's and the row must hold the skeleton while it travels. The wait is bounded by the
	// caller: once addressWaitExpired is reported, the static endpoint label takes over.
	const awaitsOwnAddress = (endpoint, addressWaitExpired) => (
		endpoint.checkInId !== null && endpoint.address === '' && !addressWaitExpired
	);

	/**
	 * Whether the employee has walked far enough past the tip of the drawn track to need a row of their
	 * own. Only the geometry is answered here: the timeline keeps a row it has already shown for the
	 * rest of the session, and asking again would take it away the moment the employee walked back.
	 *
	 * @param {?{ lat: number, lon: number }} livePosition
	 * @param {Array<{ lat: number, lon: number }>} track
	 * @returns {boolean}
	 */
	const isLivePositionApart = (livePosition, track = []) => {
		const points = Array.isArray(track) ? track : [];
		const tip = points[points.length - 1];
		if (!livePosition || !tip)
		{
			return false;
		}

		return distanceMeters([tip.lat, tip.lon], [livePosition.lat, livePosition.lon]) > LIVE_ROW_MIN_METERS;
	};

	// No verdict stands yet, so there is nothing a drift could carry away and one fix decides on its own.
	const openingVerdict = (distance, exitThreshold, accuracyMeters) => {
		const isOutside = distance > exitThreshold;

		return {
			verdict: isOutside ? StayVerdict.OUTSIDE : StayVerdict.INSIDE,
			confirmations: 0,
			exitAccuracyMeters: isOutside ? accuracyMeters : null,
		};
	};

	// A departure is called on the third fix running, and a single fix back on the stop says the ones
	// before it were the drift they looked like.
	const verdictFromInside = (confirmations, distance, exitThreshold, accuracyMeters) => {
		if (distance <= exitThreshold)
		{
			return { verdict: StayVerdict.INSIDE, confirmations: 0, exitAccuracyMeters: null };
		}

		const confirmed = confirmations + 1;

		return confirmed < EXIT_CONFIRMATIONS
			? { verdict: StayVerdict.INSIDE, confirmations: confirmed, exitAccuracyMeters: null }
			: { verdict: StayVerdict.OUTSIDE, confirmations: 0, exitAccuracyMeters: accuracyMeters };
	};

	// The way back is measured by the error remembered at the exit and not by the one this fix declares.
	// Read off the fix being judged, the near edge would move with every reading of the receiver, and a
	// motionless employee would cross it back and forth without a metre of movement. The memory is read
	// under the ceiling of the precise exit floor: the fix that confirmed the departure may itself have
	// declared a coarse error (the holder lets those move the verdict toward the exit alone), and a way
	// back opened to that error whole would run wider than the way out of a precise fix - a return
	// called at a distance no precise fix could have left from. Hysteresis narrows the way back against
	// the way out; it never turns the two around.
	const verdictFromOutside = (distance, exitAccuracyMeters) => (
		distance <= Math.max(RETURN_MIN_METERS, Math.min(exitAccuracyMeters ?? 0, SAME_PLACE_MIN_METERS))
			? { verdict: StayVerdict.INSIDE, confirmations: 0, exitAccuracyMeters: null }
			: { verdict: StayVerdict.OUTSIDE, confirmations: 0, exitAccuracyMeters }
	);

	/**
	 * Whether the employee still stands on the place `basePoint` marks - the stop the tracker holds them
	 * at - carried from one fix to the next. Asked of a terminal the tracker writes nothing more about, so
	 * the way between the base and the fix is the drift of the receiver: a surface drawing it draws a
	 * movement that never happened, and one calling every drift a departure loses the stop instead.
	 *
	 * Pure, like the rest of this module: a state goes in and a new one comes out, and the map orchestrator
	 * is what holds it between fixes. It resets that state two different ways, and the two are not the same
	 * event. A change of measuring base gives `{ verdict: INSIDE, confirmations: 0, exitAccuracyMeters:
	 * null }`, because a new base is a stop the tracker has just confirmed the employee standing on. The
	 * end of the live session gives a verdict of `null` - the one state where a single fix decides alone,
	 * with nothing to confirm, because there is no standing verdict for a drift to carry away.
	 *
	 * Only accepted fixes reach here: one lost to the anti-jitter never counts as a confirmation, and the
	 * holder lets a fix declaring a coarse error move the verdict toward the exit alone - whatever else
	 * such a fix produces here is dropped by the caller rather than applied.
	 *
	 * @param {?{ verdict: ?string, confirmations: number, exitAccuracyMeters: ?number }} state
	 * @param {?{ lat: number, lon: number, accuracyMeters?: ?number }} livePosition
	 * @param {?{ lat: number, lng: number }} basePoint
	 * @returns {{ verdict: ?('inside'|'outside'), confirmations: number, exitAccuracyMeters: ?number }}
	 */
	const nextStayVerdict = (state, livePosition, basePoint) => {
		const { verdict = null, confirmations = 0, exitAccuracyMeters = null } = state ?? {};

		if (!livePosition || !basePoint)
		{
			return { verdict, confirmations, exitAccuracyMeters };
		}

		// A receiver saying nothing about its error says nothing that could widen the threshold either, so
		// it reads as zero and the floor alone decides.
		const accuracyMeters = Number.isFinite(livePosition.accuracyMeters) ? livePosition.accuracyMeters : null;
		const exitThreshold = Math.max(SAME_PLACE_MIN_METERS, SAME_PLACE_ACCURACY_FACTOR * (accuracyMeters ?? 0));
		const distance = distanceMeters([basePoint.lat, basePoint.lng], [livePosition.lat, livePosition.lon]);

		if (verdict === null)
		{
			return openingVerdict(distance, exitThreshold, accuracyMeters);
		}

		if (verdict === StayVerdict.INSIDE)
		{
			return verdictFromInside(confirmations, distance, exitThreshold, accuracyMeters);
		}

		return verdictFromOutside(distance, exitAccuracyMeters);
	};

	const eventToRoutePoint = (event) => ({
		kind: RoutePointKind.EVENT,
		id: event.id,
		num: event.num,
		isNumbered: event.type === EventType.MANUAL || event.type === EventType.MERGED,
		isAutoStay: event.type === EventType.AUTO,
		lat: event.lat,
		lng: event.lng,
		time: Number.isFinite(event.time) ? event.time : null,
		timeLabel: event.timeLabel || '',
		durationSec: Number.isFinite(event.durationSec) ? event.durationSec : 0,
		observedDurationSec: Number.isFinite(event.observedDurationSec) ? event.observedDurationSec : null,
		address: event.address || '',
		note: event.note || '',
		files: Array.isArray(event.files) ? event.files : null,
		gapBefore: event.gapBefore === true,
		gapBeforeSec: Number.isFinite(event.gapBeforeSec) ? event.gapBeforeSec : 0,
		pausedBeforeSec: Number.isFinite(event.pausedBeforeSec) ? event.pausedBeforeSec : 0,
	});

	const endpointToRoutePoint = (kind, endpoint, extra = {}) => ({
		kind,
		id: endpoint.id,
		// Kept apart from `id`, which stays role-based (`track-start` / `track-end`) because the map looks
		// the endpoint up by it.
		checkInId: endpoint.checkInId ?? null,
		num: null,
		isNumbered: false,
		isAutoStay: false,
		lat: endpoint.lat,
		lng: endpoint.lng,
		time: Number.isFinite(endpoint.time) ? endpoint.time : null,
		timeLabel: endpoint.timeLabel || '',
		durationSec: 0,
		observedDurationSec: null,
		address: endpoint.address || '',
		note: '',
		files: null,
		// A bare endpoint knows nothing of the silence around it: the START has no stretch of track behind
		// it at all, and the stretch behind the END - and the bounds of the work day at either edge - are
		// known to the caller alone. It hands what it knows in through `extra` (gapBehindEnd for the END,
		// withDayEdges for the edges), and where it hands nothing the endpoint carries a gap of no length.
		gapBefore: false,
		gapBeforeSec: 0,
		pausedBeforeSec: 0,
		// Endpoint built from a bare track point rather than from a significant event. Its address line
		// falls back to the static ENDPOINT label only when nothing is going to deliver an address of its
		// own any more (awaitingAddress is off), so the skeleton never spins forever.
		isSynthetic: true,
		awaitingAddress: false,
		...extra,
	});

	// Where the employee is right now, as a row of its own. It stands on no check-in, so the address pull
	// has no key for it: the name of the place is handed in from outside, and until there is one the row
	// reads its static label rather than a skeleton nothing would replace.
	//
	// The silence above it is handed in as well (gapBehind), and only where the row is the one closing the
	// route: with the terminal gone, the stretch of track past the last event has no other row to belong to.
	const livePositionToRoutePoint = (livePosition, address, gapBehind = null, dayZoneOffsetSec = null) => {
		const time = Number.isFinite(livePosition.time) ? livePosition.time : null;

		return {
			kind: RoutePointKind.LIVE,
			id: LIVE_ROUTE_POINT_ID,
			checkInId: null,
			num: null,
			isNumbered: false,
			isAutoStay: false,
			lat: livePosition.lat,
			lng: livePosition.lon,
			time,
			timeLabel: DateHelper.formatTimeInZone(time, dayZoneOffsetSec),
			durationSec: 0,
			observedDurationSec: null,
			address: address || '',
			note: '',
			files: null,
			gapBefore: false,
			gapBeforeSec: 0,
			pausedBeforeSec: 0,
			...gapBehind,
			isSynthetic: true,
			awaitingAddress: false,
		};
	};

	const mergedEndpointToRoutePoint = (kind, event, extra = {}) => ({
		...eventToRoutePoint(event),
		kind,
		num: null,
		isNumbered: false,
		isAutoStay: false,
		// Real check-in folded into START/END: its address is still delivered by the pull patch, so an
		// empty address must show the loading skeleton, not the static endpoint label.
		isSynthetic: false,
		...extra,
	});

	/**
	 * The day drawn out of its own two events, for a day that has nothing else to draw it from.
	 *
	 * The rows come out in the order of the clock, the started one as the head of the route and the stopped
	 * one as its end, so the ribbon reads top to bottom the way it reads any other day. Between them lies
	 * the whole of the day with not one record in it: the rail is dashed over that stretch and the length
	 * is written onto the row below it, which is how a silence has always been shown (AC-027) - no sign of
	 * its own is introduced for a day that simply has no geodata. A break is not named: a day with no track
	 * is served with no intervals of one, and a zero here is an absence of knowledge, not an absence of a
	 * break.
	 *
	 * Two conditions decide whether the day gets them at all, and both are answered here rather than at the
	 * call, so that the route builder reads as the one list of rows it is.
	 *
	 * The route must have drawn nothing of its own. A day that has rows already says when it began and when
	 * it ended, through the head and the tail withDayEdges writes onto those very rows, and a second pair of
	 * rows beside them would say it twice - so every day that renders today renders unchanged.
	 *
	 * And the caller must have asked for the bounds of the day. These rows carry no coordinate, and the map
	 * builds its markers out of these very points (content/src/route-assets): handed them, it would put a
	 * marker of the work day on no place at all (AC-029). The ribbon is the one caller that asks for the
	 * edges of the day, and it is the one caller these rows are for.
	 *
	 * The head withDayEdges writes is the stretch between the start of the day and the first point, so on
	 * such a day it is nothing by construction - the first row IS that start - and the answer of a day with
	 * no track states it as nothing (CheckInProvider::buildDayTiming).
	 *
	 * @param {Array<{ subKind: string, time: number, dateCreate: string }>} worktimeMarkers
	 * @param {Array<Object>} routePoints the rows the route drew for itself
	 * @param {{ dayEdges: ?Object, zoneOffsetSec: ?number, isDayClosed: boolean }} day
	 * @returns {Array<Object>}
	 */
	const worktimeRoutePoints = (worktimeMarkers, routePoints, { dayEdges, zoneOffsetSec, isDayClosed }) => {
		if (routePoints.length > 0 || !dayEdges)
		{
			return [];
		}

		const ordered = worktimeMarkers
			.filter((marker) => Number.isFinite(marker.time))
			.sort((a, b) => a.time - b.time);
		let previousTime = null;

		return ordered.map((marker) => {
			const kind = marker.subKind === WorktimeSubKind.DAY_END ? RoutePointKind.END : RoutePointKind.START;
			const silenceBefore = previousTime === null
				? {}
				: { gapBefore: true, gapBeforeSec: marker.time - previousTime, pausedBeforeSec: 0 };

			previousTime = marker.time;

			// The end of the day carries whether the day is over, and that alone: the chequered finish of the
			// ribbon is drawn by it. The employee fields the ends of a route usually carry (avatar, name) are
			// left off - they belong to the marker standing on a last POSITION, and this row stands on none.
			return endpointToRoutePoint(kind, endpointFromWorktimeMarker(marker, zoneOffsetSec), {
				...silenceBefore,
				...(kind === RoutePointKind.END ? { isDayClosed } : {}),
			});
		});
	};

	/**
	 * The moment the tail of the day is measured from: the tip of the track, or - on a day drawn from the
	 * events of the work day alone - the last of those events. Without the second, a day still running would
	 * show the hour it started at and nothing of the wait since (AC-030); a day that is over measures a tail
	 * of no length and gains nothing, its last event being the closing itself.
	 *
	 * @param {?{ time: ?number }} trackEnd the end of the route as the track gave it
	 * @param {Array<{ time: ?number }>} worktimePoints
	 * @returns {?number}
	 */
	const tailAnchorTime = (trackEnd, worktimePoints) => (
		trackEnd?.time ?? worktimePoints[worktimePoints.length - 1]?.time ?? null
	);

	// The clock the pair of readings is taken off. Monotonic where the runtime has one: the wall clock is
	// adjustable, and a correction between the two readings would land whole in the difference - forward
	// as a silence that never ran, backwards as a label frozen until the clock catches itself up. The wall
	// clock stays the fallback of a runtime with no monotonic source, with the floor below as the guard.
	const monotonicNowMs = () => (
		typeof performance !== 'undefined' && typeof performance.now === 'function'
			? performance.now()
			: Date.now()
	);

	// The clock the live silence is measured by: the moment the answer was built, carried forward by the
	// seconds the device has counted since it arrived. Only the difference between two readings of one clock
	// is taken - the absolute time of the device may be off by hours, and a silence measured against it would
	// be off by the same. A clock moved backwards yields nothing rather than a silence that runs backwards.
	const elapsedSinceResponse = (deviceNowAtResponse) => (
		Number.isFinite(deviceNowAtResponse)
			? Math.max(0, Math.floor((monotonicNowMs() - deviceNowAtResponse) / 1000))
			: 0
	);

	/**
	 * The silence at the two edges of the day, written onto the rows standing next to it.
	 *
	 * The head arrives ready from the answer: the first point of a track carries no gap of its own by
	 * construction, and the intervals of a break are never sent, so the server measures that stretch and the
	 * break covering it for us. The tail is measured here instead, because it keeps growing - up to the
	 * moment of now on the day being lived through, up to the closing of the day once it is over.
	 *
	 * Only that day grows towards now. A day already past is over whatever the server said about its
	 * closing - work time not tracked on the portal leaves such a day open for good - and a tail measured
	 * to now would count every night since as silence of that day.
	 *
	 * The tail lands on the live row as the silence BEFORE it when there is one: that row says where the
	 * employee is now, and the silence stands between the end of the track and there. With no live row it
	 * becomes the tail of the ribbon, the silence AFTER the last row. Only the last row can ever carry one,
	 * so those two fields are written where they are due and are absent everywhere else.
	 *
	 * A live row closing the route already stands for the stretch of track past the last event, and the tail
	 * meets that stretch on the one row. This is the only place the two meet, so the longer of them is
	 * settled here (longerGap) instead of one being written over the other - and the live clock growing the
	 * tail is what makes it overtake a longer stretch in time, rather than replacing it on the first tick.
	 *
	 * Each edge stands on the bound it is measured against and on nothing else. A day stating no start of its
	 * own - one opened last night and closed this morning is found by its closing alone - carries no head,
	 * while its tail is measured to that closing like the tail of any other day that is over.
	 *
	 * @param {Array<Object>} points route points, already framed with isFirst/isLast
	 * @param {?{
	 *     serverNow?: ?number,
	 *     deviceNowAtResponse?: ?number,
	 *     dayStartTimestamp?: ?number,
	 *     dayCloseTimestamp?: ?number,
	 *     headGapSec?: number,
	 *     headPausedSec?: number,
	 *     tailPausedSec?: number,
	 *     tailPauseOpen?: boolean,
	 *     durationsSuppressed?: boolean,
	 * }} dayEdges bounds and edge lengths as the answer of the day gave them; deviceNowAtResponse is a
	 *   reading of the device clock in milliseconds (Date.now()) taken when that answer arrived, and
	 *   durationsSuppressed says the day is served without any lengths at all
	 * @param {{ isDayClosed: boolean, isToday: boolean, trackEndTime: ?number }} day
	 * @returns {Array<Object>}
	 */
	const withDayEdges = (points, dayEdges, { isDayClosed, isToday, trackEndTime }) => {
		const {
			serverNow = null,
			deviceNowAtResponse = null,
			isDayLive = null,
			dayStartTimestamp = null,
			dayCloseTimestamp = null,
			headGapSec = 0,
			headPausedSec = 0,
			tailPausedSec = 0,
			tailPauseOpen = false,
			durationsSuppressed = false,
		} = dayEdges ?? {};
		const hasDayStart = Number.isFinite(dayStartTimestamp) && dayStartTimestamp > 0;

		// An answer that says nothing about the day at all is an older portal, and its ribbon keeps the shape
		// it has always had. A day served with its durations taken away - geodata past the retention rules -
		// keeps it too: the tail is worked out on this side, and the times of such a day are enough to work
		// out a silence the answer has deliberately withheld.
		if (points.length === 0 || !dayEdges || durationsSuppressed === true)
		{
			return points;
		}

		const edged = [...points];

		// The head is the stretch between the start of the work day and the first point, so a day with no
		// start stated has no head to write - which says nothing about the tail below.
		if (hasDayStart && headGapSec > 0)
		{
			edged[0] = { ...edged[0], gapBeforeSec: headGapSec, pausedBeforeSec: headPausedSec };
		}

		const elapsed = elapsedSinceResponse(deviceNowAtResponse);
		const nowSec = Number.isFinite(serverNow) ? serverNow + elapsed : null;
		// A day still open grows towards now only while it is the day being lived through - and lived
		// through by the EMPLOYEE: the server says so off the very window the bounds came from (isDayLive),
		// because the reader's calendar cannot - hours apart, it would grow the tail of a day the employee
		// has already left. Only an explicit no holds the tail back: an older portal says nothing, and its
		// ribbon reads as it always has. A day already past has stopped where it stopped, and the ribbon
		// leaves its tail unwritten rather than running it to now.
		const live = isToday === true && isDayLive !== false;
		const tailTo = isDayClosed ? dayCloseTimestamp : (live ? nowSec : null);
		const tailSec = Number.isFinite(tailTo) && Number.isFinite(trackEndTime) ? tailTo - trackEndTime : 0;

		if (tailSec <= 0)
		{
			return edged;
		}

		// An open break grows along with the tail it covers; a closed one has been measured whole already.
		const pausedSec = tailPauseOpen === true && !isDayClosed ? tailPausedSec + elapsed : tailPausedSec;
		const lastIndex = edged.length - 1;
		const last = edged[lastIndex];

		edged[lastIndex] = last.kind === RoutePointKind.LIVE
			// The tail of the day is a silence of the clock and not a gap the track reports, so it brings no
			// flag of its own: it dashes the rail through the label it earns, the way it always has.
			? { ...last, ...longerGap(gapOf(last), { gapBeforeSec: tailSec, pausedBeforeSec: pausedSec }) }
			: { ...last, gapAfterSec: tailSec, pausedAfterSec: pausedSec };

		return edged;
	};

	const buildRoutePoints = (markers = [], track = [], options = {}) => {
		const {
			avatarUrl = null,
			name = '',
			employeeId = null,
			isDayClosed = false,
			// Whether the day drawn is the one being lived through. Only the live tail reads it, and only
			// the caller knows: a day still open says nothing about how long ago it was.
			isToday = false,
			addressWaitExpired = false,
			// Given only when the caller has decided the live row is due (isLivePositionApart plus its own
			// session rules); the model appends the row for it and never asks again.
			livePosition = null,
			// The name of the place that row stands on, kept apart from the position because the two move
			// at different rates: the row follows every fix, while the name is re-asked only once the
			// employee has walked far enough for it to mean somewhere else.
			liveAddress = '',
			// The bounds of the work day and the lengths of its edges, as the answer of the day gave them.
			// Absent on an answer that says nothing about them - an older portal - and then the route has no
			// edges and the rows come out exactly as they did before.
			dayEdges = null,
		} = options;
		const trackPoints = Array.isArray(track) ? track : [];
		const dayMarkers = Array.isArray(markers) ? markers : [];
		// The events of the work day are told from the check-ins here, before anything else looks at either.
		// Every question the route asks of a marker is a question about a place - the geo filter opening
		// markersToEvents, the radius an end of the route folds a check-in within, the count of the
		// check-ins - and an event of the work day answers none of them. Left in the one list it would be
		// answered as a check-in standing nowhere, which is exactly how the day of an employee with no
		// geodata came to be drawn as nothing at all.
		const worktimeMarkers = dayMarkers.filter((marker) => isWorktimeMarker(marker));
		const checkInMarkers = dayMarkers.filter((marker) => !isWorktimeMarker(marker));
		// One answer for the whole day, read once: every row of this timeline is printed against it, so the
		// times of neighbouring rows stay comparable with each other and with the gap durations between them.
		// Asked of the whole day and not of the check-ins alone: on a day whose only markers are the two
		// events of the work day, they are the only records there are to read a zone off.
		const zoneOffsetSec = dayZoneOffset(dayMarkers);
		const events = markersToEvents(checkInMarkers, trackPoints, zoneOffsetSec);

		const start = trackPoints.length > 0 ? endpointFromTrack(trackPoints[0], 'start', zoneOffsetSec) : null;
		const end = trackPoints.length > 0
			? endpointFromTrack(trackPoints[trackPoints.length - 1], 'end', zoneOffsetSec)
			: null;
		const firstEvent = events[0] ?? null;
		const lastEvent = events[events.length - 1] ?? null;

		// A single-point track is the only case where START and END are the same track point; with
		// role-based ids their ids now differ, so detect the shared endpoint by length (equivalent to the
		// former `track-0 === track-N` check, which was true iff the track had one point).
		const sameEndpoint = trackPoints.length === 1;
		// The stretch of track past the last significant event, measured once and handed to whichever row ends
		// up closing the route. Which one that is settles below, and it is always exactly one: a silence
		// carried by two neighbouring rows would be read as two. A day with no track has no such row and no
		// route at all, and the stretch it measures over nothing comes out empty. Measured before the merges
		// rather than after them, because whether the terminal folds the tail check-in in is decided by it.
		const gapPastLastEvent = gapBehindEnd(trackPoints, lastEvent, end?.time);

		// Each end is asked about the stretch that is its own (foldsIntoEndpoint spells out the rest): the head
		// about the one the first check-in already stands for, the tail about the one running from the last
		// check-in to the tip of the track.
		const startMerges = foldsIntoEndpoint(start, firstEvent, firstEvent?.gapBeforeSec);
		let endMerges = !sameEndpoint && foldsIntoEndpoint(end, lastEvent, gapPastLastEvent.gapBeforeSec);
		if (startMerges && endMerges && firstEvent === lastEvent)
		{
			endMerges = false;
		}

		// Assign the ordinals only now that the endpoint merges are settled: a manual/merged event that
		// becomes the START (head merge) or END (tail merge) carries no number, so the remaining numbered
		// events run 1..k with no gap at either end.
		let numberCounter = 0;
		events.forEach((event) => {
			const mergesIntoStart = startMerges && event === firstEvent;
			// Only a CLOSED-day end merge burns the ordinal: the tail check-in folds into an unnumbered
			// finish/avatar. On an open day the tail is still a live pin, so it keeps its number and shows
			// as a NUM_PIN on the map (and a numbered row in the timeline) instead of an AUTO_DOT.
			const mergesIntoEnd = endMerges && event === lastEvent && isDayClosed;
			const isNumbered = (event.type === EventType.MANUAL || event.type === EventType.MERGED)
				&& !mergesIntoStart
				&& !mergesIntoEnd;
			event.num = isNumbered ? (numberCounter += 1) : null;
		});

		const endExtra = { avatarUrl, name, employeeId, isDayClosed };
		const points = [];

		if (start && !startMerges)
		{
			// A synthetic START shows the address of its own track point, resolved server-side and delivered
			// by the address pull like any event's. Never a neighbouring event's address: the first
			// significant event can sit anywhere on the route (in the wild, the only manual check-in landed
			// on the FINISH), so borrowing it would print another place's address on the start row. Until
			// its own address arrives the row holds the skeleton, and the static "route start" label remains
			// the last fallback once the wait is over.
			points.push(endpointToRoutePoint(RoutePointKind.START, start, {
				awaitingAddress: awaitsOwnAddress(start, addressWaitExpired),
			}));
		}

		events.forEach((event) => {
			if (startMerges && event === firstEvent)
			{
				points.push(mergedEndpointToRoutePoint(RoutePointKind.START, event));

				return;
			}

			if (endMerges && event === lastEvent)
			{
				// Open day: the tail check-in stays a live pin, so keep the ordinal and type assigned above
				// (a manual/merged tail renders as a NUM_PIN, an auto-stay as its AUTO_DOT) instead of
				// collapsing into an unnumbered dot. Closed day still folds it into the unnumbered terminal.
				const openDayNumbering = isDayClosed
					? {}
					: {
						num: event.num,
						isNumbered: event.type === EventType.MANUAL || event.type === EventType.MERGED,
						isAutoStay: event.type === EventType.AUTO,
					};
				// The merged END keeps the tail check-in's identity (id / address / time / number) but stands on
				// the last track point, not the event coordinate, so the terminal avatar marks the real last
				// position. (START is the mirror image: it keeps the event coordinate; the renderer re-anchors it.)
				points.push(mergedEndpointToRoutePoint(RoutePointKind.END, event, {
					...endExtra,
					...openDayNumbering,
					lat: end.lat,
					lng: end.lng,
					// Standing on the tip of the track, this row closes the route, so its stretch runs from the
					// previous event all the way there - past the event folded into it. Without this the silence
					// lying past that event would belong to no row at all, exactly as it would have on a
					// synthetic END, and the rail would run solid over it. The stretch past the folded check-in
					// is the one the fold was asked about, so it can no longer be the one that speaks here: what
					// is settled is the flag of a stretch pruned by retention and lengths too short to be drawn.
					...longerGap(gapOf(event), gapPastLastEvent),
				}));

				return;
			}

			points.push(eventToRoutePoint(event));
		});

		// A live row takes the place of the terminal one: a bare track tip is the last fix that reached the
		// server, not a place the employee did anything at, and next to "where they are now" it only
		// doubles it. A terminal that merges a real stop or a manual check-in (endMerges) stays regardless.
		const showsLiveRow = Boolean(livePosition) && trackPoints.length > 0 && !isDayClosed;

		if (end && !sameEndpoint && !endMerges && !showsLiveRow)
		{
			// The route ends on a bare track point (the employee kept moving past the last stop), so the
			// endpoint stays synthetic for the map (no terminal marker while live). The END row shows the
			// address of that very track point, delivered by the address pull like any event's; until it
			// arrives the row holds the skeleton (awaitingAddress) and then falls back to the static
			// endpoint label. It never borrows the last event's address: the event is at least
			// COINCIDE_METERS away, so the row would name another place as the end of the route.
			points.push(endpointToRoutePoint(RoutePointKind.END, end, {
				...endExtra,
				awaitingAddress: awaitsOwnAddress(end, addressWaitExpired),
				// The stretch behind this row is the one no event covers: from the last event (from the head
				// of the track on a day with no markers) to the tip the row stands on.
				...gapPastLastEvent,
			}));
		}

		if (showsLiveRow)
		{
			// The terminal that stays beside the live row is the merged one, and it stands on the tip of the
			// track. Where it does, the stretch past the last event is its own and the live row stands for the
			// wait since the track went quiet alone (withDayEdges lays that on).
			points.push(livePositionToRoutePoint(
				livePosition,
				liveAddress,
				gapBehindLiveRow(gapPastLastEvent, endMerges),
				zoneOffsetSec,
			));
		}

		// The day of an employee who worked with no geodata at all: not a track point, not a check-in, and so
		// not a single row above. Its two events of the work day are then the day itself - the panel of such
		// an employee opened on nothing until they became rows of it (AC-025, AC-026). Whether this day is
		// one of those, and whether this caller is the ribbon, is worktimeRoutePoints' to answer.
		const worktimePoints = worktimeRoutePoints(worktimeMarkers, points, {
			dayEdges,
			zoneOffsetSec,
			isDayClosed,
		});
		points.push(...worktimePoints);

		const framed = points.map((point, index) => ({
			...point,
			isFirst: index === 0,
			isLast: index === points.length - 1,
		}));

		return withDayEdges(framed, dayEdges, {
			isDayClosed,
			isToday,
			trackEndTime: tailAnchorTime(end, worktimePoints),
		});
	};

	module.exports = {
		buildRoutePoints,
		dayZoneOffset,
		monotonicNowMs,
		routeDistanceMeters,
		pathShareAt,
		countSignificantEvents,
		isLivePositionApart,
		nextStayVerdict,
		COINCIDE_METERS,
		SIGNIFICANT_SILENCE_SEC,
		LIVE_ROUTE_POINT_ID,
		LIVE_ROW_MIN_METERS,
		SAME_PLACE_MIN_METERS,
		SAME_PLACE_ACCURACY_FACTOR,
		RETURN_MIN_METERS,
		EXIT_CONFIRMATIONS,
		EventType,
		RoutePointKind,
		StayVerdict,
	};
});
