/**
 * @module stafftrack/office-selector/src/open-flow
 */
jn.define('stafftrack/office-selector/src/open-flow', (require, exports, module) => {
	/**
	 * @param {{
	 *     fetchPermissions: function(): Promise<{ canCreate: boolean }>,
	 *     showAccessError: function(Error): void,
	 *     openSelector: function({ canCreate: boolean }): Promise<OfficeSelectorItem[]>,
	 * }} steps
	 * @return {Promise<OfficeSelectorItem[]>}
	 */
	const runOpenFlow = async ({ fetchPermissions, showAccessError, openSelector }) => {
		let permissions = null;
		try
		{
			permissions = await fetchPermissions();
		}
		catch (error)
		{
			showAccessError(error);

			throw error;
		}

		return openSelector(permissions);
	};

	/**
	 * @param {{
	 *     fetchPermissions: function(object): Promise<{ canCreate: boolean }>,
	 *     showAccessError: function(object, Error): void,
	 *     openSelector: function(object, { canCreate: boolean }): Promise<OfficeSelectorItem[]>,
	 * }} steps
	 * @return {function(object): Promise<OfficeSelectorItem[]>}
	 */
	const createOpenFlowRunner = ({ fetchPermissions, showAccessError, openSelector }) => {
		let pendingFlow = null;

		return (options = {}) => {
			if (pendingFlow)
			{
				return pendingFlow;
			}

			const flow = runOpenFlow({
				fetchPermissions: () => fetchPermissions(options),
				showAccessError: (error) => showAccessError(options, error),
				openSelector: (permissions) => openSelector(options, permissions),
			});
			pendingFlow = flow;

			const release = () => {
				pendingFlow = null;
			};
			flow.then(release).catch(release);

			return flow;
		};
	};

	module.exports = {
		runOpenFlow,
		createOpenFlowRunner,
	};
});
