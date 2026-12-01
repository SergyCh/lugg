/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/path-smoothing
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/path-smoothing', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');

	/**
	 * The window is a stretch of the way, not a number of fixes: five fixes are some fifty metres on foot
	 * but a hundred and forty on a motorway, and a median over that much of a motorway eats the geometry
	 * it was meant to clean. The way is time times speed and not the drawn polyline - the polyline is what
	 * the noise inflated (a walk of 25 m arrives as a zigzag of 80), so a window laid off along it would
	 * shrink precisely where the noise is worst.
	 */
	const PATH_WINDOW_METERS = 25;
	const SPEED_CHORD_SEC = 60;

	/**
	 * Bounds of the window. The speed floor keeps it finite where the speed goes to nothing (a stop inside
	 * a leg), and the ceiling in seconds is the same guard from the other side.
	 */
	const MIN_SPEED_MPS = 0.3;
	const MAX_WINDOW_SEC = 60;

	/**
	 * A median of two is a mean, and one fix thrown off by a reflection drags a mean - which is the whole
	 * thing a median avoids. Under three points in the window the point is left as it stands.
	 */
	const MIN_WINDOW_POINTS = 3;

	const median = (values) => {
		const sorted = [...values].sort((a, b) => a - b);
		const middle = Math.floor(sorted.length / 2);

		return sorted.length % 2 === 1
			? sorted[middle]
			: (sorted[middle - 1] + sorted[middle]) / 2;
	};

	/**
	 * Speed of the way around a point, in metres per second: the chord over a stretch of time centred on
	 * it, divided by that time. A chord and not the polyline - over a minute of walking the noise moves
	 * the ends of the chord by metres while the way itself moves by tens of them. Both bounds only ever
	 * move forward, so the caller carries them from one vertex to the next: a tracked day is thousands of
	 * vertices, and a search per vertex would make the render quadratic in them.
	 *
	 * @param {{ from: number, to: number }} bounds carried between the calls, moved in place
	 */
	const speedAround = (points, timesSec, index, chordSec, bounds) => {
		const half = chordSec / 2;

		// The farthest vertex back that still stands half a chord away, and the nearest one forward
		// that does. Both are non-decreasing in `index`, so each is reached by walking forward only.
		while (bounds.from < index && (timesSec[index] - timesSec[bounds.from + 1]) >= half)
		{
			bounds.from++;
		}

		if (bounds.to < index)
		{
			bounds.to = index;
		}

		while (bounds.to < (points.length - 1) && (timesSec[bounds.to] - timesSec[index]) < half)
		{
			bounds.to++;
		}

		const span = timesSec[bounds.to] - timesSec[bounds.from];

		return span > 0 ? distanceMeters(points[bounds.from], points[bounds.to]) / span : 0;
	};

	/**
	 * The geometry of a way with the noise of the receiver taken out of it: every inner vertex becomes the
	 * median of the vertices around it, over a window worth PATH_WINDOW_METERS of the way. Coordinates
	 * only - times, order and length come back as handed in, so whatever is keyed by index still lines up.
	 * The ends never move: they join what was drawn before and the marker, and moving either leaves a step.
	 *
	 * `growing` is for a line redrawn as it grows - the live tail. A vertex whose window is not closed yet
	 * would be smoothed differently on the next fix, and a vertex that moves after it is drawn forces the
	 * whole line to be sent again instead of grown by its new end, so the newest vertices are left raw.
	 *
	 * `heldIndexes` names the inner vertices that stay where they are for the same reason the ends do:
	 * a marker stands on one of them, on the coordinate the answer carries, and a line smoothed away
	 * from that vertex leaves the pin off the trajectory.
	 *
	 * @param {Array<[number, number]>} points vertices as [lat, lng], ordered by time
	 * @param {Array<number>} timesSec time of each vertex, unix seconds
	 * @param {{ windowMeters?: number, maxWindowSec?: number, minSpeed?: number, growing?: boolean,
	 *   heldIndexes?: ?Set<number> }} [options]
	 * @returns {Array<[number, number]>}
	 */
	const smoothPath = (points, timesSec, options = {}) => {
		const {
			windowMeters = PATH_WINDOW_METERS,
			maxWindowSec = MAX_WINDOW_SEC,
			minSpeed = MIN_SPEED_MPS,
			growing = false,
			heldIndexes = null,
		} = options;

		// The window is laid off in time, so a way that carries none - a legacy snapshot, a test fixture
		// of bare coordinates - is drawn exactly as it came.
		const isTimed = Array.isArray(timesSec)
			&& timesSec.length === (Array.isArray(points) ? points.length : -1)
			&& timesSec.every((time) => Number.isFinite(time));

		if (!Array.isArray(points) || points.length < MIN_WINDOW_POINTS || !isTimed)
		{
			return Array.isArray(points) ? [...points] : [];
		}

		const newest = timesSec[timesSec.length - 1];
		const chord = { from: 0, to: 0 };
		let windowFrom = 0;
		let windowTo = 0;

		return points.map((point, index) => {
			if (index === 0 || index === (points.length - 1) || heldIndexes?.has(index) === true)
			{
				return point;
			}

			const speed = Math.max(minSpeed, speedAround(points, timesSec, index, SPEED_CHORD_SEC, chord));
			const half = Math.min(maxWindowSec, windowMeters / speed) / 2;

			// The speed itself is read off a window of its own, so a vertex is only settled once BOTH
			// have closed behind it.
			if (growing && (newest - timesSec[index]) < Math.max(half, SPEED_CHORD_SEC / 2))
			{
				return point;
			}

			// The window is walked with a pair of bounds instead of being searched for in the whole way.
			// Unlike the chord above it is sized by the speed and so can widen as well as narrow, hence
			// the walk in both directions - still a step or two per vertex, not a pass over the way.
			while (windowFrom < index && (timesSec[index] - timesSec[windowFrom]) > half)
			{
				windowFrom++;
			}
			while (windowFrom > 0 && (timesSec[index] - timesSec[windowFrom - 1]) <= half)
			{
				windowFrom--;
			}
			if (windowTo < index)
			{
				windowTo = index;
			}
			while (windowTo > index && (timesSec[windowTo] - timesSec[index]) > half)
			{
				windowTo--;
			}
			while (windowTo < (points.length - 1) && (timesSec[windowTo + 1] - timesSec[index]) <= half)
			{
				windowTo++;
			}

			const size = (windowTo - windowFrom) + 1;
			if (size < MIN_WINDOW_POINTS)
			{
				return point;
			}

			const window = points.slice(windowFrom, windowTo + 1);

			return [median(window.map((item) => item[0])), median(window.map((item) => item[1]))];
		});
	};

	module.exports = {
		smoothPath,
		PATH_WINDOW_METERS,
		SPEED_CHORD_SEC,
		MIN_SPEED_MPS,
		MAX_WINDOW_SEC,
		MIN_WINDOW_POINTS,
	};
});
