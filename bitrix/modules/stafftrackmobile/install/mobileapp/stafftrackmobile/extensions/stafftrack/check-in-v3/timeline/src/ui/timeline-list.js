/**
 * @module stafftrack/check-in-v3/timeline/src/ui/timeline-list
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/timeline-list', (require, exports, module) => {
	const { Type } = require('type');
	const { Loc } = require('loc');
	const { Color, Indent, Component } = require('tokens');
	const { Text4, Text5 } = require('ui-system/typography/text');
	const { ListViewQueueWorker } = require('layout/list-view-queue-worker');
	const File = requireFileTile();

	const TIMELINE_GALLERY_MAX_TILES = 3;
	const TIMELINE_GALLERY_PREVIEW_SIZE = 40;
	const { createTestIdGenerator } = require('utils/test');
	const { Line } = require('utils/skeleton');
	const { RowKind } = require('stafftrack/check-in-v3/timeline/src/timeline-view-model');
	const { resolveAddressText, AddressTextKind } = require('stafftrack/check-in-v3/timeline/src/address-text');
	const { resolveDotVariant } = require('stafftrack/check-in-v3/timeline/src/dot-variant');
	const { resolveRowsToRemeasure } = require('stafftrack/check-in-v3/timeline/src/row-refresh');
	const {
		isRowSelected,
		isRowSelected: isSameRowId,
		resolveSelectionChange,
	} = require('stafftrack/check-in-v3/timeline/src/row-selection');
	const { buildRowType } = require('stafftrack/check-in-v3/timeline/src/row-type');
	const { resolveScrollDelta } = require('stafftrack/check-in-v3/timeline/src/scroll-offset');
	const { Marker, MarkerVariant } = require('stafftrack/layout/check-in-v3/ui/marker');
	const { RailSegment } = require('stafftrack/layout/check-in-v3/ui/rail-segment');
	const { DashedRail } = require('stafftrack/check-in-v3/timeline/src/ui/dashed-rail');
	const {
		CheckInColor,
		MARKER_SIZE,
		CHECK_IN_DOT_SIZE,
		RAIL_WIDTH,
		RAIL_DASH_SEGMENT,
		RAIL_DASH_GAP,
		RAIL_COL_WIDTH,
		DOT_CENTER_Y,
	} = require('stafftrack/layout/check-in-v3/ui/const');

	const CARD_RADIUS = 14;
	// The kant a check-in dot wears outside its fill, mirrored from the Marker component - the ring is
	// drawn outwards, so the top margin has to give those pixels back to keep the dot on the rail junction.
	const DOT_RING_WIDTH = 4;
	// The border of a card, drawn by a layer of its own (#renderCardBorder) rather than taken out of
	// the padding - so it grows on selection without moving the text.
	const CARD_BORDER = 1;
	const CARD_BORDER_SELECTED = 2;
	// The duration chip is set off the reading edge of the card by two more (the designer's eye, not a
	// token).
	const CARD_CHIP_LEFT_EXTRA = 2;
	const ADDRESS_MAX_LINES = 2;

	// The height the gap pill is drawn at - room for one Text5 line plus the padding and the border
	// around it. Set rather than measured: the strip a labelled row clears is this height plus the air
	// the timeline keeps between the pill and the card, so the pill's share of that strip has to be a
	// number known here rather than whatever a line of text turns out to measure.
	const GAP_PILL_HEIGHT = 26;
	const GAP_PILL_BORDER = 1;

	const FOOTER_STUB_HEIGHT = 30;
	const FOOTER_STUB_TYPE = 'footer-stub';
	// The plaque saying the permission routes are collected by is not granted. It is the first cell of the
	// ribbon and scrolls away with the rows, yet it is no row of the day. The type doubles as the key its
	// height is kept under among the heights of the rows.
	const GEO_PERMISSION_PLAQUE_TYPE = 'geo-permission-plaque';
	const SCROLL_DELAY = 500;

	const SCROLL_ANIMATION_DURATION = 300;
	// One settle per burst of growth: addresses land row by row, and each remeasure would otherwise start
	// its own ride mid-animation of the previous one. Longer than the animation, so a follow-up reads the
	// offset the ride actually ended on.
	const FOLLOWUP_SCROLL_DELAY = 350;
	// How long after mount the list keeps riding to its target as the rows grow under it. Bounded: the
	// stay-duration chip keeps rebuilding its row for as long as the sheet stands open, and an unbounded
	// follow-up would take the list away from wherever the user has scrolled to minutes later. The window
	// covers the address wait and the first burst of layouts, nothing more.
	const FOLLOWUP_SCROLL_WINDOW_MS = 10000;
	const SCROLL_EVENT_THROTTLE = 15;
	const ROW_REBUILD_DELAY = 50;

	// What the live row is called. It is the caption of the row rather than its heading: the heading is
	// the place the employee stands on, and the row says which place that is by standing for the present
	// moment - both are worth printing, and the caption is the one that holds whatever the heading shows.
	const LIVE_LABEL_ID = 'M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_LIVE_POSITION';

	// The ends of the route stand on technical points whose address arrives by pull. Until it does the row
	// says exactly that instead of naming itself "route start" / "route end", which read as places and were
	// taken for one.
	const ADDRESS_NOT_LOADED_ID = 'M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_ADDRESS_NOT_LOADED';

	// And for a row nothing is keyed by - the live one, or an end built from a track point with no id -
	// there is no delivery to wait for at all. Told apart from the line above, so a wait the user could sit
	// out is not read as an absence, and an absence is not read as a wait.
	const ADDRESS_UNKNOWN_ID = 'M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_ADDRESS_UNKNOWN';

	// How long the employee stood in one place. The stay is measured between its own ends and the tracker
	// writes nothing in between, so the number holds through silence it never watched.
	const STOP_DURATION_ID = 'M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_STOP_DURATION';

	const DOT_TEST_ID = Object.freeze({
		[MarkerVariant.FINISH]: 'dot-finish',
		[MarkerVariant.LIVE]: 'dot-live',
		[MarkerVariant.START]: 'dot-start',
		[MarkerVariant.MANUAL]: 'dot-manual',
		[MarkerVariant.AUTO]: 'dot-auto',
	});

	function parseHexColor(hex)
	{
		const value = String(hex).replace('#', '');

		return [
			parseInt(value.slice(0, 2), 16),
			parseInt(value.slice(2, 4), 16),
			parseInt(value.slice(4, 6), 16),
		];
	}

	function toHexByte(value)
	{
		return Math.round(value).toString(16).padStart(2, '0');
	}

	function lerpHexColor(fromHex, toHex, ratio)
	{
		const from = parseHexColor(fromHex);
		const to = parseHexColor(toHex);
		const k = Math.max(0, Math.min(1, ratio));
		const channel = (index) => toHexByte(from[index] + ((to[index] - from[index]) * k));

		return `#${channel(0)}${channel(1)}${channel(2)}`;
	}

	function requireFileTile()
	{
		try
		{
			return require('layout/ui/file').File;
		}
		catch
		{
			// Mobile before 26.1300.0 has no layout/ui/file module and publishes the tile only as the UI.File global.
			return globalThis.UI?.File ?? null;
		}
	}

	class TimelineList extends LayoutComponent
	{
		#rowHeights = new Map();
		#rowLayoutRevisions = new Map();
		#nextRowLayoutRevision = 0;
		#layoutRevision = 0;
		#railRowIds = new Set();
		#railRebuildPending = false;
		#unmounted = false;
		#viewportWidth = 0;
		#viewportHeight = 0;
		#contentOffsetY = 0;
		#contentHeight = 0;
		#staleScrollRows = new Set();
		#timers = new Set();
		// The ride to the opening selection stays armed while rows still measure and grow; the user taking
		// over - a tap, a drag - or the window running out disarms it, and the list is theirs from then on.
		#followupArmed = false;
		// Whether the CURRENT selection was made by the user's own tap. The sheet is free to re-aim a
		// selection of its own making; one the user made outranks the sheet while the row still stands.
		#selectionByUser = false;
		#followupDeadline = 0;
		#followupTimer = null;
		#queueTail = Promise.resolve();

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'timeline-list',
			});
			this.listViewWorker = new ListViewQueueWorker();
			this.selectedId = props.selectedItemId ?? null;
		}

		componentDidMount()
		{
			const { selectedItemId } = this.props;
			if (!Type.isNil(selectedItemId))
			{
				this.#followupArmed = true;
				this.#followupDeadline = Date.now() + FOLLOWUP_SCROLL_WINDOW_MS;
				// Checked again at fire time: the user can take the list over while the timer stands, and
				// the opening ride must not drag them back to the row they scrolled away from.
				this.#schedule(() => {
					if (this.#followupArmed && Date.now() <= this.#followupDeadline)
					{
						this.#scrollToId(this.#selectedId());
					}
				}, SCROLL_DELAY);
			}
		}

		componentWillReceiveProps(nextProps)
		{
			this.#invalidateRowGeometry(nextProps?.items ?? []);
			// A height measured on rows that are gone can stand above the content that is left, and
			// it only arrives again with the next scroll. Rows added or reordered leave it below the
			// content, where it still bounds the scroll.
			if (this.#hasRowsGone(nextProps?.items))
			{
				this.#contentHeight = 0;
			}

			// The plaque comes and goes on an open sheet when the day is re-read. Gone, it leaves the same
			// excess height behind as a gone row, and a measure of its own among the rows. Either way every row
			// moves by its height, so the ride to the opening selection settles once more - still only inside
			// its window, and not once the user has taken the list over. The selection is kept by id and stays.
			const hadPlaque = this.#hasPlaque(this.props);
			const hasPlaque = this.#hasPlaque(nextProps);
			if (hadPlaque && !hasPlaque)
			{
				this.#contentHeight = 0;
				this.#rowHeights.delete(GEO_PERMISSION_PLAQUE_TYPE);
				this.#staleScrollRows.delete(GEO_PERMISSION_PLAQUE_TYPE);
			}

			if (hadPlaque !== hasPlaque)
			{
				this.#scheduleFollowupScroll();
			}

			// A day closing (or resumed) repaints the whole rail: its colour is the day's, and a row does not move
			// its type when the day around it closes, so nothing else would hand a cell its row again.
			const dayStateMoved = (nextProps?.isDayClosed === true) !== (this.props.isDayClosed === true);
			const rowsToRebuild = dayStateMoved
				? (nextProps?.items ?? [])
				: resolveRowsToRemeasure(this.props.items, nextProps?.items);
			const rowIds = rowsToRebuild.map((row) => row.id);

			// A target the mount-time ride found nothing to ride to - the live row put up by a late verdict
			// is the ordinary case - gets its ride when it arrives.
			const selectedId = this.#selectedId();
			const targetArrived = this.#followupArmed
				&& !Type.isNil(selectedId)
				&& !(this.props.items ?? []).some((row) => isRowSelected(row.id, selectedId))
				&& (nextProps?.items ?? []).some((row) => isRowSelected(row.id, selectedId));

			if (targetArrived)
			{
				this.#scheduleFollowupScroll();
			}

			// The sheet can re-aim the selection while the list lives - the live row it seeded is taken off
			// when the verdict folds the position into the stop, and named again when the verdict lets the
			// position back out. The constructor copy alone would keep selecting a row that is gone - or
			// leave the returned live row unhighlighted. The sheet is free to replace a selection of its own
			// making (the fallback it seeded is still its); the one selection that outranks it is the row
			// the user picked by hand, while that row still stands. The application is re-checked at fire
			// time: a tap can land while the timer does, and the tap wins. A re-aim rides like an arriving
			// target: only while the opening window still stands and the user has not taken the list over.
			const reaimed = nextProps?.selectedItemId;
			const userHolds = this.#selectionByUser
				&& (nextProps?.items ?? []).some((row) => isRowSelected(row.id, selectedId));
			if (reaimed !== this.props.selectedItemId
				&& !Type.isNil(reaimed)
				&& !isRowSelected(reaimed, selectedId)
				&& !userHolds)
			{
				this.#schedule(() => {
					// The user's word holds only while their row does. A tap that landed inside the window
					// holds a LIVING row and the re-aim yields to it; a flag left behind by a row since taken
					// away holds nothing - kept, it would pin the selection to a row that is not there and
					// leave the named target unhighlighted. The authorship goes with the row.
					const held = this.#selectionByUser
						&& (this.props.items ?? []).some((row) => isRowSelected(row.id, this.#selectedId()));
					if (!held)
					{
						this.#selectionByUser = false;
						this.#applySelection(reaimed);
					}
				}, ROW_REBUILD_DELAY);
				this.#scheduleFollowupScroll();
			}

			if (rowIds.length === 0)
			{
				return;
			}

			this.#schedule(() => this.#rebuildRowsByIds(rowIds), ROW_REBUILD_DELAY);
		}

		componentDidUpdate(prevProps)
		{
			this.#rebuildRows(resolveRowsToRemeasure(prevProps?.items, this.props.items));
		}

		componentWillUnmount()
		{
			this.#unmounted = true;
			this.#rowLayoutRevisions.clear();
			this.#railRowIds.clear();
			this.#timers.forEach((timer) => clearTimeout(timer));
			this.#timers.clear();
		}

		#selectedId()
		{
			return this.selectedId;
		}

		// The plaque is handed over as a render rather than as a flag: the list gives it a place at the head of
		// the ribbon and knows nothing of what it draws.
		#hasPlaque(props)
		{
			return Type.isFunction(props?.renderGeoPermissionPlaque);
		}

		// The service cells standing above the rows of the day, in the order the ribbon holds them. The head of
		// the section, the offset of the rows and the way a ride is measured all read this one list, so a second
		// such cell is added here alone.
		#leadingCells()
		{
			return this.#hasPlaque(this.props) ? [GEO_PERMISSION_PLAQUE_TYPE] : [];
		}

		// How many cells stand above the rows of the day. The native list counts cells, while the rails and the
		// rides count rows.
		#rowOffset()
		{
			return this.#leadingCells().length;
		}

		#hasRowsGone(nextItems)
		{
			const { items } = this.props;
			if (!Array.isArray(items))
			{
				return false;
			}

			const nextRows = Array.isArray(nextItems) ? nextItems : [];
			const nextIds = new Set(nextRows.map((row) => String(row?.id)));

			return items.some((row) => !nextIds.has(String(row?.id)));
		}

		#applyViewportSize(width, height)
		{
			if (width === this.#viewportWidth && height === this.#viewportHeight)
			{
				return;
			}

			const widthChanged = width !== this.#viewportWidth;
			const isInitialLayout = this.#viewportWidth === 0
				&& this.#viewportHeight === 0
				&& this.#layoutRevision === 0;
			this.#viewportWidth = width;
			this.#viewportHeight = height;
			if (isInitialLayout)
			{
				return;
			}

			if (!widthChanged)
			{
				this.#staleScrollRows = new Set(this.#rowHeights.keys());
				this.#contentHeight = 0;

				return;
			}

			// Old-width heights cannot determine the current phase, including for offscreen predecessors.
			// Their visible neighbours use a local fragment until fresh measurements arrive.
			this.#staleScrollRows.clear();
			this.#rowHeights.clear();
			this.#layoutRevision++;
			this.#scheduleRailRebuild((this.props.items ?? []).map((row) => row.id));
			this.#contentHeight = 0;
		}

		/**
		 * @return {string}
		 */
		#rowLayoutKey(row)
		{
			// Text changes still make an old onLayout callback stale, without discarding measured geometry.
			return JSON.stringify([
				this.#rowGeometryKey(row), row.durationLabel, row.gapDurationLabel, row.gapAfterDurationLabel,
			]);
		}

		/**
		 * @return {string}
		 */
		#rowGeometryKey(row)
		{
			const files = Array.isArray(row.files) ? row.files.map((file) => ({
				id: file.id,
				url: file.url,
				previewUrl: file.previewUrl,
				type: file.type,
				name: file.name,
			})) : row.files;

			return JSON.stringify([
				buildRowType(row), row.address, row.note, files, row.timeLabel,
				Boolean(row.durationLabel), Boolean(row.gapDurationLabel), Boolean(row.gapAfterDurationLabel),
				row.kind, row.isAutoStay,
			]);
		}

		#invalidateRowGeometry(nextItems)
		{
			const previousItems = this.props.items ?? [];
			const previousById = new Map(previousItems.map((row, index) => [String(row.id), { row, index }]));
			const nextIds = new Set(nextItems.map((row) => String(row.id)));
			for (const row of previousItems)
			{
				if (!nextIds.has(String(row.id)))
				{
					this.#rowHeights.delete(String(row.id));
					this.#staleScrollRows.delete(String(row.id));
					this.#rowLayoutRevisions.delete(String(row.id));
				}
			}

			const changedIds = [];
			nextItems.forEach((row, index) => {
				const previous = previousById.get(String(row.id));
				const layoutChanged = !previous || this.#rowGeometryKey(previous.row) !== this.#rowGeometryKey(row);
				if (layoutChanged)
				{
					this.#rowHeights.delete(String(row.id));
					this.#staleScrollRows.delete(String(row.id));
					// iOS reuses measured cell types without sending onLayout again.
					this.#rowLayoutRevisions.set(String(row.id), ++this.#nextRowLayoutRevision);
					changedIds.push(row.id, nextItems[index + 1]?.id);
				}
				else if (this.#rowLayoutKey(previous.row) !== this.#rowLayoutKey(row))
				{
					// Refresh duration text in place; its presence, not the running number, sets the row shape.
					changedIds.push(row.id);
					if (!this.#rowHeights.has(String(row.id)))
					{
						// The initial callback is stale; request a new cell measurement instead of losing it.
						this.#rowLayoutRevisions.set(String(row.id), ++this.#nextRowLayoutRevision);
					}
				}

				if (!previous
					|| previous.index !== index
					|| !isSameRowId(previousItems[previous.index - 1]?.id, nextItems[index - 1]?.id)
					|| !isSameRowId(previousItems[previous.index + 1]?.id, nextItems[index + 1]?.id)
					|| previous.row.dashedRailBefore !== row.dashedRailBefore
					|| Boolean(previous.row.gapDurationLabel) !== Boolean(row.gapDurationLabel))
				{
					changedIds.push(row.id, nextItems[index - 1]?.id);
				}
			});
			this.#scheduleRailRebuild(changedIds);
		}

		#scheduleRailRebuild(ids)
		{
			ids.filter((id) => !Type.isNil(id)).forEach((id) => this.#railRowIds.add(String(id)));
			if (this.#railRebuildPending || this.#railRowIds.size === 0 || this.#unmounted)
			{
				return;
			}

			this.#railRebuildPending = true;
			this.#schedule(() => {
				const rowIds = [...this.#railRowIds];
				this.#railRowIds.clear();
				this.#railRebuildPending = false;
				this.#rebuildRowsByIds(rowIds);
			}, ROW_REBUILD_DELAY);
		}

		#applyRowHeight(id, height, layoutKey, revision)
		{
			if (!Number.isFinite(height) || height <= 0 || this.#unmounted)
			{
				return;
			}

			const items = this.props.items ?? [];
			const index = this.#timelineIndexOf(id);
			if (id !== GEO_PERMISSION_PLAQUE_TYPE
				&& (index === -1
					|| revision !== this.#layoutRevision
					|| layoutKey !== this.#rowLayoutKey(items[index])))
			{
				return;
			}

			const key = String(id);
			const known = this.#rowHeights.get(key);
			this.#staleScrollRows.delete(key);
			if (known === height)
			{
				return;
			}

			this.#rowHeights.set(key, height);
			if (index !== -1 && items[index + 1]?.dashedRailBefore === true)
			{
				this.#scheduleRailRebuild([id, items[index + 1].id]);
			}

			// A cell grown past the height the ride was measured with - the address arriving is the ordinary
			// case - leaves the target short of the middle, or off the screen for the last row. The ride
			// settles once more over the fresh heights.
			if (this.#followupArmed && known !== height)
			{
				this.#scheduleFollowupScroll();
			}
		}

		/**
		 * One more ride to the opening selection, debounced: a burst of address layouts collapses into a
		 * single settle after the last of them. Disarmed by the user taking over and by its own window;
		 * checked again at fire time, because the user may take over while the timer stands.
		 */
		#scheduleFollowupScroll()
		{
			if (!this.#followupArmed || Date.now() > this.#followupDeadline)
			{
				this.#followupArmed = false;

				return;
			}

			if (this.#followupTimer !== null)
			{
				clearTimeout(this.#followupTimer);
				this.#timers.delete(this.#followupTimer);
			}

			const timer = setTimeout(() => {
				this.#timers.delete(timer);
				this.#followupTimer = null;

				if (this.#followupArmed && Date.now() <= this.#followupDeadline)
				{
					this.#scrollToId(this.#selectedId());
				}
			}, FOLLOWUP_SCROLL_DELAY);

			this.#timers.add(timer);
			this.#followupTimer = timer;
		}

		#schedule(callback, delay)
		{
			const timer = setTimeout(() => {
				this.#timers.delete(timer);
				callback();
			}, delay);

			this.#timers.add(timer);
		}

		#rebuildRows(rows)
		{
			if (rows.length === 0 || !this.listViewWorker.getListViewRef())
			{
				return;
			}

			const selectedId = this.#selectedId();

			this.#enqueueRowUpdate(rows.map((row) => this.#buildListItem(row, selectedId)));
		}

		#rebuildRowsByIds(rowIds)
		{
			const { items = [] } = this.props;

			this.#rebuildRows(items.filter((row) => rowIds.some((id) => isSameRowId(row?.id, id))));
		}

		#enqueueRowUpdate(items)
		{
			this.#queueTail = this.#queueTail
				.then(() => {
					if (this.#unmounted)
					{
						return null;
					}

					const currentRows = this.props.items ?? [];
					const itemIds = new Set(items.map((item) => String(item.data.id)));
					const currentItems = currentRows
						.filter((row) => itemIds.has(String(row.id)))
						.map((row) => this.#buildListItem(row, this.#selectedId()))
					;
					if (currentItems.length > 0)
					{
						return this.listViewWorker.updateRows(currentItems, 'none');
					}

					return null;
				})
				.catch((error) => console.error(error))
			;

			return this.#queueTail;
		}

		#handleTap(row)
		{
			const id = row?.id;

			// Keep the sheet open: highlight the selected block (blue border), scroll it
			// to the center of the visible area and ask the orchestrator to center the map on the point.
			// The coordinate travels with the id: the map holds a snapshot of the day of its own, and while
			// the day is still growing the two drift apart - an endpoint id names the tip of whichever track
			// the reader happened to have. Handing over the coordinate of the row that was actually tapped
			// keeps the camera on the point the user pointed at.
			this.#followupArmed = false;
			this.#selectionByUser = true;
			this.#applySelection(id);

			this.props.onEventTap?.(id, this.#rowCoords(row));

			this.#scrollToId(id);
		}

		#rowCoords(row)
		{
			return Type.isNumber(row?.lat) && Type.isNumber(row?.lng) ? [row.lat, row.lng] : null;
		}

		#applySelection(id)
		{
			const { items = [] } = this.props;
			const changedRows = resolveSelectionChange(items, this.selectedId, id);

			this.selectedId = id;

			if (changedRows.length === 0 || !this.listViewWorker.getListViewRef())
			{
				return Promise.resolve();
			}

			return this.#enqueueRowUpdate(changedRows.map((row) => this.#buildListItem(row, id)));
		}

		#scrollToId(id)
		{
			const { items = [], withFooterStub } = this.props;
			const index = items.findIndex((item) => isRowSelected(item.id, id));
			const listViewRef = this.listViewWorker.getListViewRef();

			if (index === -1 || !listViewRef)
			{
				return;
			}

			if (this.#staleScrollRows.size > 0)
			{
				this.listViewWorker.scrollTo(0, index + this.#rowOffset(), true, 'middle');

				return;
			}

			// The plaque stands above every row as a cell of its own, so the way down to a row starts at its
			// height. It is measured among the rows and goes into the math as one more of them; with nothing
			// standing above them the rows go into it as they are.
			const leadingRows = this.#leadingCells().map((type) => ({ id: type }));
			const delta = resolveScrollDelta({
				rows: Type.isArrayFilled(leadingRows) ? [...leadingRows, ...items] : items,
				heights: this.#rowHeights,
				targetId: id,
				contentOffsetY: this.#contentOffsetY,
				viewportHeight: this.#viewportHeight,
				contentHeight: this.#contentHeight,
				extraContentHeight: withFooterStub ? FOOTER_STUB_HEIGHT : 0,
			});

			if (delta === null)
			{
				this.listViewWorker.scrollTo(0, index + this.#rowOffset(), true, 'middle');

				return;
			}

			if (delta === 0)
			{
				return;
			}

			listViewRef.scrollBy({ x: 0, y: delta, animated: true, duration: SCROLL_ANIMATION_DURATION });
		}

		render()
		{
			return View(
				{
					style: {
						flex: 1,
					},
					onLayout: ({ width, height }) => {
						this.#applyViewportSize(width, height);
					},
				},
				ListView({
					testId: this.getTestId(),
					ref: (ref) => {
						this.listViewWorker.setListViewRef(ref);
					},
					style: {
						flex: 1,
					},
					data: this.#getSections(),
					isRefreshing: false,
					renderItem: this.#renderItem,
					scrollEventThrottle: SCROLL_EVENT_THROTTLE,
					onScroll: ({ contentOffset, contentSize }) => {
						this.#contentOffsetY = contentOffset?.y ?? this.#contentOffsetY;
						this.#contentHeight = contentSize?.height ?? this.#contentHeight;
					},
					// The drag hands the list to the user: whatever the rows do from here on, no follow-up
					// ride takes it away from where they put it.
					onScrollBeginDrag: () => {
						this.#followupArmed = false;
					},
				}),
			);
		}

		#buildListItem(row, selectedId, timelineIndex = this.#timelineIndexOf(row?.id))
		{
			return {
				key: `checkin-${row.id}`,
				type: `${buildRowType(row)}-${this.#layoutRevision}-${this.#rowLayoutRevisions.get(String(row.id)) ?? 0}`,
				data: row,
				selected: isRowSelected(row.id, selectedId),
				timelineIndex,
			};
		}

		#timelineIndexOf(id)
		{
			const { items = [] } = this.props;

			return items.findIndex((row) => isSameRowId(row?.id, id));
		}

		#getSections()
		{
			const { items = [], withFooterStub } = this.props;
			const selectedId = this.#selectedId();

			const sectionItems = [
				...this.#leadingCells().map((type) => ({ key: type, type })),
				...items.map((row, index) => this.#buildListItem(row, selectedId, index)),
			];

			if (withFooterStub)
			{
				sectionItems.push({
					key: FOOTER_STUB_TYPE,
					type: FOOTER_STUB_TYPE,
				});
			}

			return [{ items: sectionItems }];
		}

		#renderItem = (item, section, renderedRowIndex) => {
			if (item.type === GEO_PERMISSION_PLAQUE_TYPE)
			{
				return this.#renderGeoPermissionPlaque();
			}

			if (item.type === FOOTER_STUB_TYPE)
			{
				return this.#renderFooterStub();
			}

			const { items } = this.props;
			if (!Type.isArrayFilled(items))
			{
				return null;
			}

			const data = item?.data ?? {};
			const index = this.#rowIndexOf(item, renderedRowIndex);
			const previousRow = items[index - 1];
			const nextRow = items[index + 1];
			const isSelected = item.selected === true;
			const railLeft = Component.paddingLr.toNumber() + ((RAIL_COL_WIDTH - RAIL_WIDTH) / 2);
			const hasGapLabel = Boolean(data.gapDurationLabel);
			const hasTailLabel = Boolean(data.gapAfterDurationLabel);
			const gapStrip = hasGapLabel ? this.#gapStripHeight() : 0;
			const tailStrip = hasTailLabel ? this.#gapStripHeight() : 0;
			// A gap label pushes the whole row down, so everything anchored to the marker - the rail
			// below it - starts from where the marker really is, not from the top edge of the row.
			const dotTop = gapStrip + DOT_CENTER_Y;
			// The air a row keeps under itself, which is also the air a pill has on either side of it.
			const rowAir = Indent.XL.toNumber();
			const layoutKey = this.#rowLayoutKey(data);
			const revision = this.#layoutRevision;
			const previousHeight = this.#rowHeights.get(String(previousRow?.id));
			const hasPreviousHeight = Number.isFinite(previousHeight);
			const previousDotTop = DOT_CENTER_Y + (previousRow?.gapDurationLabel ? this.#gapStripHeight() : 0);
			const rowHeight = this.#rowHeights.get(String(data.id));
			const nextDotTop = DOT_CENTER_Y + (nextRow?.gapDurationLabel ? this.#gapStripHeight() : 0);

			return View(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'flex-start',
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: gapStrip,
						// The tail hangs under the card, inside the row rather than past its lower edge:
						// the room it stands in is this padding. It has to be reserved here because an
						// absolute child adds nothing to what the row measures - the cell would be
						// measured without the pill and cut it off at its boundary.
						paddingBottom: rowAir + tailStrip,
					},
					testId: this.getTestId(`block-${data.id}`),
					onLayout: ({ height }) => this.#applyRowHeight(data.id, height, layoutKey, revision),
				},
				// Both halves of a link are read off the list the rows come from, never off `isFirst`/`isLast`
				// of the snapshot the cell was built with: a cell is handed its row again only when the type
				// moves, so a link drawn to a row that has since left the list would stay there without one.
				// A rail runs between two markers and nowhere else: the topmost row has none above it, so it
				// draws no upper half - a label of its own is no reason to, now that the pill stands beside
				// the line rather than on it.
				Boolean(previousRow) && this.#renderRailSegment({
					testIdSuffix: 'rail-top',
					left: railLeft,
					top: 0,
					// The rail spans the strip cleared for the label too: the link between two markers is
					// one line, and a strip left out of it would break the line beside the pill instead
					// of behind it.
					height: dotTop,
					offset: hasPreviousHeight ? previousHeight - previousDotTop : 0,
					visibleRange: hasPreviousHeight ? {
						start: this.#markerRadius(previousRow),
						end: previousHeight - previousDotTop + dotTop - this.#markerRadius(data),
					} : {
						// Until the predecessor measures, center full dashes only in the known local clearance.
						// The cell boundary is not a marker; do not reserve another half-gap there.
						start: -RAIL_DASH_GAP / 2,
						end: dotTop - this.#markerRadius(data),
					},
					dashed: data.dashedRailBefore === true,
					fromColor: this.#railColorAt(index - 0.5),
					toColor: this.#railColorAt(index),
				}),
				Boolean(nextRow) && this.#renderRailSegment({
					testIdSuffix: 'rail-bottom',
					left: railLeft,
					top: dotTop,
					height: nextRow?.dashedRailBefore === true && Number.isFinite(rowHeight) ? rowHeight - dotTop : undefined,
					offset: 0,
					visibleRange: {
						start: this.#markerRadius(data),
						end: rowHeight - dotTop + nextDotTop - this.#markerRadius(nextRow),
					},
					bottom: -rowAir,
					dashed: nextRow?.dashedRailBefore === true,
					fromColor: this.#railColorAt(index),
					toColor: this.#railColorAt(index + 0.5),
				}),
				hasGapLabel && this.#renderGapLabel('item-gap', {
					durationLabel: data.gapDurationLabel,
					note: data.gapNote,
					top: 0,
				}),
				hasTailLabel && this.#renderGapLabel('item-gap-after', {
					durationLabel: data.gapAfterDurationLabel,
					note: data.gapAfterNote,
					bottom: rowAir,
				}),
				this.#renderRowBody(data, isSelected, index),
			);
		};

		// A tap selects the block, and the block is the marker and the card - not the strips the row
		// cleared for the labels. Those strips stand for silence between two rows: they have no time,
		// no marker and no card of their own, and selecting the row printed under one of them is the
		// one thing they must not do. The strips stay outside this container, so the row still measures
		// its full height while only the block answers to a tap.
		#renderRowBody(data, isSelected, rowIndex)
		{
			return View(
				{
					testId: this.getTestId(`block-${data.id}-body`),
					style: {
						flex: 1,
						flexDirection: 'row',
						alignItems: 'flex-start',
					},
					onClick: () => this.#handleTap(data),
				},
				this.#renderRailColumn(data, rowIndex),
				this.#renderCard(data, isSelected),
			);
		}

		// The strip a labelled gap owns beside its row: the pill, plus the air the timeline keeps
		// between it and the card. One of those two gaps is already there - a row ends with its own
		// bottom padding, and that is the air above the pill of the row below and below the pill of
		// the tail - so only the other one is reserved here.
		#gapStripHeight()
		{
			return GAP_PILL_HEIGHT + Indent.XL.toNumber();
		}

		// The air between the rail column and the card, read here rather than at either of the two places
		// that need it: the card is held off the rail by it, and a gap label counts its way to the same
		// edge from outside the flow. One number, so the two columns cannot drift apart.
		#cardGutter()
		{
			return Indent.M.toNumber();
		}

		// Where the column of cards begins, in the coordinates the absolute children of a row are laid out
		// in - those are measured from the edge of the row, not from inside its padding, so the padding is
		// part of the sum.
		#cardColumnLeft()
		{
			return Component.paddingLr.toNumber() + RAIL_COL_WIDTH + this.#cardGutter();
		}

		/**
		 * The pill stands in the column of the cards, flush with their left edge, and the rail runs past
		 * it: the line between two markers is left whole, and what says the time was silent is the dash
		 * on it. The label is no event of the day - no time on the left, no marker, no number and no card
		 * of its own - and standing in the column of the cards it reads as a note about them rather than
		 * as one more point of the route. The note follows the pill, so the notes of a day can be read
		 * down the timeline.
		 *
		 * Hangs from whichever edge of the row the silence belongs to: a gap between two rows from the
		 * top, in the strip the row cleared above itself, and the tail of the ribbon from the bottom,
		 * in the room reserved under the last row.
		 *
		 * @param {string} testIdSuffix
		 * @param {{ durationLabel: string, note: ?string, top?: number, bottom?: number }} label
		 * @returns {object}
		 */
		#renderGapLabel(testIdSuffix, { durationLabel, note, top, bottom })
		{
			return View(
				{
					testId: this.getTestId(testIdSuffix),
					style: {
						position: 'absolute',
						// Flush with the left edge of the cards: they draw the one straight line down the
						// timeline the reader follows, and a pill starting to the left of it reads as a
						// column of its own.
						left: this.#cardColumnLeft(),
						...(top === undefined ? {} : { top }),
						...(bottom === undefined ? {} : { bottom }),
						height: GAP_PILL_HEIGHT,
						flexDirection: 'row',
						alignItems: 'center',
					},
				},
				View(
					{
						style: {
							// Held to this height rather than left at whatever one line of text turns
							// out to be: the strip the row clears is this height plus the air the
							// timeline keeps between a pill and the card, so a pill of another
							// height would leave air the cell was never measured with. How tall a
							// line is, is the layout engine's to decide: the token carries a
							// line-height and the typography does not pass it on.
							height: GAP_PILL_HEIGHT,
							justifyContent: 'center',
							paddingHorizontal: Indent.S.toNumber(),
							paddingVertical: Indent.XS.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							borderWidth: GAP_PILL_BORDER,
							borderColor: Color.bgSeparatorPrimary.toHex(),
							backgroundColor: Color.bgContentPrimary.toHex(),
						},
					},
					Text5({
						testId: this.getTestId(`${testIdSuffix}-duration`),
						text: durationLabel,
						color: Color.base3,
					}),
				),
				Type.isStringFilled(note) && Text5({
					testId: this.getTestId(`${testIdSuffix}-note`),
					text: note,
					color: Color.base4,
					style: {
						marginLeft: Indent.M.toNumber(),
					},
				}),
			);
		}

		#railColorAt(pointIndex)
		{
			// A CLOSED day's rail is green end to end - the day is done, the same statement its line and every
			// point on it make on the map (route-assets dayClosedColor). Read off the day the sheet was answered
			// with, the very flag the map is drawn by. It used to be read off a finish row at the tail, through a
			// `data` field the rows of this list do not carry, so a closed day never came out green - and a day
			// closed on a track of a single point has no finish row to read at all.
			if (this.props.isDayClosed === true)
			{
				return CheckInColor.GREEN;
			}

			// A live day runs from the start disc's green to the blue of its latest point by the share of the
			// path covered - the share the map tints the same check-in by (significant-events pathShareAt), so a
			// stretch of rail wears the colour of the line between the same two places. It used to be measured by
			// row order, which put a check-in made after a long drive at the colour of a day half done. A day with
			// no path to take a share of is blue throughout, the colour the map gives every point of such a day.
			const share = this.#pathShareAt(pointIndex);

			return share === null ? CheckInColor.BLUE : lerpHexColor(CheckInColor.GREEN, CheckInColor.BLUE, share);
		}

		// The share of the path a row stands at, and for the link between two rows the share halfway between
		// theirs - the rails ask with a fractional index for the halves of a link.
		#pathShareAt(pointIndex)
		{
			const { items = [] } = this.props;
			const below = items[Math.floor(pointIndex)]?.pathShare;
			const above = items[Math.ceil(pointIndex)]?.pathShare;

			return Number.isFinite(below) && Number.isFinite(above) ? (below + above) / 2 : null;
		}

		#renderFooterStub()
		{
			return View({
				style: { height: FOOTER_STUB_HEIGHT },
			});
		}

		// The place of a row among the rows of the day, which is what the rails are drawn by. It is not the number
		// the cell is drawn under: the plaque stands above the rows, a cell can be drawn while the plaque is still
		// coming or going, and a point update of a row draws its cell under a number of its own. Found by id, the
		// row keeps its neighbours either way. A snapshot whose row has left the list falls back to the place it
		// was built with, and one built without it - to the place of its cell below the plaque; the row is already
		// gone from the list, and the frame that follows draws it no more.
		#rowIndexOf(item, renderedRowIndex)
		{
			const { items = [] } = this.props;
			const index = items.findIndex((row) => isSameRowId(row?.id, item?.data?.id));
			if (index !== -1)
			{
				return index;
			}

			return Number.isInteger(item?.timelineIndex) && item.timelineIndex >= 0
				? item.timelineIndex
				: renderedRowIndex - this.#rowOffset();
		}

		// Nothing of a row comes with the plaque: no marker, no rail and nothing to tap. It is measured like one,
		// though - it stands above every row a ride is aimed at, so its height is part of the way there. A render
		// taken away before the native list has caught up leaves the cell empty.
		#renderGeoPermissionPlaque()
		{
			const { renderGeoPermissionPlaque } = this.props;
			if (!this.#hasPlaque(this.props))
			{
				return null;
			}

			return View(
				{
					onLayout: ({ height }) => this.#applyRowHeight(GEO_PERMISSION_PLAQUE_TYPE, height),
				},
				renderGeoPermissionPlaque(),
			);
		}

		#markerRadius(row)
		{
			const variant = resolveDotVariant(row);

			return (variant === MarkerVariant.MANUAL || variant === MarkerVariant.AUTO)
				? (CHECK_IN_DOT_SIZE / 2) + DOT_RING_WIDTH
				: MARKER_SIZE / 2;
		}

		/**
		 * @param {TimelineRailSegmentProps} props
		 */
		#renderRailSegment(props)
		{
			const {
				testIdSuffix,
				left,
				top,
				height,
				bottom,
				offset,
				visibleRange,
				dashed,
				fromColor,
				toColor,
			} = props;

			if (dashed)
			{
				return DashedRail({
					testId: this.getTestId(testIdSuffix),
					height,
					offset,
					visibleRange,
					width: RAIL_WIDTH,
					dashSegmentLength: RAIL_DASH_SEGMENT,
					dashGapLength: RAIL_DASH_GAP,
					color: fromColor,
					style: {
						position: 'absolute',
						left,
						top,
					},
				});
			}

			return RailSegment({
				testId: this.getTestId(testIdSuffix),
				dashed,
				gradient: { from: fromColor, to: toColor },
				color: fromColor,
				style: {
					position: 'absolute',
					left,
					top,
					...(height === undefined ? {} : { height }),
					...(bottom === undefined ? {} : { bottom }),
				},
			});
		}

		#renderRailColumn(data, rowIndex)
		{
			// #renderDot answers null for a row whose kind it does not know; the column keeps its width
			// either way, and that width is what holds every row on one vertical line.
			const dot = this.#renderDot(data, rowIndex);

			return View(
				{
					style: {
						width: RAIL_COL_WIDTH,
						alignItems: 'center',
					},
				},
				...(dot ? [dot] : []),
			);
		}

		// A check-in the app recorded by itself, as opposed to one the employee made and to the two ends of
		// the day. Asked by the card heading, to decide whether to say the word; the dot is drawn from the
		// same fact, through the variant the resolver reads it as.
		//
		// Ask the row what it is instead of deducing it from what it is not. The negations used to catch
		// the synthetic END: on an open day that row is the employee's live position, not a check-in of
		// any kind, and it is neither a finish nor a START nor numbered - so it inherited the "auto
		// check-in" heading. `isAutoStay` is set only by eventToRoutePoint, for an event the aggregator
		// classified as a stay; both endpoint builders zero it deliberately.
		#isAutoCheckInRow(data)
		{
			return data.isAutoStay === true;
		}

		// Every row carries the same drawing its event has on the map: the day's two ends at MARKER_SIZE,
		// and a check-in as the map's dot - filled when the employee made it, with a hole punched in it
		// when the app recorded it by itself. The numbered disc that used to stand here is gone with the
		// number, which neither surface spells out any more.
		//
		// Each dot is centred on DOT_CENTER_Y by its own margin rather than by a shared one, because they
		// are not the same size: one margin for two sizes put the smaller dot off the rail junction.
		#renderDot(data, rowIndex)
		{
			const variant = resolveDotVariant(data);
			// Two sizes stand on one rail: the ends of the day and the live dot are MARKER_SIZE, while a
			// check-in is the map's smaller dot wearing its 4 of kant outside the fill. Only the
			// check-ins take the rail's colour - the ends and the live dot have colours of their own.
			const isCheckInDot = variant === MarkerVariant.MANUAL || variant === MarkerVariant.AUTO;

			// The dot wears the rail's colour at its own row and the map's kant ring - the list and the
			// map are looking at the same events, drawn the same way. The ring grows the box by 4 a side,
			// so the top margin gives them back to keep the dot's centre on the rail junction.
			return Marker({
				testId: this.getTestId(DOT_TEST_ID[variant]),
				variant,
				...(isCheckInDot ? { color: this.#railColorAt(rowIndex), ring: true } : {}),
				style: {
					marginTop: isCheckInDot
						? DOT_CENTER_Y - (CHECK_IN_DOT_SIZE / 2) - DOT_RING_WIDTH
						: DOT_CENTER_Y - (MARKER_SIZE / 2),
				},
			});
		}

		// The native list measures a row once, under its type, and selection is deliberately kept out of
		// the type - putting it there brings the flicker back. So the selection is kept out of the layout
		// of the card as well: the padding is one number in both states, and the border is drawn by a
		// layer of its own.
		//
		// Taking the thickness of the border out of the padding was the earlier attempt at this, and it
		// rests on the border being spent on the same inset as the padding. Measured on the platform, it
		// is not: a card 324 wide with a padding of 10 leaves 304 for its content whether its border is
		// 1 or 2, so the border costs the layout nothing and the compensation was pure loss - a selected
		// card came out with 306 of content and 2 less height than the cell had been measured at, and
		// the header was laid out to a width the row does not have at rest.
		//
		// Hence a layer instead of an arithmetic: it holds wherever the border is spent, and the card
		// keeps the padding it has always had. The padding is read here rather than at module level -
		// reading a token in the body of the module drops the suites that stub `tokens` with an empty
		// object, and a local read is the idiom of this file anyway.
		#renderCard(data, isSelected)
		{
			const cardInset = Indent.L.toNumber();

			return View(
				{
					testId: this.getTestId('item-card'),
					style: {
						flex: 1,
						marginLeft: this.#cardGutter(),
						backgroundColor: Color.bgContentPrimary.toHex(),
						borderRadius: CARD_RADIUS,
						paddingHorizontal: cardInset,
						paddingVertical: cardInset,
					},
				},
				this.#renderCardBorder(isSelected),
				this.#renderAutoCheckInTitle(data),
				this.#renderCardHeader(data),
				this.#renderLiveCaption(data),
				this.#renderDurationChip(data),
				this.#renderDescription(data),
				this.#renderFiles(data),
			);
		}

		// The border of the card, drawn beside its layout instead of in it. Placed absolutely, it takes
		// the edges of the card however thick it is, so the width the address is wrapped at is the same
		// whether the row is selected or not - and it stays that way even where a border does cost the
		// layout something, which is what an arithmetic on the padding could not promise. It comes first
		// among the children to sit under them, and `clickable: false` lets the tap it covers through to
		// the row.
		#renderCardBorder(isSelected)
		{
			return View({
				testId: this.getTestId('item-card-border'),
				clickable: false,
				style: {
					position: 'absolute',
					top: 0,
					right: 0,
					bottom: 0,
					left: 0,
					borderRadius: CARD_RADIUS,
					borderWidth: isSelected ? CARD_BORDER_SELECTED : CARD_BORDER,
					borderColor: isSelected ? CheckInColor.BLUE : Color.bgSeparatorPrimary.toHex(),
				},
			});
		}

		// Only an automatic check-in is labelled, and only in the list. A row the employee made needs no
		// word - a person who pressed the button knows they pressed it - while a row that appeared on its
		// own does, because otherwise the reader has to work out where an address they never typed came
		// from. On the map the same distinction is the hole in the dot; here there is room for the word.
		#renderAutoCheckInTitle(data)
		{
			if (!this.#isAutoCheckInRow(data))
			{
				return null;
			}

			return Text5({
				testId: this.getTestId('item-auto-title'),
				text: Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_AUTO_CHECK_IN'),
				color: Color.base4,
				style: { marginBottom: Indent.XS.toNumber() },
			});
		}

		#renderCardHeader(data)
		{
			const addressText = resolveAddressText(data);

			return View(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'flex-start',
					},
				},
				addressText.type === AddressTextKind.LOADING
					? View(
						{
							testId: this.getTestId('item-address-skeleton'),
							style: { flex: 1 },
						},
						Line(150, 19),
					)
					: Text4({
						testId: this.getTestId('item-address'),
						...this.#headerTextProps(addressText),
						// A long address used to grow the card to three lines and push the rail dot
						// off the centre of it; anything past two lines is cut with an ellipsis.
						numberOfLines: ADDRESS_MAX_LINES,
						ellipsize: 'end',
						style: { flex: 1 },
					}),
				data.timeLabel
					? Text5({
						testId: this.getTestId('item-time'),
						text: data.timeLabel,
						color: Color.base3,
						style: { marginLeft: Indent.S.toNumber() },
					})
					: null,
			);
		}

		/**
		 * A real address is the heading of the card. Rows have nothing else to be called - the ends of the
		 * route stand on technical points, and the live row is named by the caption under it, not by its
		 * heading - so the only honest heading left is what became of the address. Both such headings are
		 * grey and unaccented, so they read as the absence of a value rather than as the name of a place,
		 * and they say different things: one is an address that has not come yet, the other is a row no
		 * address is coming to at all.
		 */
		#headerTextProps(addressText)
		{
			if (addressText.type === AddressTextKind.ADDRESS)
			{
				return { text: addressText.text, color: Color.base1, accent: true };
			}

			const messageId = addressText.type === AddressTextKind.NO_ADDRESS
				? ADDRESS_UNKNOWN_ID
				: ADDRESS_NOT_LOADED_ID;

			return { text: Loc.getMessage(messageId), color: Color.base3, accent: false };
		}

		// Says what the live row is, under whatever its heading happens to be - the skeleton while the name
		// of the place travels, the street once it is here, the plain "no address" if it never comes. The
		// row is what it is throughout, and a caption appearing only at the end of that made the heading
		// read as if it had been replaced by another row.
		#renderLiveCaption(data)
		{
			if (data.kind !== RowKind.LIVE)
			{
				return null;
			}

			return Text5({
				testId: this.getTestId('item-live-caption'),
				text: Loc.getMessage(LIVE_LABEL_ID),
				color: Color.base3,
				style: { marginTop: Indent.XS.toNumber() },
			});
		}

		#renderDurationChip(data)
		{
			if (!data.durationLabel)
			{
				return null;
			}

			return View(
				{
					style: {
						alignSelf: 'flex-start',
						marginLeft: CARD_CHIP_LEFT_EXTRA,
						marginTop: Indent.XS.toNumber(),
						paddingHorizontal: Indent.M.toNumber(),
						paddingVertical: Indent.XS.toNumber(),
						borderRadius: Component.popupCorner.toNumber(),
						backgroundColor: Color.bgSeparatorPrimary.toHex(),
					},
				},
				Text5({
					testId: this.getTestId('item-duration'),
					text: Loc.getMessage(STOP_DURATION_ID, { '#DURATION#': data.durationLabel }),
					color: Color.base3,
				}),
			);
		}

		#renderDescription(data)
		{
			if (!Type.isStringFilled(data.note))
			{
				return null;
			}

			return Text5({
				testId: this.getTestId('item-description'),
				text: data.note,
				color: Color.base3,
				style: {
					marginTop: Indent.S.toNumber(),
				},
			});
		}

		// The photo strip of a check-in. Not the shared FileField: its overflow is a separate "+N"
		// counter chip beside the thumbnails, and the design wants the count ON the last thumbnail,
		// under a dark fade - the gallery stays a run of pictures, and the last one says how much more
		// there is. File is the same native tile FileField uses, so a tap still opens the native
		// viewer over the WHOLE set, hidden photos included.
		#renderFiles(data)
		{
			const files = data.files;
			if (!File || !Array.isArray(files) || files.length === 0)
			{
				return null;
			}

			const visible = files.slice(0, TIMELINE_GALLERY_MAX_TILES);
			const hiddenCount = files.length - visible.length;
			const previewTop = Indent.M.toNumber();

			return View(
				{
					testId: this.getTestId('item-files'),
					style: {
						flexDirection: 'row',
						marginTop: Indent.S.toNumber(),
					},
				},
				...visible.map((file, index) => {
					const isOverflowTile = hiddenCount > 0 && index === visible.length - 1;

					// Two boxes on purpose: the outer one carries the spacing between tiles, the inner
					// one hugs the tile exactly - the fade and the count anchor to IT, so the digit sits
					// on the picture's own centre and not on the centre of picture-plus-gap.
					return View(
						{
							testId: this.getTestId(`item-file-${index}`),
							style: { marginRight: Indent.M.toNumber() },
						},
						View(
							{},
							File({
								id: file.id,
								url: file.url,
								imageUri: file.previewUrl || file.url,
								type: file.type,
								name: file.name,
								readOnly: true,
								files,
								showName: false,
								previewSize: TIMELINE_GALLERY_PREVIEW_SIZE,
								style: { paddingTop: previewTop },
							}),
							// The fade with the rest of the count: a black layer dimmed by opacity, and
							// the count on its own layer above it (opacity on one view would dim the
							// digits with it, and the native layer does not take rgba() strings).
							// clickable: false on both, so the tap under them still lands on the tile
							// and opens the viewer. 40% black is the design's number.
							isOverflowTile && View({
								testId: this.getTestId('item-files-fade'),
								clickable: false,
								style: {
									position: 'absolute',
									top: previewTop,
									left: 0,
									width: TIMELINE_GALLERY_PREVIEW_SIZE,
									height: TIMELINE_GALLERY_PREVIEW_SIZE,
									borderRadius: Component.elementSCorner.toNumber(),
									backgroundColor: '#000000',
									opacity: 0.4,
								},
							}),
							isOverflowTile && View(
								{
									testId: this.getTestId('item-files-more'),
									clickable: false,
									style: {
										position: 'absolute',
										top: previewTop,
										left: 0,
										width: TIMELINE_GALLERY_PREVIEW_SIZE,
										height: TIMELINE_GALLERY_PREVIEW_SIZE,
										justifyContent: 'center',
										alignItems: 'center',
									},
								},
								Text4({
									text: `+${hiddenCount}`,
									color: Color.baseWhiteFixed,
									accent: true,
								}),
							),
						),
					);
				}),
			);
		}
	}

	module.exports = { TimelineList };
});
