/**
 * @module stafftrack/layout/check-in-v2/tabs/work-reports/content
 */
jn.define('stafftrack/layout/check-in-v2/tabs/work-reports/content', (require, exports, module) => {
	const { WorkReportsList } = require('timeman/work-reports/review/list');

	module.exports = {
		/** @param {WorkReportsContentProps} props */
		Content: (props) => new WorkReportsList({
			...props.preloadData,
			parentWidget: props.parentWidget,
		}),
	};
});
