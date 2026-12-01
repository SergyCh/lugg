/**
 * @module stafftrack/office-selector
 */
jn.define('stafftrack/office-selector', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { withCurrentDomain } = require('utils/url');
	const { Color } = require('tokens');
	const { Icon } = require('ui-system/blocks/icon');
	const { showErrorToast } = require('toast');
	const { BaseSelectorEntity } = require('selector/widget/entity');
	const { OFFICE_ENTITY_ID } = require('stafftrack/office-selector/src/result');
	const { buildSelectorProps, buildSelectorEvents } = require('stafftrack/office-selector/src/open-options');
	const {
		fetchOfficePermissions,
		OfficeSelectorAccessError,
		OFFICE_SELECTOR_NETWORK_ERROR,
	} = require('stafftrack/office-selector/src/api');
	const { createOpenFlowRunner } = require('stafftrack/office-selector/src/open-flow');
	const { createOfficeCreationHandler } = require('stafftrack/office-selector/src/create-handler');
	const { applyCreationPermission } = require('stafftrack/office-selector/src/creation');
	const { createSelectingCreationHandler } = require('stafftrack/office-selector/src/created-office');

	const OFFICE_ICON_SIZE = 24;

	class OfficeSelector extends BaseSelectorEntity
	{
		static getEntityId()
		{
			return OFFICE_ENTITY_ID;
		}

		static getContext()
		{
			return 'mobile-stafftrack-office';
		}

		static getTitle()
		{
			return Loc.getMessage('M_STAFFTRACK_OFFICE_SELECTOR_TITLE');
		}

		static getStartTypingText()
		{
			return Loc.getMessage('M_STAFFTRACK_OFFICE_SELECTOR_START_TYPING');
		}

		static getEntitiesOptions(providerOptions, entityIds)
		{
			return [
				{
					id: entityIds[0],
					options: providerOptions || {},
					searchable: true,
					dynamicLoad: true,
					dynamicSearch: true,
				},
			];
		}

		static isCreationEnabled()
		{
			return false;
		}

		static prepareItemForDrawing(entity)
		{
			const avatar = {
				hideOutline: true,
				placeholder: {
					type: 'svg',
					backgroundColor: Color.accentSoftBlue3.toHex(),
					svg: {
						named: Icon.COMPANY.getIconName(),
						size: OFFICE_ICON_SIZE,
						tintColor: Color.accentMainPrimary.toHex(),
					},
				},
			};

			if (Type.isStringFilled(entity?.avatar))
			{
				avatar.uri = withCurrentDomain(entity.avatar);
			}

			return {
				useLetterImage: false,
				avatar,
			};
		}
	}

	const openSelectorWidget = (options, permissions) => new Promise((resolve, reject) => {
		const props = buildSelectorProps(options);
		const creationPermissions = options?.allowCreation === false ? { canCreate: false } : permissions;
		let selector = null;
		const createOffice = createOfficeCreationHandler({
			getParentWidget: () => selector?.widget ?? options?.parentWidget,
		});
		const createAndSelectOffice = createSelectingCreationHandler(() => selector, createOffice);
		selector = OfficeSelector.make({
			...props,
			events: {
				...buildSelectorEvents(
					props.allowMultipleSelection,
					resolve,
					createOffice.isCreating,
					options?.excludedIds,
				),
				onWidgetCreated: () => applyCreationPermission(selector, creationPermissions, createAndSelectOffice),
				onViewShown: createAndSelectOffice.onSelectorShown,
			},
		});

		selector.show({}, options?.parentWidget).catch(reject);
	});

	/**
	 * @type {function({
	 *     multiple?: boolean,
	 *     selectedIds?: number[],
	 *     excludedIds?: number[],
	 *     allowCreation?: boolean,
	 *     parentWidget?: object,
	 * }=): Promise<OfficeSelectorItem[]>}
	 */
	const openOfficeSelector = createOpenFlowRunner({
		fetchPermissions: () => fetchOfficePermissions(),
		showAccessError: (options) => showErrorToast(
			{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_SELECTOR_ACCESS_ERROR') },
			options?.parentWidget,
		),
		openSelector: (options, permissions) => openSelectorWidget(options, permissions),
	});

	module.exports = {
		OfficeSelector,
		openOfficeSelector,
		OfficeSelectorAccessError,
		OFFICE_SELECTOR_NETWORK_ERROR,
	};
});
