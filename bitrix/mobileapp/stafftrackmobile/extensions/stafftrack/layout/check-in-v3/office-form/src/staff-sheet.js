/**
 * @module stafftrack/layout/check-in-v3/office-form/src/staff-sheet
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/staff-sheet', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { Color, Component, Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { StatefulList } = require('layout/ui/stateful-list');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Box } = require('ui-system/layout/box');
	const { Text4 } = require('ui-system/typography/text');
	const { createTestIdGenerator } = require('utils/test');
	const { StaffField } = require('stafftrack/layout/check-in-v3/office-form/src/staff-field');
	const { MoversSheetSlot } = require('stafftrack/layout/check-in-v3/office-form/src/movers-sheet-slot');
	const {
		StaffMemberItemFactory,
		STAFF_MEMBER_ITEM_TYPE,
	} = require('stafftrack/layout/check-in-v3/office-form/src/staff-member-item-factory');

	const EMPLOYEES_ACTION = 'stafftrack.Office.listEmployees';
	const EMPLOYEES_PAGE_SIZE = 20;
	const FIRST_PAGE = 1;
	const PAGE_FAILED_ERROR = 'STAFFTRACK_OFFICE_STAFF_PAGE_FAILED';
	const WIDGET_CLOSE_EVENTS = ['onViewHidden', 'onViewRemoved'];

	// the height of the form sheet, so that the staff screen covers the form
	const FALLBACK_SHEET_HEIGHT = 540;
	const SHEET_HEIGHT_RATIO = 0.85;

	const getSheetHeight = () => {
		const screenHeight = device?.screen?.height;

		return screenHeight > 0 ? Math.round(screenHeight * SHEET_HEIGHT_RATIO) : FALLBACK_SHEET_HEIGHT;
	};

	const readInteger = (value) => {
		const number = Type.isStringFilled(value) ? Number(value) : value;

		return Type.isInteger(number) ? number : 0;
	};

	/**
	 * @param {?OfficeEmployee} employee
	 * @return {Omit<StaffMemberRow, 'isRemoved'>}
	 */
	const readEmployee = (employee) => ({
		id: readInteger(employee?.id),
		name: Type.isString(employee?.name) ? employee.name : '',
		avatar: Type.isStringFilled(employee?.avatar) ? employee.avatar : null,
		workPosition: Type.isStringFilled(employee?.workPosition) ? employee.workPosition : null,
	});

	/**
	 * A page the server refused or failed to give, or answered without the staff, is no page.
	 *
	 * @param {?OfficeEmployeesResponse} response
	 * @return {?{ rows: Omit<StaffMemberRow, 'isRemoved'>[], nextAfterUserId: number, hasMore: boolean }}
	 */
	const readEmployeesPage = (response) => {
		if (response?.status !== 'success' || !Type.isObject(response.data))
		{
			return null;
		}

		const { employees, nextAfterUserId, hasMore } = response.data;

		return {
			rows: (Array.isArray(employees) ? employees : []).map((employee) => readEmployee(employee))
				.filter((row) => row.id > 0),
			nextAfterUserId: readInteger(nextAfterUserId),
			hasMore: hasMore === true,
		};
	};

	/**
	 * The list never draws a failed page: the first page turns into an empty loaded list that shows
	 * the error block, a next page into an error the list stops at, keeping its rows.
	 *
	 * @param {number} page
	 * @return {object}
	 */
	const createStub = (page) => {
		if (page === FIRST_PAGE)
		{
			return { data: { items: [], hasMore: false }, errors: [] };
		}

		return {
			data: { items: [], hasMore: true },
			errors: [{ code: PAGE_FAILED_ERROR, message: '' }],
		};
	};

	/**
	 * Opened without the bottom sheet wrapper: it does not pass `useSearch`, needed for the native search bar.
	 *
	 * @extends {LayoutComponent<StaffSheetProps>}
	 */
	class StaffSheet extends PureComponent
	{
		/**
		 * @param {StaffSheetOptions} options
		 * @return {Promise<?LayoutWidget>}
		 */
		static async open({ parentWidget, ...options })
		{
			const backgroundColor = Color.bgSecondary.toHex();
			const titleParams = {
				type: 'dialog',
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_TITLE'),
			};

			try
			{
				const layoutWidget = await (parentWidget ?? PageManager).openWidget('layout', {
					modal: true,
					useSearch: true,
					titleParams,
					backgroundColor,
					enableNavigationBarBorder: false,
					backdrop: {
						mediumPositionHeight: getSheetHeight(),
						onlyMediumPosition: false,
						swipeAllowed: true,
						swipeContentAllowed: true,
						horizontalSwipeAllowed: false,
						hideNavigationBar: false,
						navigationBarColor: backgroundColor,
						shouldResizeContent: true,
					},
				});

				layoutWidget.setTitle(titleParams);
				layoutWidget.showComponent(new this({ ...options, layoutWidget }));

				return layoutWidget;
			}
			catch (error)
			{
				console.error(error);

				return null;
			}
		}

		/**
		 * @param {StaffSheetProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'office-form-staff-sheet',
				context: this,
			});
		}

		componentDidMount()
		{
			WIDGET_CLOSE_EVENTS.forEach((eventName) => this.props.layoutWidget.on(eventName, this.#handleClose));
			this.props.bindSheet?.(this);
		}

		/**
		 * Draws the add block again and the marks of the loaded rows the form has changed.
		 */
		refresh()
		{
			if (this.#isClosed)
			{
				return;
			}

			this.#addBlockSlot?.redraw();

			const removedUserIds = new Set(this.props.getRemovedUserIds());
			const changedRows = (this.#statefulList?.getItems() ?? [])
				.filter((row) => row.isRemoved !== removedUserIds.has(row.id))
			;

			if (changedRows.length > 0)
			{
				void this.#statefulList.updateItemsData(changedRows);
			}
		}

		render()
		{
			return Box(
				{
					testId: this.getTestId(),
					safeArea: {
						bottom: true,
					},
					style: {
						flex: 1,
					},
				},
				new MoversSheetSlot({
					renderContent: this.#renderAddBlock,
					ref: this.#bindAddBlockSlot,
				}),
				this.#renderList(),
				new MoversSheetSlot({
					renderContent: this.#renderNextPageError,
					ref: this.#bindNextPageErrorSlot,
				}),
			);
		}

		#renderList()
		{
			return new StatefulList({
				testId: this.getTestId('list'),
				layout: this.props.layoutWidget,
				layoutOptions: {
					useSearch: true,
				},
				needInitMenu: true,
				isShowFloatingButton: false,
				showAirStyle: true,
				useCache: false,
				actions: {
					loadItems: EMPLOYEES_ACTION,
				},
				actionParams: {
					loadItems: {
						officeId: this.props.officeId,
						afterUserId: 0,
						query: '',
					},
				},
				itemsLoadLimit: EMPLOYEES_PAGE_SIZE,
				itemType: STAFF_MEMBER_ITEM_TYPE,
				itemFactory: StaffMemberItemFactory,
				itemParams: {
					onToggle: this.#toggle,
					isLocked: this.props.isLocked,
				},
				getRequestNavigation: this.#prepareRequest,
				actionResponseAdapter: this.#adaptResponse,
				isAllItemsLoaded: ({ response }) => response?.hasMore !== true,
				onBeforeItemsSetState: this.#markRemoved,
				getEmptyListComponent: this.#renderEmptyState,
				ref: this.#bindList,
			});
		}

		#renderAddBlock = () => {
			const summary = this.props.getSummary();
			const isLocked = this.props.isLocked();

			return new StaffField({
				testId: this.getTestId('add'),
				title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_ADD_TITLE'),
				selectedCount: summary.selectedCount,
				count: summary.added,
				moversCount: summary.moved,
				isLoading: summary.isLoading,
				error: summary.error,
				onRetry: isLocked ? null : summary.onRetry,
				disabled: isLocked,
				onOpenSelector: this.#openSelector,
				onOpenMovers: this.#openMovers,
				style: {
					paddingBottom: Indent.L.toNumber(),
				},
			});
		};

		#renderEmptyState = ({ isSearchEnabled }) => {
			if (this.#failedPage === FIRST_PAGE)
			{
				return this.#renderFirstPageError();
			}

			return View(
				{
					testId: this.getTestId('empty'),
					style: {
						alignItems: 'center',
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingVertical: Indent.XL3.toNumber(),
					},
				},
				Text4({
					testId: this.getTestId('empty-text'),
					text: Loc.getMessage(
						isSearchEnabled
							? 'M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_SEARCH_EMPTY'
							: 'M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_EMPTY',
					),
					color: Color.base2,
					style: {
						textAlign: 'center',
					},
				}),
			);
		};

		#renderFirstPageError()
		{
			return View(
				{
					testId: this.getTestId('error'),
					style: {
						alignItems: 'center',
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingVertical: Indent.XL3.toNumber(),
					},
				},
				Text4({
					testId: this.getTestId('error-text'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_LOAD_ERROR'),
					color: Color.base2,
					style: {
						textAlign: 'center',
					},
				}),
				Button({
					testId: this.getTestId('retry'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_RETRY'),
					design: ButtonDesign.OUTLINE,
					size: ButtonSize.M,
					onClick: this.#reloadFromFirstPage,
					style: {
						marginTop: Indent.L.toNumber(),
					},
				}),
			);
		}

		#renderNextPageError = () => {
			if (!this.#isNextPageFailed())
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId('load-more-error'),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingVertical: Indent.M.toNumber(),
					},
				},
				Text4({
					testId: this.getTestId('load-more-error-text'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_LOAD_ERROR'),
					color: Color.base2,
					style: {
						flex: 1,
						marginRight: Indent.M.toNumber(),
					},
				}),
				Button({
					testId: this.getTestId('load-more-retry'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SHEET_RETRY'),
					design: ButtonDesign.OUTLINE,
					size: ButtonSize.S,
					onClick: this.#retryNextPage,
				}),
			);
		};

		/**
		 * The list asks for the navigation right before each request and sends its current parameters,
		 * so the cursor and the search text are written there: a cancelled search puts back a copy of
		 * the parameters, not the object the list was given.
		 */
		#prepareRequest = ({ blockPage, defaultNavigation }) => {
			const params = this.#statefulList?.state?.actionParams?.loadItems;

			this.#requestedPage = blockPage;

			if (params)
			{
				const searchText = params.extra?.search;

				params.officeId = this.props.officeId;
				params.afterUserId = blockPage === FIRST_PAGE ? 0 : this.#nextAfterUserId;
				params.query = Type.isStringFilled(searchText) ? searchText : '';
			}

			return defaultNavigation;
		};

		/**
		 * @param {?OfficeEmployeesResponse} response
		 * @return {object}
		 */
		#adaptResponse = (response) => {
			const page = this.#requestedPage;
			const employeesPage = readEmployeesPage(response);

			if (!employeesPage)
			{
				this.#setFailedPage(page);

				return createStub(page);
			}

			this.#nextAfterUserId = employeesPage.nextAfterUserId;
			this.#setFailedPage(null);

			return {
				data: {
					items: employeesPage.rows,
					hasMore: employeesPage.hasMore,
				},
				errors: [],
			};
		};

		/**
		 * @param {Omit<StaffMemberRow, 'isRemoved'>[]} items
		 * @return {StaffMemberRow[]}
		 */
		#markRemoved = (items) => {
			const removedUserIds = new Set(this.props.getRemovedUserIds());

			return items.map((item) => ({ ...item, isRemoved: removedUserIds.has(item.id) }));
		};

		/**
		 * The row stays in the list whatever its mark: the list counts its pages by the rows shown.
		 *
		 * @param {number} userId
		 */
		#toggle = (userId) => {
			if (this.#isClosed || this.props.isLocked())
			{
				return;
			}

			this.props.onToggleRemoved?.(userId);

			const row = this.#statefulList?.getItem(userId);
			if (row)
			{
				void this.#statefulList.updateItemsData([row]);
			}
		};

		#openSelector = () => {
			if (!this.#isClosed && !this.props.isLocked())
			{
				this.props.onOpenSelector?.(this.props.layoutWidget);
			}
		};

		#openMovers = () => {
			if (!this.#isClosed && !this.props.isLocked())
			{
				this.props.onOpenMovers?.(this.props.layoutWidget);
			}
		};

		#reloadFromFirstPage = () => {
			if (this.#isClosed)
			{
				return;
			}

			this.#setFailedPage(null);
			this.#statefulList?.reload({}, { useCache: false });
		};

		#retryNextPage = () => {
			const page = this.#failedPage;

			if (this.#isClosed || !this.#isNextPageFailed())
			{
				return;
			}

			this.#setFailedPage(null);
			this.#statefulList?.loadItems(page, true, { useCache: false });
		};

		/**
		 * @return {boolean}
		 */
		#isNextPageFailed()
		{
			return this.#failedPage !== null && this.#failedPage > FIRST_PAGE;
		}

		/**
		 * @param {?number} page
		 */
		#setFailedPage(page)
		{
			if (this.#failedPage === page)
			{
				return;
			}

			this.#failedPage = page;
			this.#nextPageErrorSlot?.redraw();
		}

		#handleClose = () => {
			if (this.#isClosed)
			{
				return;
			}

			this.#isClosed = true;
			this.props.bindSheet?.(null);
		};

		#bindList = (ref) => {
			if (ref)
			{
				this.#statefulList = ref;
			}
		};

		#bindAddBlockSlot = (ref) => {
			if (ref)
			{
				this.#addBlockSlot = ref;
			}
		};

		#bindNextPageErrorSlot = (ref) => {
			if (ref)
			{
				this.#nextPageErrorSlot = ref;
			}
		};

		/** @type {?StatefulList} */
		#statefulList = null;

		/** @type {?MoversSheetSlot} */
		#addBlockSlot = null;

		/** @type {?MoversSheetSlot} */
		#nextPageErrorSlot = null;

		#requestedPage = FIRST_PAGE;

		/** The cursor the next page continues from: the last employee of the page shown last. */
		#nextAfterUserId = 0;

		/** @type {?number} */
		#failedPage = null;

		#isClosed = false;
	}

	module.exports = { StaffSheet };
});
