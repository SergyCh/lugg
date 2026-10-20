/**
 * @module stafftrack/layout/check-in-v3/ui/marker
 */
jn.define('stafftrack/layout/check-in-v3/ui/marker', (require, exports, module) => {
	const { Text4 } = require('ui-system/typography/text');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Color } = require('tokens');
	const { CheckInColor, MARKER_SIZE } = require('stafftrack/layout/check-in-v3/ui/const');

	const MarkerVariant = Object.freeze({
		NUMBER: 'number',
		AUTO: 'auto',
		START: 'start',
		FINISH: 'finish',
	});

	const FINISH_GRID = 4;
	const FINISH_DARK = '#1B1B1B';
	const FINISH_LIGHT = '#FFFFFF';

	function renderFinish(size, testId, style)
	{
		const cell = size / FINISH_GRID;
		const squares = [];

		for (let row = 0; row < FINISH_GRID; row++)
		{
			for (let col = 0; col < FINISH_GRID; col++)
			{
				squares.push(View({
					style: {
						position: 'absolute',
						left: col * cell,
						top: row * cell,
						width: cell,
						height: cell,
						backgroundColor: (row + col) % 2 === 0 ? FINISH_DARK : FINISH_LIGHT,
					},
				}));
			}
		}

		return View(
			{
				testId,
				style: {
					width: size,
					height: size,
					borderRadius: size / 2,
					backgroundColor: FINISH_LIGHT,
					overflow: 'hidden',
					...style,
				},
			},
			...squares,
		);
	}

	function Marker(props = {})
	{
		const {
			variant,
			number,
			color = CheckInColor.BLUE,
			size = MARKER_SIZE,
			testId,
			style = {},
		} = props;

		const base = {
			width: size,
			height: size,
			borderRadius: size / 2,
			alignItems: 'center',
			justifyContent: 'center',
			...style,
		};

		if (variant === MarkerVariant.AUTO)
		{
			return View({
				testId,
				style: {
					...base,
					// Fixed white in both themes, like the map's --ci-white auto dot; a theme-dependent
					// background turns the dot dark in the dark theme while the map stays white.
					backgroundColor: Color.baseWhiteFixed.toHex(),
					borderWidth: 3,
					borderColor: color,
				},
			});
		}

		if (variant === MarkerVariant.START)
		{
			return View(
				{ testId, style: { ...base, backgroundColor: CheckInColor.GREEN } },
				IconView({
					icon: Icon.SOLID_PLAY,
					color: Color.baseWhiteFixed,
					size: Math.round(size * 0.55),
				}),
			);
		}

		if (variant === MarkerVariant.FINISH)
		{
			return renderFinish(size, testId, style);
		}

		return View(
			{ testId, style: { ...base, backgroundColor: color } },
			Text4({ text: String(number), color: Color.baseWhiteFixed, accent: true }),
		);
	}

	module.exports = { Marker, MarkerVariant };
});
