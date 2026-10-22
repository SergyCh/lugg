/**
 * @module more-menu/block/company/tariff-plate/src/card-set
 */
jn.define('more-menu/block/company/tariff-plate/src/card-set', (require, exports, module) => {
	const { TariffPlateStateEnum } = require('more-menu/block/company/tariff-plate/src/enum/tariff-plate-state-enum');

	/**
	 * @param {TariffData} [tariff]
	 * @return {boolean}
	 */
	const isDemoOffered = (tariff) => (
		Boolean(tariff?.isDemoAvailable) && tariff?.state === TariffPlateStateEnum.FREE.getName()
	);

	/**
	 * A subscription that is already running or paid gets a card of its own, no matter the purchase
	 * CTA; `none` gets one only while there is something to offer. `DEMO_AVAILABLE` is left out on
	 * purpose: the demo promo lives in a floating banner, not in this block.
	 *
	 * @param {SubscriptionData} [subscription]
	 * @param {typeof SubscriptionPlateStateEnum} SubscriptionState
	 * @return {boolean}
	 */
	const isSubscriptionOffered = (subscription, SubscriptionState) => {
		const state = SubscriptionState.fromCode(subscription?.state);

		if (state === SubscriptionState.NONE)
		{
			return Boolean(subscription?.cta);
		}

		return state === SubscriptionState.DEMO_ACTIVE
			|| state === SubscriptionState.PURCHASED
			|| state === SubscriptionState.EXPIRING;
	};

	/**
	 * Cards the block renders for the menu payload (ALG-01): the tariff card whenever the block is
	 * visible, the demo and the subscription cards on their own conditions. The state enum comes from
	 * the caller: the rule belongs to the block, the enum to the subscription card.
	 *
	 * @param {TariffPlateData} [tariffPlate]
	 * @param {typeof SubscriptionPlateStateEnum} SubscriptionState
	 * @return {{tariff: boolean, demo: boolean, subscription: boolean}}
	 */
	const resolveCardSet = (tariffPlate, SubscriptionState) => {
		if (!tariffPlate || !tariffPlate.visible)
		{
			return { tariff: false, demo: false, subscription: false };
		}

		const { tariff, subscription } = tariffPlate;

		return {
			tariff: true,
			demo: isDemoOffered(tariff),
			subscription: isSubscriptionOffered(subscription, SubscriptionState),
		};
	};

	module.exports = { resolveCardSet };
});
