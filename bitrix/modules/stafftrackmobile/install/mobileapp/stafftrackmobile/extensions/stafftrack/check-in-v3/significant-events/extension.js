jn.define('stafftrack/check-in-v3/significant-events', (require, exports, module) => {
	const { DateHelper } = require('stafftrack/date-helper');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');

	// COINCIDE_METERS is catalogued as #6 in the TPL-02 map-thresholds registry
	// (layout/check-in-v3/tabs/shifts/content/src/map-thresholds.js), which lists its consumers. It stays
	// here on purpose: moving it into content would make significant-events import from content and
	// create a content <-> significant-events extension cycle.
	const COINCIDE_METERS = 60;

	const EventType = Object.freeze({
		MANUAL: 'manual',
		AUTO: 'auto',
		MERGED: 'merged',
	});

	const RoutePointKind = Object.freeze({
		START: 'start',
		EVENT: 'event',
		END: 'end',
	});

	const hasCoords = (marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lon);

	// One significant event per marker with coordinates (manual/stay/merged; technical points are
	// filtered on the server, start/end come from the track, not the marker set).
	const countSignificantEvents = (markers) => (
		Array.isArray(markers) ? markers.filter(hasCoords).length : 0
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

	const gapBeforeInTrack = (track, prevTime, curTime) => {
		for (const point of track)
		{
			if (point.gapBefore === true && point.time > prevTime && point.time <= curTime)
			{
				return true;
			}
		}

		return false;
	};

	const markersToEvents = (markers, track) => {
		const ordered = markers.filter(hasCoords).slice().sort((a, b) => a.time - b.time);
		const events = [];
		let prevTime = -Infinity;

		for (const marker of ordered)
		{
			const type = eventTypeFromKind(marker.kind);
			const isNumbered = type === EventType.MANUAL || type === EventType.MERGED;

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
				timeLabel: DateHelper.formatTime(DateHelper.parseCheckInDate(marker.dateCreate)),
				durationSec: Number.isFinite(marker.duration) ? marker.duration : 0,
				address: marker.address || '',
				note: isNumbered ? (marker.description || '') : '',
				files: Array.isArray(marker.files) ? marker.files : null,
				gapBefore: gapBeforeInTrack(track, prevTime, marker.time),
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

	const endpointFromTrack = (point, role) => ({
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
		timeLabel: DateHelper.formatTime(new Date(point.time * 1000)),
	});

	// An endpoint stands on a real (technical) check-in, so its own address is delivered by the same pull
	// patch as any event's and the row must hold the skeleton while it travels. The wait is bounded by the
	// caller: once addressWaitExpired is reported, the static endpoint label takes over.
	const awaitsOwnAddress = (endpoint, addressWaitExpired) => (
		endpoint.checkInId !== null && endpoint.address === '' && !addressWaitExpired
	);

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
		address: event.address || '',
		note: event.note || '',
		files: Array.isArray(event.files) ? event.files : null,
		gapBefore: event.gapBefore === true,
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
		address: endpoint.address || '',
		note: '',
		files: null,
		gapBefore: false,
		// Endpoint built from a bare track point rather than from a significant event. Its address line
		// falls back to the static ENDPOINT label only when nothing is going to deliver an address of its
		// own any more (awaitingAddress is off), so the skeleton never spins forever.
		isSynthetic: true,
		awaitingAddress: false,
		...extra,
	});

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

	const buildRoutePoints = (markers = [], track = [], options = {}) => {
		const {
			avatarUrl = null,
			name = '',
			employeeId = null,
			isDayClosed = false,
			addressWaitExpired = false,
		} = options;
		const trackPoints = Array.isArray(track) ? track : [];
		const events = markersToEvents(Array.isArray(markers) ? markers : [], trackPoints);

		const start = trackPoints.length > 0 ? endpointFromTrack(trackPoints[0], 'start') : null;
		const end = trackPoints.length > 0
			? endpointFromTrack(trackPoints[trackPoints.length - 1], 'end')
			: null;
		const firstEvent = events[0] ?? null;
		const lastEvent = events[events.length - 1] ?? null;

		// A single-point track is the only case where START and END are the same track point; with
		// role-based ids their ids now differ, so detect the shared endpoint by length (equivalent to the
		// former `track-0 === track-N` check, which was true iff the track had one point).
		const sameEndpoint = trackPoints.length === 1;
		const startMerges = Boolean(start && coincident(start, firstEvent));
		let endMerges = Boolean(end && !sameEndpoint && coincident(end, lastEvent));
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
				}));

				return;
			}

			points.push(eventToRoutePoint(event));
		});

		if (end && !sameEndpoint && !endMerges)
		{
			// The route ends on a bare track point (the employee kept moving past the last stop), so the
			// endpoint stays synthetic for the map (no terminal marker while live). The END row shows the
			// address of that very track point, delivered by the address pull like any event's; until it
			// arrives the row holds the skeleton (awaitingAddress) and then falls back to the static
			// "route end" label. It never borrows the last event's address: the event is at least
			// COINCIDE_METERS away, so the row would name another place as the end of the route.
			points.push(endpointToRoutePoint(RoutePointKind.END, end, {
				...endExtra,
				awaitingAddress: awaitsOwnAddress(end, addressWaitExpired),
			}));
		}

		return points.map((point, index) => ({
			...point,
			isFirst: index === 0,
			isLast: index === points.length - 1,
		}));
	};

	module.exports = {
		buildRoutePoints,
		routeDistanceMeters,
		countSignificantEvents,
		COINCIDE_METERS,
		EventType,
		RoutePointKind,
	};
});
