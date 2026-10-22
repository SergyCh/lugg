/**
 * @module stafftrack/check-in-v3/timeline/src/ui/timeline-list
 */
jn.define('stafftrack/check-in-v3/timeline/src/ui/timeline-list', (require, exports, module) => {
	const { Type } = require('type');
	const { Loc } = require('loc');
	const { Color, Indent, Component } = require('tokens');
	const { Text4, Text5 } = require('ui-system/typography/text');
	const { ListViewQueueWorker } = require('layout/list-view-queue-worker');
	const { FileField } = require('layout/ui/fields/file/theme/air');
	const { createTestIdGenerator } = require('utils/test');
	const { Line } = require('utils/skeleton');
	const { RowKind } = require('stafftrack/check-in-v3/timeline/src/timeline-view-model');
	const { resolveAddressText, AddressTextKind } = require('stafftrack/check-in-v3/timeline/src/address-text');
	const { isFinishRow } = require('stafftrack/check-in-v3/timeline/src/finish-predicate');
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
	const { CheckInColor, MARKER_SIZE, RAIL_WIDTH } = require('stafftrack/layout/check-in-v3/ui/const');

	const RAIL_COL_WIDTH = 34;
	const DOT_CENTER_Y = 22;
	const CARD_RADIUS = 14;

	const FOOTER_STUB_HEIGHT = 30;
	const FOOTER_STUB_TYPE = 'footer-stub';
	const SCROLL_DELAY = 500;

	const SCROLL_ANIMATION_DURATION = 300;
	const SCROLL_EVENT_THROTTLE = 15;
	const ROW_REBUILD_DELAY = 50;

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

	class TimelineList extends LayoutComponent
	{
		#rowHeights = new Map();
		#viewportWidth = 0;
		#viewportHeight = 0;
		#contentOffsetY = 0;
		#contentHeight = 0;
		#timers = new Set();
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
				this.#schedule(() => this.#scrollToId(this.#selectedId()), SCROLL_DELAY);
			}
		}

		componentWillReceiveProps(nextProps)
		{
			// A height measured on rows that are gone can stand above the content that is left, and
			// it only arrives again with the next scroll. Rows added or reordered leave it below the
			// content, where it still bounds the scroll.
			if (this.#hasRowsGone(nextProps?.items))
			{
				this.#contentHeight = 0;
			}

			const rowIds = resolveRowsToRemeasure(this.props.items, nextProps?.items).map((row) => row.id);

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
			this.#timers.forEach((timer) => clearTimeout(timer));
			this.#timers.clear();
		}

		#selectedId()
		{
			return this.selectedId;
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

			this.#viewportWidth = width;
			this.#viewportHeight = height;

			// The rows are laid out anew for the new size and can come back shorter, so both what was
			// measured for them and what the list reported for the content as a whole stand above it.
			this.#rowHeights.clear();
			this.#contentHeight = 0;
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
				.then(() => this.listViewWorker.updateRows(items, 'none'))
				.catch((error) => console.error(error))
			;

			return this.#queueTail;
		}

		#handleTap(id)
		{
			// Keep the sheet open: highlight the selected block (blue border), scroll it
			// to the center of the visible area and ask the orchestrator to center the map on the point.
			this.#applySelection(id);

			this.props.onEventTap?.(id);

			this.#scrollToId(id);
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

			const delta = resolveScrollDelta({
				rows: items,
				heights: this.#rowHeights,
				targetId: id,
				contentOffsetY: this.#contentOffsetY,
				viewportHeight: this.#viewportHeight,
				contentHeight: this.#contentHeight,
				extraContentHeight: withFooterStub ? FOOTER_STUB_HEIGHT : 0,
			});

			if (delta === null)
			{
				this.listViewWorker.scrollTo(0, index, true, 'middle');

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
				}),
			);
		}

		#buildListItem(row, selectedId)
		{
			return {
				key: `checkin-${row.id}`,
				type: buildRowType(row),
				data: row,
				selected: isRowSelected(row.id, selectedId),
			};
		}

		#getSections()
		{
			const { items = [], withFooterStub } = this.props;
			const selectedId = this.#selectedId();

			const sectionItems = items.map((row) => this.#buildListItem(row, selectedId));

			if (withFooterStub)
			{
				sectionItems.push({
					key: FOOTER_STUB_TYPE,
					type: FOOTER_STUB_TYPE,
				});
			}

			return [{ items: sectionItems }];
		}

		#renderItem = (item, section, row) => {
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
			const nextRow = items[row + 1];
			const isSelected = item.selected === true;
			const railLeft = Component.paddingLr.toNumber() + ((RAIL_COL_WIDTH - RAIL_WIDTH) / 2);

			return View(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'flex-start',
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingBottom: Indent.XL.toNumber(),
					},
					testId: this.getTestId(`block-${data.id}`),
					onClick: () => this.#handleTap(data.id),
					onLayout: ({ height }) => {
						this.#rowHeights.set(String(data.id), height);
					},
				},
				!data.isFirst && this.#renderRailSegment('rail-top', {
					left: railLeft,
					top: 0,
					height: DOT_CENTER_Y,
					dashed: data.dashedRailBefore === true,
					fromColor: this.#railColorAt(row - 0.5),
					toColor: this.#railColorAt(row),
				}),
				!data.isLast && this.#renderRailSegment('rail-bottom', {
					left: railLeft,
					top: DOT_CENTER_Y,
					bottom: -Indent.XL.toNumber(),
					dashed: nextRow?.dashedRailBefore === true,
					fromColor: this.#railColorAt(row),
					toColor: this.#railColorAt(row + 0.5),
				}),
				this.#renderRailColumn(data),
				this.#renderCard(data, isSelected),
			);
		};

		#railColorAt(pointIndex)
		{
			const { items = [] } = this.props;
			const lastIndex = items.length - 1;
			const ratio = lastIndex <= 0 ? 0 : pointIndex / lastIndex;

			return lerpHexColor(CheckInColor.GREY, CheckInColor.BLUE, ratio);
		}

		#renderFooterStub()
		{
			return View({
				style: { height: FOOTER_STUB_HEIGHT },
			});
		}

		#renderRailSegment(testIdSuffix, { left, top, height, bottom, dashed, fromColor, toColor })
		{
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

		#renderRailColumn(data)
		{
			return View(
				{
					style: {
						width: RAIL_COL_WIDTH,
						alignItems: 'center',
					},
				},
				this.#renderDot(data),
			);
		}

		#renderDot(data)
		{
			const style = { marginTop: DOT_CENTER_Y - (MARKER_SIZE / 2) };

			// Chequered finish only for a closed day; an open-day END falls through to an ordinary
			// point (num/auto), consistent with the map.
			if (isFinishRow(data))
			{
				return Marker({
					testId: this.getTestId('dot-finish'),
					variant: MarkerVariant.FINISH,
					style,
				});
			}

			if (data.kind === RowKind.START)
			{
				return Marker({
					testId: this.getTestId('dot-start'),
					variant: MarkerVariant.START,
					style,
				});
			}

			if (data.isNumbered && data.num !== null && data.num !== undefined)
			{
				return Marker({
					testId: this.getTestId('dot-num'),
					variant: MarkerVariant.NUMBER,
					number: data.num,
					style,
				});
			}

			return Marker({
				testId: this.getTestId('dot-auto'),
				variant: MarkerVariant.AUTO,
				style,
			});
		}

		#renderCard(data, isSelected)
		{
			return View(
				{
					style: {
						flex: 1,
						marginLeft: Indent.M.toNumber(),
						backgroundColor: Color.bgContentPrimary.toHex(),
						borderRadius: CARD_RADIUS,
						borderWidth: isSelected ? 2 : 1,
						borderColor: isSelected ? CheckInColor.BLUE : Color.bgSeparatorPrimary.toHex(),
						paddingHorizontal: Indent.L.toNumber(),
						paddingVertical: Indent.L.toNumber(),
					},
				},
				this.#renderCardHeader(data),
				this.#renderDurationChip(data.durationLabel),
				this.#renderDescription(data),
				this.#renderFiles(data),
			);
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
					? View({ style: { flex: 1 } }, Line(150, 19))
					: Text4({
						testId: this.getTestId('item-address'),
						text: addressText.type === AddressTextKind.ADDRESS
							? addressText.text
							: this.#endpointFallbackText(addressText.endpoint),
						color: Color.base1,
						accent: true,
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

		#endpointFallbackText(endpoint)
		{
			return endpoint === RowKind.END
				? Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_ROUTE_END')
				: Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_ROUTE_START');
		}

		#renderDurationChip(durationLabel)
		{
			if (!durationLabel)
			{
				return null;
			}

			return View(
				{
					style: {
						alignSelf: 'flex-start',
						marginTop: Indent.XS.toNumber(),
						paddingHorizontal: Indent.M.toNumber(),
						paddingVertical: Indent.XS.toNumber(),
						borderRadius: Component.popupCorner.toNumber(),
						backgroundColor: Color.bgSeparatorPrimary.toHex(),
					},
				},
				Text5({
					testId: this.getTestId('item-duration'),
					text: Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_STOP_DURATION', { '#DURATION#': durationLabel }),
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

		#renderFiles(data)
		{
			const files = data.files;
			if (!Array.isArray(files) || files.length === 0)
			{
				return null;
			}

			return FileField({
				testId: this.getTestId('item-files'),
				readOnly: true,
				showEditIcon: false,
				hasHiddenEmptyView: false,
				showTitle: false,
				showFilesName: false,
				multiple: true,
				value: files.map(({ name, ...file }) => file),
				config: {
					filePreviewIndent: Indent.M.toNumber(),
				},
				style: {
					marginTop: Indent.S.toNumber(),
				},
			});
		}
	}

	module.exports = { TimelineList };
});
