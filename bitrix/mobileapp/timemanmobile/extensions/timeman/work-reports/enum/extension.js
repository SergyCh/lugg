/**
 * @module timeman/work-reports/enum
 */
jn.define('timeman/work-reports/enum', (require, exports, module) => {
	const { ApproveStatusEnum } = require('timeman/work-reports/enum/src/approve-status');
	const { AutoReportInProgressTextEnum } = require('timeman/work-reports/enum/src/auto-report/in-progress-text');
	const { AutoReportTitleEnum } = require('timeman/work-reports/enum/src/auto-report/title');
	const { RecordReportTypeEnum } = require('timeman/work-reports/enum/src/record-report-type');
	const { ReportTypeEnum } = require('timeman/work-reports/enum/src/report-type');

	module.exports = {
		ApproveStatusEnum,
		AutoReportInProgressTextEnum,
		AutoReportTitleEnum,
		RecordReportTypeEnum,
		ReportTypeEnum,
	};
});
