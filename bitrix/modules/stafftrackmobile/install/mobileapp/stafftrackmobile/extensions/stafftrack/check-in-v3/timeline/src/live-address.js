/**
 * @module stafftrack/check-in-v3/timeline/src/live-address
 */
jn.define('stafftrack/check-in-v3/timeline/src/live-address', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { PerfPoint } = require('debug/prism');

	/**
	 * What place a coordinate is, named by the server - the same path the addresses of the check-ins take
	 * (stafftrack GeoProvider), so one timeline never spells the same street two ways. An empty answer says
	 * nothing about why: a place with no name and a geocoder that was busy read alike.
	 *
	 * @param {{ lat: number, lon: number }} position
	 * @returns {Promise<string>}
	 */
	const requestAddress = ({ lat, lon }) => new Promise((resolve) => {
		void new RunActionExecutor(
			'stafftrackmobile.v2.CheckIn.getAddressByCoordinates',
			{ latitude: lat, longitude: lon },
		)
			.setHandler((response) => resolve(
				response?.status === 'success' ? (response.data?.address ?? '') : '',
			))
			.call()
			// a network failure rejects the call without ever reaching the handler
			.catch(() => resolve(''))
		;
	});

	const samePlace = (one, other) => Boolean(one) && Boolean(other)
		&& one.lat === other.lat
		&& one.lon === other.lon;

	// How long the row is allowed to hold a skeleton waiting for the first name of a place. A direct action
	// call stands behind it, so this is far shorter than the ten seconds an endpoint waits for an address
	// delivered by pull; still long enough for a cold geocode and well inside one live-row refresh window.
	const FIRST_ANSWER_WAIT = 6000;

	// How many times the same place may be asked about. An empty answer is not proof the place has no name,
	// and settling on one holds the row empty until the employee walks LIVE_ROW_REFRESH_MIN_METERS away;
	// asking until an answer comes would spend a whole working day of standstill on the server.
	const MAX_ADDRESS_ATTEMPTS = 3;

	// How long to wait before asking again, one pause per repeat: a geocoder that was busy is not helped by
	// a second question in the same millisecond, and every answer costs the server a lookup. Together the
	// pauses stay inside FIRST_ANSWER_WAIT, so a run that answers late still answers under the skeleton.
	const EMPTY_ANSWER_RETRY_DELAYS = [1500, 3000];

	// The least time between questions about two different places. Nothing waits at the rhythm of the
	// tracker (about a fix a minute on a walk); what this bounds is the burst - a sheet reopened, a car
	// crossing LIVE_ROW_REFRESH_MIN_METERS every few seconds. Longer than LIVE_ROW_REFRESH_INTERVAL.
	const MIN_REQUEST_INTERVAL_MS = 20000;

	/**
	 * The address of the place the live row stands on - one place at a time, since the row means "where you
	 * are now". Every answer costs the server an address lookup, so the questions are paced: one place per
	 * MIN_REQUEST_INTERVAL_MS, and a repeat about a place the server could not name waits a pause of its own.
	 */
	class LiveAddressResolver
	{
		#onResolved;
		#requested = null;
		#address = '';
		#disposed = false;
		#awaitingFirstAnswer = false;
		#waitTimer = null;
		#attempts = 0;
		// The pause before asking again about a place the server did not name.
		#retryTimer = null;
		// Runs for MIN_REQUEST_INTERVAL_MS after every question, and a question asked while it runs is held
		// back until it ends. Only one is ever held back - the row has one place to ask about, and it is the
		// one it stands on when the interval closes.
		#intervalTimer = null;
		#askDeferred = false;

		/**
		 * @param {function(): void} onResolved called whenever the address line of the row becomes
		 *   another thing - a name of a place, or the end of the wait for the first one
		 */
		constructor(onResolved)
		{
			this.#onResolved = onResolved;
		}

		/**
		 * Asks what place this is, unless it is the place already asked about. Idempotent on purpose: the
		 * caller hands the anchor position in on every tick and every render, and only one it has not seen
		 * is worth a request. The question may wait out MIN_REQUEST_INTERVAL_MS; the row keeps its name.
		 *
		 * @param {{ lat: number, lon: number }} position
		 */
		requestFor(position)
		{
			if (this.#disposed || samePlace(this.#requested, position))
			{
				return;
			}

			const isFirstQuestion = this.#requested === null;
			this.#requested = position;
			this.#attempts = 0;
			// The run about the place left behind is over: its answer names nothing on screen any more, and
			// a repeat of it would spend a question on somewhere the row does not stand.
			this.#cancelRetry();

			if (isFirstQuestion)
			{
				this.#startWaiting();
			}

			this.#ask(position);
		}

		/**
		 * The name of the place asked about last, empty while there is none. Empty is what the row falls
		 * back to its plain heading on, so a place the server cannot name reads as an address that did
		 * not arrive instead of a skeleton with nothing on the way to replace it.
		 *
		 * @returns {string}
		 */
		getAddress()
		{
			return this.#address;
		}

		/**
		 * Whether the first name of a place is still on its way - the one window in which the row has
		 * nothing to show and something to expect, so a skeleton there is honest. It closes on the first
		 * answer, whatever it says, and on FIRST_ANSWER_WAIT if none comes; after that a skeleton flickers.
		 *
		 * @returns {boolean}
		 */
		isAwaitingFirstAnswer()
		{
			return this.#awaitingFirstAnswer;
		}

		// A late answer must not reach a sheet that has been taken down, and neither must the end of a
		// wait nobody is watching any more - nor a question held back for a row that is gone.
		dispose()
		{
			this.#disposed = true;
			this.#endWaiting();
			this.#cancelRetry();
			this.#cancelDeferredAsk();
		}

		/**
		 * Sends the question, unless one has gone out within MIN_REQUEST_INTERVAL_MS. Inside that window it
		 * is held back rather than dropped, and the end of the window does not move: a caller handing in
		 * another position on every tick would otherwise push the question ahead of itself for good.
		 *
		 * @param {{ lat: number, lon: number }} position
		 */
		#ask(position)
		{
			if (this.#intervalTimer)
			{
				this.#askDeferred = true;

				return;
			}

			this.#send(position);
		}

		#send(position)
		{
			this.#intervalTimer = setTimeout(() => {
				this.#intervalTimer = null;

				if (this.#askDeferred)
				{
					this.#askDeferred = false;
					// The place the row stands on now, not the one it stood on when the question was held
					// back: everything in between has been walked past already.
					this.#send(this.#requested);
				}
			}, MIN_REQUEST_INTERVAL_MS);

			void this.#resolve(position);
		}

		#cancelDeferredAsk()
		{
			this.#askDeferred = false;

			if (this.#intervalTimer)
			{
				clearTimeout(this.#intervalTimer);
				this.#intervalTimer = null;
			}
		}

		#cancelRetry()
		{
			if (this.#retryTimer)
			{
				clearTimeout(this.#retryTimer);
				this.#retryTimer = null;
			}
		}

		#startWaiting()
		{
			this.#awaitingFirstAnswer = true;
			this.#waitTimer = setTimeout(() => {
				this.#waitTimer = null;
				this.#awaitingFirstAnswer = false;
				this.#onResolved();
			}, FIRST_ANSWER_WAIT);
		}

		#endWaiting()
		{
			if (this.#waitTimer)
			{
				clearTimeout(this.#waitTimer);
				this.#waitTimer = null;
			}

			this.#awaitingFirstAnswer = false;
		}

		/**
		 * The answer of the place still holds while the next one travels, and it is dropped only once the
		 * server has answered about the place the row stands on now: blanking the line for the length of a
		 * request would flicker the row back to a plain heading every fifty metres, for the same name.
		 *
		 * @param {{ lat: number, lon: number }} position
		 */
		async #resolve(position)
		{
			this.#attempts += 1;
			const point = new PerfPoint('StaffTrack Timeline Live Address', `attempt ${this.#attempts}`).start();
			point.startPoint('Fetch');
			const address = await requestAddress(position);
			// An answer that named nothing is the one the run of repeats is spent on, so the measurement
			// tells it from a name apart.
			point.endPoint('Fetch', { status: address === '' ? 'empty' : 'ok' });
			point.end();

			// Overtaken: the employee walked on, and a request about where they are now is already out. The
			// answer about the place they left names nothing on screen - and the wait it would close is the
			// wait for that later answer.
			if (this.#disposed || !samePlace(this.#requested, position))
			{
				return;
			}

			// An empty answer is asked again rather than settled on: it is the same answer a busy geocoder
			// gives, and settling would hold the row empty until the caller asks about somewhere else. The
			// skeleton keeps its own bound meanwhile, so this run never holds the row longer.
			if (address === '' && this.#attempts < MAX_ADDRESS_ATTEMPTS)
			{
				this.#retryTimer = setTimeout(() => {
					this.#retryTimer = null;
					void this.#resolve(position);
				}, EMPTY_ANSWER_RETRY_DELAYS[this.#attempts - 1]);

				return;
			}

			const wasAwaiting = this.#awaitingFirstAnswer;
			this.#endWaiting();

			// A place the server cannot name repeats the empty line the row already shows - but it does end
			// the skeleton, and that is a redraw worth asking for.
			if (address === this.#address && !wasAwaiting)
			{
				return;
			}

			this.#address = address;
			this.#onResolved();
		}
	}

	module.exports = { LiveAddressResolver };
});
