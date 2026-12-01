/**
 * @module stafftrack/check-in-v3/timeline/src/ui/shimmer
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/shimmer', (require, exports, module) => {
	const { Indent, Component } = require('tokens');
	const { Line, Circle } = require('utils/skeleton');
	const {
		MARKER_SIZE,
		CHECK_IN_DOT_SIZE,
		RAIL_COL_WIDTH,
		DOT_CENTER_Y,
	} = require('stafftrack/layout/check-in-v3/ui/const');

	// The dots of a typical day as the list draws them (timeline-list #renderDot): the day opens on its
	// start, at MARKER_SIZE, and goes on in check-ins, at the map's smaller dot. The ring a loaded check-in
	// wears is painted in the sheet's own background (bgPrimary, the Box this skeleton stands in), so what
	// shows of that dot is its fill - and that is the size its placeholder takes.
	const ITEM_DOT_SIZES = [MARKER_SIZE, CHECK_IN_DOT_SIZE, CHECK_IN_DOT_SIZE, CHECK_IN_DOT_SIZE];

	const Shimmer = () => {
		return View(
			{
				testId: 'check-in-timeline-shimmer',
			},
			renderShimmeredHeader(),
			...ITEM_DOT_SIZES.map((dotSize) => renderShimmeredItem(dotSize)),
		);
	};

	const renderShimmeredHeader = () => {
		return View(
			{
				style: {
					flexDirection: 'row',
					justifyContent: 'space-between',
					alignItems: 'center',
					marginBottom: Indent.XL3.toNumber(),
					paddingHorizontal: Component.paddingLr.toNumber(),
				},
			},
			Line(80, 12),
			Line(60, 12),
		);
	};

	// Geometry mirrors a loaded row (timeline-list #renderRow): same rail column, same dot size and
	// vertical centre, same gap to the card and same row rhythm. Anything that differs here is a
	// visible jump the moment the real rows replace the skeleton.
	const renderShimmeredItem = (dotSize) => {
		return View(
			{
				style: {
					flexDirection: 'row',
					paddingBottom: Indent.XL.toNumber(),
					paddingHorizontal: Component.paddingLr.toNumber(),
				},
			},
			View(
				{
					style: {
						width: RAIL_COL_WIDTH,
						alignItems: 'center',
					},
				},
				View(
					{ style: { marginTop: DOT_CENTER_Y - (dotSize / 2) } },
					Circle(dotSize),
				),
			),
			View(
				{
					style: {
						flex: 1,
						marginLeft: Indent.M.toNumber(),
					},
				},
				Line(150, 14),
				View(
					{
						style: { marginTop: Indent.XS.toNumber() },
					},
					Line(40, 12),
				),
				View(
					{
						style: { marginTop: Indent.S.toNumber() },
					},
					Line(200, 12),
				),
			),
		);
	};

	module.exports = {
		Shimmer,
	};
});
