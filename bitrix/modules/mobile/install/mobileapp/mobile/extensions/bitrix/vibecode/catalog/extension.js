/**
 * @module vibecode/catalog
 */
jn.define('vibecode/catalog', (require, exports, module) => {
	const { VibeCodeCatalogRenderer } = require('vibecode/catalog/src/renderer');
	const {
		VibeCodeCatalogMarketplacePlaceholder,
	} = require('vibecode/catalog/src/marketplace-placeholder');
	const { openInApp, openAppPage } = require('vibecode/app-opener');

	module.exports = {
		VibeCodeCatalog: (props = {}) => new VibeCodeCatalogRenderer(props),
		VibeCodeCatalogMarketplacePlaceholder,
		openInApp,
		openAppPage,
	};
});
