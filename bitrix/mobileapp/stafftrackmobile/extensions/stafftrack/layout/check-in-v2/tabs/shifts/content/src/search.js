/**
 * @module stafftrack/layout/check-in-v2/tabs/shifts/content/src/search
 */
jn.define('stafftrack/layout/check-in-v2/tabs/shifts/content/src/search', (require, exports, module) => {
	const { SearchLayout } = require('layout/ui/search-bar');
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');

	const PresetId = {
		MY_DEPARTMENT: 'my_department',
		EMPLOYEES_DEPARTMENTS: 'employees_departments',
	};
	const MIN_SEARCH_LENGTH = 3;

	class Search
	{
		/** @type {CheckInV2SearchProps['onShow']|null} */
		#onShow = null;
		/** @type {CheckInV2SearchProps['onHide']|null} */
		#onHide = null;
		/** @type {CheckInV2SearchProps['onSearch']|null} */
		#onSearch = null;
		/** @type {CheckInV2SearchProps['onCancel']|null} */
		#onCancel = null;

		/**
		 * @param {CheckInV2SearchProps} props
		 */
		constructor(props)
		{
			PropTypes.validate(Search.propTypes, props, 'Search');

			this.#onShow = props.onShow;
			this.#onHide = props.onHide;
			this.#onSearch = props.onSearch;
			this.#onCancel = props.onCancel;

			this.searchText = '';
			this.searchLayout = new SearchLayout({
				id: 'stafftrack_check_in_map_search',
				layout: props.layout,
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
						disabled: true,
						badgeComingSoon: true,
					},
				],
				presetId: PresetId.MY_DEPARTMENT,
				isActivePresetRequired: true,
				onShow: this.#handleShow.bind(this),
				onHide: this.#handleHide.bind(this),
				onSearch: this.#handleSearch.bind(this),
				onCancel: this.#handleCancel.bind(this),
			});
			// SearchLayout does not dispatch onSearch for one- or two-character queries.
			this.searchLayout.nativeSearchField.on('textChanged', ({ text = '' }) => {
				if (text.trim().length < MIN_SEARCH_LENGTH && this.isActive())
				{
					this.#handleSearch({ text });
				}
			});

			this.wasActive = false;
		}

		/** @return {ReturnType<SearchLayout['getSearchButton']>|null} */
		getSearchButton()
		{
			return this.searchLayout?.getSearchButton() ?? null;
		}

		/** @return {void} */
		close()
		{
			this.searchLayout?.close();
		}

		/** @return {boolean} */
		isActive()
		{
			return this.searchText.length >= MIN_SEARCH_LENGTH;
		}

		/**
		 * @param {CheckInV2SearchEmployee} employee
		 * @return {boolean}
		 */
		matchesEmployee(employee)
		{
			if (!this.isActive())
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
		 * @param {{ text?: string|null }} params
		 * @return {void}
		 */
		#handleSearch({ text })
		{
			this.searchText = (text || '').trim();

			if (this.isActive())
			{
				this.wasActive = true;
				this.#onSearch?.();
			}
			else if (this.wasActive)
			{
				this.wasActive = false;
				this.#onCancel?.();
			}
		}

		/** @return {void} */
		#handleCancel()
		{
			this.searchText = '';

			if (this.wasActive)
			{
				this.wasActive = false;
				this.#onCancel?.();
			}
		}
	}

	Search.propTypes = {
		layout: PropTypes.object.isRequired,
		onSearch: PropTypes.func.isRequired,
		onCancel: PropTypes.func.isRequired,
		onShow: PropTypes.func.isRequired,
		onHide: PropTypes.func.isRequired,
	};

	module.exports = { Search };
});
