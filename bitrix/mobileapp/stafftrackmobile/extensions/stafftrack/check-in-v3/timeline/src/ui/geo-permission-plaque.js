/**
 * @module stafftrack/check-in-v3/timeline/src/ui/geo-permission-plaque
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/geo-permission-plaque', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Indent, Component } = require('tokens');
	const { Card, CardCorner, CardDesign } = require('ui-system/layout/card');
	const { Text5 } = require('ui-system/typography/text');
	const { createTestIdGenerator } = require('utils/test');

	// Says the employee has not granted the permission routes are collected by. It stands at the head of the
	// ribbon, above the first row, and is no row of it: no time, no marker, no count and nothing to tap.
	const GeoPermissionPlaque = ({ testId }) => {
		const getTestId = createTestIdGenerator({ prefix: testId });

		return Card(
			{
				testId: getTestId(),
				design: CardDesign.SECONDARY,
				corner: CardCorner.XL,
				style: {
					marginBottom: Indent.XL3.toNumber(),
					marginHorizontal: Component.paddingLr.toNumber(),
				},
			},
			Text5({
				testId: getTestId('text'),
				text: Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_GEO_PERMISSION_NOT_GRANTED'),
				color: Color.base3,
			}),
		);
	};

	module.exports = { GeoPermissionPlaque };
});
