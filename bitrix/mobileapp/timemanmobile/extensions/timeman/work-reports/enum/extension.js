/**
 * @module timeman/work-reports/enum
 */
jn.define('timeman/work-reports/enum', (require, exports, module) => {
	const { ApproveStatusEnum } = require('timeman/work-reports/enum/src/approve-status');
	const { GptReportTitleEnum } = require('timeman/work-reports/enum/src/gpt-report-title');
	const { ReportTypeEnum } = require('timeman/work-reports/enum/src/report-type');

	module.exports = {
		ApproveStatusEnum,
		GptReportTitleEnum,
		ReportTypeEnum,
	};
});
