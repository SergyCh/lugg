/**
 * @module stafftrack/check-in-v3/timeline
 */
jn.define('stafftrack/check-in-v3/timeline', (require, exports, module) => {
	const { TimelineContent } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-content');
	const {
		TimelineBottomSheet,
		getTimelineSheetHeight,
		STAY_VERDICT_EVENT,
	} = require('stafftrack/check-in-v3/timeline/src/bottom-sheet');

	module.exports = {
		TimelineContent,
		TimelineBottomSheet,
		getTimelineSheetHeight,
		STAY_VERDICT_EVENT,
	};
});
