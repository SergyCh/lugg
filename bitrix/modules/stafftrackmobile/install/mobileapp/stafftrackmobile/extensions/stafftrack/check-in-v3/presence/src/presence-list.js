/**
 * @module stafftrack/check-in-v3/presence/src/presence-list
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-list', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Indent, Component, Typography } = require('tokens');
	const { Line, Circle } = require('utils/skeleton');
	const { Text3, Text4 } = require('ui-system/typography/text');
	const { Button, ButtonSize, ButtonDesign } = require('ui-system/form/buttons/button');
	const { PresenceRow, presenceRowTypeOf } = require('stafftrack/check-in-v3/presence/src/presence-row');

	/**
	 * The cells of the list besides the rows of people. The native list measures a cell once per type and hands it over
	 * to another item of the same type only, so each of them is a type of its own and is drawn out of its type alone.
	 */
	const CellType = Object.freeze({
		NEXT_ERROR: 'presence-next-error',
		EMPTY_TAB: 'presence-empty-tab',
		EMPTY_SEARCH: 'presence-empty-search',
	});

	// What the list shows besides the cells: the rows of a portion, the shimmer of its first portion on its way, or
	// nothing at all (the sheet shows the failure).
	const ROWS = 'rows';
	const SHIMMER = 'shimmer';
	const NOTHING = 'nothing';

	// A row of a shimmer, of the first portion and of the next one alike.
	const SHIMMER_ROW_TEST_ID = 'presence-shimmer';
	// The avatar of the row (presence-row.js), which the shimmer of a row stands in the geometry of.
	const AVATAR_SIZE = 40;
	const SHIMMER_NAME_WIDTH = 160;
	const SHIMMER_POSITION_WIDTH = 110;
	// A screen of rows of the sheet of a phone stands for the first portion on its way.
	const FIRST_PORTION_SHIMMER_ROWS = 10;
	const NEXT_PORTION_SHIMMER_ROWS = 3;

	const ANIMATION = 'none';
	// The list reports the rows on the screen once the user has touched it, as the lists of the platform ask it to
	// (`layout/ui/simple-list`).
	const VIEWABILITY_CONFIG = { waitForInteraction: true };
	const DEFAULT_TEST_ID = 'presence-list';

	/**
	 * The list of the sheet on the native list, portion by portion, as the list of the platform loads its pages
	 * (`layout/ui/simple-list`): while the store has a next portion, the list is handed a handler of its end and draws
	 * shimmer rows under its last row; the next portion is asked once half a portion is left under the screen, one
	 * request at a time, and comes in after the rows before it without handing them over to the native side again
	 * (`appendRowsToSection`). A next portion that failed ends the list with its retry instead of the shimmer, and
	 * the list never ends in its last row while there is more to come (AC-045а, ERR-018).
	 *
	 * Another tab, query or date is a list of its own: its data is handed over whole and the list starts from the top
	 * once the native list has taken it (`#startFromTop`). The first portion on its way is drawn as shimmer rows that
	 * stand still over the native list, which holds nothing meanwhile (`renderFirstPortionShimmer`); the shimmer of a
	 * next portion is the end of the list and goes with its rows. A tab with nobody in it and a search that found nobody
	 * say so in the words of the list of the cluster.
	 *
	 * The native list of iOS takes the data of a draw whole whenever it is of another value than the data of the draw
	 * before (a copy of the props of each draw, compared value by value: JNLayoutElementJSProxy.swift,
	 * JNPropsUpdateActionsBuilder.swift, Equalator.m). So the list is not drawn while a state only grows the list the
	 * native list holds (`shouldComponentUpdate`), and the rows of a portion reach the native list through its ref alone.
	 * The data handed over is kept in step with the native list (`#grow`): a draw of the same list - the shimmer at its
	 * end given or taken away at the end of the list, at a failed next portion and at its retry - hands over the very
	 * rows the native list holds, whatever the native list of a platform does with the data of a draw.
	 *
	 * A state not drawn reaches the list all the same: the framework asks the list on each props of the sheet
	 * (`shouldComponentUpdate`), while `this.props` of a list it does not draw and `componentWillReceiveProps` are its
	 * own business (iOS hands both over whatever the list answered; the sources of the framework of Android are not at
	 * hand). So the list takes the props on whichever of the two brings them first (`#takeProps`) and reads the props
	 * taken last between the draws: the rows on the screen and the end of the list reported, the retry, a tap on a row.
	 *
	 * A row is typed by its shape (`presenceRowTypeOf`) and drawn out of its item alone; the device keeps the cells
	 * it has drawn, so a tap reads the handler of the latest props.
	 */
	class PresenceList extends LayoutComponent
	{
		// The props the framework handed over last, drawn or not (`#takeProps`).
		#props = null;
		// The state and the query the native list was brought to last (`#follow`), null before the first.
		#followed = null;
		#list = null;
		// The data of the list handed over whole, built at its first draw (`#dataOf`) out of the state it was handed
		// over in, and kept in step with the native list after it (`#grow`).
		#data = null;
		#handedState = null;
		// What the native list holds: the kind of it and, for the rows of a portion, the list they belong to.
		#shown = { kind: null, date: null, tab: null, items: [], hasNextError: false };
		#portionSize = 0;
		#askedCursor = null;
		#isScrollPending = false;
		// The lists handed over whole are counted; the one the native list is taking keeps its number here until it
		// stands at its top, and zero is none.
		#handovers = 0;
		#settling = 0;
		// What the last draw handed the native list: the number of its list, whether it had the handler of its end,
		// and the testId.
		#drawn = { handovers: 0, hasNextPortion: false, testId: null };

		/**
		 * @param {object} props
		 * @param {object} props.state the state of the list of the sheet (`PresenceListStore.getState()`)
		 * @param {string} [props.query] what the search stands on: it tells a search that found nobody from a tab with
		 *   nobody in it, which the state of the store does not
		 * @param {function(number): void} [props.onEmployeeClick]
		 * @param {Function} [props.onLoadMore] asks the next portion
		 * @param {Function} [props.onRetryNext] asks the failed next portion again
		 * @param {string} [props.testId]
		 */
		constructor(props)
		{
			super(props);

			this.#takeProps(props);
			// the first draw of the list starts from its top anyway, and the native list reports nothing before it
			this.#isScrollPending = false;
			this.#settling = 0;
		}

		/**
		 * A draw hands the native list another list whole, the handler of its end given or taken away (the shimmer at
		 * the end comes and goes with it) or another testId; a state that only grows the list the native list holds -
		 * the next portion on its way or in, a key pressed in the search - is not drawn, and the rows of the portion go
		 * in through the ref of the native list (`#grow`). Nor is a state that leaves the list what it shows besides
		 * the rows - the shimmer of the first portion, a tab or a search with nobody in it - once it is handed over: a
		 * draw of it would hand over nothing new, and the native side would compare and lay out the hundred and more
		 * views of the shimmer anew and start it over, on every key pressed while the first portion is on its way. The
		 * props asked about are taken here: the framework asks on every props, and may hand nothing else of them over
		 * to a list it does not draw (`#takeProps`). The framework of iOS asks before it hands the props over
		 * (JNLayoutComponentJSProxy.swift, `receiveProps`); asked after, the list answers the same: a list handed over
		 * and not drawn yet is drawn.
		 *
		 * @param {object} nextProps
		 * @return {boolean}
		 */
		shouldComponentUpdate(nextProps)
		{
			this.#takeProps(nextProps);

			const { state, query, testId = DEFAULT_TEST_ID } = nextProps;
			const isAsDrawn = this.#shown.kind === ROWS ? this.#isGrowthOf(state, query) : true;

			return !isAsDrawn
				|| this.#handovers !== this.#drawn.handovers
				|| this.#hasNextPortion() !== this.#drawn.hasNextPortion
				|| testId !== this.#drawn.testId
			;
		}

		componentWillReceiveProps(nextProps)
		{
			this.#takeProps(nextProps);
		}

		componentDidUpdate()
		{
			if (this.#isScrollPending)
			{
				this.#isScrollPending = false;
				this.#startFromTop();
			}
		}

		render()
		{
			const { testId = DEFAULT_TEST_ID } = this.#props;
			const hasNextPortion = this.#hasNextPortion();

			this.#drawn = { handovers: this.#handovers, hasNextPortion, testId };

			// the children are matched by their places: the native list stays the first, the shimmer comes and goes last
			return View(
				{
					style: {
						flex: 1,
					},
				},
				ListView({
					testId,
					ref: this.#bindList,
					style: {
						flex: 1,
					},
					data: this.#dataOf(),
					renderItem: this.#renderItem,
					// null and not left out: a handler left out of a draw may keep the one of the draw before
					onLoadMore: hasNextPortion ? this.#onLoadMore : null,
					renderLoadMore,
					onViewableItemsChanged: this.#onViewableItemsChanged,
					viewabilityConfig: VIEWABILITY_CONFIG,
				}),
				this.#shown.kind === SHIMMER ? renderFirstPortionShimmer(testId) : null,
			);
		}

		// iOS lets the ref go by a call with nothing (JNLayoutElementJSProxy.swift, `onReleaseRef`)
		#bindList = (list) => {
			this.#list = list ?? null;
		};

		/**
		 * The props of the sheet reach the list on whichever call of the framework brings them first, and once: the list
		 * keeps them for what it reads between the draws and brings the native list to their state and query once
		 * (`#follow`), so that a list handed over is counted once, whatever calls bring its props.
		 *
		 * @param {object} props
		 */
		#takeProps(props)
		{
			const { state, query } = props;

			this.#props = props;

			if (this.#followed !== null && this.#followed.state === state && this.#followed.query === query)
			{
				return;
			}

			this.#followed = { state, query };
			this.#follow(props);
		}

		/**
		 * The state of the store reaches the native list. The next portion of the list it holds comes in after the rows
		 * before it, and the retry of a failed one comes and goes at the end; anything else is handed over whole.
		 *
		 * @param {object} props
		 */
		#follow({ state, query })
		{
			if (this.#isGrowthOf(state, query))
			{
				this.#grow(state);

				return;
			}

			const kind = kindOf(state, query);

			if (kind !== ROWS && kind === this.#shown.kind)
			{
				return;
			}

			this.#data = null;
			this.#handedState = state;
			this.#shown = {
				kind,
				date: state?.date ?? null,
				tab: state?.tab ?? null,
				items: kind === ROWS ? state.items : [],
				hasNextError: kind === ROWS && state.nextStatus === 'error',
			};
			this.#portionSize = kind === ROWS ? state.items.length : 0;
			this.#askedCursor = null;
			this.#isScrollPending = true;
			this.#handovers += 1;
			this.#settling = this.#handovers;
		}

		/**
		 * The data of the list handed over whole, built when it is first drawn: the sheet builds the list anew on each of
		 * its draws and the framework hands the props of it to the list it holds, so a list built is thrown away undrawn.
		 * The section carries the number of the list: the list is not drawn while it grows, so the native list may
		 * hold more rows than the data of its last draw named, and another list of the value of that data - the first
		 * portion of another tab of the same people - would not be taken; of another number, it is taken whole.
		 *
		 * @return {Array<{items: object[], handover: number}>}
		 */
		#dataOf()
		{
			if (this.#data === null)
			{
				this.#data = [{ items: itemsOf(this.#shown.kind, this.#handedState), handover: this.#handovers }];
				this.#handedState = null;
			}

			return this.#data;
		}

		/**
		 * The list handed over whole starts from the top once the native list has taken it. The native list takes data
		 * in a time of its own (ListView of iOS on a queue of its own, and not while the list decelerates), while a start
		 * from the top is made at once, on the rows the list holds at that moment: the rows may come in at the place the
		 * list before was scrolled to, and until they are in, what the list reports - the rows at that place, its end -
		 * belongs to the list before. So the list starts from the top at once and once more when a request put to the
		 * native list after the data (`isItemVisible`, served on the queue of the data) is answered, and the rows on the
		 * screen then are the first ones it counts.
		 */
		#startFromTop()
		{
			const list = this.#list;
			const handover = this.#handovers;
			const firstKey = this.#data[0].items[0]?.key ?? '';
			const isCurrent = () => handover === this.#handovers;

			if (list === null)
			{
				this.#settling = 0;

				return;
			}

			list.scrollToBegin(false);
			Promise.resolve()
				.then(() => list.isItemVisible(firstKey))
				.then(() => {
					if (!isCurrent())
					{
						return null;
					}

					list.scrollToBegin(false);

					return list.getVisibleItems();
				})
				.then((visible) => {
					if (isCurrent())
					{
						this.#settling = 0;
						this.#readScreen(lastRowOf(visible));
					}
				})
				.catch(() => {
					if (isCurrent())
					{
						this.#settling = 0;
					}
				});
		}

		/**
		 * The next state grows the list of rows the native list holds, or leaves it as it is.
		 *
		 * @param {?object} state
		 * @param {?string} query
		 * @return {boolean}
		 */
		#isGrowthOf(state, query)
		{
			return kindOf(state, query) === ROWS && this.#shown.kind === ROWS && this.#holdsListOf(state);
		}

		/**
		 * The list of a tab and a date grows while the store keeps the rows it holds as they are and puts the rows of the
		 * next portion after them. Another query starts with other rows, another tab or date is another list whatever
		 * rows it begins with, and a list the device has not handed over yet takes its data whole.
		 *
		 * @param {object} state
		 * @return {boolean}
		 */
		#holdsListOf(state)
		{
			const { date, tab, items: held } = this.#shown;
			const { items } = state;
			const last = held.length - 1;

			return this.#list !== null
				&& state.date === date
				&& state.tab === tab
				&& items.length >= held.length
				&& items[0] === held[0]
				&& items[last] === held[last]
			;
		}

		/**
		 * The rows of the next portion go after the rows the native list holds, and the retry of a failed portion is
		 * always the last cell. The data handed over before is kept in step with the native list, so that a draw from
		 * scratch shows the very same rows.
		 *
		 * @param {object} state
		 */
		#grow(state)
		{
			const cells = this.#dataOf()[0].items;
			const added = state.items.slice(this.#shown.items.length).map((item) => rowItemOf(item, state.usersById));
			const hasNextError = state.nextStatus === 'error';
			let isErrorShown = this.#shown.hasNextError;

			if (isErrorShown && !hasNextError)
			{
				cells.pop();
				this.#list.deleteRowsByKeys([CellType.NEXT_ERROR], ANIMATION);
				isErrorShown = false;
			}

			if (added.length > 0)
			{
				cells.push(...added);
				void this.#list.appendRowsToSection(added, 0, ANIMATION);
			}

			if (hasNextError && !isErrorShown)
			{
				const retry = nextErrorItem();
				cells.push(retry);
				void this.#list.appendRowsToSection([retry], 0, ANIMATION);
			}

			this.#shown = { ...this.#shown, items: state.items, hasNextError };
		}

		#hasNextPortion()
		{
			return this.#shown.kind === ROWS && hasNextPortionOf(this.#props.state);
		}

		// the rows on the screen, but not while the native list is taking a list handed over whole
		#onViewableItemsChanged = (sections) => {
			const rows = sections?.[0]?.items ?? [];

			if (rows.length > 0 && this.#settling === 0)
			{
				this.#readScreen(Math.max(...rows));
			}
		};

		// the end of a list the user has reached before the rows on the screen were reported
		#onLoadMore = () => {
			if (this.#settling === 0)
			{
				this.#askNextPortion();
			}
		};

		/**
		 * Half a portion left under the screen: the next one is asked while the user reads the rows before it.
		 *
		 * @param {number} last the last row on the screen, -1 for none
		 */
		#readScreen(last)
		{
			if (this.#shown.items.length - (last + 1) <= Math.ceil(this.#portionSize / 2))
			{
				this.#askNextPortion();
			}
		}

		// one request at a time: a portion is asked once for its cursor
		#askNextPortion()
		{
			const { state, onLoadMore } = this.#props;

			if (!this.#hasNextPortion() || state.nextStatus !== 'idle' || this.#askedCursor === state.nextCursor)
			{
				return;
			}

			this.#askedCursor = state.nextCursor;
			onLoadMore?.();
		}

		#renderItem = (listItem) => {
			switch (listItem.type)
			{
				case CellType.NEXT_ERROR:
					return renderNextError(this.#onRetryNext);
				case CellType.EMPTY_TAB:
				case CellType.EMPTY_SEARCH:
					return renderEmpty(listItem.type);
				default:
					return PresenceRow({
						testId: listItem.key,
						item: listItem.item,
						user: listItem.user,
						onClick: this.#onRowClick,
					});
			}
		};

		// read at the tap: a cell the device keeps is not drawn again for a handler of another draw
		#onRowClick = (userId) => {
			this.#props.onEmployeeClick?.(userId);
		};

		#onRetryNext = () => {
			this.#props.onRetryNext?.();
		};
	}

	/**
	 * What the list shows for a state of the store: the rows of a portion - with more to come, even when none are in
	 * yet, - the cell saying nobody is there, the shimmer of the first portion on its way, or nothing while the sheet
	 * shows the failure of the first portion.
	 *
	 * @param {?object} state
	 * @param {?string} query
	 * @return {string}
	 */
	const kindOf = (state, query) => {
		switch (state?.status)
		{
			case 'ready':
				if (state.items.length > 0 || state.nextCursor)
				{
					return ROWS;
				}

				return String(query ?? '').trim() === '' ? CellType.EMPTY_TAB : CellType.EMPTY_SEARCH;
			case 'error':
			case 'off':
				return NOTHING;
			default:
				return SHIMMER;
		}
	};

	/**
	 * While the store has a next portion of the rows, the list is handed a handler of its end.
	 *
	 * @param {?object} state
	 * @return {boolean}
	 */
	const hasNextPortionOf = (state) => Boolean(state?.nextCursor) && state.nextStatus !== 'error';

	/**
	 * @param {string} kind
	 * @param {object} state
	 * @return {object[]} a new array: the list keeps it in step with the native list
	 */
	const itemsOf = (kind, state) => {
		if (kind === ROWS)
		{
			const rows = state.items.map((item) => rowItemOf(item, state.usersById));

			return state.nextStatus === 'error' ? [...rows, nextErrorItem()] : rows;
		}

		// the shimmer of the first portion stands over the native list and not in it
		return kind === SHIMMER || kind === NOTHING ? [] : [{ key: kind, type: kind }];
	};

	/**
	 * @param {object} item a row of `presence.list.v2`
	 * @param {?Map<number, object>} usersById
	 * @return {{key: string, type: string, item: object, user: ?object}}
	 */
	const rowItemOf = (item, usersById) => {
		const user = usersById?.get(item.userId) ?? null;

		return {
			key: `presence-row-${item.userId}`,
			type: presenceRowTypeOf(item, user),
			item,
			user,
		};
	};

	const nextErrorItem = () => ({ key: CellType.NEXT_ERROR, type: CellType.NEXT_ERROR });

	/**
	 * The last row of the list on the screen, -1 for none, out of what the native list says is on it: the section and
	 * the index of each item, the footer in a section after the rows.
	 *
	 * @param {?Array<{section: number, index: number}>} visible
	 * @return {number}
	 */
	const lastRowOf = (visible) => (Array.isArray(visible) ? visible : [])
		.filter((item) => (item?.section ?? 0) === 0 && Number.isInteger(item?.index))
		.reduce((last, item) => Math.max(last, item.index), -1);

	// The row of a person as it is on its way: the avatar and the lines of the name and the position of the row.
	const renderShimmerRow = () => View(
		{
			testId: SHIMMER_ROW_TEST_ID,
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				paddingHorizontal: Component.paddingLr.toNumber(),
			},
		},
		View(
			{
				style: {
					marginVertical: Indent.XL2.toNumber(),
					marginRight: Indent.M.toNumber(),
				},
			},
			Circle(AVATAR_SIZE),
		),
		View(
			{
				style: {
					flex: 1,
					alignSelf: 'stretch',
					justifyContent: 'center',
					paddingVertical: Indent.XL2.toNumber(),
					borderBottomWidth: 1,
					borderBottomColor: Color.bgSeparatorSecondary.toHex(),
				},
			},
			Line(SHIMMER_NAME_WIDTH, Typography.text2.getDigitHeight()),
			Line(SHIMMER_POSITION_WIDTH, Typography.text4.getDigitHeight(), Indent.XS.toNumber()),
		),
	);

	/**
	 * The first portion on its way: a screen of shimmer rows over the frame of the native list, which holds nothing
	 * meanwhile. The rows are no cells of the list, so a swipe of the list does not move them (the owner, 01.10.2026).
	 * The layer is painted in the background of the sheet - the one the builder of the sheets paints a sheet in
	 * (`bottom-sheet`), under a box and a native list that are transparent - and covers the frame of the list from the
	 * draw it comes with: the native list takes the data it is handed in a time of its own (ListView of iOS on a queue
	 * of its own, and not before it stops decelerating), and the rows of the list before stay in it until then.
	 *
	 * @param {string} testId of the native list
	 * @return {View}
	 */
	const renderFirstPortionShimmer = (testId) => View(
		{
			testId: `${testId}-shimmer`,
			style: {
				position: 'absolute',
				top: 0,
				right: 0,
				bottom: 0,
				left: 0,
				overflow: 'hidden',
				backgroundColor: Color.bgSecondary.toHex(),
			},
		},
		...Array.from({ length: FIRST_PORTION_SHIMMER_ROWS }, () => renderShimmerRow()),
	);

	// The next portion on its way: shimmer rows under the last row, the end of the list that goes with its rows.
	const renderLoadMore = () => View(
		{
			testId: 'presence-load-more',
		},
		...Array.from({ length: NEXT_PORTION_SHIMMER_ROWS }, () => renderShimmerRow()),
	);

	/**
	 * The failure of the next portion in the two strings of the failure of the first one (Q13), in one line: the title
	 * gives way to the button under an ellipsis.
	 *
	 * @param {Function} onRetry
	 * @return {View}
	 */
	const renderNextError = (onRetry) => View(
		{
			testId: CellType.NEXT_ERROR,
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				justifyContent: 'center',
				paddingVertical: Indent.XL2.toNumber(),
				paddingHorizontal: Component.paddingLr.toNumber(),
			},
		},
		Text4({
			testId: `${CellType.NEXT_ERROR}-title`,
			text: Loc.getMessage('M_STAFFTRACK_PRESENCE_ERROR_TITLE'),
			color: Color.base3,
			numberOfLines: 1,
			ellipsize: 'end',
			style: {
				flexShrink: 1,
			},
		}),
		Button({
			testId: `${CellType.NEXT_ERROR}-retry`,
			text: Loc.getMessage('M_STAFFTRACK_PRESENCE_ERROR_RETRY'),
			size: ButtonSize.S,
			design: ButtonDesign.PLAIN,
			style: {
				marginLeft: Indent.XS.toNumber(),
				flexShrink: 0,
			},
			onClick: onRetry,
		}),
	);

	/**
	 * A tab with nobody in it and a search that found nobody say it in one phrase, as the list of the platform does
	 * (`layout/ui/jn-list`, one JNLIST_EMPTY_STATE_TEXT for both).
	 *
	 * @param {string} type
	 * @return {View}
	 */
	const renderEmpty = (type) => View(
		{
			testId: type,
			style: {
				paddingVertical: Indent.XL2.toNumber(),
				paddingHorizontal: Component.paddingLr.toNumber(),
				alignItems: 'center',
				justifyContent: 'center',
			},
		},
		Text3({
			text: Loc.getMessage('M_STAFFTRACK_CLUSTER_EMPLOYEES_EMPTY_SEARCH'),
			color: Color.base4,
			numberOfLines: 1,
			ellipsize: 'end',
		}),
	);

	module.exports = {
		PresenceList: (props) => new PresenceList(props),
	};
});
