/**
 * @module stafftrack/check-in-v3/timeline/src/ui/timeline-content
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/timeline-content', (require, exports, module) => {
	const { TimelineHeader } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-header');
	const { GeoPermissionPlaque } = require('stafftrack/check-in-v3/timeline/src/ui/geo-permission-plaque');
	const { TimelineList } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-list');

	// The plaque scrolls away with the ribbon while the header of the day stays, so it is drawn by the list at
	// the head of its rows. The content decides what the plaque is and hands the list a render of it.
	const renderGeoPermissionPlaque = () => GeoPermissionPlaque({ testId: 'timeline-geo-permission-plaque' });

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
				showGeoPermissionPlaque = false,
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
				new TimelineList({
					items,
					withFooterStub,
					selectedItemId,
					isDayClosed,
					onEventTap,
					renderGeoPermissionPlaque: showGeoPermissionPlaque ? renderGeoPermissionPlaque : null,
				}),
			);
		}
	}

	module.exports = { TimelineContent };
});
