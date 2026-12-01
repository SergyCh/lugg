/**
 * @module stafftrack/check-in-v3/presence/src/presence-sheet
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-sheet', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Loc } = require('loc');
	const { Color, Indent, Component, Corner } = require('tokens');
	const { Box } = require('ui-system/layout/box');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { TextField } = require('ui-system/typography/text-field');
	const { StatusBlock } = require('ui-system/blocks/status-block');
	const { Button } = require('ui-system/form/buttons/button');
	const { CLUSTER_EMPLOYEES_SHEET_HEIGHT } = require('stafftrack/check-in-v3/cluster-employees');
	const { PresenceListStore } = require('stafftrack/check-in-v3/presence/src/presence-list-store');
	const { PresenceTabs } = require('stafftrack/check-in-v3/presence/src/presence-tabs');
	const { PresenceList } = require('stafftrack/check-in-v3/presence/src/presence-list');
	const { DateHelper } = require('stafftrack/date-helper');

	const SECONDS_IN_DAY = 86400;
	const SEARCH_BAR_HEIGHT = 36;
	// The native panel the sheet is dragged by (see openPresenceSheet), as high as a compact navigation bar. The platform
	// stands a panel on top of the medium height it is handed, so the sheet is handed that much less: grown by its panel,
	// it covers as much of the map as the list of the cluster does.
	const SHEET_PANEL_HEIGHT = 44;
	// midday is never skipped or repeated by a zone, so the day of the heading never slides
	const TITLE_MOMENT_HOUR = 12;

	/**
	 * The presence list in the open, in a sheet of the height the list of the cluster opens to: portion by portion,
	 * under the search and the tabs. The sheet asks the server by itself, through a store of its own: the card keeps its
	 * answer, and the rows of the sheet do not outlive it.
	 *
	 * A drag over the content only scrolls the list, at any height of the sheet. With the content swipe on, the native
	 * sheet takes a vertical drag over the list for itself wherever it does not let the list scroll: below the full
	 * height always, so the list at the medium height moved the sheet and closed it, and at the end of the list, where it
	 * took the scroll away from the list and the first swipe back up did not scroll it. With the content swipe off, the
	 * drag of the sheet belongs to its native panel alone, so the panel stays on screen and names the date the list is
	 * about (`#showTitleInPanel`): the header the sheet is read by is the one it is dragged by, and it changes the height
	 * of the sheet and closes it.
	 *
	 * @param {object} params
	 * @param {LayoutComponent} [params.widget] the widget of the screen the sheet hangs on
	 * @param {number} [params.timestamp=0] moment of the date being asked about, zero for today
	 * @param {?Array} [params.entities=null] the composition the selector of the screen narrowed the map to
	 * @param {Function} [params.onEmployeeSelect]
	 * @param {PresenceListStore} [params.listStore] the list of this opening
	 * @return {Promise}
	 */
	const openPresenceSheet = ({
		widget,
		timestamp = 0,
		entities = null,
		onEmployeeSelect,
		listStore = new PresenceListStore(),
	}) => {
		const bottomSheet = new BottomSheet({
			component: (layoutWidget) => new PresenceSheet({
				listStore,
				timestamp,
				entities,
				layoutWidget,
				onEmployeeSelect,
			}),
		})
			.setMediumPositionHeight(CLUSTER_EMPLOYEES_SHEET_HEIGHT - SHEET_PANEL_HEIGHT)
			.enableResizeContent()
			.enableBounce()
			.enableSwipe()
			.disableOnlyMediumPosition()
			// a drag over the list scrolls the list, and nothing else
			.disableContentSwipe()
			// the panel the sheet is dragged by, painted as the sheet by the builder and with no border under it
			.showNavigationBar()
			// a flick of the panel down from the full height lowers the sheet to the medium one; from the medium height it
			// closes the sheet, as a tap on the dimmed map above it does
			.disableForceDismissOnSwipeDown();

		if (widget)
		{
			bottomSheet.setParentWidget(widget);
		}

		return bottomSheet.open();
	};

	class PresenceSheet extends LayoutComponent
	{
		#unsubscribe = null;
		// The states of the store the list is still to be drawn with, in their order.
		#waitingStates = [];
		#isDrawingState = false;
		// The title last handed to the native panel (`#showTitleInPanel`).
		#panelTitle = null;

		constructor(props)
		{
			super(props);

			this.state = { searchText: '', list: props.listStore.getState() };
		}

		componentDidMount()
		{
			const { listStore, timestamp, entities } = this.props;

			this.#showTitleInPanel(this.state.list);
			this.#unsubscribe = listStore.subscribe(this.#onListChange);
			listStore.open(timestamp, entities);
		}

		componentWillUnmount()
		{
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			this.#waitingStates = [];
			this.props.listStore.destroy();
		}

		render()
		{
			const { list, searchText } = this.state;
			// a search field and tabs over a failure read as an empty list
			const isFailed = list.status === 'error';

			return Box(
				{
					testId: 'presence-sheet',
					// laid out into the part of the sheet the keyboard of the search leaves on the screen, as the lists of
					// the platform are (`layout/ui/jn-list`): the list ends above the keyboard, and its last row scrolls up
					// from under it at any height of the sheet
					resizableByKeyboard: true,
				},
				!isFailed && this.#renderSearchBar(),
				!isFailed && PresenceTabs({
					tabs: list.tabs,
					selected: list.tab,
					onSelect: this.#onSelectTab,
					isLoading: areTabsOnTheirWay(list),
				}),
				isFailed ? this.#renderFailure() : PresenceList({
					state: list,
					// what the search stands on: a query shorter than a query is looked for from is none
					query: PresenceListStore.queryOf(searchText),
					onEmployeeClick: this.#onEmployeeClick,
					onLoadMore: this.#onLoadMore,
					onRetryNext: this.#onRetry,
				}),
			);
		}

		#renderSearchBar()
		{
			const { searchText } = this.state;

			return View(
				{
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingVertical: Indent.XS.toNumber(),
					},
				},
				View(
					{
						testId: 'presence-search-field',
						style: {
							backgroundColor: Color.base5.toHex(0.25),
							height: SEARCH_BAR_HEIGHT,
							borderRadius: Corner.M.toNumber(),
							flexDirection: 'row',
							paddingVertical: Indent.M.toNumber(),
							paddingHorizontal: Indent.L.toNumber(),
							alignItems: 'center',
						},
					},
					IconView({
						icon: Icon.SEARCH,
						size: 22,
						color: Color.base4,
						style: {
							marginRight: Indent.S.toNumber(),
						},
					}),
					TextField({
						testId: 'presence-search-input',
						placeholder: Loc.getMessage('M_STAFFTRACK_CLUSTER_EMPLOYEES_SEARCH_PLACEHOLDER'),
						placeholderTextColor: Color.base4.toHex(),
						size: 4,
						color: Color.base1,
						style: { flex: 1 },
						value: searchText,
						onChangeText: this.#onSearch,
					}),
					searchText.length > 0 && IconView({
						testId: 'presence-search-clear',
						icon: Icon.CROSS,
						size: 22,
						color: Color.base4,
						onClick: this.#onClear,
					}),
				),
			);
		}

		/**
		 * A first portion that could not be built is not drawn at all: the failure and the retry stand instead.
		 */
		#renderFailure()
		{
			return View(
				{
					testId: 'presence-error',
					style: {
						flex: 1,
						alignItems: 'center',
						justifyContent: 'center',
						paddingHorizontal: Component.paddingLr.toNumber(),
					},
				},
				StatusBlock({
					testId: 'presence-error-status',
					title: Loc.getMessage('M_STAFFTRACK_PRESENCE_ERROR_TITLE'),
				}),
				Button({
					testId: 'presence-error-retry',
					text: Loc.getMessage('M_STAFFTRACK_PRESENCE_ERROR_RETRY'),
					style: {
						marginTop: Indent.XL.toNumber(),
					},
					onClick: this.#onRetry,
				}),
			);
		}

		/**
		 * Every state of the store reaches the list, each in a draw of its own and in their order: the framework draws
		 * the states set before a draw as the last of them, and the native list would miss the portion or the failure
		 * the ones before it brought. The next state is set once the one before it is drawn.
		 *
		 * @param {object} list the state of the store
		 */
		#onListChange = (list) => {
			this.#waitingStates.push(list);

			if (!this.#isDrawingState)
			{
				this.#drawNextState();
			}
		};

		#drawNextState()
		{
			if (this.#waitingStates.length === 0)
			{
				this.#isDrawingState = false;

				return;
			}

			this.#isDrawingState = true;
			const list = this.#waitingStates.shift();
			this.#showTitleInPanel(list);
			this.setState({ list }, () => this.#drawNextState());
		}

		/**
		 * The date the list is about is named in the native panel of the sheet, the one the sheet is dragged by (see
		 * openPresenceSheet), and not in a row of its content. A title the panel shows already is not handed over again:
		 * the native side builds the title anew for each one it is given.
		 *
		 * @param {object} list the state of the store
		 */
		#showTitleInPanel(list)
		{
			const text = titleOf(list, this.props.timestamp);
			if (text === this.#panelTitle)
			{
				return;
			}

			this.#panelTitle = text;
			this.props.layoutWidget?.setTitle({ text, type: 'common' });
		}

		// The handlers are one for every draw: the props of the list change with the store and the search alone.

		#onSearch = (text) => {
			this.setState({ searchText: text });
			this.props.listStore.search(text);
		};

		#onClear = () => {
			this.setState({ searchText: '' });
			this.props.listStore.search('');
		};

		#onSelectTab = (code) => {
			this.props.listStore.selectTab(code);
		};

		#onLoadMore = () => {
			this.props.listStore.loadMore();
		};

		// The store knows which portion failed: the first one, or the next one after the rows shown.
		#onRetry = () => {
			this.props.listStore.retry();
		};

		#onEmployeeClick = (userId) => {
			const { layoutWidget, onEmployeeSelect } = this.props;

			layoutWidget?.close(() => onEmployeeSelect?.(userId));
		};
	}

	/**
	 * The tabs of the date are on their way: the sheet has just opened, or the date has turned under the list and its
	 * tabs went with the rows of the date before (presence-list-store). Another tab and a query keep the tabs of the
	 * date.
	 *
	 * @param {{status: string, tabs: Array}} list the state of the store of the list
	 * @return {boolean}
	 */
	const areTabsOnTheirWay = ({ status, tabs }) => (status === 'idle' || status === 'loading') && (tabs ?? []).length === 0;

	/**
	 * `Сегодня, 20 августа`, `Вчера, 19 августа`, `12 августа`, or `12 августа 2025` in another year. Without an answer
	 * yet, the date the sheet was opened on. The answer names the date and whether it is today; yesterday and the year
	 * are read off the clock of the server the answer came with, and off the clock of the phone only while there is no
	 * answer.
	 *
	 * @param {{date: ?string, dateKind: ?string, serverNow: ?number}} list the state of the store of the list
	 * @param {number} timestamp
	 * @return {string}
	 */
	const titleOf = ({ date, dateKind, serverNow }, timestamp) => {
		const nowSeconds = serverNow ?? Math.floor(Date.now() / 1000);
		const today = DateHelper.getLocalDateFromTimestamp(nowSeconds);
		const localDate = date ?? DateHelper.getLocalDateFromTimestamp(timestamp || nowSeconds);
		const dayMonth = DateHelper.formatDayMonth(momentOf(localDate));

		if (dateKind === 'today' || localDate === today)
		{
			return Loc.getMessage('M_STAFFTRACK_PRESENCE_SHEET_TITLE_TODAY', { '#DATE#': dayMonth });
		}

		if (localDate === DateHelper.getLocalDateFromTimestamp(nowSeconds - SECONDS_IN_DAY))
		{
			return Loc.getMessage('M_STAFFTRACK_PRESENCE_SHEET_TITLE_YESTERDAY', { '#DATE#': dayMonth });
		}

		const year = yearOf(localDate);

		return year === yearOf(today) ? dayMonth : `${dayMonth} ${year}`;
	};

	const momentOf = (localDate) => {
		const [year, month, day] = String(localDate).split('-').map(Number);

		return new Date(year, month - 1, day, TITLE_MOMENT_HOUR, 0, 0, 0);
	};

	const yearOf = (localDate) => String(localDate).split('-')[0];

	module.exports = { openPresenceSheet };
});
