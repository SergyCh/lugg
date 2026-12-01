/**
 * @module stafftrack/layout/check-in-v3/ui/rail-segment
 */
jn.define('stafftrack/layout/check-in-v3/ui/rail-segment', (require, exports, module) => {
	const {
		CheckInColor,
		RAIL_WIDTH,
		RAIL_DASH_SEGMENT,
		RAIL_DASH_GAP,
	} = require('stafftrack/layout/check-in-v3/ui/const');

	function RailSegment(props = {})
	{
		const {
			gradient = false,
			dashed = false,
			color = CheckInColor.BLUE,
			width = RAIL_WIDTH,
			dashSegmentLength = RAIL_DASH_SEGMENT,
			dashGapLength = RAIL_DASH_GAP,
			style = {},
			testId,
		} = props;

		if (dashed)
		{
			return View({
				testId,
				style: {
					width,
					borderLeftWidth: width,
					borderLeftColor: color,
					borderStyle: 'dash',
					borderDashSegmentLength: dashSegmentLength,
					borderDashGapLength: dashGapLength,
					...style,
				},
			});
		}

		if (gradient)
		{
			const isColorPair = typeof gradient === 'object' && gradient !== null;
			const fromColor = isColorPair ? gradient.from : CheckInColor.GREY;
			const toColor = isColorPair ? gradient.to : color;

			return View({
				testId,
				style: {
					width,
					backgroundColorGradient: {
						colors: [fromColor, toColor],
						positions: [0, 1],
						angle: 180,
					},
					...style,
				},
			});
		}

		return View({
			testId,
			style: {
				width,
				backgroundColor: color,
				...style,
			},
		});
	}

	module.exports = { RailSegment };
});
