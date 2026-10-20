/**
 * @module stafftrack/layout/check-in-v3/inline-form
 */
jn.define('stafftrack/layout/check-in-v3/inline-form', (require, exports, module) => {
	const { requireLazy } = require('require-lazy');
	const { Type } = require('type');
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const { usersUpserted } = require('statemanager/redux/slices/users');
	const { create: createCheckIn } = require('stafftrack/statemanager/redux/slices/check-in');
	const { Geo, GeoStatus } = require('utils/geo');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');
	const { PerfPoint } = require('debug/prism');
	const { Feature } = require('stafftrack/feature');
	const { CheckInCacheStorage } = require('stafftrack/check-in-v3/cache');
	const { CurrentLocation } = require('stafftrack/check-in-v3/current-location');
	const {
		loadCheckInForm,
		loadCheckInSettings,
	} = require('stafftrack/layout/check-in-v3/inline-form/src/api');
	const { buildCheckInPayload } = require('stafftrack/layout/check-in-v3/inline-form/src/payload');
	const {
		applyFilesUpdate,
		applyReturnedDraft,
	} = require('stafftrack/layout/check-in-v3/inline-form/src/draft');
	const {
		GeoController,
		InlineFormState,
	} = require('stafftrack/layout/check-in-v3/inline-form/src/geo-controller');
	const {
		InlineView,
		getInlineViewHeight,
	} = require('stafftrack/layout/check-in-v3/inline-form/src/inline-view');

	// Value of WorkdayIntentId.WORKDAY of timemanmobile. Kept as a literal on purpose: requiring
	// that extension would turn an optional module into a hard dependency of the check-in domain.
	const WORKDAY_INTENT_ID = 'WORKDAY';

	const DESCRIPTION_EDITOR_EXTENSION = 'stafftrack:layout/check-in-v3/description-editor';

	// Bounds the way from the tap on the preview to the sheet of the editor over it: several times
	// longer than the opening of a bottom sheet, so it runs out only where that sheet never appeared.
	const EDITOR_OPENING_TIMEOUT_MS = 1000;

	// The key of the full form: the chat chosen in either surface must not diverge.
	const CHAT_SELECTION_STORAGE_KEY = `stafftrack-check-in-v2:last-chat-selection:${env.userId}-${currentDomain}`;

	const MOUNT_PERF_BADGE = 'StaffTrack Inline Check-in Mount';

	/** Steps of the mount chain the block measures, in the order the controller walks them. */
	const MountPerfStep = Object.freeze({
		PERMISSION_STATUS: 'Permission Status',
		POSITION_FIX: 'Position Fix',
		FORM_LOAD: 'Form Load',
	});

	/**
	 * Compact block of the first check-in of the work day, shown inside the box of another
	 * domain. The block draws the map snapshot with the employee position and a preview of the
	 * description, keeps the draft and sends the check-in when the box asks it to.
	 *
	 * It owns neither the hosting widget nor the flow: it never closes the widget, shows no
	 * toasts and knows nothing about the work day start. Errors are reported through the return
	 * value of `send()`, state changes - through `onStateChange`.
	 * @extends {LayoutComponent<InlineCheckInFormProps, InlineCheckInFormState>}
	 */
	class InlineCheckInForm extends LayoutComponent
	{
		/** @type {?InlineCheckInFormData} */
		#formData = null;

		/** @type {InlineCheckInDraft} */
		#draft = {
			description: '',
			files: [],
			hasUploadingFiles: false,
			dialogId: null,
			dialogName: null,
		};

		/** Raised for the run of the send alone: a refused one leaves the block able to try again. */
		#isSending = false;

		/**
		 * The check-in of the day start goes out once and stays out: the server takes a second one
		 * as another check-in, unlike a second start of the day, which it refuses by itself.
		 */
		#isSent = false;

		/**
		 * Height the layout gave the description preview. The render does not depend on it - only
		 * the number the hosting box sizes its sheet by does, so it is kept out of the state.
		 * @type {?number}
		 */
		#previewHeight = null;

		/** The settings are asked once, on the first entrance into the ready state. */
		#hasRequestedSettings = false;

		/**
		 * The way from the tap on the preview to the sheet of the editor over it. It runs through a
		 * lazy load, and the card of the preview reports every tap as it comes, so without the latch
		 * two taps in a row end up in two nested sheets: the lower one returns its own draft last
		 * and overwrites what was typed in the upper one.
		 */
		#isEditorOpening = false;

		/** @type {?number} */
		#editorOpeningTimer = null;

		/**
		 * An upload of an attachment survives the block itself, so its late result must not be
		 * pushed into a box that is already gone.
		 */
		#isUnmounted = false;

		/** @type {GeoController} */
		#controller;

		/**
		 * Measurement of the mount chain: the permission status, the position fix and the form data
		 * the employee waits out behind the skeleton of the snapshot. The chain starts in the port
		 * that opens it and ends where the controller settles, so the point outlives both.
		 * @type {?PerfPoint}
		 */
		#mountPoint = null;

		/**
		 * @param {InlineFormStateValue} state
		 * @return {number}
		 */
		static getContentHeight(state)
		{
			return getInlineViewHeight(state);
		}

		/**
		 * @param {InlineCheckInFormProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = { blockState: InlineFormState.HIDDEN, isAutoCheckInEnabled: false };

			this.getTestId = createTestIdGenerator({
				prefix: 'inline-check-in',
				context: this,
			});

			this.#controller = new GeoController(this.#createPorts());
		}

		componentDidMount()
		{
			void this.#controller.start();
		}

		componentWillUnmount()
		{
			this.#isUnmounted = true;
			this.#controller.destroy();
			this.#endMountMeasurement();
			this.#releaseEditorOpening();
		}

		/**
		 * @return {boolean} the position is obtained and no attachment is still uploading
		 */
		isReadyToSend()
		{
			return this.#controller.state === InlineFormState.READY && !this.#draft.hasUploadingFiles;
		}

		/**
		 * @return {boolean} the draft is worth a confirmation before closing the box
		 */
		hasUnsavedInput()
		{
			return Type.isStringFilled(this.#draft.description?.trim()) || Type.isArrayFilled(this.#draft.files);
		}

		/**
		 * Sends the check-in of the already opened work day. The toast of a failure belongs to
		 * the caller: the block does not know what the box does next.
		 * @return {Promise<boolean>} false when the check-in was not created
		 */
		async send()
		{
			if (this.#isSending || this.#isSent || !this.isReadyToSend())
			{
				return false;
			}

			this.#isSending = true;

			try
			{
				const result = await dispatch(createCheckIn(buildCheckInPayload({
					formData: this.#formData,
					draft: this.#draft,
				})));

				if (result.meta.requestStatus === 'rejected')
				{
					return false;
				}
			}
			catch (error)
			{
				// An exception is a refusal like any other for the caller: the block reports it by the
				// returned value and shows nothing itself.
				console.error(error);

				return false;
			}
			finally
			{
				// Whatever the outcome, the run is over: only a confirmed check-in closes the way for
				// good, and it does so below, where every refusal has already returned.
				this.#isSending = false;
			}

			this.#isSent = true;

			BX.postComponentEvent('stafftrack_add_check-in', []);

			return true;
		}

		/**
		 * @param {string} intentId one of WorkdayIntentId of timemanmobile
		 */
		setIntent(intentId)
		{
			void this.#controller.setWorkdayIntent(intentId === WORKDAY_INTENT_ID);
		}

		/**
		 * @return {GeoControllerPorts}
		 */
		#createPorts()
		{
			const cache = new CheckInCacheStorage();

			return {
				isMapSupported: () => Feature.isCheckinMapSupported(),
				isDayStartCheckInEnabled: () => this.props.isDayStartCheckInEnabled === true,
				geo: {
					getLocationStatus: () => {
						this.#startMountMeasurement('mount');

						return this.#measureMountStep(MountPerfStep.PERMISSION_STATUS, () => Geo.getLocationStatus());
					},
					isLocationPermissionGranted: (status) => {
						const isGranted = Geo.isLocationPermissionGranted(status);

						if (!isGranted)
						{
							// A remount of an already stubbed block changes no state, so the state
							// notification that closes the chain never comes.
							this.#endMountMeasurement();
						}

						return isGranted;
					},
					getPositionSilently: () => this.#measureMountStep(
						MountPerfStep.POSITION_FIX,
						() => CurrentLocation.getInstance().getPosition(),
					),
					requestPositionWithAlert: () => {
						// The tap on the button of the stub opens a chain of its own: it asks the
						// position right away and reads no permission status.
						this.#startMountMeasurement('geo access');

						return this.#measureMountStep(
							MountPerfStep.POSITION_FIX,
							() => this.#requestPositionWithAlert(),
						);
					},
				},
				cache: {
					findByRadius: (latitude, longitude) => cache.findByRadius(latitude, longitude),
					add: (entry) => cache.add(entry),
				},
				loadForm: (latitude, longitude) => this.#measureMountStep(
					MountPerfStep.FORM_LOAD,
					() => loadCheckInForm(latitude, longitude),
					// The controller drops the coordinates on a geo cache hit: the address and the
					// snapshot come from the cache there, and the server only builds the rest.
					{ source: Type.isNumber(latitude) ? 'server' : 'cache' },
				),
				onStateChange: (state, formData) => this.#onControllerStateChange(state, formData),
			};
		}

		/**
		 * @param {string} label what opened the chain
		 */
		#startMountMeasurement(label)
		{
			// A chain supersedes the previous one: the controller invalidates its in-flight requests.
			this.#endMountMeasurement();

			this.#mountPoint = new PerfPoint(MOUNT_PERF_BADGE, label).start();
		}

		/**
		 * Closes the measurement wherever the chain ends: the ready block, the stub of a refusal or
		 * of the watchdog, the hidden block of an absence, an unmount and a superseded chain. The
		 * last three cut a step short, so every step is closed with the chain - the one still running
		 * is what the block was waiting on, and the ends of the others are no-ops.
		 */
		#endMountMeasurement()
		{
			if (!this.#mountPoint)
			{
				return;
			}

			const point = this.#mountPoint;
			this.#mountPoint = null;

			Object.values(MountPerfStep).forEach((key) => point.endPoint(key, { status: 'interrupted' }));
			point.end();
		}

		/**
		 * @param {string} key one of MountPerfStep
		 * @param {function(): Promise<*>} run the step itself
		 * @param {object} [extra] data of the step for the debug console
		 * @return {Promise<*>} whatever the step resolves with
		 */
		async #measureMountStep(key, run, extra = {})
		{
			const point = this.#mountPoint;

			point?.startPoint(key);

			try
			{
				return await run();
			}
			finally
			{
				point?.endPoint(key, extra);
			}
		}

		/**
		 * Unlike the silent request of `CurrentLocation`, this one may lead the employee to the
		 * system settings. A denial resolves without coordinates, so it is normalized to null.
		 * @return {Promise<?GeoResult>}
		 */
		async #requestPositionWithAlert()
		{
			const result = await new Geo({ shouldShowAlert: true }).requestPosition();

			return result?.status === GeoStatus.SUCCESS ? result : null;
		}

		/**
		 * @param {InlineFormStateValue} state
		 * @param {?InlineCheckInFormData} formData
		 */
		#onControllerStateChange(state, formData)
		{
			// Loading is the only state the mount chain runs in: any other one ends it.
			if (state !== InlineFormState.LOADING)
			{
				this.#endMountMeasurement();
			}

			this.#formData = formData;

			if (formData)
			{
				this.#hydrateFromFormData(formData);
			}

			if (state === InlineFormState.READY)
			{
				void this.#loadAutoCheckInBadgeState();
			}

			this.setState({ blockState: state });
			this.#notifyStateChange();
		}

		/**
		 * The badge of the auto check-in belongs to the snapshot alone, so the settings are asked
		 * on the first entrance into the ready state and never again: they cannot change while the
		 * box is open, and a failed request simply leaves the badge out.
		 * @return {Promise<void>}
		 */
		async #loadAutoCheckInBadgeState()
		{
			if (this.#hasRequestedSettings)
			{
				return;
			}

			this.#hasRequestedSettings = true;

			const settings = await loadCheckInSettings();

			if (this.#isUnmounted || settings?.isAutoCheckInEnabledInSettings !== true)
			{
				return;
			}

			this.setState({ isAutoCheckInEnabled: true });
		}

		/**
		 * @param {number} height height the layout gave the description preview
		 */
		#onPreviewHeightChange = (height) => {
			if (!Type.isNumber(height) || height <= 0 || height === this.#previewHeight)
			{
				return;
			}

			this.#previewHeight = height;
			this.#notifyStateChange();
		};

		/**
		 * @param {InlineCheckInFormData} formData
		 */
		#hydrateFromFormData(formData)
		{
			if (Type.isArrayFilled(formData.users))
			{
				dispatch(usersUpserted(formData.users));
			}

			if (this.#draft.dialogId === null)
			{
				const [dialogId, dialogName] = this.#resolveInitialChat(formData);

				this.#draft = { ...this.#draft, dialogId, dialogName };
			}
		}

		/**
		 * The block has no explicit chat props, so the priority of the form holds without its
		 * first step: last employee choice, then the server default.
		 * @param {InlineCheckInFormData} formData
		 * @return {[?string, ?string]}
		 */
		#resolveInitialChat(formData)
		{
			const persisted = Application.storage.getObject(CHAT_SELECTION_STORAGE_KEY, null);
			if (persisted)
			{
				return [persisted.dialogId ?? null, persisted.dialogName ?? null];
			}

			return [formData.dialogId ?? null, formData.dialogName ?? null];
		}

		#notifyStateChange()
		{
			this.props.onStateChange?.({
				state: this.#controller.state,
				isReady: this.isReadyToSend(),
				// Reported apart from `isReady`, which any state other than ready pulls down by itself.
				// An upload started in the editor outlives a switch to another status and back, so the
				// box has no other way to tell a running upload from a block that is merely not ready.
				hasUploadingFiles: this.#draft.hasUploadingFiles === true,
				contentHeight: getInlineViewHeight(this.#controller.state, this.#previewHeight),
			});
		}

		/**
		 * @param {InlineCheckInDraft} draft
		 */
		#applyDraft = (draft) => {
			const previousDialogId = this.#draft.dialogId;

			this.#draft = applyReturnedDraft(this.#draft, draft);

			if (this.#draft.dialogId !== previousDialogId)
			{
				Application.storage.setObject(CHAT_SELECTION_STORAGE_KEY, {
					dialogId: this.#draft.dialogId,
					dialogName: this.#draft.dialogName,
				});
			}

			this.setState({});
			this.#notifyStateChange();
		};

		/**
		 * An upload of an attachment runs in the background context and is not stopped by the
		 * closing of the editor, so its result comes here after the draft is already back. Nothing
		 * is repainted by it: the block shows the description and never the attachments.
		 * @param {InlineCheckInFile[]} files
		 */
		#applyFilesUpdate = (files) => {
			if (this.#isUnmounted)
			{
				return;
			}

			this.#draft = applyFilesUpdate(this.#draft, files);
			this.#notifyStateChange();
		};

		/**
		 * The editor of the description lives in its own extension and is loaded on demand: the
		 * block stays usable as a read-only preview where that extension is not available.
		 *
		 * `onChange` of the editor is both the returned draft and the signal of the closing: it
		 * arrives exactly once, no matter whether the employee saved the message or swiped the
		 * sheet away. An upload still running by then keeps going and reports its result later,
		 * through `onFilesUpdate`.
		 * @return {Promise<void>}
		 */
		#openDescriptionEditor = async () => {
			// The editor belongs to the ready state only, and a tap may still land on a
			// frame the block has just left.
			if (this.#isEditorOpening || this.#controller.state !== InlineFormState.READY)
			{
				return;
			}

			// Latched before the lazy load and not after it: the load is the longest part of the way
			// to the sheet, and on the first tap it is the whole of it.
			this.#isEditorOpening = true;

			const { CheckInDescriptionEditor } = await requireLazy(DESCRIPTION_EDITOR_EXTENSION, false) ?? {};
			if (!CheckInDescriptionEditor)
			{
				this.#releaseEditorOpening();

				return;
			}

			this.props.onDescriptionEditorToggle?.(true);
			this.#armEditorOpeningWatchdog();

			CheckInDescriptionEditor.open({
				parentWidget: this.props.parentWidget,
				description: this.#draft.description,
				files: this.#draft.files,
				dialogId: this.#draft.dialogId,
				dialogName: this.#draft.dialogName,
				onChange: (draft) => {
					this.#releaseEditorOpening();
					this.#applyDraft(draft);
					this.props.onDescriptionEditorToggle?.(false);
				},
				onFilesUpdate: this.#applyFilesUpdate,
			})
				// The sheet reports itself by the resolution of the opening: from there on it stands
				// over the preview, and the draft of its closing is the only thing left to release
				// the latch. A failure before the sheet gives the preview back right away.
				.then(() => this.#disarmEditorOpeningWatchdog())
				.catch((error) => {
					console.error(error);
					this.#releaseEditorOpening();
					this.props.onDescriptionEditorToggle?.(false);
				})
			;
		};

		/**
		 * A sheet that fails to appear reports nothing at all: `BottomSheet.open()` swallows the
		 * failure of `openWidget` and leaves its promise pending forever, so neither the closing
		 * callback nor a rejection ever comes and the latch would hold the preview dead until the
		 * hosting box is reopened. The watchdog covers that way alone: a sheet that did appear
		 * resolves the opening and disarms it, and the latch is held from there until the closing.
		 */
		#armEditorOpeningWatchdog()
		{
			this.#editorOpeningTimer = setTimeout(() => this.#releaseEditorOpening(), EDITOR_OPENING_TIMEOUT_MS);
		}

		#disarmEditorOpeningWatchdog()
		{
			if (this.#editorOpeningTimer !== null)
			{
				clearTimeout(this.#editorOpeningTimer);
				this.#editorOpeningTimer = null;
			}
		}

		#releaseEditorOpening()
		{
			this.#disarmEditorOpeningWatchdog();
			this.#isEditorOpening = false;
		}

		#onRequestGeoAccess = () => {
			void this.#controller.requestGeoAccess();
		};

		render()
		{
			return InlineView({
				state: this.state.blockState,
				stubReason: this.#controller.stubReason,
				testId: this.getTestId,
				snapshotUrl: this.#formData?.snapshot?.imageUrl,
				address: this.#formData?.address?.address,
				description: this.#draft.description,
				isAutoCheckInEnabled: this.state.isAutoCheckInEnabled,
				onRequestGeoAccess: this.#onRequestGeoAccess,
				onDescriptionClick: this.#openDescriptionEditor,
				onPreviewHeightChange: this.#onPreviewHeightChange,
			});
		}
	}

	InlineCheckInForm.defaultProps = {
		isDayStartCheckInEnabled: false,
		onStateChange: null,
		onDescriptionEditorToggle: null,
		testId: null,
	};

	InlineCheckInForm.propTypes = {
		parentWidget: PropTypes.object.isRequired,
		isDayStartCheckInEnabled: PropTypes.bool,
		onStateChange: PropTypes.func,
		onDescriptionEditorToggle: PropTypes.func,
		testId: PropTypes.string,
	};

	module.exports = { InlineCheckInForm };
});
