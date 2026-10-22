/**
 * @module stafftrack/check-in-v3/enums/src/marker-kind
 */
jn.define('stafftrack/check-in-v3/enums/src/marker-kind', (require, exports, module) => {
	const MarkerKind = Object.freeze({
		MANUAL: 'manual',
		STAY: 'stay',
		MERGED: 'merged',
	});

	module.exports = { MarkerKind };
});
