/**
 * @module more-menu/block/company/src/select-floating-banner
 */
jn.define('more-menu/block/company/src/select-floating-banner', (require, exports, module) => {
	const { SubscriptionState } = require('more-menu/block/company/tariff-plate/subscription/plate');

	const FloatingBannerId = {
		USERS: 'users',
		SUBSCRIPTION: 'subscription',
	};

	/**
	 * Picks at most one floating banner for the more menu screen.
	 * @param {?{ usersBannerEnabled: boolean }} floatingPromo
	 * @param {?boolean} canInvite
	 * @param {?{ visible: boolean, subscription: ?{ state: string } }} tariffPlate
	 * @returns {?string} one of FloatingBannerId values
	 */
	function selectFloatingBanner(floatingPromo, canInvite, tariffPlate)
	{
		if (floatingPromo?.usersBannerEnabled && canInvite)
		{
			return FloatingBannerId.USERS;
		}

		const subscriptionState = tariffPlate?.subscription?.state;

		if (tariffPlate?.visible && subscriptionState === SubscriptionState.DEMO_AVAILABLE.getName())
		{
			return FloatingBannerId.SUBSCRIPTION;
		}

		return null;
	}

	module.exports = { selectFloatingBanner, FloatingBannerId };
});
