/**
 * @module stafftrack/check-in-v3/timeline/src/ui/dashed-rail
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/dashed-rail', (require, exports, module) => {
	// Bound native child allocation for malformed geometry (90,000 points at the timeline's period).
	const MAX_SEGMENTS = 10000;

	/**
	 * @param {TimelineDashedRailProps} props
	 */
	function DashedRail(props)
	{
		const {
			testId,
			height,
			offset,
			width,
			dashSegmentLength,
			dashGapLength,
			color,
			visibleRange,
			style = {},
		} = props;
		const positiveValues = [height, width, dashSegmentLength];
		const nonNegativeValues = [offset, dashGapLength];
		const period = dashSegmentLength + dashGapLength;
		if (!positiveValues.every((value) => Number.isFinite(value) && value > 0)
			|| !nonNegativeValues.every((value) => Number.isFinite(value) && value >= 0)
			|| !Number.isFinite(period)
			|| Math.ceil(height / period) + 1 > MAX_SEGMENTS)
		{
			return null;
		}

		if (visibleRange && (!Number.isFinite(visibleRange.start) || !Number.isFinite(visibleRange.end)
			|| visibleRange.end < visibleRange.start))
		{
			return null;
		}

		const segments = [];
		const phase = offset % period;
		const available = visibleRange ? visibleRange.end - visibleRange.start : 0;
		// A full period reserves half a normal gap beside each marker.
		const count = visibleRange
			? Math.max(0, Math.floor(available / period))
			: Math.ceil((height / period) + (phase / period));
		if (!Number.isFinite(count) || count > MAX_SEGMENTS)
		{
			return null;
		}
		const occupied = count > 0 ? (count * period) - dashGapLength : 0;
		const firstStart = visibleRange ? visibleRange.start + ((available - occupied) / 2) : -phase;
		const localOffset = visibleRange ? offset : 0;
		// Keep centering global, but visit only this fragment and one boundary candidate on each side.
		const firstIndex = Math.max(0, Math.floor((localOffset - firstStart - dashSegmentLength) / period) - 1);
		const endIndex = Math.min(count, Math.ceil((localOffset - firstStart + height) / period) + 1);
		for (let index = firstIndex; index < endIndex; index++)
		{
			const start = firstStart + (index * period) - localOffset;
			const top = Math.max(0, start);
			const bottom = Math.min(height, start + dashSegmentLength);
			if (bottom > top)
			{
				segments.push(View({
					clickable: false,
					style: {
						position: 'absolute',
						left: 0,
						top,
						width,
						height: bottom - top,
						backgroundColor: color,
					},
				}));
			}
		}

		return View(
			{
				testId,
				clickable: false,
				style: {
					...style,
					width,
					height,
				},
			},
			...segments,
		);
	}

	module.exports = { DashedRail };
});
