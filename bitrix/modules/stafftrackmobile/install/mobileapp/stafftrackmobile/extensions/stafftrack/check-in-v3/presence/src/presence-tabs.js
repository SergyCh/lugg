/**
 * @module stafftrack/check-in-v3/presence/src/presence-tabs
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-tabs', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Component } = require('tokens');
	const { Line } = require('utils/skeleton');
	const { ChipInnerTab } = require('ui-system/blocks/chips/chip-inner-tab');

	// The title of every tab `presence.list.v2` knows, by its code. A map and not an object: a code named as a property
	// of every object is a code nobody knows as well.
	const TAB_PHRASE = new Map([
		['working', 'M_STAFFTRACK_PRESENCE_TAB_WORKING'],
		['no_checkins', 'M_STAFFTRACK_PRESENCE_TAB_NO_CHECKINS'],
		['with_checkins', 'M_STAFFTRACK_PRESENCE_TAB_WITH_CHECKINS'],
		['finished', 'M_STAFFTRACK_PRESENCE_TAB_CLOSED'],
		['not_started', 'M_STAFFTRACK_PRESENCE_TAB_NOT_STARTED'],
		['all', 'M_STAFFTRACK_PRESENCE_TAB_ALL'],
	]);

	// The chips of the shimmer share its width as the titles of the first tabs of a date share theirs near enough, as the
	// bar of the lists of the platform is drawn on its way by chips (`layout/ui/jn-list`, `JnListSkeleton`).
	const SHIMMER_CHIP_SHARES = [112, 128, 120];

	const renderTab = ({ code, count, isSelected, isFirst, isLast, onSelect, forwardRef }) => ChipInnerTab({
		testId: `presence-tab-${code}`,
		text: Loc.getMessage(TAB_PHRASE.get(code), { '#COUNT#': count }),
		selected: isSelected,
		forwardRef,
		// every tab is handed a handler of this draw, the selected one too: a handler left out of a draw may keep the
		// one of the draw before on the device
		onClick: () => {
			if (isSelected)
			{
				return;
			}

			Keyboard.dismiss();
			onSelect?.(code);
		},
		style: {
			// the number is in the text and never in a badge: the room the chip keeps over itself for one is not kept
			height: Component.itbChipHeight.toNumber(),
			marginLeft: isFirst ? Component.itbBoxPaddingL.toNumber() : 0,
			marginRight: isLast ? Component.itbBoxPaddingL.toNumber() : Component.itbBoxGap.toNumber(),
		},
	});

	// The tabs on their way: the chips of the shimmer at the height, the corner and the gap of the tabs, from where the
	// first tab starts to where the search over the bar ends (presence-sheet.js, `#renderSearchBar`), whatever the width
	// of the screen (the owner, 01.10.2026). Each chip is named after the shimmer and its place, so that where the
	// chips stand on the screen can be read and not only the frame they share.
	const renderShimmer = (testId) => View(
		{
			testId: `${testId}-shimmer`,
			style: {
				flexDirection: 'row',
				marginLeft: Component.itbBoxPaddingL.toNumber(),
				marginRight: Component.paddingLr.toNumber(),
			},
		},
		...SHIMMER_CHIP_SHARES.map((share, index) => View(
			{
				testId: `${testId}-shimmer-chip-${index}`,
				style: {
					flex: share,
					marginLeft: index === 0 ? 0 : Component.itbBoxGap.toNumber(),
				},
			},
			Line('100%', Component.itbChipHeight.toNumber(), 0, 0, Component.itbChipCorner.toNumber()),
		)),
	);

	/**
	 * The row of the tabs of the sheet, as the lists of the platform draw theirs (`layout/ui/jn-list`,
	 * `JnListScopeBar`): the inner tabs of the design system in a row that scrolls sideways, so that no language and
	 * no screen squeezes them, laid out by the measures of a bar of inner tabs (`itbBox*`).
	 *
	 * The tabs and their order are the ones of the answer: the server knows which tabs a date has. A tab of a code
	 * this build has no title for is not drawn. A tap on another tab hides the keyboard of the search first, as the
	 * row of the platform does; a tap on the tab already shown does nothing.
	 *
	 * The bar is a view of its own that keeps the place and the geometry of the tabs whatever it holds. While the tabs of
	 * the date are on their way - the sheet has just opened, or the date has turned - it holds their shimmer, the chips
	 * of the design system at the height, the corner and the gap of the tabs, from the inset of the first tab to the end
	 * of the search over the bar, so that the tabs come in without a jump.
	 * Until an answer names a tab it holds no scroll, and the scroll comes into it together with its row and its tabs.
	 * On iOS a row laid out empty in a scroll that goes sideways keeps the width of nothing, and the tabs put into it
	 * later are never laid out - the bar stays blank and answers no tap; and a `false` among the children of a scroll,
	 * which a view would skip, breaks the whole sheet. The shimmer, the scroll or nothing is the one child of the bar, so
	 * a child of another kind in its place leaves the bar where it stands among the children of the sheet.
	 *
	 * The row is scrolled to the chip of the selected tab - where the first tab starts, or as far as the row goes -
	 * once per row that comes into the bar and once per tab selected in it, by a tap or by an answer, and at no other
	 * draw: a row the hand has scrolled stays where it is through the portions, the search and the numbers that widen
	 * the chips. The native side hands the views of a row to their refs at the draw or later, as iOS does, and reports
	 * the layouts of the row and of the scroll in any order with them; the scroll waits for both refs and both layouts,
	 * and never goes to a view let go or to a tab the row draws no chip of.
	 */
	class PresenceTabs extends LayoutComponent
	{
		// The views of the row drawn now: the scroll, and the chips of the tabs by their places in the row, where the
		// platform keeps a view from draw to draw. Null for a view not handed over yet or let go.
		#scroll = null;
		#chips = [];
		// The widths the row and its scroll were laid out at, null until the native side reports them for this row.
		#rowWidth = null;
		#scrollWidth = null;
		// The codes of the chips of the last draw by their places, empty for a draw with no row, and the tab selected.
		#drawnCodes = [];
		#drawnSelected = null;
		#isScrollOwed = false;

		componentDidMount()
		{
			this.#scrollToSelected();
		}

		componentDidUpdate()
		{
			this.#scrollToSelected();
		}

		render()
		{
			const { tabs, selected, onSelect, isLoading = false, testId = 'presence-tabs' } = this.props;
			const known = isLoading ? [] : (tabs ?? []).filter(({ code }) => TAB_PHRASE.has(code));
			const content = [];

			this.#follow(known.map(({ code }) => code), selected);

			if (isLoading)
			{
				content.push(renderShimmer(testId));
			}
			else if (known.length > 0)
			{
				content.push(ScrollView(
					{
						testId,
						ref: this.#bindScroll,
						horizontal: true,
						showsHorizontalScrollIndicator: false,
						style: {
							height: Component.itbChipHeight.toNumber(),
						},
						onLayout: this.#onScrollLayout,
					},
					this.#renderRow(known, selected, onSelect),
				));
			}

			return View(
				{
					testId: `${testId}-bar`,
					style: {
						height: Component.itbChipHeight.toNumber(),
						marginTop: Component.itbBoxPaddingT.toNumber(),
						marginBottom: Component.itbBoxPaddingB.toNumber(),
					},
				},
				...content,
			);
		}

		#renderRow(tabs, selected, onSelect)
		{
			return View(
				{
					style: {
						flexDirection: 'row',
					},
					onLayout: this.#onRowLayout,
				},
				...tabs.map(({ code, count }, index) => renderTab({
					code,
					count,
					isSelected: code === selected,
					isFirst: index === 0,
					isLast: index === tabs.length - 1,
					onSelect,
					forwardRef: (chip) => this.#bindChip(index, chip),
				})),
			);
		}

		/**
		 * A row that comes into the bar and another tab selected in the row owe a scroll; a bar with no row lets the
		 * views of the row and its layout go with it.
		 *
		 * @param {string[]} codes the codes of the chips the draw puts into the row, by their places
		 * @param {?string} selected
		 */
		#follow(codes, selected)
		{
			if (codes.length === 0)
			{
				this.#scroll = null;
				this.#chips = [];
				this.#rowWidth = null;
				this.#scrollWidth = null;
			}
			else if (this.#drawnCodes.length === 0 || selected !== this.#drawnSelected)
			{
				this.#isScrollOwed = true;
			}

			this.#drawnCodes = codes;
			this.#drawnSelected = selected;
		}

		#scrollToSelected()
		{
			const chip = this.#chips[this.#drawnCodes.indexOf(this.#drawnSelected)] ?? null;
			const isLaidOut = this.#rowWidth !== null && this.#scrollWidth !== null;

			if (!this.#isScrollOwed || this.#scroll === null || chip === null || !isLaidOut)
			{
				return;
			}

			const position = this.#scroll.getPosition(chip);

			if (!Number.isFinite(position?.x))
			{
				return;
			}

			this.#isScrollOwed = false;
			this.#scroll.scrollTo({ x: this.#offsetOf(position.x), animated: true });
		}

		/**
		 * @param {number} chipX where the chip starts in the row
		 * @return {number} the offset of the scroll that sets the chip where the first tab starts, short of the end of
		 *   the row: past it the scroll of iOS would show nothing
		 */
		#offsetOf(chipX)
		{
			const offset = chipX - Component.itbBoxPaddingL.toNumber();
			const farthest = this.#rowWidth - this.#scrollWidth;

			return Math.max(0, Math.min(offset, farthest));
		}

		// iOS lets a view go by a call with nothing (JNLayoutElementJSProxy.swift, `onReleaseRef`)
		#bindScroll = (scroll) => {
			this.#scroll = scroll ?? null;
			this.#scrollToSelected();
		};

		#bindChip(index, chip)
		{
			this.#chips[index] = chip ?? null;
			this.#scrollToSelected();
		}

		#onScrollLayout = ({ width }) => {
			this.#scrollWidth = width;
			this.#scrollToSelected();
		};

		#onRowLayout = ({ width }) => {
			this.#rowWidth = width;
			this.#scrollToSelected();
		};
	}

	module.exports = {
		/**
		 * @param {object} props
		 * @param {Array<{code: string, count: number}>} props.tabs the tabs of the last answer, in its order
		 * @param {?string} props.selected the code of the tab the list shows
		 * @param {function(string): void} [props.onSelect]
		 * @param {boolean} [props.isLoading=false] the tabs of the date are on their way
		 * @param {string} [props.testId] of the scroll of the tabs; the bar, the shimmer and its chips are named
		 *   after it
		 * @return {PresenceTabs}
		 */
		PresenceTabs: (props) => new PresenceTabs(props),
	};
});
