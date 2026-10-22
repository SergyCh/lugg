/**
 * @module stafftrack/layout/check-in-v2/tabs/shifts/content/src/utils
 */
jn.define('stafftrack/layout/check-in-v2/tabs/shifts/content/src/utils', (require, exports, module) => {
	const formatTime = (date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

	module.exports = { formatTime };
});
