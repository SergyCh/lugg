/**
 * @module stafftrack/check-in-v3/presence/src/presence-widget
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-widget', (require, exports, module) => {
	const { DEFAULT_TTL_MS } = require('stafftrack/check-in-v3/presence/src/presence-store');
	const { PresenceCard } = require('stafftrack/check-in-v3/presence/src/presence-card');
	const { offerTheAhaMoment } = require('stafftrack/check-in-v3/presence/src/collapsed-card');
	const { openPresenceSheet } = require('stafftrack/check-in-v3/presence/src/presence-sheet');

	// The revalidation fires a moment past the moment PresenceStore stops answering a settled load from memory, so the
	// store asks the server again.
	const REVALIDATION_MARGIN_MS = 1000;

	const SHEET_CLOSE_EVENTS = ['onViewHidden', 'onViewRemoved'];

	/**
	 * The presence list on the shifts screen: the card over the map, the sheet, and the revalidation of the
	 * list while the map is in view. The screen awaits nothing of it, so a failure of the list stays here.
	 */
	class PresenceWidget
	{
		#store;
		#parentWidget;
		#onEmployeeSelect;
		#canOfferAha;
		#cardRef = null;
		#isEnabled = false;
		#isVisible = false;
		#request = { timestamp: 0, entities: null };
		#freshUntilMs = null;
		#revalidationTimer = null;
		#openSheets = new Set();
		#pillStripWidth = null;
		#pillStripListeners = new Set();

		/**
		 * @param {object} params
		 * @param {PresenceStore} params.store
		 * @param {object} [params.parentWidget] the layout widget of the screen the sheet hangs on
		 * @param {Function} [params.onEmployeeSelect]
		 * @param {Function} [params.canOfferAha] whether the aha moment of the card may be offered right now; a sheet
		 *   of the list keeps it off as well
		 */
		constructor({ store, parentWidget, onEmployeeSelect, canOfferAha })
		{
			this.#store = store;
			this.#parentWidget = parentWidget;
			this.#onEmployeeSelect = onEmployeeSelect;
			this.#canOfferAha = canOfferAha;

			store.subscribe(this.#onStoreChange);
		}

		/**
		 * @param {boolean} isEnabled the rollout flag of the map answer; off, the list is never asked
		 */
		setEnabled(isEnabled)
		{
			this.#isEnabled = isEnabled === true;
			this.#scheduleRevalidation();
		}

		/**
		 * @param {boolean} isVisible whether the map is in front of the user; the list is revalidated only then
		 */
		setVisible(isVisible)
		{
			this.#isVisible = isVisible === true;
			this.#scheduleRevalidation();
		}

		/**
		 * @param {number} width how far from the right edge of the screen the pill of the working day reaches
		 */
		setPillStripWidth(width)
		{
			this.#pillStripWidth = width;
			this.#pillStripListeners.forEach((listener) => listener(width));
		}

		/**
		 * Asks the list about the date and composition of the map.
		 *
		 * @param {number} [timestamp=0]
		 * @param {Array} [entities]
		 * @return {Promise<?object>}
		 */
		reload(timestamp = 0, entities = null)
		{
			this.#request = { timestamp, entities };

			return this.#load();
		}

		/**
		 * Puts the current question again; the store decides whether it goes to the server.
		 *
		 * @return {Promise<?object>}
		 */
		refresh()
		{
			return this.#load();
		}

		/**
		 * Offers again what the screen could not take while it was not open or a sheet stood over the map: the aha
		 * moment of the card, whose layout is not reported again.
		 */
		offerAgain()
		{
			this.#offerAha();
		}

		/**
		 * @return {?PresenceCard}
		 */
		render()
		{
			if (!this.#isEnabled)
			{
				return null;
			}

			return new PresenceCard({
				store: this.#store,
				pillStripWidth: this.#pillStripWidth,
				watchPillStripWidth: this.#watchPillStripWidth,
				onExpand: this.#openSheet,
				onRetry: this.#retry,
				anchorRef: this.#keepCardRef,
				canOfferAha: this.#mayOfferAha,
			});
		}

		#load()
		{
			if (!this.#isEnabled)
			{
				return Promise.resolve(null);
			}

			const { timestamp, entities } = this.#request;

			return this.#store.load(timestamp, entities)
				// the store answers a refusal instead of rejecting, so this is a defect; it must not reach the screen
				.catch((error) => {
					console.error(error);

					return null;
				})
			;
		}

		#onStoreChange = ({ status }) => {
			if (status === 'loading')
			{
				return;
			}

			// no card is shown for a list that is off for this viewer, so there is nothing to keep fresh: the loads
			// of the screen past the window of the store ask again
			this.#freshUntilMs = status === 'off' ? null : this.#store.getRememberedUntilMs();
			this.#scheduleRevalidation();
		};

		#scheduleRevalidation()
		{
			this.#stopRevalidation();

			if (!this.#isEnabled || !this.#isVisible || this.#freshUntilMs === null)
			{
				return;
			}

			const delayMs = this.#freshUntilMs + REVALIDATION_MARGIN_MS - Date.now();
			this.#revalidationTimer = setTimeout(this.#revalidate, Math.max(0, delayMs));
		}

		#stopRevalidation()
		{
			if (this.#revalidationTimer !== null)
			{
				clearTimeout(this.#revalidationTimer);
				this.#revalidationTimer = null;
			}
		}

		#revalidate = () => {
			this.#revalidationTimer = null;
			// rescheduled here as well: an answer from memory notifies nobody
			this.#freshUntilMs = Date.now() + DEFAULT_TTL_MS;
			this.#scheduleRevalidation();
			void this.refresh();
		};

		#openSheet = () => {
			this.#holdSheet(openPresenceSheet(this.#getSheetParams()));
		};

		// The moment points at the card, which a sheet of the list covers: it is not put up over one, and is offered
		// again once the last of them is closed.
		#mayOfferAha = () => this.#openSheets.size === 0 && this.#canOfferAha?.() !== false;

		#offerAha()
		{
			// a failure, or no card at all, has no list to tell about
			if (this.#isEnabled && this.#store.getState().data && this.#cardRef)
			{
				offerTheAhaMoment(this.#cardRef, this.#mayOfferAha);
			}
		}

		// The store keeps a failure for its window; the retry of the manager goes past it.
		#retry = () => {
			this.#store.invalidate();
			void this.refresh();
		};

		#keepCardRef = (ref) => {
			this.#cardRef = ref;
		};

		#watchPillStripWidth = (listener) => {
			this.#pillStripListeners.add(listener);
			listener(this.#pillStripWidth);

			return () => {
				this.#pillStripListeners.delete(listener);
			};
		};

		#getSheetParams()
		{
			return {
				widget: this.#parentWidget,
				timestamp: this.#request.timestamp,
				entities: this.#request.entities,
				onEmployeeSelect: this.#onEmployeeSelect,
			};
		}

		// Counts the sheet as open until its layout widget is hidden or removed.
		#holdSheet(opening)
		{
			const sheet = {};
			const release = () => {
				if (this.#openSheets.delete(sheet) && this.#openSheets.size === 0)
				{
					this.#offerAha();
				}
			};
			this.#openSheets.add(sheet);

			Promise.resolve(opening)
				.then((layoutWidget) => {
					if (typeof layoutWidget?.on !== 'function')
					{
						release();

						return;
					}

					SHEET_CLOSE_EVENTS.forEach((event) => layoutWidget.on(event, release));
				})
				.catch((error) => {
					release();
					console.error(error);
				})
			;
		}
	}

	module.exports = { PresenceWidget };
});
