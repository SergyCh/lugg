/**
 * @module stafftrack/layout/check-in-shared/initial-chat
 */
jn.define('stafftrack/layout/check-in-shared/initial-chat', (require, exports, module) => {
	const { resolveInitialChat } = require('stafftrack/layout/check-in-shared/initial-chat/src/resolve-initial-chat');

	module.exports = { resolveInitialChat };
});
