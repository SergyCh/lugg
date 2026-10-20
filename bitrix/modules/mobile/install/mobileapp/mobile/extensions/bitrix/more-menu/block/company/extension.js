/**
 * @module more-menu/block/company
 */
jn.define('more-menu/block/company', (require, exports, module) => {
	const { isModuleInstalled } = require('module');

	const { Area } = require('ui-system/layout/area');
	const { CardList } = require('ui-system/layout/card-list');

	const { BitrixAnswers } = require('more-menu/block/company/bitrix-answers');
	const { WhatsNewButton } = require('more-menu/block/company/whats-new');
	const { MoreMenuUsers } = require('more-menu/block/company/users');
	const { ImplementationSpecialists } = require('more-menu/block/company/specialists');
	const { PersonalAccountSection } = require('more-menu/block/company/personal-account');
	const { PurchasesSection } = require('more-menu/block/company/purchases');
	const { SupportButton } = require('more-menu/block/company/support');
	const { SupportBanners } = require('more-menu/block/company/support-banners');
	const { Integrator } = require('more-menu/block/company/integrator');
	const { TariffPlate } = require('more-menu/block/company/tariff-plate');
	const { TariffPlateDebug } = require('more-menu/block/company/tariff-plate-debug');
	const { selectFloatingBanner, FloatingBannerId } = require('more-menu/block/company/src/select-floating-banner');
	const { checkFeatureFlag, FeatureFlagType } = require('feature-flag');

	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { PureComponent } = require('layout/pure-component');

	/**
	 * @typedef {Object} CompanyInfo
	 * @property {array} users
	 * @property {number} totalUsersCount
	 * @property {boolean} canInvite
	 */

	/**
	 * @typedef {Object} LicenseInfo
	 * @property {string} licenseName
	 * @property {?number} tillDate Unix timestamp or null
	 * @property {boolean} isDemo
	 * @property {boolean} isLicenseExpired
	 * @property {boolean} isLicenseAlmostExpired
	 * @property {string} type
	 * @property {boolean} isFreeLicense
	 * @property {boolean} isEnterprise
	 * @property {boolean} isDemoTrialAvailable
	 */

	/**
	 * @typedef {Object} SupportBannersInfo
	 * @property {boolean} shouldShow
	 * @property {string} formCode
	 */

	/**
	 * @typedef {Object} IntegratorInfo
	 * @property {string} state promo | connected
	 */

	/**
	 * @class MoreMenuCompany
	 */
	class MoreMenuCompany extends PureComponent
	{
		/**
		 * @param props
		 * @param {CompanyInfo} props.company
		 * @param {LicenseInfo} props.license
		 * @param {number} props.supportBotId
		 * @param {SupportBannersInfo|null} props.supportBanners
		 * @param {object|null} props.implementationSpecialists implementationSpecialists section, null when unavailable
		 * @param {IntegratorInfo|null} props.integrator
		 * @param {object|null} props.tariffPlate
		 * @param {object} props.layout
		 * @param {boolean} props.canUseSupport
		 * @param {boolean} props.canInvite
		 * @param {boolean} props.canUseTelephony
		 * @param {boolean} props.shouldShowWhatsNew
		 * @param {boolean} props.shouldShowBitrixAnswers
		 * @param {boolean} props.canUsePersonalAccount
		 * @param {array} props.personalAccountCompanies
		 * @param {boolean} props.canUsePurchases
		 * @param {string} props.testId
		 * @param {string} props.helpdeskUrl
		 * @param {object} props.counters
		 * @param {function} props.onWhatsNewCounterChange
		 * @param {function} props.onSpecialistsRefresh reloads the menu after a specialists action
		 * @param {function} props.onIntegratorChange
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: props.testId,
			});

			this.state = {
				showResultYearButton: false,
				showTariffPlateDebug: false,
			};
		}

		componentDidMount()
		{
			checkFeatureFlag(FeatureFlagType.TARIFF_MENU_DEMO_MODE)
				.then((enabled) => {
					if (enabled)
					{
						this.setState({ showTariffPlateDebug: true });
					}
				})
				.catch(console.error)
			;
		}

		render()
		{
			const {
				canUseSupport,
				helpdeskUrl,
				supportBotId,
			} = this.props;

			return Area(
				{
					excludePaddingSide: {
						bottom: true,
					},
				},
				CardList(
					{
						withScroll: false,
					},
					this.#renderTariffPlate(),
					this.#renderMoreMenuUsers(),
					this.#renderImplementationSpecialists(),
					this.#renderPurchases(),
					this.#renderPersonalAccount(),
					this.#renderBitrixAnswers(),
					this.#renderWhatsNewButton(),
					(canUseSupport || helpdeskUrl) && new SupportButton({
						testId: this.getTestId('support-button-2'),
						canUseSupport,
						helpdeskUrl,
						supportBotId,
					}),
					this.#renderSupportBanners(),
					this.#renderIntegrator(),
				),
			);
		}

		#renderWhatsNewButton()
		{
			const { shouldShowWhatsNew, onWhatsNewCounterChange } = this.props;

			if (!shouldShowWhatsNew)
			{
				return null;
			}

			return WhatsNewButton({
				testId: this.getTestId('whats-new-button'),
				onCounterChange: onWhatsNewCounterChange,
			});
		}

		#renderTariffPlate()
		{
			const { layout, tariffPlate } = this.props;
			const testId = this.getTestId('tariff-plate');

			if (this.state.showTariffPlateDebug)
			{
				return new TariffPlateDebug({ layout, testId });
			}

			return new TariffPlate({ tariffPlate, layout, testId });
		}

		#renderBitrixAnswers()
		{
			const { shouldShowBitrixAnswers } = this.props;

			if (!shouldShowBitrixAnswers)
			{
				return null;
			}

			return new BitrixAnswers({
				testId: this.getTestId('bitrix-answers'),
			});
		}

		#renderIntegrator()
		{
			const { integrator } = this.props;

			if (!integrator)
			{
				return null;
			}

			return new Integrator({
				integrator,
				testId: this.getTestId('integrator'),
				onIntegratorChange: this.props.onIntegratorChange,
			});
		}

		#renderSupportBanners()
		{
			const { shouldShow, formCode } = this.props.supportBanners || {};

			if (!shouldShow)
			{
				return null;
			}

			return new SupportBanners({
				formCode,
			});
		}

		#renderMoreMenuUsers()
		{
			const {
				layout,
				company,
				canInvite,
				canUseTelephony,
				counters,
			} = this.props;

			if (!this.#isIntranetInstalled() || !company)
			{
				return null;
			}

			return new MoreMenuUsers({
				company,
				layout,
				canInvite,
				canUseTelephony,
				testId: this.getTestId('users'),
				counters,
			});
		}

		#renderImplementationSpecialists()
		{
			const { implementationSpecialists, layout, onSpecialistsRefresh } = this.props;

			if (!implementationSpecialists)
			{
				return null;
			}

			return new ImplementationSpecialists({
				section: implementationSpecialists,
				layout,
				testId: this.getTestId('specialists'),
				onRefresh: onSpecialistsRefresh,
			});
		}

		#renderPersonalAccount()
		{
			const { canUsePersonalAccount, personalAccountCompanies, layout } = this.props;

			if (!canUsePersonalAccount)
			{
				return null;
			}

			return new PersonalAccountSection({
				layout,
				companies: personalAccountCompanies,
				testId: this.getTestId('personal-account'),
			});
		}

		#renderPurchases()
		{
			const { canUsePurchases, layout } = this.props;

			if (!canUsePurchases)
			{
				return null;
			}

			return new PurchasesSection({
				layout,
				testId: this.getTestId('purchases'),
			});
		}

		#isIntranetInstalled()
		{
			return isModuleInstalled('intranet');
		}
	}

	MoreMenuCompany.propTypes = {
		company: PropTypes.object,
		implementationSpecialists: PropTypes.object,
		license: PropTypes.object,
		supportBotId: PropTypes.number,
		integrator: PropTypes.object,
		tariffPlate: PropTypes.object,
		layout: PropTypes.object.isRequired,
		canUseSupport: PropTypes.bool,
		canInvite: PropTypes.bool,
		canUseTelephony: PropTypes.bool,
		shouldShowWhatsNew: PropTypes.bool,
		shouldShowBitrixAnswers: PropTypes.bool,
		canUsePersonalAccount: PropTypes.bool,
		personalAccountCompanies: PropTypes.array,
		canUsePurchases: PropTypes.bool,
		testId: PropTypes.string,
		helpdeskUrl: PropTypes.string,
		counters: PropTypes.object,
		onWhatsNewCounterChange: PropTypes.func,
		onSpecialistsRefresh: PropTypes.func,
		onIntegratorChange: PropTypes.func,
	};

	module.exports = {
		MoreMenuCompany,
		// the rule chooses between the banners of this block and reasons about its own data, while
		// mounting the chosen one belongs to the screen
		selectFloatingBanner,
		FloatingBannerId,
	};
});
