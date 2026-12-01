/**
 * @module stafftrack/layout/check-in-v3/geo-unavailable-view
 */
jn.define('stafftrack/layout/check-in-v3/geo-unavailable-view', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Box } = require('ui-system/layout/box');
	const { StatusBlock } = require('ui-system/blocks/status-block');
	const { Link4 } = require('ui-system/blocks/link');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Color } = require('tokens');
	const { Loc } = require('loc');
	const { createTestIdGenerator } = require('utils/test');
	const { makeLibraryImagePath } = require('asset-manager');

	const GeoUnavailableReason = Object.freeze({
		LOCATION_SERVICE_DISABLED: 'location-service-disabled',
		POSITION_UNAVAILABLE: 'position-unavailable',
	});

	/**
	 * @extends {PureComponent<GeoUnavailableViewProps>}
	 */
	class GeoUnavailableView extends PureComponent
	{
		/**
		 * @param {GeoUnavailableViewProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'geo-unavailable-view',
				context: this,
			});
		}

		render()
		{
			return Box(
				{
					safeArea: {
						bottom: true,
					},
					resizableByKeyboard: false,
					testId: this.getTestId('box'),
				},
				this.#isLocationServiceDisabled()
					? this.#renderLocationServiceDisabled()
					: this.#renderPositionUnavailable(),
			);
		}

		#isLocationServiceDisabled()
		{
			return this.props.reason === GeoUnavailableReason.LOCATION_SERVICE_DISABLED;
		}

		#renderLocationServiceDisabled()
		{
			return StatusBlock({
				image: this.#renderImage(),
				title: Loc.getMessage('STAFFTRACK_GEO_UNAVAILABLE_VIEW_SERVICE_DISABLED_TITLE'),
				description: Loc.getMessage('STAFFTRACK_GEO_UNAVAILABLE_VIEW_SERVICE_DISABLED_DESCRIPTION'),
				titleColor: Color.base1,
				descriptionColor: Color.base1,
				buttons: [
					Link4({
						testId: this.getTestId('settings-link'),
						text: Loc.getMessage('STAFFTRACK_GEO_UNAVAILABLE_VIEW_SETTINGS_LINK'),
						onClick: () => Application.openSettings(),
					}),
				],
				testId: this.getTestId(`content-${GeoUnavailableReason.LOCATION_SERVICE_DISABLED}`),
			});
		}

		#renderPositionUnavailable()
		{
			return StatusBlock({
				image: this.#renderImage(),
				title: Loc.getMessage('STAFFTRACK_GEO_UNAVAILABLE_VIEW_POSITION_UNAVAILABLE_TITLE'),
				titleColor: Color.base1,
				buttons: [
					Button({
						testId: this.getTestId('retry-button'),
						text: Loc.getMessage('STAFFTRACK_GEO_UNAVAILABLE_VIEW_RETRY_BUTTON'),
						design: ButtonDesign.FILLED,
						size: ButtonSize.L,
						loading: this.props.isRetrying === true,
						onClick: this.props.onRetry,
					}),
				],
				testId: this.getTestId(`content-${GeoUnavailableReason.POSITION_UNAVAILABLE}`),
			});
		}

		#renderImage()
		{
			return Image({
				style: {
					width: 225,
					height: 205,
				},
				uri: makeLibraryImagePath('disabled-geo.png', 'graphic', 'stafftrack'),
			});
		}
	}

	module.exports = { GeoUnavailableView, GeoUnavailableReason };
});
