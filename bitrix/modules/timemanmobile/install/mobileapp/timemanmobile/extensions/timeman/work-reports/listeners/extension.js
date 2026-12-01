/**
 * @module timeman/work-reports/listeners
 */
jn.define('timeman/work-reports/listeners', (require, exports, module) => {
	const { ComponentHelper } = require('helpers/component');
	const { getFeatureFlags, FeatureFlagType } = require('feature-flag');
	const { requireLazy } = require('require-lazy');
	const { toNumber } = require('utils/number');

	const subscribeDayCloseListener = () => {
		getFeatureFlags()
			.then(({ data }) => {
				const isEnabled = data[FeatureFlagType.WORK_REPORTS] && data[FeatureFlagType.WORK_REPORTS_WITH_AI];
				if (!isEnabled)
				{
					return;
				}

				BX.addCustomEvent('OnTimemanDayHasBeenChanged', (payload) => {
					if (payload?.action !== 'close')
					{
						return;
					}

					const rawId = payload?.data?.ID;
					const recordId = rawId ? Number(rawId) : null;

					ComponentHelper.openLayout({
						name: 'timeman:workday-report',
						canOpenInDefault: true,
						object: 'layout',
						componentParams: {
							recordId,
						},
						widgetParams: {
							modal: true,
							backdrop: {
								adoptHeightByKeyboard: true,
								bounceEnable: true,
								forceDismissOnSwipeDown: true,
								hideNavigationBar: true,
								horizontalSwipeAllowed: false,
								onlyMediumPosition: false,
								shouldResizeContent: true,
								showOnTop: false,
								swipeAllowed: false,
								swipeContentAllowed: false,
							},
						},
					});
				});
			}).catch(console.error);
	};

	/**
	 * @param {OpenReportParams} params
	 * @returns {Promise<void>}
	 */
	const openReportCard = async (params) => {
		const { openReport } = await requireLazy('timeman:work-reports/actions', false) ?? {};

		await openReport?.(params);
	};

	/**
	 * The command to show a report, published by whoever recognised the report behind a notification or a
	 * link. Where it came from is none of the listener's business: the ids and the address they were read
	 * from are all it reads, and the ids cross the bridge from the web context as strings.
	 *
	 * Whether the reports domain may show the card at all is decided by the entry point: it is the one
	 * place both ways into the card pass through, and the one that can send the link to the portal page
	 * instead.
	 */
	const subscribeReportOpenListener = () => {
		BX.addCustomEvent('timemanbackground::report::open', (payload) => {
			const reportId = toNumber(payload?.reportId);
			if (reportId > 0)
			{
				openReportCard({
					reportId,
					userId: toNumber(payload?.userId),
					url: payload?.url,
				}).catch(console.error);
			}
		});
	};

	module.exports = { subscribeDayCloseListener, subscribeReportOpenListener };
});
