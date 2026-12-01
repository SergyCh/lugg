/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/search
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/search', (require, exports, module) => {
	const { SearchLayout, PresetType } = require('layout/ui/search-bar');
	const { Loc } = require('loc');
	const { requireLazy } = require('require-lazy');
	const { Type } = require('type');
	const { PropTypes } = require('utils/validation');
	const { CheckInV3Analytics, OpenTabElementEnum } = require('stafftrack/check-in-v3/analytics');

	const PresetId = {
		MY_DEPARTMENT: 'my_department',
		EMPLOYEES_DEPARTMENTS: 'stafftrack-check-in-shifts-search-employees-departments-preset',
	};
	const MIN_SEARCH_LENGTH = 3;

	const PRESET_TO_OPEN_TAB_ELEMENT = {
		[PresetId.MY_DEPARTMENT]: OpenTabElementEnum.DEPARTMENT_CHECKINS,
		[PresetId.EMPLOYEES_DEPARTMENTS]: OpenTabElementEnum.OTHER_EMPLOYEES_CHECKINS,
	};

	class Search
	{
		/** @type {LayoutWidget|null} */
		#layout = null;
		/** @type {CheckInV3SearchProps['onShow']|null} */
		#onShow = null;
		/** @type {CheckInV3SearchProps['onHide']|null} */
		#onHide = null;
		/** @type {CheckInV3SearchProps['onSearch']|null} */
		#onSearch = null;
		/** @type {CheckInV3SearchProps['onCancel']|null} */
		#onCancel = null;
		#currentPresetId = PresetId.MY_DEPARTMENT;
		/** @type {Array<CheckInV3SearchEntity>} */
		#selectedEntities = [];
		/** @type {SearchLayout|null} */
		#searchLayout = null;

		/**
		 * @param {CheckInV3SearchProps} props
		 */
		constructor(props)
		{
			PropTypes.validate(Search.propTypes, props, 'Search');

			this.#layout = props.layout;
			this.#onShow = props.onShow;
			this.#onHide = props.onHide;
			this.#onSearch = props.onSearch;
			this.#onCancel = props.onCancel;
			this.searchText = '';

			const selectorPreset = props.isCheckInV3StaffSelectorEnabled
				? {
					type: PresetType.BUTTON,
					onButtonClick: () => this.#showDepartmentSelector(),
				}
				: {
					disabled: true,
					badgeComingSoon: true,
				};

			this.#searchLayout = new SearchLayout({
				id: 'stafftrack_check_in_map_search',
				layout: this.#layout,
				presets: [
					{
						id: PresetId.MY_DEPARTMENT,
						name: Loc.getMessage('M_STAFFTRACK_CHECK_IN_SEARCH_PRESET_DEPARTMENT'),
						default: true,
					},
					{
						id: PresetId.EMPLOYEES_DEPARTMENTS,
						name: Loc.getMessage('M_STAFFTRACK_CHECK_IN_SEARCH_PRESET_EMPLOYEES'),
						default: false,
						...selectorPreset,
					},
				],
				presetId: this.#currentPresetId,
				isActivePresetRequired: true,
				onShow: this.#handleShow.bind(this),
				onHide: this.#handleHide.bind(this),
				onSearch: this.#handleSearch.bind(this),
				onCancel: this.#handleCancel.bind(this),
			});
			// SearchLayout does not dispatch onSearch for one- or two-character queries.
			this.#searchLayout.nativeSearchField.on('textChanged', ({ text = '' }) => {
				if (text.trim().length < MIN_SEARCH_LENGTH && this.hasSearchText())
				{
					this.#handleSearch({ text });
				}
			});
		}

		/** @return {ReturnType<SearchLayout['getSearchButton']>|null} */
		getSearchButton()
		{
			return this.#searchLayout?.getSearchButton() ?? null;
		}

		/** @return {void} */
		close()
		{
			this.#searchLayout?.close();
		}

		/** @return {boolean} */
		hasSearchText()
		{
			return this.searchText.length >= MIN_SEARCH_LENGTH;
		}

		/**
		 * @param {Pick<CheckInV3Employee, 'name'|'firstName'|'lastName'|'secondName'>} employee
		 * @return {boolean}
		 */
		matchesEmployee(employee)
		{
			if (!this.hasSearchText())
			{
				return true;
			}

			const { name, firstName, lastName, secondName } = employee;
			const haystack = [name, firstName, lastName, secondName].filter(Boolean).join(' ').toLowerCase();

			return (
				this.searchText
					.toLowerCase()
					.split(/\s+/)
					.filter(Boolean)
					.every((token) => haystack.includes(token))
			);
		}

		/** @return {void} */
		#handleShow()
		{
			this.#onShow?.();
		}

		/** @return {void} */
		#handleHide()
		{
			this.#onHide?.();
		}

		/**
		 * @param {{ text?: string|null, presetId?: string|null }} params
		 * @return {void}
		 */
		#handleSearch({ text, presetId })
		{
			const hadSearchText = this.hasSearchText();
			const nextPresetId = presetId || this.#currentPresetId;
			const presetChanged = nextPresetId !== this.#currentPresetId;

			this.searchText = (text || '').trim();
			this.#currentPresetId = nextPresetId;

			if (this.#currentPresetId === PresetId.MY_DEPARTMENT)
			{
				this.#selectedEntities = [];
			}

			if (presetChanged)
			{
				const element = PRESET_TO_OPEN_TAB_ELEMENT[this.#currentPresetId];
				if (element)
				{
					CheckInV3Analytics.sendOpenTab(element);
				}

				this.#onSearch?.({ entities: this.#selectedEntities });
			}
			else if (this.hasSearchText() || hadSearchText)
			{
				this.#onSearch?.();
			}
		}

		/** @return {void} */
		#handleCancel()
		{
			const hadSearchText = this.hasSearchText();
			const hadEntities = Type.isArrayFilled(this.#selectedEntities);

			this.searchText = '';
			this.#currentPresetId = PresetId.MY_DEPARTMENT;
			this.#selectedEntities = [];

			if (hadEntities)
			{
				this.#onSearch?.({ entities: [] });
			}
			else if (hadSearchText)
			{
				this.#onCancel?.();
			}
		}

		/**
		 * @param {Array<Pick<NestedDepartmentSelectorTreeItem, 'id'|'entityId'>>|null|undefined} selectedItems
		 * @return {void}
		 */
		#onDepartmentSelectorClose(selectedItems)
		{
			const items = Type.isArrayFilled(selectedItems) ? selectedItems : [];
			const entities = items.map(({ entityId, id }) => ({ type: entityId, id }));
			const entitiesChanged = this.#haveEntitiesChanged(this.#selectedEntities, entities);

			this.#selectedEntities = entities;

			if (!Type.isArrayFilled(items))
			{
				this.#searchLayout.resetActivePreset();

				return;
			}

			if (this.#currentPresetId !== PresetId.EMPLOYEES_DEPARTMENTS)
			{
				this.#searchLayout.setActivePreset(PresetId.EMPLOYEES_DEPARTMENTS);

				return;
			}

			if (entitiesChanged)
			{
				this.#onSearch?.({ entities: this.#selectedEntities });
			}
		}

		/**
		 * @param {Array<CheckInV3SearchEntity>} currentEntities
		 * @param {Array<CheckInV3SearchEntity>} nextEntities
		 * @return {boolean}
		 */
		#haveEntitiesChanged(currentEntities, nextEntities)
		{
			if (currentEntities.length !== nextEntities.length)
			{
				return true;
			}

			const toKey = ({ type, id }) => `${type}:${id}`;
			const currentKeys = new Set(currentEntities.map(toKey));

			return nextEntities.some((entity) => !currentKeys.has(toKey(entity)));
		}

		/** @return {Promise<void>} */
		async #showDepartmentSelector()
		{
			const { NestedDepartmentSelector } = await requireLazy(
				'selector/widget/entity/tree-selectors/nested-department-selector',
				false,
			) ?? {};
			if (!NestedDepartmentSelector)
			{
				return;
			}

			void new NestedDepartmentSelector({
				initSelectedIds: this.#selectedEntities.map(({ type, id }) => [type, id]),
				widgetParams: {
					testId: 'stafftrack-check-in-shifts-staff-selector',
					title: Loc.getMessage('M_STAFFTRACK_CHECK_IN_SEARCH_EMPLOYEES_SELECTOR_TITLE'),
					backdrop: {
						mediumPositionPercent: 70,
						horizontalSwipeAllowed: false,
					},
				},
				allowMultipleSelection: true,
				closeOnSelect: false,
				events: {
					onClose: this.#onDepartmentSelectorClose.bind(this),
					onViewHidden: this.close.bind(this),
				},
				createOptions: { enableCreation: false },
				selectOptions: {
					canUnselectLast: true,
					singleEntityByType: false,
				},
				canUseRecent: true,
				provider: {
					context: 'stafftrack-shifts-department-selector',
					options: {
						useLettersForEmptyAvatar: true,
						allowFlatDepartments: true,
						allowSelectRootDepartment: true,
						onlyManagedHierarchy: true,
						unselectableDepartmentButtons: true,
					},
				},
			})
				.getSelector()
				.show({}, this.#layout)
			;
		}
	}

	Search.propTypes = {
		layout: PropTypes.object.isRequired,
		onSearch: PropTypes.func.isRequired,
		onCancel: PropTypes.func.isRequired,
		onShow: PropTypes.func.isRequired,
		onHide: PropTypes.func.isRequired,
		isCheckInV3StaffSelectorEnabled: PropTypes.bool.isRequired,
	};

	module.exports = { Search };
});
