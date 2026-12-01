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
	 * The shared geometry of every length ramp: each segment consumes its share of the total drawn
	 * length, dashed bridges included, and gets the colours the ramp function returns for its two ends
	 * and its middle. Two stops per segment are enough for the solid line because the engine
	 * interpolates a segment's own progress linearly by length; `midColor` exists for the DASHED
	 * bridges, which cannot take a gradient at all - MapLibre's line metrics break the dash layout
	 * into a dense ripple - and are painted the one colour of their midpoint instead. A bridge is
	 * short, so the hue steps at its two joints stay below what the eye picks up.
	 *
	 * @param {Array<{ gap: boolean, points: Array<[number, number]> }>} segments buildRouteSegments output
	 * @param {function(number): string} colorAt colour of the ramp at a 0..1 fraction of the length
	 * @returns {Map<number, { stops: Array<[number, string]>, midColor: string }>} keyed by segment
	 *          index; a segment with no drawable geometry is absent
	 */
	function buildLengthRampPlan(segments, colorAt)
	{
		const plan = new Map();
		if (!Array.isArray(segments))
		{
			return plan;
		}

		const lengths = segments.map((segment) => polylineLength(segment ? segment.points : null));
		const totalLength = lengths.reduce((sum, length) => sum + length, 0);
		if (!Number.isFinite(totalLength) || totalLength <= 0)
		{
			return plan;
		}

		let covered = 0;
		segments.forEach((segment, index) => {
			const startFrac = covered / totalLength;
			covered += lengths[index];
			const endFrac = covered / totalLength;

			if (Array.isArray(segment?.points) && segment.points.length >= 2)
			{
				plan.set(index, {
					stops: [[0, colorAt(startFrac)], [1, colorAt(endFrac)]],
					midColor: colorAt((startFrac + endFrac) / 2),
				});
			}
		});

		return plan;
	}

	/**
	 * The freshness ramp of an already clipped track: the alpha runs evenly along the LENGTH of the
	 * drawn line, transparent at its old end and opaque at the employee's last position.
	 *
	 * @param {Array<{ gap: boolean, points: Array<[number, number]> }>} segments buildRouteSegments output
	 * @param {?string} color employee colour as '#RGB' / '#RRGGBB'
	 * @returns {Map<number, { stops: Array<[number, string]>, midColor: string }>} see buildLengthRampPlan
	 */
	function buildGeometricRampPlan(segments, color)
	{
		const rgb = parseHexRgb(color);
		if (!rgb)
		{
			return new Map();
		}

		return buildLengthRampPlan(segments, (fraction) => toRgbaColor(rgb, fraction));
	}

	// The stops-only view of the freshness ramp, kept for the tests that predate the plan
	// (the plan grew out of it when the dashed bridges stopped taking gradients).
	function buildGeometricRampStops(segments, color)
	{
		const stopsBySegment = new Map();
		buildGeometricRampPlan(segments, color).forEach(({ stops }, index) => stopsBySegment.set(index, stops));

		return stopsBySegment;
	}

	// The channel mix of `from` and `to` at the given fraction, as an rgb() colour. Plain RGB space:
	// the two route colours are close enough in brightness that a perceptual space buys nothing here.
	function mixRgbColor(from, to, fraction)
	{
		const channel = (i) => Math.round(from[i] + ((to[i] - from[i]) * fraction));

		return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
	}

	/**
	 * The day gradient of a route: the colour runs evenly along the LENGTH of the drawn line,
	 * `fromColor` at the start of the day and `toColor` at its latest point.
	 *
	 * @param {Array<{ gap: boolean, points: Array<[number, number]> }>} segments buildRouteSegments output
	 * @param {?string} fromColor '#RGB' / '#RRGGBB' at the route's start
	 * @param {?string} toColor '#RGB' / '#RRGGBB' at the route's end
	 * @returns {Map<number, { stops: Array<[number, string]>, midColor: string }>} see buildLengthRampPlan
	 */
	function buildDayGradientPlan(segments, fromColor, toColor)
	{
		const fromRgb = parseHexRgb(fromColor);
		const toRgb = parseHexRgb(toColor);
		if (!fromRgb || !toRgb)
		{
			return new Map();
		}

		return buildLengthRampPlan(segments, (fraction) => mixRgbColor(fromRgb, toRgb, fraction));
	}

	/**
	 * The blend of two hex colours at a 0..1 fraction, as an rgb() string - the same mix the day
	 * gradient paints the line with, exposed so the points standing on the line can wear its colour.
	 * Null when either colour does not parse.
	 */
	function mixHexColors(fromHex, toHex, fraction)
	{
		const fromRgb = parseHexRgb(fromHex);
		const toRgb = parseHexRgb(toHex);
		if (!fromRgb || !toRgb)
		{
			return null;
		}

		return mixRgbColor(fromRgb, toRgb, Math.min(1, Math.max(0, fraction)));
	}

	module.exports = {
		clipTrackToFreshWindow,
		buildGeometricRampStops,
		buildGeometricRampPlan,
		buildDayGradientPlan,
		mixHexColors,
	};
});
