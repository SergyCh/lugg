(() => {
	const require = (extension) => jn.require(extension);
	const { Onboarding } = require('stafftrack/check-in-v3/onboarding');
	const { enableCheckIn, loadOnboardingConfig } = require('stafftrack/check-in-v3/onboarding/api');
	const {
		LOCATION_PERMISSION_POPUP_OPEN_EVENT,
		LOCATION_PERMISSION_POPUP_REVEAL_CHECK_IN,
	} = require('stafftrack/check-in-v3/location-permission-popup/const');

	BX.onViewLoaded(async () => {
		let popupState = null;
		let wasSuccessful = false;
		let shouldRevealCheckIn = false;

		layout.setListener((eventName) => {
			if (eventName === 'onViewHidden')
			{
				if (wasSuccessful && popupState)
				{
					BX.postComponentEvent(LOCATION_PERMISSION_POPUP_OPEN_EVENT, [popupState]);
				}
				else if (shouldRevealCheckIn)
				{
					BX.postComponentEvent(LOCATION_PERMISSION_POPUP_REVEAL_CHECK_IN, []);
				}
			}
		});

		try
		{
			const config = await loadOnboardingConfig();

			void Onboarding.remember(config.type);

			void Onboarding.show({
				type: config.type,
				isPlanningServiceEnabled: config.isPlanningServiceEnabled,
				isWorkReportsEnabled: config.isWorkReportsEnabled,
				canEnableFeatures: config.canEnableFeatures,
				isGeoFeaturesAvailableByRegion: config.isGeoFeaturesAvailableByRegion,
				onActivate: async () => {
					popupState = await enableCheckIn();
					if (!popupState)
					{
						throw new Error('Failed to enable check-in');
					}
				},
				onClose: ({ wasSuccessful: success, shouldRevealCheckIn: revealCheckIn } = {}) => {
					wasSuccessful = success === true;
					shouldRevealCheckIn = revealCheckIn === true;

					layout.close();
				},
			});
		}
		catch (error)
		{
			console.error('Onboarding: failed to load config', error);
			layout.close();
		}
	});
})();
