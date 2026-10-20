/**
 * @module stafftrack/check-in-v3/timeline/src/row-type
 */
jn.define('stafftrack/check-in-v3/timeline/src/row-type', (require, exports, module) => {
	const { resolveAddressText } = require('stafftrack/check-in-v3/timeline/src/address-text');

	/**
	 * Row type for the native list: one per row, and one per the state that row's address is in.
	 *
	 * @param {{ id: (string|number) }} row timeline row descriptor
	 * @returns {string}
	 */
	const buildRowType = (row) => `checkin-row-${row?.id}-${resolveAddressText(row).type}`;

	module.exports = { buildRowType };
});
