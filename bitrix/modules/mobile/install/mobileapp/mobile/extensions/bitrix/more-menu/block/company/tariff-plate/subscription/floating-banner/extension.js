/**
 * @module more-menu/block/company/tariff-plate/subscription/floating-banner
 */
jn.define('more-menu/block/company/tariff-plate/subscription/floating-banner', (require, exports, module) => {
	const { makeLibraryImagePath } = require('asset-manager');
	const { Color, Indent } = require('tokens');
	const { Loc } = require('loc/ai');
	const { requireLazy } = require('require-lazy');
	const { showErrorToast } = require('toast');
	const { FloatingPromo } = require('layout/ui/floating-promo');
	const { Card, CardCorner } = require('ui-system/layout/card');
	const { Text3, Text5 } = require('ui-system/typography/text');
	const { PureComponent } = require('layout/pure-component');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');

	const DESCRIPTION_EXTENSION = 'more-menu/block/company/tariff-plate/subscription/description';

	const COLLAPSED_SIZE = 78;
	const EXPANDED_GRAPHIC_SIZE = 52;

	const BACKGROUND_GRADIENT = {
		colors: [
			Color.bgBitrixGptGradient1.toHex(),
			Color.bgBitrixGptGradient2.toHex(),
			Color.bgBitrixGptGradient3.toHex(),
			Color.bgBitrixGptGradient4.toHex(),
			Color.bgBitrixGptGradient5.toHex(),
			Color.bgBitrixGptGradient6.toHex(),
		],
		angle: 90,
	};

	/**
	 * @extends {PureComponent<SubscriptionFloatingBannerProps>}
	 */
	class SubscriptionFloatingBannerComponent extends PureComponent
	{
		/**
		 * @param {SubscriptionFloatingBannerProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ context: this });
			// the whole opening while it is on its way, see #openSubscription
			this.openRequest = null;
		}

		render()
		{
			const { testId, onLayout } = this.props;

			return FloatingPromo({
				testId,
				onLayout,
				collapsedSize: { width: COLLAPSED_SIZE, height: COLLAPSED_SIZE },
				expanded: ({ collapse }) => this.#renderExpanded(collapse),
				collapsed: () => this.#renderCollapsed(),
			});
		}

		/**
		 * @param {function(): void} collapse
		 */
		#renderExpanded(collapse)
		{
			// Collapsing is a reaction to a successful action, and the transition is one way: a card
			// collapsed on a flow that never opened would trade the promo for nothing.
			const openAndCollapse = async () => {
				if (await this.#openSubscription())
				{
					collapse();
				}
			};

			return Card(
				{
					testId: this.getTestId('expanded'),
					corner: CardCorner.XL,
					hideCross: false,
					onClose: collapse,
					onClick: openAndCollapse,
					style: {
						// follows the shrinking frame of the floating layer instead of keeping its own height
						flex: 1,
						flexDirection: 'row',
						alignItems: 'center',
						backgroundColor: null,
						backgroundColorGradient: BACKGROUND_GRADIENT,
					},
				},
				// Sized in place, unlike the collapsed graphic: the card row hands the rest of its width
				// to the text.
				this.#renderGraphic(this.getTestId('expanded-graphic'), {
					width: EXPANDED_GRAPHIC_SIZE,
					height: EXPANDED_GRAPHIC_SIZE,
				}),
				View(
					{
						style: {
							flex: 1,
							flexDirection: 'column',
							marginLeft: Indent.M.toNumber(),
							// keeps the text clear of the cross the card draws over its top right corner
							marginRight: Indent.XL.toNumber(),
						},
					},
					Text3({
						testId: this.getTestId('expanded-title'),
						text: Loc.getMessage('M_TARIFF_PLATE_SUBSCRIPTION_FLOATING_TITLE'),
						color: Color.baseWhiteFixed,
						accent: true,
						numberOfLines: 2,
					}),
					Text5({
						testId: this.getTestId('expanded-subtitle'),
						text: Loc.getMessage('M_TARIFF_PLATE_SUBSCRIPTION_FLOATING_SUBTITLE'),
						color: Color.baseWhiteFixed,
						style: {
							marginTop: Indent.XS2.toNumber(),
						},
					}),
				),
			);
		}

		#renderCollapsed()
		{
			return View(
				{
					testId: this.getTestId('collapsed'),
					onClick: () => {
						void this.#openSubscription();
					},
					style: {
						// the size comes from the floating layer: the graphic has to follow the growth animation
						flex: 1,
						alignSelf: 'stretch',
					},
				},
				this.#renderGraphic(this.getTestId('collapsed-graphic'), {
					flex: 1,
					alignSelf: 'stretch',
				}),
			);
		}

		/**
		 * @param {string} testId
		 * @param {ElementStyle} style
		 */
		#renderGraphic(testId, style)
		{
			return Image({
				testId,
				// AppTheme.id is resolved on call, so the themed path has to be built per render
				uri: makeLibraryImagePath('gpt-market.png', 'more-menu/tariff'),
				resizeMode: 'contain',
				style,
			});
		}

		/**
		 * Single entry point of the subscription flow: both states call it.
		 *
		 * One opening at a time, the whole of it and not only its import: the two states share the entry
		 * point, and a hurried double tap would otherwise walk past the import twice and raise two bottom
		 * sheets. The finished request is let go, so the next tap opens the flow anew.
		 * @returns {Promise<boolean>} whether the flow has been opened
		 */
		#openSubscription()
		{
			if (!this.openRequest)
			{
				this.openRequest = this.#requestSubscription().finally(() => {
					this.openRequest = null;
				});
			}

			return this.openRequest;
		}

		/**
		 * The flow behind the banner is brought in on the tap and not before: showing the promo would
		 * otherwise cost the whole screen of the subscription - its bottom sheet, forms and success state -
		 * to everyone who merely opens the menu.
		 *
		 * @deps more-menu/block/company/tariff-plate/subscription/description
		 * @returns {Promise<boolean>} whether the flow has been opened
		 */
		async #requestSubscription()
		{
			const { layout, subscription } = this.props;
			const { SubscriptionDescription } = await requireLazy(DESCRIPTION_EXTENSION, false) || {};

			if (!SubscriptionDescription)
			{
				showErrorToast(
					{ message: Loc.getMessage('M_TARIFF_PLATE_SUBSCRIPTION_FLOATING_OPEN_ERROR') },
					layout,
				);

				return false;
			}

			SubscriptionDescription.open(layout, { subscription });

			return true;
		}
	}

	SubscriptionFloatingBannerComponent.propTypes = {
		testId: PropTypes.string.isRequired,
		layout: PropTypes.object.isRequired,
		subscription: PropTypes.object.isRequired,
		onLayout: PropTypes.func,
	};

	module.exports = {
		/**
		 * @param {SubscriptionFloatingBannerProps} props
		 * @returns {SubscriptionFloatingBannerComponent}
		 */
		SubscriptionFloatingBanner: (props) => new SubscriptionFloatingBannerComponent(props),
	};
});
