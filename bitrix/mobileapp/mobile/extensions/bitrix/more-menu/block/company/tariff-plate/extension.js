/**
 * @module more-menu/block/company/tariff-plate
 */
jn.define('more-menu/block/company/tariff-plate', (require, exports, module) => {
	const { Color, Indent } = require('tokens');
	const { Card, CardCorner } = require('ui-system/layout/card');
	const { Text2, Text5 } = require('ui-system/typography/text');
	const { ChipButton } = require('ui-system/blocks/chips/chip-button');
	const { Link4 } = require('ui-system/blocks/link');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');
	const { makeLibraryImagePath } = require('asset-manager');

	const { TariffPlateStateEnum } = require('more-menu/block/company/tariff-plate/src/enum/tariff-plate-state-enum');
	const { resolveCardSet } = require('more-menu/block/company/tariff-plate/src/card-set');
	const { DemoPlate } = require('more-menu/block/company/tariff-plate/demo/plate');
	const {
		SubscriptionPlate,
		SubscriptionState,
	} = require('more-menu/block/company/tariff-plate/subscription/plate');

	const TARIFF_IMAGE_SIZE = 44;

	/**
	 * Renders the tariff info card from data delivered in the menu payload (props.tariffPlate).
	 * If data is absent or visible=false → renders nothing.
	 *
	 * @extends {LayoutComponent<TariffPlateProps>}
	 */
	class TariffPlate extends LayoutComponent
	{
		/**
		 * @param {TariffPlateProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ context: this });
		}

		render()
		{
			const { tariffPlate } = this.props;
			const cards = resolveCardSet(tariffPlate, SubscriptionState);

			// the tariff card is unconditional, so its absence means there is nothing to draw at all
			if (!cards.tariff)
			{
				return null;
			}

			const { tariff, subscription } = tariffPlate;

			return View(
				{
					testId: this.getTestId('container'),
					style: {
						flexDirection: 'column',
					},
				},
				this.#renderTariffCard(),
				cards.demo && this.#renderDemoCard(tariff),
				cards.subscription && this.#renderSubscriptionCard(subscription),
			);
		}

		/**
		 * Unified tariff card for all states.
		 */
		#renderTariffCard()
		{
			const { tariff } = this.props.tariffPlate;
			const { state, name, family, expireText, daysLeft } = tariff;

			const tariffState = TariffPlateStateEnum.fromCode(state);
			const imageName = tariffState.getImage(family);
			const backgroundName = tariffState.getBackground(family);
			const subtitle = tariffState.getSubtitle()?.build({ expireText, daysLeft }) ?? null;

			return Card(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'flex-start',
						overflow: 'hidden',
					},
					corner: CardCorner.XL,
					testId: this.getTestId('tariff-card'),
				},
				this.#renderBackground(backgroundName),
				this.#renderImage(imageName),
				this.#renderContent(tariffState, name, subtitle),
			);
		}

		#renderBackground(backgroundName)
		{
			return Image({
				style: {
					position: 'absolute',
					top: 0,
					left: 0,
					bottom: 0,
					right: 0,
				},
				resizeMode: 'cover',
				uri: makeLibraryImagePath(`${backgroundName}.png`, 'more-menu/tariff'),
			});
		}

		#renderImage(imageName)
		{
			return Image({
				style: {
					width: TARIFF_IMAGE_SIZE,
					height: TARIFF_IMAGE_SIZE,
				},
				testId: this.getTestId('tariff-icon'),
				resizeMode: 'contain',
				uri: makeLibraryImagePath(`${imageName}.png`, 'more-menu/tariff'),
			});
		}

		/**
		 * Card content column: captions on top, purchase CTA underneath.
		 *
		 * @param {TariffPlateStateEnum} tariffState
		 * @param {string} name
		 * @param {{text: string, color: object}|null} subtitle
		 */
		#renderContent(tariffState, name, subtitle)
		{
			const { cta } = this.props.tariffPlate.tariff;

			return View(
				{
					style: {
						flex: 1,
						marginHorizontal: Indent.L.toNumber(),
					},
				},
				Text2({
					testId: this.getTestId('tariff-name'),
					text: tariffState.getTitle(name),
					color: Color.base1,
					accent: true,
					numberOfLines: 1,
					ellipsize: 'end',
				}),
				subtitle && Text5({
					style: {
						marginTop: Indent.XS2.toNumber(),
					},
					testId: this.getTestId('tariff-subtitle'),
					text: subtitle.text,
					color: subtitle.color,
				}),
				cta && this.#renderCta(),
			);
		}

		#renderCta()
		{
			const { state } = this.props.tariffPlate.tariff;

			const tariffState = TariffPlateStateEnum.fromCode(state);
			const ctaPreset = tariffState.getCta();
			const CtaComponent = ctaPreset.isLink() ? Link4 : ChipButton;

			return CtaComponent({
				testId: this.getTestId('tariff-cta'),
				text: ctaPreset.getText(),
				// no-op on purpose: the app has no purchase screen yet
				onClick: () => {},
				...ctaPreset.getViewProps(),
				style: {
					alignSelf: 'flex-start',
					marginTop: Indent.L.toNumber(),
				},
			});
		}

		/**
		 * @param {TariffData} tariff
		 */
		#renderDemoCard(tariff)
		{
			return View(
				{
					style: {
						marginTop: Indent.XL.toNumber(),
					},
				},
				new DemoPlate({
					showPurchaseCta: Boolean(tariff.cta),
					layout: this.props.layout,
					// DemoPlate already prefixes its own locators with `demo-`
					testId: this.getTestId(),
				}),
			);
		}

		/**
		 * @param {SubscriptionData} subscription
		 */
		#renderSubscriptionCard(subscription)
		{
			return View(
				{
					style: {
						marginTop: Indent.XL.toNumber(),
					},
				},
				new SubscriptionPlate({
					subscription,
					layout: this.props.layout,
					testId: this.getTestId('subscription'),
				}),
			);
		}
	}

	TariffPlate.propTypes = {
		layout: PropTypes.object.isRequired,
		tariffPlate: PropTypes.object,
		testId: PropTypes.string,
	};

	module.exports = { TariffPlate };
});
