/**
 * @module more-menu/block/company/tariff-plate/demo/plate
 */
jn.define('more-menu/block/company/tariff-plate/demo/plate', (require, exports, module) => {
	const { Component, Color, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { Card, CardCorner } = require('ui-system/layout/card');
	const { Text2, Text5 } = require('ui-system/typography/text');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');
	const { makeLibraryImagePath } = require('asset-manager');
	const { requireLazy } = require('require-lazy');
	const { ChevronBadge } = require('more-menu/block/company/tariff-plate/demo/plate/src/chevron-badge');

	// box keeps the mascot asset aspect ratio (288x247): in a square box `contain` letterboxes it
	// and the negative bottom margin pushes out empty space instead of the graphic
	const GRAPHIC_WIDTH = 96;
	const GRAPHIC_HEIGHT = 82;

	/**
	 * Promo card offering the demo tariff. Whether it is shown at all is decided by the orchestrator.
	 *
	 * @extends {LayoutComponent<DemoPlateProps>}
	 */
	class DemoPlate extends LayoutComponent
	{
		/**
		 * @param {DemoPlateProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ context: this });
			this.onCardClick = this.#onCardClick.bind(this);
		}

		render()
		{
			return Card(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						backgroundColorGradient: {
							colors: [Color.accentMainPrimaryalt.toHex(), Color.accentMainPrimary.toHex()],
							positions: [0.8, 1],
							angle: 93,
						},
					},
					corner: CardCorner.L,
					testId: this.getTestId('demo-card'),
					onClick: this.onCardClick,
				},
				View(
					{
						style: {
							flex: 1,
						},
						testId: this.getTestId('demo-texts'),
					},
					View(
						{
							style: {
								flexDirection: 'row',
								alignItems: 'center',
							},
							testId: this.getTestId('demo-title-row'),
						},
						Text2({
							testId: this.getTestId('demo-title'),
							text: Loc.getMessage('M_TARIFF_PLATE_ENABLE_DEMO'),
							color: Color.baseWhiteFixed,
							accent: true,
							style: {
								marginRight: Indent.XS.toNumber(),
							},
						}),
						ChevronBadge({ testId: this.getTestId('demo-badge') }),
					),
					Text5({
						style: {
							marginTop: Indent.XS2.toNumber(),
						},
						testId: this.getTestId('demo-subtitle'),
						text: Loc.getMessage('M_TARIFF_PLATE_DEMO_SUBTITLE'),
						color: Color.baseWhiteFixed,
					}),
				),
				// the negative bottom margin cancels the card padding below, so the mascot hangs over
				// the bottom edge; horizontally it stays within the padding, flush with the content
				Image({
					style: {
						width: GRAPHIC_WIDTH,
						height: GRAPHIC_HEIGHT,
						marginLeft: Indent.M.toNumber(),
						marginBottom: -Component.cardPaddingB.toNumber(),
					},
					testId: this.getTestId('demo-graphic'),
					resizeMode: 'contain',
					uri: makeLibraryImagePath('zephyr-demo.png', 'more-menu/tariff'),
				}),
			);
		}

		/**
		 * Opens the demo tariff drawer (both platforms). Demo is a free trial, not a purchase;
		 * the "Choose plan" purchase CTA is hidden on iOS via the backend (showPurchaseCta=false), not here.
		 */
		#onCardClick()
		{
			const { layout, showPurchaseCta } = this.props;

			void requireLazy('demo-activation/description')
				.then(({ DemoActivationDescription }) => DemoActivationDescription.open(layout, { showPurchaseCta }))
			;
		}
	}

	DemoPlate.propTypes = {
		layout: PropTypes.object.isRequired,
		showPurchaseCta: PropTypes.bool.isRequired,
		testId: PropTypes.string,
	};

	module.exports = { DemoPlate };
});
