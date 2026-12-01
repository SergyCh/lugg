/**
 * @module stafftrack/layout/check-in-v3/office-form/src/movers-sheet
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/movers-sheet', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Loc } = require('loc');
	const { Color, Component, Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { StatefulList } = require('layout/ui/stateful-list');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Box, BoxFooter } = require('ui-system/layout/box');
	const { Text4 } = require('ui-system/typography/text');
	const { isEqual } = require('utils/object');
	const { createTestIdGenerator } = require('utils/test');
	const {
		readMoversPage,
		MoversPageOutcomeKind,
		MOVERS_ACTION,
		MOVERS_PAGE_SIZE,
	} = require('stafftrack/layout/check-in-v3/office-form/src/api');
	const { buildMoversActionParams, deriveStaff } = require('stafftrack/layout/check-in-v3/office-form/src/staff');
	const {
		MoverItemFactory,
		MOVER_ITEM_TYPE,
	} = require('stafftrack/layout/check-in-v3/office-form/src/mover-item-factory');
	const { MoversSheetSlot } = require('stafftrack/layout/check-in-v3/office-form/src/movers-sheet-slot');

	const MoversSheetMode = Object.freeze({
		review: 'review',
		confirm: 'confirm',
	});

	const SHEET_HEIGHT_PERCENT = 70;
	const WIDGET_CLOSE_EVENTS = ['onViewHidden', 'onViewRemoved'];
	const FIRST_PAGE = 1;
	const PAGE_FAILED_ERROR = 'STAFFTRACK_MOVERS_PAGE_FAILED';
	const STALE_OUTCOME = 'stale';
	const REFUSAL_KINDS = new Set([
		MoversPageOutcomeKind.tooMany,
		MoversPageOutcomeKind.tooManyCodes,
		MoversPageOutcomeKind.unsupported,
		MoversPageOutcomeKind.selectionTooLarge,
	]);

	const sortIds = (ids) => [...ids].sort((first, second) => first - second);

	/**
	 * The list never draws a failed or a stale page: the first page turns into an empty loaded list
	 * that shows the error block, a next page into an error the list stops at, keeping its rows.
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
	 * The preview, the exclusions and, for an edited office, the removed belong to the form: the sheet
	 * reads them on every use. The sheet is drawn once: what changes later is drawn by its slots, so
	 * the list is never handed its data again while it updates its rows.
	 *
	 * @extends {LayoutComponent<MoversSheetProps>}
	 */
	class MoversSheet extends PureComponent
	{
		/**
		 * @param {MoversSheetOptions} options
		 * @return {Promise<?LayoutWidget>}
		 */
		static open({ parentWidget, ...options })
		{
			return new BottomSheet({
				titleParams: {
					type: 'dialog',
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_MOVERS_TITLE'),
				},
				component: (layoutWidget) => new this({ ...options, layoutWidget }),
			})
				.setParentWidget(parentWidget ?? PageManager)
				.setMediumPositionPercent(SHEET_HEIGHT_PERCENT)
				.enableSwipe()
				.disableOnlyMediumPosition()
				.open()
			;
		}

		/**
		 * @param {MoversSheetProps} props
		 */
		constructor(props)
		{
			super(props);

			this.#moversCount = this.#countMovers();
			this.#requestParams = this.#buildActionParams();

			this.getTestId = createTestIdGenerator({
				prefix: 'office-form-movers-sheet',
				context: this,
			});
		}

		componentDidMount()
		{
			WIDGET_CLOSE_EVENTS.forEach((eventName) => this.props.layoutWidget.on(eventName, this.#handleClose));
		}

		render()
		{
			const isConfirm = this.props.mode === MoversSheetMode.confirm;

			return Box(
				{
					testId: this.getTestId(),
					footer: isConfirm ? this.#renderFooter() : null,
					safeArea: {
						bottom: true,
					},
					style: {
						flex: 1,
					},
				},
				Text4({
					testId: this.getTestId('description'),
					text: Loc.getMessage(
						this.#isEdit()
							? 'M_STAFFTRACK_OFFICE_FORM_MOVERS_EDIT_DESCRIPTION'
							: 'M_STAFFTRACK_OFFICE_FORM_MOVERS_DESCRIPTION',
					),
					color: Color.base2,
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingVertical: Indent.M.toNumber(),
					},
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
				showAirStyle: true,
				useCache: false,
				needInitMenu: false,
				isShowFloatingButton: false,
				onRefresh: null,
				actions: {
					loadItems: MOVERS_ACTION,
				},
				actionParams: {
					loadItems: this.#requestParams,
				},
				needCloneActionParams: false,
				itemsLoadLimit: MOVERS_PAGE_SIZE,
				itemType: MOVER_ITEM_TYPE,
				itemFactory: MoverItemFactory,
				itemParams: {
					onToggle: this.#toggle,
				},
				getRequestNavigation: this.#rememberRequest,
				actionResponseAdapter: this.#adaptResponse,
				actionCallbacks: {
					loadItems: this.#handlePage,
				},
				isAllItemsLoaded: ({ response }) => response?.hasMore !== true,
				onBeforeItemsSetState: this.#markExcluded,
				getEmptyListComponent: this.#renderFirstPageError,
				ref: this.#bindList,
			});
		}

		#renderFooter()
		{
			return BoxFooter(
				{ testId: this.getTestId('footer') },
				new MoversSheetSlot({
					renderContent: this.#renderConfirmButton,
					ref: this.#bindConfirmSlot,
				}),
			);
		}

		#renderConfirmButton = () => {
			return Button({
				testId: this.getTestId('confirm'),
				text: Loc.getMessage(
					this.#isEdit()
						? 'M_STAFFTRACK_OFFICE_FORM_MOVERS_EDIT_CONFIRM'
						: 'M_STAFFTRACK_OFFICE_FORM_MOVERS_CONFIRM',
				),
				design: ButtonDesign.FILLED,
				size: ButtonSize.L,
				stretched: true,
				disabled: !this.#canConfirm(),
				onClick: this.#confirm,
			});
		};

		#renderFirstPageError = () => {
			if (this.#failedPage !== FIRST_PAGE)
			{
				return null;
			}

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
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_MOVERS_LOAD_ERROR'),
					color: Color.base2,
					style: {
						textAlign: 'center',
					},
				}),
				Button({
					testId: this.getTestId('retry'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_MOVERS_RETRY'),
					design: ButtonDesign.OUTLINE,
					size: ButtonSize.M,
					onClick: this.#reloadFromFirstPage,
					style: {
						marginTop: Indent.L.toNumber(),
					},
				}),
			);
		};

		#renderNextPageError = () => {
			if (!this.#isNextPageFailed)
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
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_MOVERS_LOAD_ERROR'),
					color: Color.base2,
					style: {
						flex: 1,
						marginRight: Indent.M.toNumber(),
					},
				}),
				Button({
					testId: this.getTestId('load-more-retry'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_MOVERS_RETRY'),
					design: ButtonDesign.OUTLINE,
					size: ButtonSize.S,
					onClick: this.#retryNextPage,
				}),
			);
		};

		/**
		 * @return {MoversActionParams}
		 */
		#buildActionParams()
		{
			return buildMoversActionParams(this.props.selection, this.props.getExcludedUserIds(), {
				officeId: this.props.officeId ?? 0,
				removedUserIds: this.props.getRemovedUserIds?.() ?? [],
			});
		}

		/**
		 * @return {boolean}
		 */
		#isEdit()
		{
			return (this.props.officeId ?? 0) > 0;
		}

		/**
		 * @return {boolean}
		 */
		#isLocked()
		{
			return this.props.isLocked?.() === true;
		}

		/**
		 * @return {number}
		 */
		#countMovers()
		{
			return deriveStaff(this.props.getPreview(), this.props.getExcludedUserIds()).moversCount;
		}

		/**
		 * The list asks for the navigation right before each request and sends the parameters object it
		 * was given, so the exclusions are brought up to date in that object, and the page and the
		 * exclusions the request carries are known to the answer.
		 */
		#rememberRequest = ({ blockPage, defaultNavigation }) => {
			Object.assign(this.#requestParams, this.#buildActionParams());
			this.#requested = {
				page: blockPage,
				excluded: [...this.#requestParams.excludedUserIds],
			};

			if (blockPage === FIRST_PAGE && !this.#isFirstPageLoading)
			{
				this.#isFirstPageLoading = true;
				this.#redrawSlots();
			}

			return defaultNavigation;
		};

		/**
		 * @param {?MoversPageResponse} response
		 * @return {object}
		 */
		#adaptResponse = (response) => {
			const outcome = readMoversPage(response);
			const { page } = this.#requested;

			this.#lastOutcome = outcome;

			if (REFUSAL_KINDS.has(outcome.kind))
			{
				this.#refuse(outcome);

				return createStub(page);
			}

			if (outcome.kind !== MoversPageOutcomeKind.page)
			{
				this.#failedPage = page;

				return createStub(page);
			}

			if (page > FIRST_PAGE && this.#isStale(outcome))
			{
				this.#lastOutcome = { kind: STALE_OUTCOME, header: outcome.header };

				return createStub(page);
			}

			this.#failedPage = null;

			return {
				data: {
					...outcome.header,
					items: outcome.items,
					hasMore: outcome.hasMore,
				},
				errors: [],
			};
		};

		/**
		 * A next page is stale once the moves changed or a row crossed the border of the pages.
		 *
		 * @param {MoversPageOutcome} outcome
		 * @return {boolean}
		 */
		#isStale({ header, items })
		{
			if (header.movesFingerprint !== this.props.getPreview()?.movesFingerprint)
			{
				return true;
			}

			return items.some((item) => this.#statefulList?.hasItem(item.id));
		}

		// called for every answer, the stubs included
		#handlePage = () => {
			const outcome = this.#lastOutcome;

			if (outcome?.kind === STALE_OUTCOME)
			{
				this.#takeCounts(outcome.header);
				setTimeout(this.#reloadFromFirstPage, 0);

				return;
			}

			if (outcome?.kind !== MoversPageOutcomeKind.page)
			{
				this.#showFailure();

				return;
			}

			const { header } = outcome;
			if (header.movesFingerprint !== this.props.getPreview()?.movesFingerprint)
			{
				this.#takeCounts(header);
			}

			this.#confirmedFingerprint = header.movesFingerprint;
			this.#isFirstPageLoading = false;
			this.#isNextPageFailed = false;
			this.#moversCount = this.#countMovers();
			this.#redrawSlots();
		};

		#showFailure()
		{
			if (this.#failedPage === null)
			{
				return;
			}

			if (this.#failedPage === FIRST_PAGE)
			{
				this.#confirmedFingerprint = null;
				this.#isFirstPageLoading = false;
			}
			else
			{
				this.#isNextPageFailed = true;
			}

			this.#redrawSlots();
		}

		/**
		 * The counters and the fingerprint follow the fresh list, and so do the added and the removed
		 * of an edit; the echoed exclusions replace those of the form only when nothing was toggled while
		 * the request ran, and the next answer echoes the toggles otherwise.
		 *
		 * @param {StaffPreview} header
		 */
		#takeCounts(header)
		{
			const preview = this.props.getPreview() ?? header;
			const excludedUserIds = this.props.getExcludedUserIds();
			const isUntouched = isEqual(sortIds(this.#requested.excluded), sortIds(excludedUserIds));
			const counts = {
				total: header.total,
				moversCount: header.moversCount,
				movesFingerprint: header.movesFingerprint,
			};

			if (this.#isEdit())
			{
				counts.addedCount = header.addedCount;
				counts.removedUserIds = [...header.removedUserIds];
			}

			this.props.onCountsChanged?.({
				preview: { ...preview, ...counts },
				excludedUserIds: isUntouched ? [...header.excludedUserIds] : [...excludedUserIds],
			});
		}

		#reloadFromFirstPage = () => {
			if (this.#isSettled)
			{
				return;
			}

			this.#confirmedFingerprint = null;
			this.#isFirstPageLoading = true;
			this.#isNextPageFailed = false;
			this.#moversCount = this.#countMovers();
			this.#redrawSlots();

			this.#statefulList?.reload(
				{ actionParams: { loadItems: this.#requestParams } },
				{ useCache: false },
			);
		};

		#retryNextPage = () => {
			if (this.#failedPage === null)
			{
				return;
			}

			this.#isNextPageFailed = false;
			this.#redrawSlots();
			this.#statefulList?.loadItems(this.#failedPage, true, { useCache: false });
		};

		/**
		 * @param {MoverRow[]} items
		 * @return {MoverRow[]}
		 */
		#markExcluded = (items) => {
			const excludedUserIds = this.props.getExcludedUserIds();

			return items.map((item) => ({ ...item, isExcluded: excludedUserIds.includes(item.id) }));
		};

		/**
		 * The row stays in the list whatever its mark: the list counts its pages by the rows shown.
		 *
		 * @param {number} userId
		 */
		#toggle = (userId) => {
			if (this.#isLocked())
			{
				return;
			}

			this.props.onToggle?.(userId);

			const row = this.#statefulList?.getItem(userId);
			if (row)
			{
				void this.#statefulList.updateItemsData([row]);
			}

			this.#moversCount = this.#countMovers();
			this.#redrawSlots();
		};

		/**
		 * @return {boolean}
		 */
		#canConfirm()
		{
			return !this.#isFirstPageLoading
				&& this.#confirmedFingerprint !== null
				&& this.#confirmedFingerprint === this.props.getPreview()?.movesFingerprint
				&& this.#moversCount > 0
			;
		}

		/**
		 * @param {StaffRefusal} refusal
		 */
		#refuse(refusal)
		{
			if (this.#isSettled)
			{
				return;
			}

			this.#isSettled = true;
			this.props.layoutWidget.close();
			this.props.onRefused?.(refusal);
		}

		#confirm = () => {
			if (this.#isSettled || !this.#canConfirm())
			{
				return;
			}

			this.#isSettled = true;
			this.props.onConfirm?.(this.#confirmedFingerprint);
			this.props.layoutWidget.close();
		};

		// a confirmed or refused sheet closes as well, and that closing is not a dismissal
		#handleClose = () => {
			if (this.#isSettled)
			{
				return;
			}

			this.#isSettled = true;
			this.props.onDismiss?.();
		};

		#redrawSlots()
		{
			this.#confirmSlot?.redraw();
			this.#nextPageErrorSlot?.redraw();
		}

		#bindList = (ref) => {
			if (ref)
			{
				this.#statefulList = ref;
			}
		};

		#bindConfirmSlot = (ref) => {
			if (ref)
			{
				this.#confirmSlot = ref;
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
		#confirmSlot = null;

		/** @type {?MoversSheetSlot} */
		#nextPageErrorSlot = null;

		/**
		 * The one parameters object the list sends with every request.
		 *
		 * @type {MoversActionParams}
		 */
		#requestParams;

		/**
		 * The fingerprint of the list shown, null until a first page is drawn.
		 *
		 * @type {?string}
		 */
		#confirmedFingerprint = null;

		#isFirstPageLoading = true;

		#isNextPageFailed = false;

		/** M after the exclusions, kept for the button. */
		#moversCount = 0;

		/** @type {{ page: number, excluded: number[] }} */
		#requested = { page: FIRST_PAGE, excluded: [] };

		/** @type {?(MoversPageOutcome|{ kind: 'stale', header: StaffPreview })} */
		#lastOutcome = null;

		/** @type {?number} */
		#failedPage = null;

		#isSettled = false;
	}

	module.exports = { MoversSheet, MoversSheetMode };
});
