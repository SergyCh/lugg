/**
 * @module stafftrack/check-in-v3/presence/src/presence-card
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-card', (require, exports, module) => {
	const { Indent } = require('tokens');
	const { buildSummary } = require('stafftrack/check-in-v3/presence/src/presence-summary');
	const { CollapsedCard } = require('stafftrack/check-in-v3/presence/src/collapsed-card');

	// The card never reaches closer than this to the right edge, whatever the pill measures.
	const MIN_RIGHT_INSET = 90;

	// What the card stands on while it has nothing to show: before the first answer, and while the list is off for the
	// viewer or asked again after that. The platform does not redraw a component whose render once gave nothing: a card
	// taken away by a refusal would keep what it showed before it, and one built before the question would never show
	// the answer.
	const EMPTY_STYLE = { position: 'absolute', width: 0, height: 0 };

	// The answers that draw something in the place of the card: the card of a list and the card of its failure.
	const PLACE_HOLDING_STATUSES = new Set(['ready', 'error']);

	/**
	 * The collapsed presence list over the map, left of the pill of the working day and on its top edge.
	 * It follows the store itself, so an answer of the list redraws the card and nothing of the screen.
	 * While a list with nothing in hand is on its way, a shimmer as wide as the card was last laid out at holds the place
	 * of the card or of the failure drawn last. Where nothing was drawn, as for the first list of the screen or a list
	 * asked after it was off for the viewer, the place stays empty until the answer: a viewer who is nobody's manager
	 * would see a shimmer come and go on every entrance where no card ever stands.
	 */
	class PresenceCard extends LayoutComponent
	{
		#unsubscribe = null;
		#unwatchPillStrip = null;
		#anchorRef = null;
		#cardWidth = null;
		// the last answer drew the card or its failure
		#holdsPlace = false;

		/**
		 * @param {object} props
		 * @param {PresenceStore} props.store
		 * @param {?number} [props.pillStripWidth] how far from the right edge of the screen the pill reaches
		 * @param {Function} [props.watchPillStripWidth] subscribes to the pill being measured anew
		 * @param {Function} [props.onExpand]
		 * @param {Function} [props.onRetry]
		 * @param {Function} [props.anchorRef] takes the element of the card as well
		 * @param {Function} [props.canOfferAha] whether the aha moment may be offered right now
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				presence: props.store.getState(),
				pillStripWidth: props.pillStripWidth ?? null,
			};
			this.#notePlace(this.state.presence.status);
		}

		componentDidMount()
		{
			this.#unsubscribe = this.props.store.subscribe((presence) => {
				this.#notePlace(presence.status);
				this.setState({ presence });
			});
			this.#unwatchPillStrip = this.props.watchPillStripWidth?.((pillStripWidth) => {
				if (pillStripWidth !== this.state.pillStripWidth)
				{
					this.setState({ pillStripWidth });
				}
			});
		}

		componentWillUnmount()
		{
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			this.#unwatchPillStrip?.();
			this.#unwatchPillStrip = null;
		}

		render()
		{
			const { status, data } = this.state.presence;
			const card = CollapsedCard({
				state: status,
				summary: buildSummary(data),
				users: data?.users,
				holdsPlace: this.#holdsPlace,
				shimmerWidth: this.#cardWidth,
				onWidth: (width) => {
					this.#cardWidth = width;
				},
				onExpand: () => this.props.onExpand?.(),
				onRetry: () => this.props.onRetry?.(),
				anchorRef: (ref) => {
					this.#anchorRef = ref;
					this.props.anchorRef?.(ref);
				},
				canOfferAha: this.props.canOfferAha,
			});

			if (!card)
			{
				return View({ style: EMPTY_STYLE });
			}

			return View(
				{
					testId: 'presence-widget',
					style: {
						position: 'absolute',
						top: Indent.XL3.toNumber(),
						left: Indent.XL3.toNumber(),
						right: this.#getRightInset(),
					},
				},
				card,
			);
		}

		/**
		 * @return {?object} the element the aha moment of the onboarding points at
		 */
		getAnchorRef()
		{
			return this.#anchorRef;
		}

		#getRightInset()
		{
			const { pillStripWidth } = this.state;

			if (!Number.isFinite(pillStripWidth))
			{
				return MIN_RIGHT_INSET;
			}

			return Math.max(MIN_RIGHT_INSET, pillStripWidth + Indent.M.toNumber());
		}

		#notePlace(status)
		{
			// a load tells nothing of the answer it waits for
			if (status !== 'loading')
			{
				this.#holdsPlace = PLACE_HOLDING_STATUSES.has(status);
			}
		}
	}

	module.exports = { PresenceCard };
});
