/**
 * @module stafftrack/check-in-v3/timeline/src/ui/timeline-content
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/timeline-content', (require, exports, module) => {
	const { TimelineHeader } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-header');
	const { TimelineList } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-list');

	class TimelineContent extends LayoutComponent
	{
		render()
		{
			const {
				date,
				items = [],
				eventCount = 0,
				distanceMeters = 0,
				withFooterStub,
				selectedItemId,
				isDayClosed,
				onEventTap,
			} = this.props;

			return View(
				{
					testId: 'timeline-content',
					style: {
						flex: 1,
					},
				},
				TimelineHeader({
					testId: 'timeline-header',
					date,
					eventCount,
					distanceMeters,
				}),
				new TimelineList({ items, withFooterStub, selectedItemId, isDayClosed, onEventTap }),
			);
		}
	}

	module.exports = { TimelineContent };
});
