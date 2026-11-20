/**
 * @module im/messenger/lib/integration/mobile/vibecode
 *
 * Integration point for the vibecodeconnector (cloud) team.
 *
 * This file is the isolated area for free modification. immobile only renders
 * the button and invokes onClick. Badge value is delivered to the native badge
 * registry by code (`vibecode`) via Application.setBadges. All click handling,
 * popup opening, navigation, instrumentation, etc. is supposed to live here.
 *
 * Contract:
 * - onClick(): invoked when the user taps the button.
 * - recount(): fetches the actual number of new apps and pushes it to the
 *   native badge registry when it changed (see ALG-01). Triggered on messenger
 *   activation (app active) and when the catalog view is shown again after an
 *   app opened over it.
 */
jn.define('im/messenger/lib/integration/mobile/vibecode', (require, exports, module) => {
	const { serviceLocator } = require('im/messenger/lib/di/service-locator');
	const { Feature } = require('im/messenger/lib/feature');
	const { EventType } = require('im/messenger/const/event-type');
	const { getLogger } = require('im/messenger/lib/logger');
	const { requireLazy } = require('require-lazy');
	const { showErrorToast } = require('toast/error');
	const { RunActionExecutor } = require('rest/run-action-executor');

	const logger = getLogger('integration--vibecode');

	const BadgeCode = 'vibecode';
	const GET_NEW_APPS_COUNT_ACTION = 'vibecodeconnector.Catalog.getNewAppsCount';

	/** @type {number|null} */
	let newAppsCount = null;
	let recountInFlight = false;
	let recountPending = false;

	/**
	 * Button tap handler.
	 * @return {Promise<void>}
	 */
	async function onClick()
	{
		const parentWidget = serviceLocator.get('recent-manager')?.recentGetter?.getCurrentRecent() ?? PageManager;

		try
		{
			const { VibeCodeCatalogOpener } = await requireLazy('vibecode/catalog/opener');
			const widget = await VibeCodeCatalogOpener.open({ parentWidget });

			if (!widget)
			{
				logger.error('onClick: failed to open vibecode catalog');
				showErrorToast({}, parentWidget);

				return;
			}

			// Returning from an app opened over the catalog fires neither app-active nor
			// a reliable view.show, so recount on view.close (catalog dismissed) to refresh
			// the messenger badge; view.show still covers other re-show cases.
			widget.on?.(EventType.view.show, () => {
				void recount();
			});
			widget.on?.(EventType.view.close, () => {
				void recount();
			});
		}
		catch (error)
		{
			logger.error('onClick: failed to open vibecode catalog', error);
			showErrorToast({}, parentWidget);
		}
	}

	/**
	 * ALG-01 badge lifecycle decision. Pure: no network or native side effects.
	 * @param {number|null} previousCount
	 * @param {number} count
	 * @return {{ shouldSetBadge: boolean, count: number }}
	 */
	function resolveBadgeUpdate(previousCount, count)
	{
		if (count === previousCount)
		{
			return { shouldSetBadge: false, count };
		}

		return { shouldSetBadge: true, count };
	}

	/**
	 * Fetches the actual new apps count, bypassing cache.
	 * @return {Promise<number>}
	 */
	async function fetchNewAppsCount()
	{
		const response = await (new RunActionExecutor(GET_NEW_APPS_COUNT_ACTION, {})).call(false);
		const errors = Array.isArray(response?.errors) ? response.errors : [];
		if (errors.length > 0)
		{
			throw response;
		}

		const count = Number(response?.data?.count);

		return (Number.isInteger(count) && count > 0 ? count : 0);
	}

	/**
	 * ALG-01: recount and push to the native badge registry if the value changed.
	 * @return {Promise<void>}
	 */
	async function recount()
	{
		if (recountInFlight)
		{
			// A recount is running with a value read before the latest event; defer one
			// more pass so the last trigger is reflected instead of being dropped.
			recountPending = true;

			return;
		}

		recountInFlight = true;
		recountPending = false;
		try
		{
			const count = await fetchNewAppsCount();
			const { shouldSetBadge } = resolveBadgeUpdate(newAppsCount, count);
			if (shouldSetBadge)
			{
				newAppsCount = count;
				Application.setBadges({ [BadgeCode]: count });
			}
		}
		catch (error)
		{
			logger.error('recount: failed to update vibecode badge', error);
		}
		finally
		{
			// Re-run when an event arrived mid-flight, including after a failed request,
			// so the latest trigger is not dropped.
			const shouldRecount = recountPending;
			recountInFlight = false;
			recountPending = false;

			if (shouldRecount)
			{
				void recount();
			}
		}
	}

	if (Feature.isVibecodeButtonAvailable)
	{
		BX.addCustomEvent(EventType.app.active, () => {
			void recount();
		});
		// Pull-to-refresh (and resume/reconnect refreshes) complete with this event,
		// so recount to keep the messenger badge in sync with the catalog.
		BX.addCustomEvent(EventType.messenger.afterRefreshSuccess, () => {
			void recount();
		});
		void recount();
	}

	module.exports = {
		onClick,
		recount,
		resolveBadgeUpdate,
	};
});
