/**
 * @module layout/ui/floating-promo
 */
jn.define('layout/ui/floating-promo', (require, exports, module) => {
	const { Animated } = require('animation/animated');
	const { Feature } = require('feature');
	const { Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');

	// durations are in seconds here, unlike ref.animate()
	const DURATION = 0.3;
	// the card fades faster than it collapses, and the collapsed state picks up right at that moment
	const FADE_DURATION = 0.25;
	const EASING = 'easeInOutQuad';

	// the collapsed state starts this small and grows into its own size
	const GROW_FROM = 0.4;
	// it picks up while the card is still fading, not after
	const BUTTON_DELAY = 0.08;
	// and overshoots its own size before settling back
	const BUTTON_OVERSHOOT = 8;
	const BUTTON_SETTLE_DURATION = 0.12;
	// the anchor is grown by the overshoot and inset by half of it, so the centre stays put
	const ANCHOR_OFFSET = BUTTON_OVERSHOOT / 2;

	// The chain of phases hangs on native callbacks, and closing frames do get lost on Android
	// (see #renderCollapsed), so the transition is closed by the clock as well: a callback lost in
	// the growth or the settling would leave the card on the stage for good. A transition closed that
	// way brings the collapsed state to its own size itself, see #snapCollapsedToItsSize.
	const TRANSITION_DURATION = BUTTON_DELAY + DURATION + BUTTON_SETTLE_DURATION;
	// room for a starved main thread, so the watchdog never cuts a transition that is still running
	const WATCHDOG_SLACK = 0.5;

	const PADDING_HORIZONTAL = Indent.XL3.toNumber();
	const PADDING_BOTTOM = Indent.M.toNumber();

	const IS_IOS = Application.getPlatform() === 'ios';
	const SAFE_AREA_HEIGHT = 18;

	/**
	 * @extends {PureComponent<FloatingPromoProps, FloatingPromoState>}
	 */
	class FloatingPromoComponent extends PureComponent
	{
		/**
		 * @param {FloatingPromoProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				expandedMounted: true,
				expandedVisible: true,
				measured: false,
			};

			this.measured = false;
			this.collapseRequested = false;
			this.hasCollapsed = false;
			this.isAnimating = false;
			this.isUnmounted = false;
			this.timers = new Set();
			this.runningPhases = new Set();

			// Animated values go straight into the style: the runtime recalculates the layout every frame,
			// so the frame really shrinks instead of being moved. Each value is created exactly once,
			// since a value rebuilt on a re-render loses the animation that drives it.
			//
			// The width of the card depends on the screen and only a number can be animated, so both
			// dimensions of the card wait for the first measurement (see #onExpandedMeasure).
			this.expandedWidth = null;
			this.expandedHeight = null;
			// the room the card takes on the stage, see #reportSettledHeight
			this.measuredHeight = 0;
			this.layerWidth = 0;
			// the height the layer rests at, the one the consumer has been given; 0 until it is laid out
			this.layerHeight = 0;
			this.expandedOpacity = Animated.newCalculatedValue(1);

			const { collapsedSize } = props;

			this.collapsedWidth = Animated.newCalculatedValue(Math.round(collapsedSize.width * GROW_FROM));
			this.collapsedHeight = Animated.newCalculatedValue(Math.round(collapsedSize.height * GROW_FROM));
			this.collapsedOpacity = Animated.newCalculatedValue(0);

			this.getTestId = createTestIdGenerator({ context: this });
			this.slotParams = { collapse: () => this.collapse() };
		}

		/**
		 * The layer leaves the screen as soon as it has nothing to show, and that can happen in the
		 * middle of the transition, so both drivers of the transition are shut down here.
		 */
		componentWillUnmount()
		{
			this.isUnmounted = true;
			this.#clearTimers();
			this.#stopPhases();
		}

		render()
		{
			return View(
				{
					testId: this.getTestId(),
					safeArea: {
						bottom: this.#isSafeAreaApplied(),
					},
					style: {
						position: 'absolute',
						left: 0,
						right: 0,
						bottom: 0,
						alignItems: 'flex-end',
						paddingHorizontal: PADDING_HORIZONTAL,
						// The stage carries the room of the growth overshoot around itself, and the sides it
						// grows into have to be inside the layer as well: horizontally and below it is the
						// padding of the layer, above the card there is nothing until this one.
						paddingTop: BUTTON_OVERSHOOT,
						paddingBottom: PADDING_BOTTOM + this.#getSafeAreaFallback(),
						...this.props.style,
					},
					onLayout: ({ width, height }) => {
						this.#refitExpanded(width);
						this.#reportHeight(height);
					},
				},
				this.#renderStage(),
			);
		}

		/**
		 * A consumer keeps the height of the layer as a reserve under it and never shrinks it, so the
		 * frames of the transition are not reported at all: the reserve has to be taken before the
		 * transition, off the height the layer rests at.
		 *
		 * Nothing is reported once the transition is over either: the height the layer settles at goes out
		 * from #reportSettledHeight, and the layer keeps that height from then on. Android hands the layout
		 * callbacks of a starved main thread over hundreds of milliseconds behind the frames they belong to
		 * - measured on the emulator as a frame of the transition arriving after it was closed - and such a
		 * latecomer would land the frame of a passing phase on the consumer. One arriving after the layer is
		 * gone has nobody to report to at all.
		 * @param {number} height
		 */
		#reportHeight(height)
		{
			if (this.isAnimating || this.hasCollapsed || this.isUnmounted)
			{
				return;
			}

			this.layerHeight = height;
			this.props.onLayout?.({ height });
		}

		/**
		 * The height the layer settles at is stated rather than waited for: iOS lays the layer out no more
		 * once the card is off the stage, and the consumer would keep the reserve of the expanded card for
		 * good.
		 *
		 * Whatever the layer holds besides its states - its own padding, the ring of room of the stage, and
		 * the inset of the safe area which only the native side knows - is what the room of the states
		 * leaves inside the height at rest. That room is the taller of the two, since the stage holds the
		 * room of the collapsed state from the first frame (see #renderStage), and the collapsed state is
		 * what is left of it. For the subscription banner, whose collapsed state is the taller one, this
		 * states the height the layer already rested at: nothing changes, and nothing has to.
		 */
		#reportSettledHeight()
		{
			if (!this.layerHeight)
			{
				return;
			}

			const { collapsedSize } = this.props;
			const roomOfTheStates = Math.max(this.measuredHeight, collapsedSize.height);

			// Marked as the settled one: it is the only report that goes down on purpose, and the consumer
			// tells it apart from a layer that has simply been laid out smaller - a card re-measured after a
			// rotation, or another banner in place of this one.
			this.props.onLayout?.({
				height: this.layerHeight - roomOfTheStates + collapsedSize.height,
				settled: true,
			});
		}

		/**
		 * Holds both states inside the padded box of the layer: absolute children are placed against the
		 * border box of their parent, so the anchor of the collapsed state would ignore its padding.
		 *
		 * That same border box is what the runtime clips the children to - by default on Android, never on
		 * iOS - and the peak of the growth overshoot is taller than the collapsed state itself, so a stage
		 * sized by its states alone cuts the outer ring of the collapsed state right at the peak. Hence the
		 * ring of room around it: the padding grows the border box the anchor is placed against and the
		 * children are clipped to, the negative margins give the very same room back to the flow, so the
		 * card keeps its own frame and the layer the height it rests at.
		 *
		 * The room of the collapsed state is held from the very first frame, and the card takes the bottom
		 * of it. The height of the layer goes out to the consumer as a reserve under it, and a reserve only
		 * ever grows: a collapsed state taller than the card - as the subscription banner has - would
		 * otherwise state its room once the card has left the stage, and the menu would grow under a promo
		 * that has already settled.
		 * @returns {object}
		 */
		#renderStage()
		{
			const { collapsedSize } = this.props;

			return View(
				{
					style: {
						alignSelf: 'stretch',
						alignItems: 'flex-end',
						justifyContent: 'flex-end',
						// stated on the box the ring is part of, hence both sides of it
						minHeight: collapsedSize.height + BUTTON_OVERSHOOT * 2,
						paddingTop: BUTTON_OVERSHOOT,
						paddingRight: BUTTON_OVERSHOOT,
						paddingBottom: BUTTON_OVERSHOOT,
						marginTop: -BUTTON_OVERSHOOT,
						marginRight: -BUTTON_OVERSHOOT,
						marginBottom: -BUTTON_OVERSHOOT,
					},
				},
				// The collapsed state goes first on purpose: Android hit-tests children topmost-first and
				// ignores alpha, so as the last child the transparent state would take taps aimed at the
				// expanded one. UIKit drops views with alpha <= 0.01 on its own.
				this.#renderCollapsed(),
				this.#renderExpanded(),
			);
		}

		#renderExpanded()
		{
			if (!this.state.expandedMounted)
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId('expanded-slot'),
					// Touch sink, and only while the card is visible: Android falls through to the next
					// child when the upper one declines the touch, and the collapsed state lies right
					// under this corner. Once the card has faded its frame sits exactly over the collapsed
					// state, so a sink kept any longer would swallow taps on the only CTA of the banner.
					clickable: this.state.expandedVisible,
					style: {
						opacity: this.expandedOpacity,
						// the first frame stretches to the real width, the next one turns the measured size
						// into animated values
						...(this.state.measured
							? { width: this.expandedWidth, height: this.expandedHeight }
							: { alignSelf: 'stretch' }),
					},
					onLayout: ({ width, height }) => {
						this.#onExpandedMeasure(width, height);
					},
				},
				this.#renderSlot(this.props.expanded),
			);
		}

		/**
		 * While the card is on the stage the collapsed state floats over its bottom right corner; once the
		 * transition is over it takes the flow and gives the layer the height it settles at.
		 *
		 * Neither the tree nor the set of style keys changes with it, and that is deliberate: the end of the
		 * transition is a handover of numbers, and a node that also changes its place in the tree or drops a
		 * style key it had gets a frame of the runtime deciding what to do with it. That frame is a single
		 * flicker of the collapsed state right after it has grown - the reference playground of this
		 * transition never had one, and it never handed anything over either.
		 * @returns {object}
		 */
		#renderCollapsed()
		{
			const { collapsedSize } = this.props;
			const settled = !this.state.expandedMounted;
			const settledFrame = { width: collapsedSize.width, height: collapsedSize.height };

			const slot = View(
				{
					testId: this.getTestId('collapsed-slot'),
					// The settled frame is stated as plain numbers, and that is the whole point: an animated
					// value reaches the layout as the last frame its driver managed to compute, and a frame
					// dropped at the very end is never recomputed, so the state simply keeps the size it had
					// then. Measured on Android under load: 79 and 81 units instead of 78, and 67 on the run
					// where the closing frames of the growth were lost too.
					style: settled
						? { ...settledFrame, opacity: 1 }
						: {
							width: this.collapsedWidth,
							height: this.collapsedHeight,
							opacity: this.collapsedOpacity,
						},
				},
				this.#renderSlot(this.props.collapsed),
			);

			// The collapsed state grows out of its own centre, so it is centred in an anchor of its peak
			// size. Without the extra room the state hits the anchor bounds at the peak of the overshoot and
			// loses its corner radius; the anchor is inset by half of that room so that the edges of the
			// settled state still meet the edges of the card. What the peak reaches beyond the card lies
			// inside the ring of room the stage carries, see #renderStage.
			//
			// Settled, the anchor is the frame of the collapsed state itself and joins the flow: the height
			// of the layer comes from here once the card is gone.
			return View(
				{
					style: {
						alignItems: 'center',
						justifyContent: 'center',
						...(settled
							? { position: 'relative', right: 0, bottom: 0, ...settledFrame }
							: {
								position: 'absolute',
								right: ANCHOR_OFFSET,
								bottom: ANCHOR_OFFSET,
								width: collapsedSize.width + BUTTON_OVERSHOOT,
								height: collapsedSize.height + BUTTON_OVERSHOOT,
							}),
					},
				},
				slot,
			);
		}

		/**
		 * @param {FloatingPromoSlot} [slot]
		 * @returns {object|null}
		 */
		#renderSlot(slot)
		{
			return typeof slot === 'function' ? slot(this.slotParams) : null;
		}

		#isSafeAreaRequested()
		{
			const { safeArea = true } = this.props;

			return Boolean(safeArea);
		}

		#isSafeAreaApplied()
		{
			if (!this.#isSafeAreaRequested())
			{
				return false;
			}

			return IS_IOS || Feature.isSafeAreaSupportedOnAndroid();
		}

		/**
		 * Android below the supported api version ignores the safeArea prop, so the inset is padded manually.
		 * @returns {number}
		 */
		#getSafeAreaFallback()
		{
			if (!this.#isSafeAreaRequested() || this.#isSafeAreaApplied() || !device.isGestureNavigation)
			{
				return 0;
			}

			return SAFE_AREA_HEIGHT;
		}

		/**
		 * The card is pinned to the size it was measured at, and once it is pinned its own frame no longer
		 * follows the layer: a rotated screen would leave the card as wide as the portrait frame. So the
		 * width of the layer, which does follow the screen, drops the card back to its stretched frame and
		 * the next measurement brings both of its dimensions over. Allowed only while the card is still on
		 * its own: from the first phase onwards its frame belongs to the transition, and a measurement
		 * taken then would fight the animation driving it.
		 * @param {number} width
		 */
		#refitExpanded(width)
		{
			if (!width || width === this.layerWidth)
			{
				return;
			}

			const wasKnown = this.layerWidth > 0;

			this.layerWidth = width;

			// a frame of a layer that is already gone has nothing to refit, see #reportHeight
			if (!wasKnown || !this.measured || this.isAnimating || this.hasCollapsed || this.isUnmounted)
			{
				return;
			}

			this.measured = false;
			this.setState({ measured: false });
		}

		/**
		 * @param {number} width
		 * @param {number} height
		 */
		#onExpandedMeasure(width, height)
		{
			// the guard is an instance field, not the state: setState is applied asynchronously, so two
			// measurements of one batch would both pass it and the later one would re-pin the card
			if (this.measured || this.isUnmounted || width <= 0 || height <= 0)
			{
				return;
			}

			this.measured = true;
			this.measuredHeight = height;
			this.#setExpandedSize(width, height);

			// the state only turns the measured size into the style of the next frame
			this.setState({ measured: true }, () => this.#startRequestedCollapse());
		}

		/**
		 * A re-measured card gets the very same values, only updated in place: a value rebuilt on a
		 * re-render would lose the animation that drives it. The style is re-applied by the re-render the
		 * measurement brings anyway, so nothing here depends on a bare update reaching the layout.
		 * @param {number} width
		 * @param {number} height
		 */
		#setExpandedSize(width, height)
		{
			if (this.expandedWidth === null)
			{
				this.expandedWidth = Animated.newCalculatedValue(width);
				this.expandedHeight = Animated.newCalculatedValue(height);

				return;
			}

			this.expandedWidth.setValue(width);
			this.expandedHeight.setValue(height);
		}

		/**
		 * The trigger the slots hold outlives the layer: the card of the invite banner collapses on the
		 * answer of a lazy import, and the screen can be closed while that answer is on its way. Started
		 * then, the transition would raise timers and phases the unmount has just shut down.
		 */
		collapse()
		{
			if (this.isUnmounted || this.hasCollapsed || this.isAnimating)
			{
				return;
			}

			// only a number can be animated, so the transition waits for the first measurement
			if (!this.measured)
			{
				this.collapseRequested = true;

				return;
			}

			this.isAnimating = true;
			this.#schedule(() => this.#finishTransition(), TRANSITION_DURATION + WATCHDOG_SLACK);
			this.#dismissCard();
		}

		#startRequestedCollapse()
		{
			if (!this.collapseRequested)
			{
				return;
			}

			this.collapseRequested = false;
			this.collapse();
		}

		/**
		 * Opening phase: the card fades out, and where a frame of a changing size is affordable it collapses
		 * onto the frame of the collapsed state as well.
		 *
		 * iOS animates the fade alone. Every frame of a changing width lays the whole subtree of the card
		 * out anew - its text among it, and the ellipsis of a brand of any length among the text - and that
		 * is the most expensive part of a frame here, with no way around it: the runtime has neither a
		 * transform nor a native driver, so an animated size really is a layout pass per frame. The frame
		 * the card keeps instead costs nothing of what it leaves behind: the room of the collapsed state is
		 * held by the stage either way.
		 */
		#dismissCard()
		{
			const { collapsedSize } = this.props;
			const fade = this.#timing(this.expandedOpacity, 0, FADE_DURATION);

			this.#play(IS_IOS ? [fade] : [
				this.#timing(this.expandedWidth, collapsedSize.width, DURATION),
				this.#timing(this.expandedHeight, collapsedSize.height, DURATION),
				fade,
			]);

			// the collapsed state does not wait for the card to disappear: it picks up mid-fade
			this.#schedule(() => this.#growCollapsed(), BUTTON_DELAY);
			// The faded card stays on the stage to hold the height of the layer, but it stops taking
			// taps. Driven by the clock rather than by the callback of the fade: the release of the taps
			// must not depend on the same runtime whose lost callbacks it guards against.
			this.#schedule(() => this.setState({ expandedVisible: false }), FADE_DURATION);
		}

		/**
		 * The collapsed state grows out of the same corner, overshooting its own size.
		 */
		#growCollapsed()
		{
			const { collapsedSize } = this.props;

			this.#play(
				[
					this.#timing(this.collapsedWidth, collapsedSize.width + BUTTON_OVERSHOOT, DURATION),
					this.#timing(this.collapsedHeight, collapsedSize.height + BUTTON_OVERSHOOT, DURATION),
					this.#timing(this.collapsedOpacity, 1, DURATION),
				],
				() => this.#settleCollapsed(),
			);
		}

		#settleCollapsed()
		{
			const { collapsedSize } = this.props;

			this.#play(
				[
					this.#timing(this.collapsedWidth, collapsedSize.width, BUTTON_SETTLE_DURATION),
					this.#timing(this.collapsedHeight, collapsedSize.height, BUTTON_SETTLE_DURATION),
				],
				() => this.#finishTransition(),
			);
		}

		/**
		 * The card leaves the stage only now: until the collapsed state has settled the card holds the
		 * height of the layer, so the collapsed state has nothing to jump over. Reached either by the
		 * last phase or by the watchdog, hence the guard - and the watchdog is why the transition is not
		 * merely declared over here: whatever of it is still on the stage is shut down and brought to its
		 * final geometry, otherwise the collapsed state would keep the frame of a passing phase.
		 */
		#finishTransition()
		{
			if (this.hasCollapsed)
			{
				return;
			}

			// set before setState: the re-render must keep the collapsed state visible
			this.hasCollapsed = true;
			this.isAnimating = false;
			this.#clearTimers();
			this.#stopPhases();
			this.#snapCollapsedToItsSize();

			this.setState({ expandedMounted: false });
			this.#reportSettledHeight();
			this.props.onCollapsed?.();
		}

		/**
		 * Puts the values of the collapsed state where its phases would have left them: nothing to do for a
		 * chain that played to its end, and the whole geometry of the collapsed state for one the watchdog
		 * had to close.
		 *
		 * A phase whose completion is still on its way when the watchdog fires starts no next one, so the
		 * growth leaves the state on its overshoot - measured on Android as 66 units against the 58 of the
		 * collapsed button, and 86 against the 78 of the subscription one. The plain numbers of the settled
		 * frame do not undo that: a value a phase has already bound to the view outlives them there.
		 */
		#snapCollapsedToItsSize()
		{
			const { collapsedSize } = this.props;

			this.collapsedWidth.setValue(collapsedSize.width);
			this.collapsedHeight.setValue(collapsedSize.height);
			this.collapsedOpacity.setValue(1);
		}

		/**
		 * Shuts down the phases that are still running: one left alone would go on writing the frames of a
		 * transition that is already over.
		 */
		#stopPhases()
		{
			this.runningPhases.forEach((phase) => phase.stop());
			this.runningPhases.clear();
		}

		/**
		 * @param {CalculatedValue} value
		 * @param {number} toValue
		 * @param {number} duration
		 * @returns {JNCalculatedAnimation}
		 */
		#timing(value, toValue, duration)
		{
			return Animated.timing(value, { toValue, duration, type: EASING });
		}

		/**
		 * Plays a phase: every animation of it runs at once and the phase reports when the last of them
		 * is done. `stagger` with a zero delay is NOT an alternative: on Android it divides the elapsed
		 * time by the delay to pick the next animation and throws right there.
		 * A phase that reports after the transition is over - a late callback of a phase the watchdog
		 * has already outrun - starts nothing and touches no state.
		 * @param {Array<JNCalculatedAnimation>} animations
		 * @param {function(): void} [onFinish]
		 */
		#play(animations, onFinish = () => {})
		{
			// A runtime old enough to have no group primitive plays the very same animations, just each on
			// its own; the phase is then over once every one of them has reported - not once the first has,
			// so which of them runs the longest is none of this method's business.
			const drivers = Animated.isParallelSupported() ? [Animated.parallel(animations)] : animations;
			let pending = drivers.length;

			drivers.forEach((driver) => {
				this.runningPhases.add(driver);
				driver.start(() => {
					this.runningPhases.delete(driver);
					pending -= 1;

					if (pending > 0 || this.isUnmounted || this.hasCollapsed)
					{
						return;
					}

					onFinish();
				});
			});
		}

		/**
		 * Every timer of the transition goes through here, so unmounting the layer cancels all of them.
		 * @param {function(): void} action
		 * @param {number} delay in seconds, like the durations above
		 */
		#schedule(action, delay)
		{
			const timer = setTimeout(() => {
				this.timers.delete(timer);
				action();
			}, delay * 1000);

			this.timers.add(timer);
		}

		#clearTimers()
		{
			this.timers.forEach((timer) => clearTimeout(timer));
			this.timers.clear();
		}
	}

	FloatingPromoComponent.defaultProps = {
		safeArea: true,
	};

	FloatingPromoComponent.propTypes = {
		testId: PropTypes.string.isRequired,
		expanded: PropTypes.func.isRequired,
		collapsed: PropTypes.func.isRequired,
		collapsedSize: PropTypes.object.isRequired,
		onCollapsed: PropTypes.func,
		onLayout: PropTypes.func,
		safeArea: PropTypes.bool,
		style: PropTypes.object,
	};

	module.exports = {
		/**
		 * @param {FloatingPromoProps} props
		 * @returns {FloatingPromoComponent}
		 */
		FloatingPromo: (props) => new FloatingPromoComponent(props),
	};
});
