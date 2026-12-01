/**
 * @module stafftrack/check-in-v3/timeline/src/ui/timeline-header
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/timeline-header', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Indent, Component } = require('tokens');
	const { Text5 } = require('ui-system/typography/text');
	const { DateHelper } = require('stafftrack/date-helper');
	const { formatDistance } = require('stafftrack/check-in-v3/timeline/src/distance-text');
	const { createTestIdGenerator } = require('utils/test');

	// Day summary: "June 23 · 6 events · 8,4 km".
	const TimelineHeader = ({ testId, date, eventCount = 0, distanceMeters = 0 }) => {
		const getTestId = createTestIdGenerator({ prefix: testId });

		const parts = [
			DateHelper.formatDayMonth(date),
			Loc.getMessagePlural('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_EVENTS_COUNT', eventCount, {
				'#COUNT#': eventCount,
			}),
			formatDistance(distanceMeters),
		];

		return View(
			{
				testId: getTestId(),
				style: {
					marginBottom: Indent.XL3.toNumber(),
					paddingHorizontal: Component.paddingLr.toNumber(),
				},
			},
			Text5({
				testId: getTestId('summary'),
				text: parts.join(' · '),
				color: Color.base4,
			}),
		);
	};

	module.exports = { TimelineHeader };
});
