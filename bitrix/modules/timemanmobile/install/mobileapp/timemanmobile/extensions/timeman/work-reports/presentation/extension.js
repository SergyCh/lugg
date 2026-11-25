/**
 * @module timeman/work-reports/presentation
 */
jn.define('timeman/work-reports/presentation', (require, exports, module) => {
	const { RecordReportTypeEnum } = require('timeman/work-reports/enum');

	/**
	 * @param {ReportSettings} [settings]
	 * @returns {RecordReportPresentationFlags}
	 */
	function flagsFromSettings(settings)
	{
		if (!settings?.isReportGenerationAvailable || !settings?.isReportsSettingTurnedOn)
		{
			return { hasGpt: false, hasAutoReport: false };
		}

		if (settings.hasAiReportAccess)
		{
			return { hasGpt: true, hasAutoReport: false };
		}

		return { hasGpt: false, hasAutoReport: true };
	}

	/**
	 * @param {RecordReportTypeEnum} recordType
	 * @param {ReportSettings} [settings]
	 * @returns {RecordReportPresentationFlags}
	 */
	function getReportCardFlags(recordType, settings)
	{
		if (recordType?.equal(RecordReportTypeEnum.AI_REPORT))
		{
			return { hasGpt: true, hasAutoReport: false };
		}

		if (recordType?.equal(RecordReportTypeEnum.ROBOT_REPORT))
		{
			return { hasGpt: false, hasAutoReport: true };
		}

		return flagsFromSettings(settings);
	}

	/**
	 * @param {ReportSettings} [settings]
	 * @returns {RecordReportPresentationFlags}
	 */
	function getReportBannerFlags(settings)
	{
		return flagsFromSettings(settings);
	}

	module.exports = {
		getReportCardFlags,
		getReportBannerFlags,
	};
});
