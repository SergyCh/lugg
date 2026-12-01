/**
 * @module stafftrack/office-selector/src/api
 */
jn.define('stafftrack/office-selector/src/api', (require, exports, module) => {
	const PERMISSIONS_ACTION = 'stafftrack.Office.getPermissions';
	const OFFICE_SELECTOR_NETWORK_ERROR = 'NETWORK_ERROR';

	class OfficeSelectorAccessError extends Error
	{
		/**
		 * @param {string} code
		 */
		constructor(code)
		{
			super(code);

			this.name = 'OfficeSelectorAccessError';
			this.code = code;
		}
	}

	const toAccessError = (response) => {
		const code = response?.status === 'error' ? response.errors?.[0]?.code : null;

		return new OfficeSelectorAccessError(code || OFFICE_SELECTOR_NETWORK_ERROR);
	};

	const defaultRunAction = (action, config) => BX.ajax.runAction(action, config);

	/**
	 * @param {function(string, object): Promise<object>} [runAction]
	 * @return {Promise<{ canCreate: boolean }>}
	 */
	const fetchOfficePermissions = async (runAction = defaultRunAction) => {
		let response = null;
		try
		{
			response = await runAction(PERMISSIONS_ACTION, { data: {} });
		}
		catch (failedResponse)
		{
			throw toAccessError(failedResponse);
		}

		if (response?.status !== 'success' || !response.data)
		{
			throw toAccessError(response);
		}

		return { canCreate: response.data.canCreate === true };
	};

	module.exports = {
		fetchOfficePermissions,
		OfficeSelectorAccessError,
		OFFICE_SELECTOR_NETWORK_ERROR,
	};
});
