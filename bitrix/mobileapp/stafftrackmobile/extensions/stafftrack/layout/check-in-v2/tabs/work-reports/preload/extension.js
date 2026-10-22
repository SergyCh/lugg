/**
 * @module stafftrack/layout/check-in-v2/tabs/work-reports/preload
 */
jn.define('stafftrack/layout/check-in-v2/tabs/work-reports/preload', (require, exports, module) => {
	const { WorkReportsApi } = require('timeman/work-reports/api');

	/** @returns {Promise<WorkReportsPreloadData>} */
	async function preload()
	{
		try
		{
			const report = await new WorkReportsApi().getPendingDraft();

			return {
				draftReport: report?.id > 0 ? report : null,
			};
		}
		catch (e)
		{
			console.error(e);

			return { draftReport: null };
		}
	}

	module.exports = { preload };
});
