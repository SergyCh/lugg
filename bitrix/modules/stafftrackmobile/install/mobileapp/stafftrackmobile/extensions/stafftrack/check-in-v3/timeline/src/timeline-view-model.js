/**
 * @module stafftrack/check-in-v3/timeline/src/timeline-view-model
 */
jn.define('stafftrack/check-in-v3/timeline/src/timeline-view-model', (require, exports, module) => {
	const { Type } = require('type');
	const { Loc } = require('loc');
	const { formatTimeOffset } = require('stafftrack/check-in-v3/timeline/src/time-helper');
	const { formatGapDuration } = require('stafftrack/check-in-v3/timeline/src/gap-duration');
	const { RoutePointKind, pathShareAt } = require('stafftrack/check-in-v3/significant-events');

	// The timeline shares the start/event/end taxonomy of the route model.
	const RowKind = RoutePointKind;

	/**
	 * The check-in a row stands on, kept apart from the role-based `id`. Every address of the timeline is
	 * delivered by a pull keyed by this, so a row without one is a row nothing will ever name.
	 *
	 * The route model spells it out for the ends of the route, whose `id` is a role (`track-start`) rather
	 * than a check-in, and for the live row, which stands on none. Every other row - a plain event, a real
	 * check-in folded into an end - is its check-in, and its `id` is that check-in.
	 *
	 * @param {{ id?: (number|string), checkInId?: ?number }} point
	 * @returns {?number}
	 */
	const checkInIdOf = (point) => {
		if (Number.isFinite(point?.checkInId))
		{
			return point.checkInId > 0 ? point.checkInId : null;
		}

		const fromId = Number(point?.id);

		return Number.isFinite(fromId) && fromId > 0 ? fromId : null;
	};

	// Whether an address is still on its way to a row, which is what holds its skeleton.
	//
	// The live row stands on no check-in, so the address pull has nothing keyed by it: only its own
	// resolver knows, and its answer travels in here. Every other row is owed the address the pull carries
	// for the check-in it stands on, and owed it under the bounded wait of the sheet - the route model
	// answers for the ends of the route on exactly that rule, and it holds for the rows it says nothing
	// about just the same. Without the bound a row the geocoder could not name - an empty answer sends no
	// push at all - keeps a skeleton nothing is ever going to replace.
	const isAwaitingAddress = (point, checkInId, { liveAddressPending, addressWaitExpired }) => {
		if (point.kind === RowKind.LIVE)
		{
			return liveAddressPending === true;
		}

		return point.awaitingAddress === true
			|| (checkInId !== null && !Type.isStringFilled(point.address) && addressWaitExpired !== true);
	};

	// What a labelled gap is read as. The note the user sees is composed from this, and so is the row
	// type the native list measures a row under: built from the phrase instead, the type would change
	// with the wording and differ from one language to the next.
	const GapState = Object.freeze({
		NO_DATA: 'no-data',
		PAUSED: 'paused',
	});

	const GAP_NOTE_ID = Object.freeze({
		[GapState.NO_DATA]: 'M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_GAP_NO_DATA',
		[GapState.PAUSED]: 'M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_GAP_PAUSED',
	});

	/**
	 * The label of a gap: how long the silence was, and what it is read as. Asked of the silence standing
	 * behind a row, and of the one standing after it - the tail of the ribbon, which only the last row has.
	 *
	 * A pause covering half the gap or more makes it a break rather than data the tracker failed to
	 * collect: a break rarely lines up with the two check-ins around it, and a day mostly spent on hold
	 * should not read as a day the tracker lost. The label then measures the break, not the silence.
	 *
	 * A gap too short to matter leaves no text at all - `null` and not an empty string, because the row
	 * type is built from whether the label is there. The three fields come and go together.
	 *
	 * @param {number} gapSec
	 * @param {number} pausedSec how much of that silence a break of the work day covers
	 * @returns {{ durationLabel: ?string, state: ?string, note: ?string }}
	 */
	const gapLabelOf = (gapSec, pausedSec) => {
		const isPaused = pausedSec > 0 && pausedSec * 2 >= gapSec;
		// Whether the silence is named at all is decided by how long the silence itself was; what the label
		// then measures is what the silence is read as. A break covering a gap is at most as long as the gap,
		// so measured against the threshold it would silence a gap that has already earned its label.
		const durationLabel = formatGapDuration(gapSec, isPaused ? pausedSec : gapSec);

		if (durationLabel === null)
		{
			return { durationLabel: null, state: null, note: null };
		}

		const state = isPaused ? GapState.PAUSED : GapState.NO_DATA;

		return { durationLabel, state, note: Loc.getMessage(GAP_NOTE_ID[state]) };
	};

	/**
	 * What the stop chip of a row has to say. The duration of a stay is measured between its two ends and
	 * holds however silent the day was in between; the observed part is how much of it the day really has
	 * records for. The card names the second number only where it is genuinely shorter - a stay covered
	 * throughout, a stay too short for the two to differ in whole minutes, and a server that does not count
	 * coverage at all all read as the single number they read before.
	 *
	 * @param {number} durationSec
	 * @param {?number} observedSec seconds of the duration that are evidenced, null when unknown
	 * @returns {{ durationLabel: ?string, observedDurationLabel: ?string, isDurationUnobserved: boolean }}
	 */
	const resolveDurationLabels = (durationSec, observedSec) => {
		const durationMinutes = Math.floor(durationSec / 60);
		const durationLabel = durationSec > 0 ? formatTimeOffset(durationMinutes) : null;
		const observedMinutes = observedSec === null ? null : Math.floor(Math.max(0, observedSec) / 60);

		if (!durationLabel || observedMinutes === null || observedMinutes >= durationMinutes)
		{
			return { durationLabel, observedDurationLabel: null, isDurationUnobserved: false };
		}

		return {
			durationLabel,
			observedDurationLabel: observedMinutes > 0 ? formatTimeOffset(observedMinutes) : null,
			isDurationUnobserved: observedMinutes === 0,
		};
	};

	/**
	 * Maps the shared route-point model (significant-events.buildRoutePoints) to timeline row
	 * descriptors. The start/event/end framing and the endpoint merge already happened upstream;
	 * this only adds UI-specific fields (block id, formatted duration labels, gap labels and the share of the
	 * path the row stands at).
	 *
	 * @param {Array<Object>} routePoints Output of buildRoutePoints.
	 * @param {{ liveAddressPending?: boolean, addressWaitExpired?: boolean, track?: ?Array<Object> }} [options]
	 *   liveAddressPending - the live address resolver has been asked and has not answered yet;
	 *   addressWaitExpired - the sheet has stopped waiting for the addresses it asked the pull for;
	 *   track - the track of the day the points were built from, the path the share of a row is measured on.
	 * @returns {Array<Object>}
	 */
	const buildTimelineRows = (
		routePoints = [],
		{ liveAddressPending = false, addressWaitExpired = false, track = null } = {},
	) => routePoints.map((point) => {
		const durationSec = point.durationSec ?? 0;
		const observedSec = Number.isFinite(point.observedDurationSec) ? point.observedDurationSec : null;
		const checkInId = checkInIdOf(point);
		const gap = gapLabelOf(point.gapBeforeSec ?? 0, point.pausedBeforeSec ?? 0);
		// The tail of the ribbon, which only the last row can carry: every other row has no silence after it,
		// and its label comes out empty.
		const gapAfter = gapLabelOf(point.gapAfterSec ?? 0, point.pausedAfterSec ?? 0);

		return {
			kind: point.kind,
			id: String(point.id),
			checkInId,
			blockId: `ci-tl-${point.id}`,
			num: point.num,
			isNumbered: point.isNumbered === true,
			isAutoStay: point.isAutoStay === true,
			// Broken by the gap the track reports, and by a silence of the day standing above the row - the one
			// the live row inherits from the tail. Read from the label and not from the length, so a silence too
			// short to be named leaves the rail whole.
			dashedRailBefore: point.gapBefore === true || gap.durationLabel !== null,
			gapDurationLabel: gap.durationLabel,
			gapState: gap.state,
			gapNote: gap.note,
			gapAfterDurationLabel: gapAfter.durationLabel,
			gapAfterState: gapAfter.state,
			gapAfterNote: gapAfter.note,
			isFirst: point.isFirst === true,
			isLast: point.isLast === true,
			timeLabel: point.timeLabel || '',
			...resolveDurationLabels(durationSec, observedSec),
			address: point.address || '',
			note: point.note || '',
			files: Array.isArray(point.files) ? point.files : null,
			lat: point.lat,
			lng: point.lng,
			// How far along the day's path the row stands - the share the map tints the same check-in by
			// (significant-events pathShareAt), which the rail paints the day gradient with. Asked by the moment of
			// the row: by its place alone, a day that comes back to where it has been would put the evening's row
			// back at the start of the gradient. A row bringing no moment of its own is left without a share on a
			// day read by moments, and its stretch of rail runs in the route's own colour - one rule for every row
			// of the day, so that the one row falling back to its place cannot stand out of the day's order. The
			// live row stands where the line ends while the employee is still on it: the map grows its line up to
			// that very position, and the gradient arrives at the route's own colour there.
			pathShare: point.kind === RowKind.LIVE ? 1 : pathShareAt(track, [point.lat, point.lng], point.time),
			avatarUrl: point.avatarUrl ?? null,
			name: point.name ?? '',
			employeeId: point.employeeId ?? null,
			isDayClosed: point.isDayClosed === true,
			isSynthetic: point.isSynthetic === true,
			awaitingAddress: isAwaitingAddress(point, checkInId, { liveAddressPending, addressWaitExpired }),
		};
	});

	module.exports = { buildTimelineRows, checkInIdOf, RowKind, GapState };
});
