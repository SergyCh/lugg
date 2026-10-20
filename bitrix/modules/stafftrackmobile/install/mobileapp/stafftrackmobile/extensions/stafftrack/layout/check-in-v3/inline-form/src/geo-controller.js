/**
 * @module stafftrack/layout/check-in-v3/inline-form/src/geo-controller
 */
jn.define('stafftrack/layout/check-in-v3/inline-form/src/geo-controller', (require, exports, module) => {
	const InlineFormState = Object.freeze({
		HIDDEN: 'hidden',
		STUB: 'stub',
		LOADING: 'loading',
		READY: 'ready',
	});

	const InlineFormEvent = Object.freeze({
		MOUNT: 'mount',
		STUB_BUTTON_TAP: 'stubButtonTap',
		POSITION_SUCCESS: 'positionSuccess',
		POSITION_FAILURE: 'positionFailure',
		FORM_LOADED: 'formLoaded',
		FORM_LOAD_FAILURE: 'formLoadFailure',
		LOADING_TIMEOUT: 'loadingTimeout',
		INTENT_CHANGED_TO_ABSENCE: 'intentChangedToAbsence',
		INTENT_CHANGED_TO_WORKDAY: 'intentChangedToWorkday',
	});

	/**
	 * Why the block sits in the stub. Not a fifth state: the transition table below stays the
	 * whole contract of the machine, and the reason only picks what the stub says.
	 */
	const InlineFormStubReason = Object.freeze({
		NO_GEO_PERMISSION: 'noGeoPermission',
		POSITION_UNAVAILABLE: 'positionUnavailable',
		MAP_UNAVAILABLE: 'mapUnavailable',
	});

	/**
	 * Geo.#getLocation() resolves only for PERMISSION_DENIED and LOCATION_UNAVAILABLE, so any
	 * other native error leaves the promise pending forever. The timeout is the only way out of
	 * `loading`. It is deliberately longer than a cold native fix on Android, which regularly
	 * takes more than ten seconds: starting the work day is not blocked meanwhile.
	 *
	 * It bounds the skeleton and not the wait behind it: nothing cancels the request the watchdog
	 * gave up on, and a walk to the system settings has no time limit of its own at all. That is
	 * why the stub still accepts a result arriving after the watchdog has fired.
	 */
	const LOADING_TIMEOUT_MS = 15000;

	const enterMount = (event) => {
		if (!event.isMapSupported || !event.isDayStartCheckInEnabled)
		{
			return InlineFormState.HIDDEN;
		}

		return event.isPermissionGranted ? InlineFormState.LOADING : InlineFormState.STUB;
	};

	const toHidden = () => InlineFormState.HIDDEN;
	const toStub = () => InlineFormState.STUB;
	const toLoading = () => InlineFormState.LOADING;
	const toReady = () => InlineFormState.READY;

	const REMOUNT = {
		[InlineFormEvent.MOUNT]: enterMount,
		[InlineFormEvent.INTENT_CHANGED_TO_WORKDAY]: enterMount,
	};

	/**
	 * An event absent for the current state is a no-op: a stale timeout must not knock a loaded
	 * block back to the stub, and a hidden block must stay hidden until the intent changes.
	 */
	const TRANSITIONS = {
		[InlineFormState.HIDDEN]: {
			...REMOUNT,
		},
		[InlineFormState.STUB]: {
			...REMOUNT,
			[InlineFormEvent.INTENT_CHANGED_TO_ABSENCE]: toHidden,
			[InlineFormEvent.STUB_BUTTON_TAP]: toLoading,
			// The watchdog leaves the stub over a request that is still running, so the late result
			// of that very run is accepted here too: an employee back from the system settings gets
			// the map instead of a block stuck until the next remount.
			[InlineFormEvent.POSITION_SUCCESS]: toLoading,
			[InlineFormEvent.FORM_LOADED]: toReady,
		},
		[InlineFormState.LOADING]: {
			...REMOUNT,
			[InlineFormEvent.INTENT_CHANGED_TO_ABSENCE]: toHidden,
			[InlineFormEvent.POSITION_SUCCESS]: toLoading,
			[InlineFormEvent.POSITION_FAILURE]: toStub,
			[InlineFormEvent.FORM_LOADED]: toReady,
			[InlineFormEvent.FORM_LOAD_FAILURE]: toStub,
			[InlineFormEvent.LOADING_TIMEOUT]: toStub,
		},
		[InlineFormState.READY]: {
			...REMOUNT,
			[InlineFormEvent.INTENT_CHANGED_TO_ABSENCE]: toHidden,
			[InlineFormEvent.POSITION_FAILURE]: toStub,
			[InlineFormEvent.FORM_LOAD_FAILURE]: toStub,
		},
	};

	/**
	 * Pure transition of the inline check-in block.
	 * @param {InlineFormStateValue} state
	 * @param {InlineFormTransitionEvent} [event]
	 * @return {InlineFormStateValue} next state, the current one when the event does not apply
	 */
	const getNextState = (state, event) => {
		const resolve = TRANSITIONS[state]?.[event?.type];

		return resolve ? resolve(event) : state;
	};

	const toNoGeoPermission = () => InlineFormStubReason.NO_GEO_PERMISSION;
	const toMapUnavailable = () => InlineFormStubReason.MAP_UNAVAILABLE;

	/**
	 * Each reason says what the employee is left with, so the permission is asked for only where
	 * it is the one missing: on the way in through the mount and after a request of the position
	 * that came back refused.
	 *
	 * The watchdog names the phase it gave up in, and neither of the two is about the permission.
	 * With the position at hand the map is the one to blame and there is nothing to tap. Without
	 * it the native promise is still pending and never tells why: the block enters `loading` on
	 * the mount with the permission already granted as well, so a cold fix taking longer than the
	 * budget ends up here just as an employee walking to the system settings does. Repeating the
	 * request is what helps in both, and it is what the stub offers.
	 */
	const STUB_REASONS = {
		[InlineFormEvent.MOUNT]: toNoGeoPermission,
		[InlineFormEvent.INTENT_CHANGED_TO_WORKDAY]: toNoGeoPermission,
		[InlineFormEvent.POSITION_FAILURE]: toNoGeoPermission,
		[InlineFormEvent.FORM_LOAD_FAILURE]: toMapUnavailable,
		[InlineFormEvent.LOADING_TIMEOUT]: (event) => (
			event.hasPosition ? InlineFormStubReason.MAP_UNAVAILABLE : InlineFormStubReason.POSITION_UNAVAILABLE
		),
	};

	/**
	 * @param {InlineFormTransitionEvent} [event] the one that led into the stub
	 * @return {InlineFormStubReasonValue} the actionable reason for an unknown way in
	 */
	const getStubReason = (event) => {
		const resolve = STUB_REASONS[event?.type];

		return resolve ? resolve(event) : InlineFormStubReason.NO_GEO_PERMISSION;
	};

	const hasCoordinates = (position) => (
		Number.isFinite(position?.latitude) && Number.isFinite(position?.longitude)
	);

	/**
	 * Drives the inline check-in block through the states above and owns the only side effects
	 * of that walk: reading the location status, requesting the position and loading form data.
	 *
	 * Everything it talks to is injected, so the module has no dependencies of its own and knows
	 * nothing about layout. It never closes the hosting widget: a failed position request returns
	 * the block to the stub and leaves the work day start available.
	 *
	 * The position is requested on mount only when the permission is already granted; otherwise
	 * it waits for an employee action, because on iOS the system dialog is shown once per install.
	 */
	class GeoController
	{
		#ports;

		#state = InlineFormState.HIDDEN;

		/** @type {?InlineFormStubReasonValue} */
		#stubReason = null;

		/** @type {?InlineCheckInFormData} */
		#formData = null;

		#timeoutId = null;

		/** Invalidates in-flight requests of superseded runs. */
		#generation = 0;

		/**
		 * Whether the current run has the position already. Read by the watchdog alone: it tells
		 * the phase it gave up in, and the two phases leave different stubs behind.
		 */
		#hasPosition = false;

		/**
		 * @param {GeoControllerPorts} ports
		 */
		constructor(ports)
		{
			this.#ports = ports;
		}

		/**
		 * @return {InlineFormStateValue}
		 */
		get state()
		{
			return this.#state;
		}

		/**
		 * @return {?InlineFormStubReasonValue} null everywhere but in the stub
		 */
		get stubReason()
		{
			return this.#stubReason;
		}

		/**
		 * @return {?InlineCheckInFormData} form data of the ready state
		 */
		get formData()
		{
			return this.#formData;
		}

		/**
		 * @return {Promise<void>}
		 */
		start()
		{
			return this.#mount(InlineFormEvent.MOUNT);
		}

		/**
		 * Employee tapped the button of the stub. This is the only place where a system permission
		 * alert is allowed.
		 *
		 * The button lives in the stub alone, but a native tap arrives as it was made: one aimed at
		 * a frame the block has already left must not open a run of its own, or the alert would be
		 * shown twice and the result of the run in flight thrown away.
		 * @return {Promise<void>}
		 */
		async requestGeoAccess()
		{
			if (this.#state !== InlineFormState.STUB)
			{
				return;
			}

			const generation = this.#nextGeneration();

			this.#dispatch({ type: InlineFormEvent.STUB_BUTTON_TAP });

			if (this.#state === InlineFormState.LOADING)
			{
				await this.#requestPosition(generation, true);
			}
		}

		/**
		 * @param {boolean} isWorkdayIntent
		 * @return {Promise<void>}
		 */
		async setWorkdayIntent(isWorkdayIntent)
		{
			if (isWorkdayIntent)
			{
				await this.#mount(InlineFormEvent.INTENT_CHANGED_TO_WORKDAY);

				return;
			}

			this.#nextGeneration();
			this.#dispatch({ type: InlineFormEvent.INTENT_CHANGED_TO_ABSENCE });
		}

		destroy()
		{
			this.#nextGeneration();
			this.#stopLoadingTimeout();
		}

		/**
		 * @param {string} eventType
		 * @return {Promise<void>}
		 */
		async #mount(eventType)
		{
			const generation = this.#nextGeneration();

			const isMapSupported = this.#ports.isMapSupported();
			const isDayStartCheckInEnabled = this.#ports.isDayStartCheckInEnabled();
			const isPermissionGranted = isMapSupported && isDayStartCheckInEnabled
				? await this.#hasLocationPermission()
				: false;

			if (this.#isStale(generation))
			{
				return;
			}

			this.#dispatch({
				type: eventType,
				isMapSupported,
				isDayStartCheckInEnabled,
				isPermissionGranted,
			});

			if (this.#state === InlineFormState.LOADING)
			{
				await this.#requestPosition(generation, false);
			}
		}

		/**
		 * @return {Promise<boolean>}
		 */
		async #hasLocationPermission()
		{
			const status = await this.#ports.geo.getLocationStatus();

			return this.#ports.geo.isLocationPermissionGranted(status);
		}

		/**
		 * @param {number} generation
		 * @param {boolean} withAlert
		 * @return {Promise<void>}
		 */
		async #requestPosition(generation, withAlert)
		{
			// The budget of the skeleton belongs to the run: `#dispatch` arms the watchdog on the way
			// into `loading`, and a run opened while the block is already there would otherwise live
			// out what is left of the one it superseded.
			this.#startLoadingTimeout();

			const position = withAlert
				? await this.#ports.geo.requestPositionWithAlert()
				: await this.#ports.geo.getPositionSilently();

			if (this.#isStale(generation))
			{
				return;
			}

			if (!hasCoordinates(position))
			{
				this.#dispatch({ type: InlineFormEvent.POSITION_FAILURE });

				return;
			}

			this.#hasPosition = true;
			this.#dispatch({ type: InlineFormEvent.POSITION_SUCCESS });

			if (this.#state === InlineFormState.LOADING)
			{
				await this.#loadFormData(generation, position.latitude, position.longitude);
			}
		}

		/**
		 * @param {number} generation
		 * @param {number} latitude
		 * @param {number} longitude
		 * @return {Promise<void>}
		 */
		async #loadFormData(generation, latitude, longitude)
		{
			const cachedGeo = this.#ports.cache.findByRadius(latitude, longitude);
			const data = cachedGeo
				? await this.#ports.loadForm()
				: await this.#ports.loadForm(latitude, longitude);

			if (this.#isStale(generation))
			{
				return;
			}

			if (!data)
			{
				this.#dispatch({ type: InlineFormEvent.FORM_LOAD_FAILURE });

				return;
			}

			if (cachedGeo)
			{
				this.#formData = {
					...data,
					latitude,
					longitude,
					address: cachedGeo.address,
					snapshot: cachedGeo.snapshot,
				};
			}
			else
			{
				this.#ports.cache.add({
					latitude,
					longitude,
					address: data.address,
					snapshot: data.snapshot,
				});

				this.#formData = { ...data, latitude, longitude };
			}

			this.#dispatch({ type: InlineFormEvent.FORM_LOADED });
		}

		/**
		 * @param {InlineFormTransitionEvent} event
		 */
		#dispatch(event)
		{
			const nextState = getNextState(this.#state, event);
			const nextStubReason = nextState === InlineFormState.STUB ? getStubReason(event) : null;

			// A remount can keep the block in the stub and still change its reason: a permission
			// revoked meanwhile has to bring the button of the stub back.
			if (nextState === this.#state && nextStubReason === this.#stubReason)
			{
				return;
			}

			this.#state = nextState;
			this.#stubReason = nextStubReason;

			if (nextState === InlineFormState.LOADING)
			{
				this.#startLoadingTimeout();
			}
			else
			{
				this.#stopLoadingTimeout();
			}

			if (nextState !== InlineFormState.READY)
			{
				this.#formData = null;
			}

			this.#ports.onStateChange(nextState, this.#formData);
		}

		#startLoadingTimeout()
		{
			this.#stopLoadingTimeout();

			this.#timeoutId = setTimeout(
				() => this.#dispatch({
					type: InlineFormEvent.LOADING_TIMEOUT,
					hasPosition: this.#hasPosition,
				}),
				LOADING_TIMEOUT_MS,
			);
		}

		#stopLoadingTimeout()
		{
			if (this.#timeoutId !== null)
			{
				clearTimeout(this.#timeoutId);
				this.#timeoutId = null;
			}
		}

		/**
		 * Opens a run: the in-flight requests of the superseded one are invalidated, and what it
		 * had reached is forgotten with it.
		 * @return {number}
		 */
		#nextGeneration()
		{
			this.#generation += 1;
			this.#hasPosition = false;

			return this.#generation;
		}

		/**
		 * @param {number} generation
		 * @return {boolean}
		 */
		#isStale(generation)
		{
			return generation !== this.#generation;
		}
	}

	module.exports = {
		GeoController,
		InlineFormState,
		InlineFormEvent,
		InlineFormStubReason,
		getNextState,
		getStubReason,
		LOADING_TIMEOUT_MS,
	};
});
