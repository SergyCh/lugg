/**
 * @module stafftrack/layout/check-in-v3/geo-encryption-unavailable-view
 */
jn.define('stafftrack/layout/check-in-v3/geo-encryption-unavailable-view', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Box } = require('ui-system/layout/box');
	const { StatusBlock } = require('ui-system/blocks/status-block');
	const { Loc } = require('loc');
	const { createTestIdGenerator } = require('utils/test');
	const { makeLibraryImagePath } = require('asset-manager');

	class GeoEncryptionUnavailableView extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'geo-encryption-unavailable-view',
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
				this.#renderContent(),
			);
		}

		#renderContent()
		{
			const { fromBackdrop } = this.props;

			return StatusBlock({
				image: Image({
					style: {
						width: 207,
						height: 207,
					},
					uri: makeLibraryImagePath('unavailable-tool.png', 'graphic', 'stafftrack'),
				}),
				emptyScreen: !fromBackdrop,
				title: Loc.getMessage('STAFFTRACK_GEO_ENCRYPTION_UNAVAILABLE_TITLE'),
				description: Loc.getMessage(
					`STAFFTRACK_GEO_ENCRYPTION_UNAVAILABLE_DESCRIPTION_${env.isAdmin ? 'ADMIN' : 'EMPLOYEE'}`,
				),
				testId: this.getTestId('content-container'),
			});
		}
	}

	module.exports = { GeoEncryptionUnavailableView };
});
