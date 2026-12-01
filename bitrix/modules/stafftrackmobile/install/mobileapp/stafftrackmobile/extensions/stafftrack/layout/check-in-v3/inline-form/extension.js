/**
 * @module stafftrack/layout/check-in-v3/inline-form
 */
jn.define('stafftrack/layout/check-in-v3/inline-form', (require, exports, module) => {
	const { isModuleInstalled } = require('module');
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
	const {
		CheckInV3Analytics,
		CheckinSentTypeEnum,
		CheckinSentElementEnum,
	} = require('stafftrack/check-in-v3/analytics');
	const { CheckInCacheStorage } = require('stafftrack/check-in-v3/cache');
	const { CurrentLocation } = require('stafftrack/check-in-v3/current-location');
	const {
		isDescriptionStorageLengthExceeded,
	} = require('stafftrack/layout/check-in-v3/description-limit');
	const {
		loadCheckInForm,
		loadCheckInSettings,
	} = require('stafftrack/layout/check-in-v3/inline-form/src/api');
	const { buildCheckInPayload } = require('stafftrack/layout/check-in-v3/inline-form/src/payload');
	const {
		applyAddedFiles,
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
	const { createFilesButtonField } = require('stafftrack/layout/check-in-v3/inline-form/src/files-button');

	// Value of WorkdayIntentId.WORKDAY of timemanmobile. Kept as a literal on purpose: requiring
	// that extension would turn an optional module into a hard dependency of the check-in domain.
	const WORKDAY_INTENT_ID = 'WORKDAY';

	const DESCRIPTION_EDITOR_EXTENSION = 'stafftrack:layout/check-in-v3/description-editor';
	const CHAT_SELECTOR_EXTENSION = 'selector/widget/factory';
	const CHAT_SELECTOR_CONTEXT = 'mobile-stafftrack-check-in-chat';
	const CHAT_SELECTOR_TABS = ['tasks', 'channels'];

	const ChatSelectorStatus = Object.freeze({
		SELECTED: 'selected',
		UNSELECTED: 'unselected',
		CANCELLED: 'cancelled',
	});

	const CANCELLED_CHAT_SELECTION = Object.freeze({ status: ChatSelectorStatus.CANCELLED, items: [] });

	// Bounds the way from the tap on the preview to the sheet of the editor over it: several times
	// longer than the opening of a bottom sheet, so it runs out only where that sheet never appeared.
	const EDITOR_OPENING_TIMEOUT_MS = 1000;

	// The key of the full form: the chat chosen in either surface must not diverge.
	const CHAT_SELECTION_STORAGE_KEY = `stafftrack-check-in-v2:last-chat-selection:${env.userId}-${currentDomain}`;

	const MOUNT_PERF_BADGE = 'StaffTrack Inline Check-in Mount';

	/**
	 * Steps of the mount chain the block measures, in the order the controller walks them. The
	 * automatic repeat of the position request is a step of its own: the points of a chain are
	 * keyed by their name, and measuring both requests under one key would report the fix twice
	 * and leave the time to it ambiguous.
	 */
	const MountPerfStep = Object.freeze({
		PERMISSION_STATUS: 'Permission Status',
		POSITION_FIX: 'Position Fix',
		POSITION_FIX_RETRY: 'Position Fix Retry',
		FORM_LOAD: 'Form Load',
	});

	/**
	 * Outcome of a position request in the vocabulary of the block: the fix itself, or a refusal
	 * that names the permission only where the device refused it. An unavailable position keeps
	 * that flag down, and so does anything the native app left unexplained.
	 * @param {?GeoResult} result
	 * @return {InlineFormPositionResult}
	 */
	const toPositionResult = (result) => (
		result?.status === GeoStatus.SUCCESS
			? result
			: { isPermissionDenied: result?.status === GeoStatus.DENIED }
	);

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
			dialogAvatar: null,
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

		#hasRequestedFilesButton = false;

		#filesFieldGeneration = 0;

		#isAddingFiles = false;

		#isPickingFiles = false;

		/** @type {Map<number, { isPicking: boolean, knownFileIds: Set<string> }>} */
		#hiddenFilesAdds = new Map();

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

		#isChatSelectorOpening = false;

		#isBoxKeyboardAdoptSuspended = false;

		/** @type {?function(object): object} */
		#FilesButtonField = null;

		/** @type {?object} */
		#filesFieldConfig = null;

		/** @type {?CheckInDescriptionFileFieldRef} */
		#filesFieldRef = null;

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
			this.#releaseChatSelectorOpening();
		}

		/**
		 * @return {boolean} the position is obtained and no attachment is still uploading
		 */
		isReadyToSend()
		{
			return this.#controller.state === InlineFormState.READY
				&& !this.#draft.hasUploadingFiles
				&& !this.#hasPendingFilesAdd()
				&& !isDescriptionStorageLengthExceeded(this.#draft.description)
			;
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

			this.#sendCheckInSentAnalytics();

			BX.postComponentEvent('stafftrack_add_check-in', []);

			return true;
		}

		/**
		 * The block is one of the places a manual check-in leaves from, and the only one the box of the
		 * work day start opens. The flags repeat the rules of the full form: whitespace alone is no
		 * message, and the chat and the attachments are the ones the draft carries into the payload.
		 */
		#sendCheckInSentAnalytics()
		{
			const { description, files, dialogId } = this.#draft;

			CheckInV3Analytics.sendCheckInSent(CheckinSentTypeEnum.MANUAL, {
				hasMessage: Type.isStringFilled(description?.trim()),
				hasChat: Boolean(dialogId),
				hasFile: Type.isArrayFilled(files),
				element: CheckinSentElementEnum.START_DAY_POPUP,
			});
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
					// Left out of the measurement wrappers on purpose: `#startMountMeasurement` closes
					// the running chain first, so a measured read would supersede the chain of the mount
					// that the port of the permission status above has opened.
					isLocationServiceDisabled: () => Geo.readLocationServiceDisabled(),
					// The controller marks the skeleton before it asks again, so the mark is what tells
					// the two requests of one run apart.
					getPositionSilently: () => this.#measureMountStep(
						this.#controller?.isRetryingPosition === true
							? MountPerfStep.POSITION_FIX_RETRY
							: MountPerfStep.POSITION_FIX,
						() => this.#getPositionSilently(),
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
					() => loadCheckInForm(latitude, longitude, this.#getRequestedDialogId()),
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
		 * The silent request of the shared owner of the receiver. The refusal it comes back with is
		 * what names the stub, so it is asked for whole instead of flattened to a position.
		 * @return {Promise<InlineFormPositionResult>}
		 */
		async #getPositionSilently()
		{
			return toPositionResult(await CurrentLocation.getInstance().getPositionResult());
		}

		/**
		 * Unlike the silent request of `CurrentLocation`, this one may lead the employee to the
		 * system settings.
		 * @return {Promise<InlineFormPositionResult>}
		 */
		async #requestPositionWithAlert()
		{
			return toPositionResult(await new Geo({ shouldShowAlert: true }).requestPosition());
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

			if (state !== InlineFormState.HIDDEN)
			{
				void this.#loadFilesButton();
			}

			if (state !== InlineFormState.READY)
			{
				if (this.#isAddingFiles)
				{
					this.#hiddenFilesAdds.set(this.#filesFieldGeneration, {
						isPicking: this.#isPickingFiles,
						knownFileIds: new Set(this.#draft.files.map((file) => file.id)),
					});
				}

				this.#filesFieldGeneration += 1;
				this.#isAddingFiles = false;
				this.#isPickingFiles = false;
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
				const isServerChat = Boolean(dialogId) && formData.dialogId === dialogId;
				const dialogAvatar = isServerChat ? formData.dialogAvatar ?? null : null;

				this.#draft = { ...this.#draft, dialogId, dialogName, dialogAvatar };
			}
		}

		/**
		 * @return {?string}
		 */
		#getRequestedDialogId()
		{
			return this.#draft.dialogId
				?? Application.storage.getObject(CHAT_SELECTION_STORAGE_KEY, null)?.dialogId
				?? null;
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
				hasUploadingFiles: this.#draft.hasUploadingFiles === true || this.#hasPendingFilesAdd(),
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
				this.#persistChat();
			}

			this.setState({});
			this.#notifyStateChange();
		};

		/**
		 * An upload of an attachment runs in the background context and is not stopped by the
		 * closing of the editor, so its result comes here after the draft is already back. The
		 * files button of the block shows the attachments, so it is repainted with them.
		 * @param {InlineCheckInFile[]} files
		 */
		#applyFilesUpdate = (files) => {
			if (this.#isUnmounted)
			{
				return;
			}

			this.#draft = applyFilesUpdate(this.#draft, files);
			this.setState({});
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
				dialogAvatar: this.#draft.dialogAvatar,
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

		#openChatSelector = async () => {
			if (this.#isChatSelectorOpening || this.#controller.state !== InlineFormState.READY)
			{
				return;
			}

			this.#isChatSelectorOpening = true;

			let result = null;
			try
			{
				result = await this.#selectChat();
			}
			finally
			{
				this.#releaseChatSelectorOpening();
			}

			if (this.#isUnmounted)
			{
				return;
			}

			const { status, items } = result;
			if (status === ChatSelectorStatus.SELECTED && items.length > 0)
			{
				const [{ dialogId, title: dialogName, avatar }] = items;

				this.#setChat(dialogId, dialogName, avatar ?? null);
			}
			else if (status === ChatSelectorStatus.UNSELECTED)
			{
				this.#setChat(null, null, null);
			}
		};

		/**
		 * @return {Promise<{status: string, items: Array<{dialogId: string, title: string, avatar: ?string}>}>}
		 */
		async #selectChat()
		{
			const { EntitySelectorFactory } = await requireLazy(CHAT_SELECTOR_EXTENSION) ?? {};
			if (!EntitySelectorFactory)
			{
				return CANCELLED_CHAT_SELECTION;
			}

			this.#suspendBoxKeyboardAdopt();

			return new Promise((resolve) => {
				const cancel = () => resolve(CANCELLED_CHAT_SELECTION);

				try
				{
					const selector = EntitySelectorFactory.createByType(EntitySelectorFactory.Type.CHAT, {
						tabs: CHAT_SELECTOR_TABS,
						allowMultipleSelection: false,
						closeOnSelect: true,
						selectedDialogIds: this.#draft.dialogId ? [this.#draft.dialogId] : [],
						unselectOnRepeatTap: true,
						context: CHAT_SELECTOR_CONTEXT,
						events: {
							onResult: resolve,
						},
					});

					if (!selector)
					{
						cancel();

						return;
					}

					Promise.resolve(selector.show({}, this.props.parentWidget ?? PageManager)).catch(cancel);
				}
				catch (error)
				{
					console.error(error);
					cancel();
				}
			});
		}

		#releaseChatSelectorOpening = () => {
			this.#isChatSelectorOpening = false;
			this.#resumeBoxKeyboardAdopt();
		};

		#suspendBoxKeyboardAdopt()
		{
			if (this.#isBoxKeyboardAdoptSuspended)
			{
				return;
			}

			this.#isBoxKeyboardAdoptSuspended = true;
			this.props.onDescriptionEditorToggle?.(true);
		}

		#resumeBoxKeyboardAdopt()
		{
			if (!this.#isBoxKeyboardAdoptSuspended)
			{
				return;
			}

			this.#isBoxKeyboardAdoptSuspended = false;
			if (!this.#isUnmounted)
			{
				this.props.onDescriptionEditorToggle?.(false);
			}
		}

		/**
		 * @param {?string} dialogId
		 * @param {?string} dialogName
		 * @param {?string} dialogAvatar
		 */
		#setChat(dialogId, dialogName, dialogAvatar)
		{
			this.#draft = { ...this.#draft, dialogId, dialogName, dialogAvatar };
			this.#persistChat();

			this.setState({});
		}

		#persistChat()
		{
			const { dialogId, dialogName } = this.#draft;

			Application.storage.setObject(CHAT_SELECTION_STORAGE_KEY, { dialogId, dialogName });
		}

		async #loadFilesButton()
		{
			if (this.#hasRequestedFilesButton)
			{
				return;
			}

			this.#hasRequestedFilesButton = true;

			if (!isModuleInstalled('disk'))
			{
				return;
			}

			const {
				CheckInDescriptionFileFieldClass,
				buildCheckInFileFieldConfig,
			} = await requireLazy(DESCRIPTION_EDITOR_EXTENSION, false) ?? {};
			if (!CheckInDescriptionFileFieldClass || this.#isUnmounted)
			{
				return;
			}

			this.#FilesButtonField = createFilesButtonField(CheckInDescriptionFileFieldClass);
			this.#filesFieldConfig = buildCheckInFileFieldConfig(this.props.parentWidget);
			this.setState({});
		}

		#bindFilesFieldRef = (ref) => {
			this.#filesFieldRef = ref;
		};

		/**
		 * @param {InlineCheckInFile[]} files
		 */
		#onFilesFieldChange = (files) => {
			if (!Array.isArray(files) || this.#isUnmounted)
			{
				return;
			}

			const validFiles = files.filter((file) => !file.hasError);
			if (validFiles.length !== files.length && this.#filesFieldRef)
			{
				this.#filesFieldRef.queuedValue = null;
				this.#filesFieldRef.preparedValue = validFiles;
			}

			this.#draft = applyReturnedDraft(this.#draft, {
				files: validFiles,
				hasUploadingFiles: this.#filesFieldRef?.hasUploadingFiles(true) ?? false,
			});

			this.setState({});
			this.#notifyStateChange();
		};

		#createFilesFieldChangeHandler()
		{
			const generation = this.#filesFieldGeneration;

			return (files) => {
				if (generation === this.#filesFieldGeneration)
				{
					this.#isAddingFiles = this.#isPickingFiles;
					this.#onFilesFieldChange(files);
				}
				else if (Array.isArray(files))
				{
					this.#applyHiddenFieldChange(generation, files);
				}
			};
		}

		/**
		 * @param {number} generation
		 * @param {InlineCheckInFile[]} files
		 */
		#applyHiddenFieldChange(generation, files)
		{
			const filesAdd = this.#hiddenFilesAdds.get(generation);
			if (!filesAdd)
			{
				this.#applyFilesUpdate(files);

				return;
			}

			if (this.#isUnmounted)
			{
				return;
			}

			if (!filesAdd.isPicking)
			{
				this.#hiddenFilesAdds.delete(generation);
			}

			this.#draft = applyAddedFiles(this.#draft, files, filesAdd.knownFileIds);
			this.setState({});
			this.#notifyStateChange();
		}

		#createFilesAddingHandler()
		{
			const generation = this.#filesFieldGeneration;

			return (isPicking, hasQueuedChange = false) => {
				if (this.#isUnmounted)
				{
					return;
				}

				if (generation !== this.#filesFieldGeneration)
				{
					this.#onHiddenFilesAddingChange(generation, isPicking, hasQueuedChange);

					return;
				}

				this.#isPickingFiles = isPicking;
				this.#isAddingFiles = isPicking || hasQueuedChange;
				this.#notifyStateChange();
			};
		}

		/**
		 * @param {number} generation
		 * @param {boolean} isPicking
		 * @param {boolean} hasQueuedChange
		 */
		#onHiddenFilesAddingChange(generation, isPicking, hasQueuedChange)
		{
			const filesAdd = this.#hiddenFilesAdds.get(generation);
			if (!filesAdd || isPicking)
			{
				return;
			}

			if (hasQueuedChange)
			{
				filesAdd.isPicking = false;
			}
			else
			{
				this.#hiddenFilesAdds.delete(generation);
			}

			this.#notifyStateChange();
		}

		#hasPendingFilesAdd()
		{
			return this.#isAddingFiles || this.#hiddenFilesAdds.size > 0;
		}

		#renderFilesButton()
		{
			if (!this.#FilesButtonField)
			{
				return null;
			}

			return this.#FilesButtonField({
				ref: this.#bindFilesFieldRef,
				id: 'inline-check-in-files',
				testId: this.getTestId('files-button'),
				value: this.#draft.files,
				readOnly: false,
				required: false,
				multiple: true,
				showFilesName: true,
				showAddButton: true,
				onChange: this.#createFilesFieldChangeHandler(),
				onFilesAddingChange: this.#createFilesAddingHandler(),
				config: this.#filesFieldConfig,
			});
		}

		#onRequestGeoAccess = () => {
			void this.#controller.requestGeoAccess();
		};

		render()
		{
			return InlineView({
				state: this.state.blockState,
				stubReason: this.#controller.stubReason,
				isRetryingPosition: this.#controller.isRetryingPosition,
				testId: this.getTestId,
				snapshotUrl: this.#formData?.snapshot?.imageUrl,
				address: this.#formData?.address?.address,
				description: this.#draft.description,
				isAutoCheckInEnabled: this.state.isAutoCheckInEnabled,
				onRequestGeoAccess: this.#onRequestGeoAccess,
				onDescriptionClick: this.#openDescriptionEditor,
				onPreviewHeightChange: this.#onPreviewHeightChange,
				dialogName: this.#draft.dialogName,
				chatAvatarUri: this.#draft.dialogAvatar ?? null,
				onChatClick: this.#openChatSelector,
				filesButton: this.#renderFilesButton(),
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
