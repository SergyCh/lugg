/**
 * @module stafftrack/check-in-v3/enums
 */
jn.define('stafftrack/check-in-v3/enums', (require, exports, module) => {
	const { CheckInTypeEnum } = require('stafftrack/check-in-v3/enums/src/check-in-type');
	const { PullCommand } = require('stafftrack/check-in-v3/enums/src/pull-command');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums/src/marker-kind');

	module.exports = {
		CheckInTypeEnum,
		PullCommand,
		MarkerKind,
	};
});
