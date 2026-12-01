/**
 * @module stafftrack/check-in-v3/onboarding/src/slides-config
 */
jn.define('stafftrack/check-in-v3/onboarding/src/slides-config', (require, exports, module) => {
	const { Loc } = require('loc');
	const { makeLibraryImagePath } = require('asset-manager');
	const { getEmployeeSlidesConfig } = require('stafftrack/check-in-v3/onboarding/src/slides-config-employee');
	const { ONBOARDING_TYPE } = require('stafftrack/check-in-v3/onboarding/const');

	const ENABLE_BUTTON_TEXT = Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_BUTTON');

	/** @type {OnboardingSlideConfig[]} */
	const SLIDES_CONFIG = [
		{
			id: 'slide-1',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_1_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_1_DESCRIPTION'),
			image: makeLibraryImagePath('map.png', 'onboarding', 'stafftrack', false),
			buttonText: ENABLE_BUTTON_TEXT,
			requireGeoFeatures: true,
		},
		{
			id: 'slide-2',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_2_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_2_DESCRIPTION'),
			image: makeLibraryImagePath('route.png', 'onboarding', 'stafftrack', false),
			buttonText: ENABLE_BUTTON_TEXT,
			requireGeoFeatures: true,
		},
		{
			id: 'slide-3',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_3_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_3_DESCRIPTION'),
			image: makeLibraryImagePath('report.png', 'onboarding', 'stafftrack', false),
			buttonText: ENABLE_BUTTON_TEXT,
			requiresPlanningService: true,
		},
		{
			id: 'slide-4',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_4_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_4_DESCRIPTION'),
			image: makeLibraryImagePath('calendar.png', 'onboarding', 'stafftrack', false),
			buttonText: ENABLE_BUTTON_TEXT,
		},
		{
			id: 'slide-5',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_5_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_5_DESCRIPTION'),
			image: makeLibraryImagePath('timeline.png', 'onboarding', 'stafftrack', false),
			buttonText: ENABLE_BUTTON_TEXT,
			requireGeoFeatures: true,
		},
		{
			id: 'slide-6',
			title: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_6_TITLE'),
			description: Loc.getMessage('STAFFTRACKMOBILE_CHECK_IN_ONBOARDING_SLIDE_6_DESCRIPTION'),
			image: makeLibraryImagePath('worktime.png', 'onboarding', 'stafftrack', false),
			buttonText: ENABLE_BUTTON_TEXT,
			requireGeoFeatures: true,
		},
	];

	/**
	 * @param {object} [options]
	 * @param {OnboardingType} [options.type='manager']
	 * @param {boolean} [options.isPlanningServiceEnabled=true]
	 * @param {boolean} [options.isWorkReportsEnabled=false]
	 * @param {boolean} [options.isGeoFeaturesAvailableByRegion=true]
	 * @returns {OnboardingSlideConfig[]}
	 */
	function getSlidesConfig({
		type = ONBOARDING_TYPE.MANAGER,
		isPlanningServiceEnabled = true,
		isWorkReportsEnabled = false,
		isGeoFeaturesAvailableByRegion = true,
	} = {})
	{
		if (type === ONBOARDING_TYPE.EMPLOYEE)
		{
			return getEmployeeSlidesConfig({ isWorkReportsEnabled });
		}

		return SLIDES_CONFIG.filter((slide) => {
			if (!isPlanningServiceEnabled && slide.requiresPlanningService)
			{
				return false;
			}

			if (!isGeoFeaturesAvailableByRegion && slide.requireGeoFeatures)
			{
				return false;
			}

			return true;
		});
	}

	module.exports = {
		SLIDES_CONFIG,
		getSlidesConfig,
	};
});
