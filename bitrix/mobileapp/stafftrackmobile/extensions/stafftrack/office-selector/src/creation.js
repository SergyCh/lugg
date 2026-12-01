/**
 * @module stafftrack/office-selector/src/creation
 */
jn.define('stafftrack/office-selector/src/creation', (require, exports, module) => {
	/**
	 * @param {?object} selector
	 * @param {?{ canCreate: boolean }} permissions
	 * @param {function(): Promise<object>} handler
	 */
	const applyCreationPermission = (selector, permissions, handler) => {
		if (!selector?.widget)
		{
			return;
		}

		if (permissions?.canCreate === true)
		{
			selector.enableCreation(handler);
		}
		else
		{
			selector.disableCreation();
		}
	};

	module.exports = { applyCreationPermission };
});
