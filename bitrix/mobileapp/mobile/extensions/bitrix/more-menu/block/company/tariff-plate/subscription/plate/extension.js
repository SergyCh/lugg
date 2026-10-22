/**
 * @module more-menu/block/company/tariff-plate/subscription/plate
 */
jn.define('more-menu/block/company/tariff-plate/subscription/plate', (require, exports, module) => {
	const { Color, Indent } = require('tokens');
	const { Loc } = require('loc/ai');
	const { Card, CardCorner } = require('ui-system/layout/card');
	const { Text3, Text5 } = require('ui-system/typography/text');
	const { ChipButton } = require('ui-system/blocks/chips/chip-button');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');
	const {
		SubscriptionPlateStateEnum,
	} = require('more-menu/block/company/tariff-plate/subscription/plate/src/enum/subscription-plate-state-enum');

	// box keeps the asset aspect ratio (242x176), so `contain` fills it instead of letterboxing
	const GRAPHIC_WIDTH = 72;
	const GRAPHIC_HEIGHT = 52;

	/**
	 * @extends {LayoutComponent<SubscriptionPlateProps>}
	 */
	class SubscriptionPlate extends LayoutComponent
	{
		/**
		 * @param {SubscriptionPlateProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ context: this });
		}

		render()
		{
			const { subscription } = this.props;

			const state = SubscriptionPlateStateEnum.fromCode(subscription?.state);
			const imageUri = state.getImageUri();
			const subtitle = state.getSubtitle({ expireText: subscription?.expireText });
			const cta = state.getCta();
			const shouldShowCta = cta && subscription?.cta;

			return Card(
				{
					testId: this.getTestId('subscription-card'),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						backgroundColor: Color.bgContentSecondaryInvert.toHex(),
					},
					corner: CardCorner.L,
				},
				imageUri && Image({
					testId: this.getTestId('subscription-graphic'),
					style: {
						width: GRAPHIC_WIDTH,
						height: GRAPHIC_HEIGHT,
					},
					resizeMode: 'contain',
					uri: imageUri,
				}),
				View(
					{
						style: {
							flex: 1,
							flexDirection: 'column',
							marginLeft: Indent.L.toNumber(),
						},
					},
					Text3({
						testId: this.getTestId('subscription-title-brand'),
						text: Loc.getMessage('M_TARIFF_PLATE_SUBSCRIPTION_BRAND'),
						colorGradient: {
							colors: [
								Color.textBitrixGptGradient6.toHex(),
								Color.textBitrixGptGradient5.toHex(),
								Color.textBitrixGptGradient4.toHex(),
								Color.textBitrixGptGradient3.toHex(),
								Color.textBitrixGptGradient2.toHex(),
								Color.textBitrixGptGradient1.toHex(),
							],
							angle: 267,
						},
						numberOfLines: 1,
					}),
					Text3({
						testId: this.getTestId('subscription-title-market'),
						text: `+ ${Loc.getMessage('M_TARIFF_PLATE_SUBSCRIPTION_MARKET')}`,
						color: Color.base1,
						numberOfLines: 1,
					}),
					subtitle && Text5({
						testId: this.getTestId('subscription-subtitle'),
						text: subtitle.text,
						color: subtitle.color,
						style: {
							marginTop: Indent.XS2.toNumber(),
						},
					}),
				),
				shouldShowCta && ChipButton({
					style: {
						marginLeft: Indent.L.toNumber(),
					},
					testId: this.getTestId('subscription-cta'),
					...cta.getChipProps(),
					text: cta.getText(),
					// TODO: navigate to subscription purchase (behind the CTA flag, separate task)
					onClick: () => {},
				}),
			);
		}
	}

	SubscriptionPlate.propTypes = {
		layout: PropTypes.object.isRequired,
		subscription: PropTypes.object,
		testId: PropTypes.string,
	};

	module.exports = {
		SubscriptionPlate,
		SubscriptionState: SubscriptionPlateStateEnum,
	};
});
