/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-line-freshness
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-line-freshness', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');

	function isFiniteCoords(coords)
	{
		return Array.isArray(coords) && Number.isFinite(coords[0]) && Number.isFinite(coords[1]);
	}

	// Parses '#RGB' / '#RRGGBB' into [r, g, b]; null for anything else.
	function parseHexRgb(hex)
	{
		if (typeof hex !== 'string')
		{
			return null;
		}

		const value = hex.trim().replace(/^#/, '');
		let channels = null;
		if (value.length === 3)
		{
			channels = [value[0] + value[0], value[1] + value[1], value[2] + value[2]];
		}
		else if (value.length === 6)
		{
			channels = [value.slice(0, 2), value.slice(2, 4), value.slice(4, 6)];
		}

		if (!channels)
		{
			return null;
		}

		const rgb = channels.map((channel) => parseInt(channel, 16));

		return rgb.every((component) => Number.isFinite(component)) ? rgb : null;
	}

	// Employee colour at the given alpha, alpha rounded to three decimals. The engine interpolates the
	// alpha between adjacent stops, so a pair of these fades a line while both ends keep the employee's
	// own rgb channels, never a shared grey.
	function toRgbaColor(rgb, alpha)
	{
		const value = Math.round(alpha * 1000) / 1000;

		return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${value})`;
	}

	function polylineLength(points)
	{
		if (!Array.isArray(points))
		{
			return 0;
		}

		let total = 0;
		for (let i = 1; i < points.length; i++)
		{
			total += distanceMeters(points[i - 1], points[i]);
		}

		return total;
	}

	// The vertex where the freshness cut-off falls on the prev -> next leg, or null when it cannot be
	// placed: the vertices are torn apart by a data gap (bridging it would draw a leg that was never
	// recorded), their timestamps do not span the cut, or the cut lands on `next` itself.
	function cutVertex(prev, next, cutTs)
	{
		if (!prev || !next || next.gapBefore === true)
		{
			return null;
		}

		if (!Number.isFinite(prev.ts)
			|| !Number.isFinite(next.ts)
			|| !isFiniteCoords(prev.coords)
			|| !isFiniteCoords(next.coords))
		{
			return null;
		}

		const span = next.ts - prev.ts;
		const ratio = span > 0 ? (cutTs - prev.ts) / span : 0;
		if (ratio <= 0 || ratio >= 1)
		{
			return null;
		}

		return {
			ts: cutTs,
			coords: [
				prev.coords[0] + ((next.coords[0] - prev.coords[0]) * ratio),
				prev.coords[1] + ((next.coords[1] - prev.coords[1]) * ratio),
			],
			gapBefore: false,
		};
	}

	/**
	 * Clips a time-ordered track to the freshness window. Vertices older than the threshold are dropped
	 * before the line is built, so the stale part of the trajectory carries neither ink nor a tap target.
	 * When the cut-off falls inside a leg the leg is split on it, so the line starts exactly at the
	 * threshold instead of at the first surviving vertex.
	 *
	 * @param {Array<{ ts: number, coords: [number, number], gapBefore?: boolean }>} orderedPoints
	 *        points ordered by ascending time (the input of buildRouteSegments)
	 * @param {{ nowSec?: ?number, thresholdSec?: ?number }} [window] freshness clock; a non-finite pair
	 *        leaves the track untouched
	 * @returns {Array<{ ts: number, coords: [number, number], gapBefore?: boolean }>} a new array
	 */
	function clipTrackToFreshWindow(orderedPoints, { nowSec = null, thresholdSec = null } = {})
	{
		if (!Array.isArray(orderedPoints))
		{
			return [];
		}

		if (!Number.isFinite(nowSec) || !Number.isFinite(thresholdSec))
		{
			return orderedPoints;
		}

		const cutTs = nowSec - thresholdSec;
		// An undated vertex never reads as fresh: a track without times must not survive the clip.
		const isFresh = (point) => Boolean(point) && Number.isFinite(point.ts) && point.ts >= cutTs;
		const firstFresh = orderedPoints.findIndex(isFresh);
		if (firstFresh === -1)
		{
			return [];
		}

		const fresh = orderedPoints.filter(isFresh);
		const cut = firstFresh === 0
			? null
			: cutVertex(orderedPoints[firstFresh - 1], orderedPoints[firstFresh], cutTs);

		if (!cut)
		{
			return fresh;
		}

		// The surviving vertex now continues the cut, so it must not keep a leading-gap flag of its own:
		// the segmenter would otherwise bridge the two with a dashed leg.
		fresh[0] = { ...fresh[0], gapBefore: false };

		return [cut, ...fresh];
	}

	/**
	 * Builds the freshness ramp of an already clipped track: the alpha runs evenly along the LENGTH of
	 * the drawn line, transparent at its old end and opaque at the employee's last position. Every
	 * segment consumes its share of the total length, dashed bridges included, so the ramp stays
	 * continuous across a data gap. Two stops per segment are enough because the engine interpolates a
	 * segment's own progress linearly by length.
	 *
	 * @param {Array<{ gap: boolean, points: Array<[number, number]> }>} segments buildRouteSegments output
	 * @param {?string} color employee colour as '#RGB' / '#RRGGBB'
	 * @returns {Map<number, Array<[number, string]>>} gradient stops keyed by segment index; a segment
	 *          with no drawable geometry is absent, and an unusable input yields an empty map
	 */
	function buildGeometricRampStops(segments, color)
	{
		const stopsBySegment = new Map();
		if (!Array.isArray(segments))
		{
			return stopsBySegment;
		}

		const rgb = parseHexRgb(color);
		if (!rgb)
		{
			return stopsBySegment;
		}

		const lengths = segments.map((segment) => polylineLength(segment ? segment.points : null));
		const totalLength = lengths.reduce((sum, length) => sum + length, 0);
		if (!Number.isFinite(totalLength) || totalLength <= 0)
		{
			return stopsBySegment;
		}

		let covered = 0;
		segments.forEach((segment, index) => {
			const startFrac = covered / totalLength;
			covered += lengths[index];
			const endFrac = covered / totalLength;

			if (Array.isArray(segment?.points) && segment.points.length >= 2)
			{
				stopsBySegment.set(index, [[0, toRgbaColor(rgb, startFrac)], [1, toRgbaColor(rgb, endFrac)]]);
			}
		});

		return stopsBySegment;
	}

	module.exports = {
		clipTrackToFreshWindow,
		buildGeometricRampStops,
	};
});
