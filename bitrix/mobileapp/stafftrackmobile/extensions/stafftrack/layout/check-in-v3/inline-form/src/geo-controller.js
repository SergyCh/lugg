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
		LOCATION_SERVICE_DISABLED: 'locationServiceDisabled',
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
	 *
	 * The budget is spent per request rather than per run: the automatic repeat arms a watchdog of
	 * its own, so a run that takes it reaches the stub in twice the time at worst.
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

	/**
	 * A refusal the run still has a repeat for keeps the block under the skeleton it is already in:
	 * the second request is made there, and the stub with its button is what an employee is left
	 * with only once that one has brought nothing either. Whether a repeat is left at all is known
	 * to the controller alone, so it comes with the event.
	 */
	const toStubOrRepeat = (event) => (
		event.canRetryPosition === true ? InlineFormState.LOADING : InlineFormState.STUB
	);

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
			[InlineFormEvent.POSITION_FAILURE]: toStubOrRepeat,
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

	const toMapUnavailable = () => InlineFormStubReason.MAP_UNAVAILABLE;

	/**
	 * The permission belongs to the application and the location service to the device as a whole,
	 * so the two ways out of the stub read differently. The flag is set only where the device said
	 * so: an unknown status keeps the reason about the permission, the one an employee can act upon.
	 */
	const toGeoAccessReason = (event) => (
		event.isLocationServiceDisabled
			? InlineFormStubReason.LOCATION_SERVICE_DISABLED
			: InlineFormStubReason.NO_GEO_PERMISSION
	);

	/**
	 * The position of an already granted permission simply never arrived, and asking for that
	 * permission again would send an employee looking for what they have already given. The
	 * refusal is named after the permission or the service only where the device explained
	 * itself; everything else is about the position, and a repeat is what helps there.
	 * @param {InlineFormTransitionEvent} event
	 * @return {InlineFormStubReasonValue}
	 */
	const toPositionFailureReason = (event) => {
		if (event.isPermissionDenied || event.isLocationServiceDisabled)
		{
			return toGeoAccessReason(event);
		}

		return InlineFormStubReason.POSITION_UNAVAILABLE;
	};

	/**
	 * Each reason says what the employee is left with, so the permission is asked for only where
	 * it is the one missing. On the way in through the mount the device is asked which of the two
	 * it is, and a refused position is named by the resolver of its own; everywhere else the way
	 * out of the stub is already known.
	 *
	 * The watchdog names the phase it gave up in, and neither of the two is about the permission.
	 * With the position at hand the map is the one to blame and there is nothing to tap. Without
	 * it the native promise is still pending and never tells why: the block enters `loading` on
	 * the mount with the permission already granted as well, so a cold fix taking longer than the
	 * budget ends up here just as an employee walking to the system settings does. Repeating the
	 * request is what helps in both, and it is what the stub offers.
	 */
	const STUB_REASONS = {
		[InlineFormEvent.MOUNT]: toGeoAccessReason,
		[InlineFormEvent.INTENT_CHANGED_TO_WORKDAY]: toGeoAccessReason,
		[InlineFormEvent.POSITION_FAILURE]: toPositionFailureReason,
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

	/**
	 * Whether a second request is worth making, named after the stub the refusal would leave behind:
	 * a missing permission and a service switched off are refusals a repeat cannot change, and the
	 * position that simply never arrived is the one it can.
	 * @param {InlineFormTransitionEvent} event the refusal of the request just made
	 * @return {boolean}
	 */
	const isPositionRetryable = (event) => (
		toPositionFailureReason(event) === InlineFormStubReason.POSITION_UNAVAILABLE
	);

	const hasCoordinates = (result) => (
		Number.isFinite(result?.latitude) && Number.isFinite(result?.longitude)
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
		 * Whether the skeleton the block sits under covers the repeat rather than the first request.
		 * Read by the layout: the repeat says on the skeleton what it is waiting for, and the first
		 * request keeps the plain one it has always had.
		 */
		#isRetryingPosition = false;

		/** Whether the single automatic repeat of the run has been made already. */
		#isPositionRetrySpent = false;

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
		 * @return {boolean} false everywhere but under the skeleton of the repeat
		 */
		get isRetryingPosition()
		{
			return this.#isRetryingPosition;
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
			const isBlockShown = isMapSupported && isDayStartCheckInEnabled;
			const isPermissionGranted = isBlockShown ? await this.#hasLocationPermission() : false;
			// Read on the way into the stub alone: a hidden block says nothing, and a granted
			// permission takes the block to the map instead.
			const isLocationServiceDisabled = isBlockShown && !isPermissionGranted
				? await this.#ports.geo.isLocationServiceDisabled()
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
				isLocationServiceDisabled,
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

			const result = withAlert
				? await this.#ports.geo.requestPositionWithAlert()
				: await this.#ports.geo.getPositionSilently();

			if (this.#isStale(generation))
			{
				return;
			}

			if (!hasCoordinates(result))
			{
				// Read anew instead of carried over from the way in: the employee may have turned the
				// service on in the system settings, and a remembered value would put the block back
				// to the text that contradicts the alert they have just read.
				const isLocationServiceDisabled = await this.#ports.geo.isLocationServiceDisabled();

				if (this.#isStale(generation))
				{
					return;
				}

				const failure = {
					type: InlineFormEvent.POSITION_FAILURE,
					isLocationServiceDisabled,
					isPermissionDenied: result?.isPermissionDenied === true,
				};
				const canRetryPosition = !this.#isPositionRetrySpent && isPositionRetryable(failure);

				this.#dispatch({ ...failure, canRetryPosition });

				// The state is read back instead of trusted: a refusal that reached a block already
				// out of the skeleton - the one the watchdog left in the stub, above all - has no
				// skeleton of its own to repeat under. The run is checked anew as well, because
				// `#dispatch` notifies the block synchronously and the answer to that notification
				// can open a run of its own before this frame gets to the repeat.
				if (canRetryPosition && this.#state === InlineFormState.LOADING && !this.#isStale(generation))
				{
					this.#isPositionRetrySpent = true;
					// Silently, whichever way the first one was asked: the system alert belongs to the
					// tap of the employee alone.
					await this.#requestPosition(generation, false);
				}

				return;
			}

			this.#hasPosition = true;
			this.#dispatch({ type: InlineFormEvent.POSITION_SUCCESS });

			if (this.#state === InlineFormState.LOADING)
			{
				await this.#loadFormData(generation, result.latitude, result.longitude);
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
			// The mark of the repeat is picked by the event the way the reason of the stub is, and it
			// is read from the very flag that kept the block under the skeleton: a second source for
			// the same fact would start lying the moment the repeat gains a condition of its own.
			const nextRetrying = nextState === InlineFormState.LOADING && event?.canRetryPosition === true;

			// A remount can keep the block in the stub and still change its reason: a permission
			// revoked meanwhile has to bring the button of the stub back. The repeat is the same
			// kind of change under the skeleton: the state it leaves and enters is the one it is in.
			if (nextState === this.#state
				&& nextStubReason === this.#stubReason
				&& nextRetrying === this.#isRetryingPosition)
			{
				return;
			}

			// The watchdog is armed on the way into the skeleton and on the way into the repeat alone.
			// The mark taken off under the skeleton - the repeat has brought the position - is no wait
			// of its own: the form data is loaded within what is left of the budget of the repeat, the
			// way it is after a first request that succeeded.
			const isEnteringLoading = nextState === InlineFormState.LOADING
				&& (this.#state !== InlineFormState.LOADING || (nextRetrying && !this.#isRetryingPosition));

			this.#state = nextState;
			this.#stubReason = nextStubReason;
			this.#isRetryingPosition = nextRetrying;

			if (isEnteringLoading)
			{
				this.#startLoadingTimeout();
			}
			else if (nextState !== InlineFormState.LOADING)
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
			// The budget of one repeat belongs to the run: a tap on the button of the stub opens a
			// run with a repeat of its own.
			this.#isPositionRetrySpent = false;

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
