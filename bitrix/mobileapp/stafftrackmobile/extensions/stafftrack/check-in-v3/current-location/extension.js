/**
 * @module stafftrack/check-in-v3/current-location
 */
jn.define('stafftrack/check-in-v3/current-location', (require, exports, module) => {
	const { Geo, GeoAccuracy, GeoStatus } = require('utils/geo');

	const WATCH_ACCURACY = GeoAccuracy.PRECISE;
	// A measure against the volume of delivery and the work of JS, and not against the drain of the
	// receiver: it keeps working exactly as much either way. Half of the lower bound of the deviation
	// threshold, so it bounds the error of locating a vertex by ten meters rather than guaranteeing the
	// vertex survives - one standing right at the threshold may be lost, because the nearest delivered
	// fix reports a deviation slightly below it. The one-shot `requestPosition` is not filtered at all,
	// so the poll of the stay phase is untouched by this.
	const WATCH_DISTANCE_FILTER_METERS = 10;
	const FALLBACK_POLL_INTERVAL_MS = 30_000;

	const SessionMode = Object.freeze({
		WATCH: 'watch',
		FALLBACK: 'fallback',
	});

	let instance = null;

	/**
	 * Single source of the current geoposition for the check-in domain and the only owner
	 * of the GPS lifecycle: consumers must not call `Geo.startWatch` directly.
	 *
	 * Realtime subscription is reference-counted: the first subscriber starts the native
	 * watch session (or the `requestPosition` polling once every 30 seconds when watch
	 * is not supported by the native app or fails to start), removing the last one is
	 * guaranteed to stop it. A watch that failed to start is not started again, and
	 * `isRealtimeSupported` answers false from then on.
	 * The session mode is chosen once at session start and never switches on the fly.
	 * Session parameters are fixed module constants shared by all subscribers: the native
	 * watch session is one per app, so per-subscriber options and session restarts are
	 * not supported; throttling of sending/rendering is the consumers' responsibility.
	 *
	 * The module only delivers normalized points and geolocation errors and does not
	 * decide what to do with them. It does not listen to app lifecycle events either -
	 * consumers manage their own subscriptions on app pause/stop. `once` semantics
	 * is not provided.
	 */
	class CurrentLocation
	{
		/** @type {Set<function(GeoPosition): void>} */
		#subscribers = new Set();

		/** @type {Set<function({code: number, message: string}): void>} */
		#errorListeners = new Set();

		/** @type {string | null} */
		#sessionMode = null;

		/** @type {number | null} */
		#fallbackTimerId = null;

		/** Invalidates in-flight fallback polls of already stopped sessions. */
		#fallbackSessionId = 0;

		/** The native watch threw at its start: a failure of the app build, not of the moment. */
		#isWatchBroken = false;

		/** Permission alerts are up to consumer UX flows, not to this module. */
		#geoLocator = new Geo({ accuracy: WATCH_ACCURACY, shouldShowAlert: false });

		#handleLocationChanged = (point) => this.#emitPoint(point);

		#handleLocationError = (error) => this.#emitError(error);

		/**
		 * @return {CurrentLocation}
		 */
		static getInstance()
		{
			if (instance === null)
			{
				instance = new CurrentLocation();
			}

			return instance;
		}

		/**
		 * One-shot enriched position, always requested with `precise` accuracy:
		 * the native app then drops cached fixes older than one minute by itself.
		 * @return {Promise<GeoResult | null>} null when the request did not succeed
		 */
		async getPosition()
		{
			const result = await this.getPositionResult();

			return result?.status === GeoStatus.SUCCESS ? result : null;
		}

		/**
		 * The same one-shot request with its outcome kept: a consumer that has to tell a refused
		 * permission from a fix that never arrived reads the status itself.
		 * @return {Promise<GeoResult>}
		 */
		getPositionResult()
		{
			return this.#geoLocator.requestPosition();
		}

		/**
		 * Adds a realtime position subscriber. The first subscriber starts the GPS session;
		 * repeated subscription of the same callback is a no-op.
		 * @param {function(GeoPosition): void} callback
		 */
		subscribe(callback)
		{
			if (this.#subscribers.has(callback))
			{
				return;
			}

			this.#subscribers.add(callback);

			if (this.#subscribers.size === 1)
			{
				this.#startSession();
			}
		}

		/**
		 * Removes a realtime position subscriber. Removing the last one stops the GPS
		 * session (or the fallback polling); unknown callbacks are ignored.
		 * @param {function(GeoPosition): void} callback
		 */
		unsubscribe(callback)
		{
			if (!this.#subscribers.delete(callback))
			{
				return;
			}

			if (this.#subscribers.size === 0)
			{
				this.#stopSession();
			}
		}

		/**
		 * @param {function({code: number, message: string}): void} callback
		 */
		onError(callback)
		{
			this.#errorListeners.add(callback);
		}

		/**
		 * @param {function({code: number, message: string}): void} callback
		 */
		offError(callback)
		{
			this.#errorListeners.delete(callback);
		}

		/**
		 * @return {boolean}
		 */
		isRealtimeSupported()
		{
			return !this.#isWatchBroken && Geo.isWatchSupported();
		}

		#startSession()
		{
			if (this.#startWatchSession())
			{
				this.#sessionMode = SessionMode.WATCH;
			}
			else
			{
				this.#sessionMode = SessionMode.FALLBACK;
				this.#startFallbackPolling();
			}
		}

		#stopSession()
		{
			if (this.#sessionMode === SessionMode.WATCH)
			{
				Geo.offLocationChanged(this.#handleLocationChanged);
				Geo.offLocationError(this.#handleLocationError);
			}
			else if (this.#sessionMode === SessionMode.FALLBACK)
			{
				this.#stopFallbackPolling();
			}

			this.#sessionMode = null;
		}

		/**
		 * @return {boolean} false when the native watch session could not be started
		 */
		#startWatchSession()
		{
			if (!this.isRealtimeSupported())
			{
				return false;
			}

			try
			{
				if (!Geo.startWatch({ accuracy: WATCH_ACCURACY, distanceFilter: WATCH_DISTANCE_FILTER_METERS }))
				{
					return false;
				}
			}
			catch (error)
			{
				// Android 5.25.0 (4500) dev reports the watch as supported and throws here.
				this.#isWatchBroken = true;
				console.error('CurrentLocation: native watch failed to start, falling back to polling', error);

				return false;
			}

			Geo.onLocationChanged(this.#handleLocationChanged);
			Geo.onLocationError(this.#handleLocationError);

			return true;
		}

		#startFallbackPolling()
		{
			const sessionId = ++this.#fallbackSessionId;

			void this.#poll(sessionId);
			this.#fallbackTimerId = setInterval(() => this.#poll(sessionId), FALLBACK_POLL_INTERVAL_MS);
		}

		#stopFallbackPolling()
		{
			this.#fallbackSessionId += 1;

			if (this.#fallbackTimerId !== null)
			{
				clearInterval(this.#fallbackTimerId);
				this.#fallbackTimerId = null;
			}
		}

		/**
		 * @param {number} sessionId
		 */
		async #poll(sessionId)
		{
			const result = await this.getPosition();

			if (sessionId !== this.#fallbackSessionId || result === null)
			{
				return;
			}

			const { status, ...point } = result;

			this.#emitPoint(point);
		}

		/**
		 * @param {GeoPosition} point
		 */
		#emitPoint(point)
		{
			this.#subscribers.forEach((callback) => {
				try
				{
					callback(point);
				}
				catch (error)
				{
					console.error('CurrentLocation: position subscriber failed', error);
				}
			});
		}

		/**
		 * @param {{code: number, message: string}} error
		 */
		#emitError(error)
		{
			this.#errorListeners.forEach((callback) => {
				try
				{
					callback(error);
				}
				catch (listenerError)
				{
					console.error('CurrentLocation: error listener failed', listenerError);
				}
			});
		}
	}

	module.exports = {
		CurrentLocation,
		WATCH_ACCURACY,
		WATCH_DISTANCE_FILTER_METERS,
	};
});
