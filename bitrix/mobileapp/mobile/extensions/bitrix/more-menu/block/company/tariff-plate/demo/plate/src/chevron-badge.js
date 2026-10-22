/**
 * @module more-menu/block/company/tariff-plate/demo/plate/src/chevron-badge
 */
jn.define('more-menu/block/company/tariff-plate/demo/plate/src/chevron-badge', (require, exports, module) => {
	const { Color } = require('tokens');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { createTestIdGenerator } = require('utils/test');

	const BADGE_SIZE = 24;
	const CHEVRON_SIZE = 20;

	/**
	 * Round translucent badge with a chevron. Stays local to the demo card: the design system
	 * has no badge accepting an arbitrary background.
	 *
	 * @param {{ testId: string }} props
	 */
	const ChevronBadge = ({ testId }) => {
		const getTestId = createTestIdGenerator({ prefix: testId });

		return View(
			{
				testId: getTestId(),
				style: {
					width: BADGE_SIZE,
					height: BADGE_SIZE,
					borderRadius: BADGE_SIZE / 2,
					alignItems: 'center',
					justifyContent: 'center',
					backgroundColor: Color.baseWhiteFixed.toHex(0.22),
				},
			},
			IconView({
				testId: getTestId('icon'),
				icon: Icon.CHEVRON_TO_THE_RIGHT,
				color: Color.baseWhiteFixed,
				size: CHEVRON_SIZE,
			}),
		);
	};

	module.exports = { ChevronBadge };
});
