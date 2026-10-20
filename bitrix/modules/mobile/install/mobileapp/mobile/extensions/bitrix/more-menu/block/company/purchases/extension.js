/**
 * @module more-menu/block/company/purchases
 */
jn.define('more-menu/block/company/purchases', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Indent } = require('tokens');
	const { Haptics } = require('haptics');

	const { Card, CardCorner } = require('ui-system/layout/card');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Text2, Text5 } = require('ui-system/typography/text');

	const { openQRAuth } = require('qrauth/utils');
	const { PerfPoint } = require('debug/prism');

	const { withCurrentDomain } = require('utils/url');
	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { PureComponent } = require('layout/pure-component');

	const PURCHASES_PATH = '/settings/order/';

	const ICON_SIZE = 24;
	const ICON_BOX_SIZE = 36;

	/**
	 * @class PurchasesSection
	 */
	class PurchasesSection extends PureComponent
	{
		/**
		 * @param props
		 * @param {object} props.layout
		 * @param {string} props.testId
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: props.testId,
			});
		}

		render()
		{
			return Card(
				{
					testId: this.getTestId('card'),
					// mock-up value: sibling cards are split between L and XL corners
					corner: CardCorner.L,
					style: {
						backgroundColor: Color.bgContentSecondaryInvert.toHex(),
					},
					onClick: () => this.#openPurchases(),
				},
				View(
					{
						style: {
							flexDirection: 'row',
							// mock-up value: sibling rows are split between center and flex-start
							alignItems: 'flex-start',
						},
					},
					this.#renderIcon(),
					View(
						{
							style: {
								flex: 1,
							},
						},
						Text2({
							testId: this.getTestId('title'),
							text: Loc.getMessage('MORE_MENU_COMPANY_PURCHASES_TITLE'),
							color: Color.base1,
							accent: true,
						}),
						Text5({
							testId: this.getTestId('subtitle'),
							text: Loc.getMessage('MORE_MENU_COMPANY_PURCHASES_SUBTITLE'),
							color: Color.base2,
							style: {
								marginTop: Indent.XS2.toNumber(),
							},
						}),
					),
					// chevron: see #renderChevron() below
					// this.#renderChevron(),
				),
			);
		}

		#renderIcon()
		{
			return View(
				{
					testId: this.getTestId('icon-box'),
					style: {
						width: ICON_BOX_SIZE,
						height: ICON_BOX_SIZE,
						borderRadius: ICON_BOX_SIZE / 2,
						alignItems: 'center',
						justifyContent: 'center',
						marginRight: Indent.M.toNumber(),
						// mock-up colors: every card in the block carries its own accent
						backgroundColorGradient: {
							angle: 135,
							start: Color.accentSoftOrange3.toHex(),
							end: Color.accentSoftOrange1.toHex(),
						},
					},
				},
				IconView({
					testId: this.getTestId('icon'),
					icon: Icon.INVOICE,
					color: Color.accentExtraOrange,
					size: ICON_SIZE,
				}),
			);
		}

		// kept, with its constants, for the upcoming move of the card to the "My company" section, where the
		// chevron belongs; in the more menu it only adds visual noise
		// #renderChevron()
		// {
		// 	const CHEVRON_SIZE = 20;
		// 	const CHEVRON_BOX_SIZE = 24;
		//
		// 	return View(
		// 		{
		// 			testId: this.getTestId('chevron-box'),
		// 			style: {
		// 				width: CHEVRON_BOX_SIZE,
		// 				height: CHEVRON_BOX_SIZE,
		// 				borderRadius: CHEVRON_BOX_SIZE / 2,
		// 				alignItems: 'center',
		// 				justifyContent: 'center',
		// 				marginLeft: Indent.XS.toNumber(),
		// 				marginTop: Indent.XS2.toNumber(),
		// 				// mock-up backing: sibling cards leave the chevron bare
		// 				backgroundColor: Color.bgSecondary.toHex(),
		// 			},
		// 		},
		// 		IconView({
		// 			testId: this.getTestId('chevron'),
		// 			icon: Icon.CHEVRON_TO_THE_RIGHT,
		// 			color: Color.base4,
		// 			size: CHEVRON_SIZE,
		// 		}),
		// 	);
		// }

		#openPurchases()
		{
			Haptics.impactLight();

			// covers the lazy load of the qrauth extension, which the more menu does not bundle
			const point = new PerfPoint('Purchases Open', 'qr screen').start();

			// the web section stays out of the app: the QR screen logs the user in on the desktop
			openQRAuth({
				layout: this.props.layout,
				redirectUrl: withCurrentDomain(PURCHASES_PATH),
				showHint: true,
				hintText: Loc.getMessage('MORE_MENU_COMPANY_PURCHASES_QR_HINT'),
				// analyticsSection is omitted on purpose: analytics is out of scope and lands in a separate task
			})
				.finally(() => point.end())
				.catch(console.error)
			;
		}
	}

	PurchasesSection.propTypes = {
		layout: PropTypes.object.isRequired,
		testId: PropTypes.string.isRequired,
	};

	module.exports = { PurchasesSection };
});
