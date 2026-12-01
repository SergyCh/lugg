/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/address-block
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/address-block', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { MapOpener } = require('layout/ui/map-opener');
	const { Loc } = require('loc');
	const { Card, CardDesign } = require('ui-system/layout/card');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Text4 } = require('ui-system/typography/text');
	const { Color, Component, Indent } = require('tokens');
	const { createTestIdGenerator } = require('utils/test');
	const { copyToClipboard } = require('utils/copy');
	const { getRouteDestination } = require('stafftrack/layout/check-in-v3/office-detail/src/route-destination');

	const ICON_SIZE = 20;

	class AddressBlock extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'address',
				context: this,
			});
		}

		render()
		{
			const destination = getRouteDestination(this.props.address);

			if (!destination)
			{
				return null;
			}

			return View(
				{
					style: {
						marginHorizontal: Component.paddingLr.toNumber(),
						marginTop: Indent.XL.toNumber(),
					},
				},
				destination.address && this.#renderAddressCard(destination.address),
				this.#renderRouteButton(destination),
			);
		}

		#renderAddressCard(value)
		{
			return Card(
				{
					testId: this.getTestId(),
					design: CardDesign.SECONDARY,
					onLongClick: () => this.#copyAddress(value),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						marginBottom: Indent.L.toNumber(),
					},
				},
				IconView({
					testId: this.getTestId('icon'),
					icon: Icon.LOCATION,
					color: Color.base3,
					size: ICON_SIZE,
				}),
				Text4({
					testId: this.getTestId('value'),
					text: value,
					color: Color.base1,
					style: {
						flex: 1,
						marginLeft: Indent.M.toNumber(),
					},
				}),
			);
		}

		#renderRouteButton(destination)
		{
			return Button({
				testId: this.getTestId('route-button'),
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_ROUTE_BUTTON'),
				design: ButtonDesign.FILLED,
				size: ButtonSize.L,
				stretched: true,
				onClick: () => this.#openRoute(destination),
			});
		}

		#copyAddress(value)
		{
			copyToClipboard(value, Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_ADDRESS_COPIED'))
				.catch(() => {});
		}

		#openRoute(destination)
		{
			new MapOpener(this.props.layoutWidget)
				.openRoute(destination)
				.catch(() => {});
		}
	}

	module.exports = { AddressBlock };
});
