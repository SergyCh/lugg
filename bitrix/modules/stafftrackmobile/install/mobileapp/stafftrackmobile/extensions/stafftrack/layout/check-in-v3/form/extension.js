/**
 * @module stafftrack/layout/check-in-v3/form
 */
jn.define('stafftrack/layout/check-in-v3/form', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { requireLazy } = require('require-lazy');
	const { confirmDefaultAction, confirmClosing } = require('alert');
	const { Haptics } = require('haptics');
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { isModuleInstalled } = require('module');
	const { showErrorToast, showToast } = require('toast');
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const { usersUpserted } = require('statemanager/redux/slices/users');
	const { create: createCheckIn } = require('stafftrack/statemanager/redux/slices/check-in');
	const { Geo, GeoStatus } = require('utils/geo');
	const { debounce } = require('utils/function');
	const { createTestIdGenerator } = require('utils/test');
	const { withCurrentDomain } = require('utils/url');
	const { PropTypes } = require('utils/validation');
	const { Entry } = require('stafftrack/entry');
	const { CheckInTypeEnum } = require('stafftrack/check-in-v3/enums');
	const {
		CheckInV3Analytics,
		CheckinSentTypeEnum,
		CheckinSentElementEnum,
		DrawerOpenSectionEnum,
		DrawerOpenElementEnum,
	} = require('stafftrack/check-in-v3/analytics');
	const { CheckInCacheStorage } = require('stafftrack/check-in-v3/cache');
	const { resolveInitialChat } = require('stafftrack/layout/check-in-shared/initial-chat');
	const { DisabledCheckInView } = require('stafftrack/layout/check-in-v3/disabled-view');
	const {
		getDescriptionStorageRemainder,
		isDescriptionStorageLengthExceeded,
	} = require('stafftrack/layout/check-in-v3/description-limit');
	const { CheckInView } = require('stafftrack/layout/check-in-v3/form/src/ui/check-in-view');
	const { LoadingView } = require('stafftrack/layout/check-in-v3/form/src/ui/loading-view');
	const { loadCheckInForm } = require('stafftrack/layout/check-in-v3/form/src/api');
	const { buildUploadedFiles } = require('stafftrack/layout/check-in-v3/uploaded-files');
	const {
		buildSuccessToast,
		SUCCESS_TOAST_EVENT,
		SUCCESS_TOAST_SHOWN_EVENT,
		SUCCESS_TOAST_CONFIRMATION_DELAY,
		SUCCESS_TOAST_CONFIRMATION_GRACE,
	} = require('stafftrack/check-in-v3/success-toast');
	const {
		WORKTIME_COMMANDS,
		computeIsExpiredFromRecord,
		computeIsExpiredFromPull,
		computeIsOpenedFromRecord,
		computeIsOpenedFromPull,
	} = require('stafftrack/layout/check-in-v3/form/src/workday-expired');
	const { Feature } = require('stafftrack/feature');
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { UnsupportedMapView } = require('stafftrack/layout/check-in-v3/unsupported-map-view');
	const {
		GeoUnavailableView,
		GeoUnavailableReason,
	} = require('stafftrack/layout/check-in-v3/geo-unavailable-view');

	const BACKDROP_BASE_HEIGHT = 395;
	const BACKDROP_DISABLED_HEIGHT = 500;
	const TITLE_HEIGHT = 44;
	const PULL_DEBOUNCE_DELAY = 500;
	// long enough for the error toast to be read before the sheet goes away with it
	const LOAD_FAILURE_CLOSE_DELAY = 3600;
	const IOS_KEYBOARD_OFFSET = 350;
	const IS_IOS = Application.getPlatform() === 'ios';

	const ERROR_GEO_ENCRYPTION_UNAVAILABLE = 'STAFFTRACK_CHECK_IN_GEO_ENCRYPTION_UNAVAILABLE';

	const CHAT_SELECTION_STORAGE_KEY = `stafftrack-check-in-v2:last-chat-selection:${env.userId}-${currentDomain}`;

	const getRefusalMessage = (code) => (code === ERROR_GEO_ENCRYPTION_UNAVAILABLE
		? Loc.getMessage(`M_STAFFTRACK_ADD_CHECK_IN_GEO_ENCRYPTION_ERROR_${env.isAdmin ? 'ADMIN' : 'EMPLOYEE'}`)
		: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_ERROR'));

	/**
	 * @extends {LayoutComponent<CheckInFormProps, CheckInFormState>}
	 */
	class CheckInForm extends LayoutComponent
	{
		static getBottomSheetHeight(isDisabled = false, hasTitle = false)
		{
			return isDisabled ? BACKDROP_DISABLED_HEIGHT : (BACKDROP_BASE_HEIGHT + (hasTitle ? TITLE_HEIGHT : 0));
		}

		/**
		 * @param {CheckInFormOpenOptions} [options]
		 * @return {Promise<LayoutWidget|null>}
		 */
		static openInBottomSheet(options)
		{
			return new BottomSheet({
				titleParams: {
					type: 'dialog',
					text: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_TITLE'),
				},
				component: (layoutWidget) => {
					return new this({
						layoutWidget,
						dialogId: options?.dialogId,
						dialogName: options?.dialogName,
						analyticsElement: options?.analyticsElement,
						onCheckInAdded: options?.onCheckInAdded,
						shouldShowSuccessToast: options?.shouldShowSuccessToast,
					});
				},
			})
				.setParentWidget(options?.parentWidget ?? PageManager)
				.enableAdoptHeightByKeyboard()
				.setMediumPositionHeight(BACKDROP_BASE_HEIGHT)
				.enableResizeContent()
				.enableBounce()
				.enableSwipe()
				.disableOnlyMediumPosition()
				.preventBottomSheetDismiss()
				.open()
			;
		}

		/**
		 * @param {CheckInFormProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				isLoading: true,
				isDisabled: true,
				isSubmitting: false,
				isUnavailable: false,
				isPositionUnavailable: false,
				snapshotUrl: null,
				address: null,
				files: [],
				dialogId: null,
				dialogName: null,
			};

			this.latestDescription = '';
			this.latitude = null;
			this.longitude = null;
			this.locationExternalId = null;
			this.locationSourceCode = null;
			this.isTimeManIntegrationEnabled = false;
			this.isWorkDayExpired = false;
			this.isWorkDayOpened = false;
			this.isNotWorkingDay = false;
			this.confirmStartWorkDayResult = null;
			// resolved once, so the opening and the send that follows it carry one and the same source
			this.sourceElement = DrawerOpenElementEnum.getBySource(props.source);

			this.currentBaseHeight = BACKDROP_BASE_HEIGHT;

			this.getTestId = createTestIdGenerator({ context: this });

			this.handlePreventDismiss = () => this.#showConfirmOnFormClosing();
			this.handleKeyboardWillShow = this.#handleKeyboardWillShow.bind(this);
			this.handleKeyboardWillHide = this.#handleKeyboardWillHide.bind(this);
			this.handleKeyboardShown = this.#handleKeyboardShown.bind(this);
		}

		async componentDidMount()
		{
			this.#sendDrawerOpen();
			this.#subscribeEvents();

			if (!Feature.isCheckinMapSupported())
			{
				this.#resizeBackdropHeight(true);
				this.setState({
					isLoading: false,
					isUnavailable: true,
				});

				return;
			}

			this.#checkInToolEnabled = this.#loadIsCheckInToolEnabled();
			await this.#requestPositionAndLoad();
		}

		#checkInToolEnabled = Promise.resolve(true);

		async #requestPositionAndLoad()
		{
			const checkInToolEnabled = this.#checkInToolEnabled;
			const geoResult = await new Geo().requestPosition();

			if (await this.#isPositionUnavailable(geoResult))
			{
				this.#resizeBackdropHeight(true);
				this.setState({
					isLoading: false,
					isPositionUnavailable: true,
				});

				return;
			}

			if (geoResult.status !== GeoStatus.SUCCESS)
			{
				void checkInToolEnabled.then((isEnabled) => this.#notifyIfCheckInToolDisabled(isEnabled));
				console.error(
					`CheckInForm: the sheet is closed because the position is not available, geo status "${geoResult.status}"`,
				);
				this.#layoutWidget.close();

				return;
			}

			const isCheckInToolEnabled = await checkInToolEnabled;
			this.#notifyIfCheckInToolDisabled(isCheckInToolEnabled);

			const initialState = await this.#getInitialState(geoResult, isCheckInToolEnabled);
			if (initialState)
			{
				this.#resizeBackdropHeight(initialState.isDisabled);
				this.setState(initialState);
			}
		}

		/**
		 * @param {{ status: string }} geoResult
		 * @returns {Promise<boolean>}
		 */
		async #isPositionUnavailable({ status })
		{
			return status === GeoStatus.UNAVAILABLE && !(await Geo.readLocationServiceDisabled());
		}

		#onPositionRetry = () => {
			this.setState({
				isLoading: true,
				isPositionUnavailable: false,
			});
			void this.#requestPositionAndLoad();
		};

		componentWillUnmount()
		{
			this.#unsubscribeEvents();
		}

		// The sheet is open by the time it mounts, whatever the position and the check-in flag answer
		// afterwards. The entries that predate the sources report their own opening, so an opening
		// without a source is left to them and stays counted exactly once.
		#sendDrawerOpen()
		{
			if (this.sourceElement)
			{
				CheckInV3Analytics.sendDrawerOpen(DrawerOpenSectionEnum.CHAT, this.sourceElement);
			}
		}

		#notifyIfCheckInToolDisabled(isCheckInToolEnabled)
		{
			if (isCheckInToolEnabled !== true)
			{
				BX.postComponentEvent('check-in-settings:disabled');
			}
		}

		// An unanswered request is not a disabled check-in: the disabled view states the tool is off and
		// offers to turn it on, which takes the same server this request never reached. The form data
		// loaded right after goes to the same server, and its refusal is already reported as one.
		#loadIsCheckInToolEnabled()
		{
			return new Promise((resolve) => {
				void new RunActionExecutor('stafftrack.Feature.isCheckInEnabled')
					.setHandler((response) => {
						const hasVerdict = response?.status === 'success';

						resolve(hasVerdict ? response.data === true : true);
					})
					.call()
					// a network failure rejects the call without ever reaching the handler
					.catch(() => resolve(true))
				;
			});
		}

		#subscribeEvents()
		{
			this.#layoutWidget.on('preventDismiss', this.handlePreventDismiss);
			BX.addCustomEvent('onPullEvent-timeman', this.#handlePullEvent);

			if (IS_IOS)
			{
				Keyboard.on(Keyboard.Event.WillShow, this.handleKeyboardWillShow);
				Keyboard.on(Keyboard.Event.WillHide, this.handleKeyboardWillHide);
				Keyboard.on(Keyboard.Event.Shown, this.handleKeyboardShown);
			}
		}

		#unsubscribeEvents()
		{
			this.#layoutWidget.off('preventDismiss', this.handlePreventDismiss);
			BX.removeCustomEvent('onPullEvent-timeman', this.#handlePullEvent);

			if (IS_IOS)
			{
				Keyboard.off(Keyboard.Event.WillShow, this.handleKeyboardWillShow);
				Keyboard.off(Keyboard.Event.WillHide, this.handleKeyboardWillHide);
				Keyboard.off(Keyboard.Event.Shown, this.handleKeyboardShown);
			}
		}

		#handleKeyboardWillShow()
		{
			const screenLimit = device.screen.height - 80;
			const target = Math.min(this.currentBaseHeight + IOS_KEYBOARD_OFFSET, screenLimit);

			this.#layoutWidget.setBottomSheetParams({
				mediumPositionHeight: target,
				adoptHeightByKeyboard: false,
			});
			this.#layoutWidget.setBottomSheetHeight(target);
		}

		// Shown and not WillShow: the scroll room appears only after the keyboard has squeezed
		// the content, an earlier scrollToEnd has nowhere to go and does nothing.
		#handleKeyboardShown()
		{
			// On a small screen the keyboard leaves the bottom of the sheet behind itself:
			// the scroll brings the chips and the input back into sight.
			this.#scrollViewRef?.scrollToEnd?.({ animated: true });
		}

		#handleKeyboardWillHide()
		{
			this.#layoutWidget.setBottomSheetParams({
				mediumPositionHeight: this.currentBaseHeight,
				adoptHeightByKeyboard: true,
			});
			this.#layoutWidget.setBottomSheetHeight(this.currentBaseHeight);
		}

		#handlePullEvent = debounce((command, params) => {
			if (!WORKTIME_COMMANDS.has(command))
			{
				return;
			}

			const isExpired = computeIsExpiredFromPull(params);
			const isOpened = computeIsOpenedFromPull(params);
			if (isExpired !== this.isWorkDayExpired || isOpened !== this.isWorkDayOpened)
			{
				this.isWorkDayExpired = isExpired;
				this.isWorkDayOpened = isOpened;
				this.setState({});
			}
		}, PULL_DEBOUNCE_DELAY);

		async #getInitialState({ latitude, longitude }, isCheckInToolEnabled)
		{
			const result = await this.#getCheckInFormData(latitude, longitude);
			if (!result)
			{
				return null;
			}

			const {
				address,
				snapshot,
				workDaySettings,
				users,
				dialogName,
				dialogId,
			} = result;

			this.latitude = latitude;
			this.longitude = longitude;
			this.locationExternalId = address?.locationExternalId;
			this.locationSourceCode = address?.locationSourceCode;
			this.isTimeManIntegrationEnabled = workDaySettings?.isTimeManIntegrationEnabled;
			this.isWorkDayExpired = computeIsExpiredFromRecord(workDaySettings?.record);
			this.isWorkDayOpened = computeIsOpenedFromRecord(workDaySettings?.record);
			this.isNotWorkingDay = workDaySettings?.isNotWorkingDay ?? false;

			if (Type.isArrayFilled(users))
			{
				dispatch(usersUpserted(users));
			}

			const initialChat = this.#getInitialChat(dialogId, dialogName);

			return {
				isLoading: false,
				isDisabled: isCheckInToolEnabled !== true,
				snapshotUrl: snapshot?.imageUrl,
				address: address?.address,
				dialogId: initialChat.dialogId,
				dialogName: initialChat.dialogName,
			};
		}

		#getInitialChat(serverDialogId, serverDialogName)
		{
			return resolveInitialChat({
				passedChat: { dialogId: this.props.dialogId, dialogName: this.props.dialogName },
				chatExpected: this.props.chatExpected,
				persistedChat: Application.storage.getObject(CHAT_SELECTION_STORAGE_KEY, null),
				serverChat: { dialogId: serverDialogId, dialogName: serverDialogName },
			});
		}

		async #getCheckInFormData(latitude, longitude)
		{
			const cache = new CheckInCacheStorage();
			const cachedGeo = cache.findByRadius(latitude, longitude);

			if (cachedGeo)
			{
				const data = await loadCheckInForm();
				if (!data)
				{
					this.#reportFormLoadFailure();

					return null;
				}

				return {
					...data,
					latitude,
					longitude,
					address: cachedGeo.address,
					snapshot: cachedGeo.snapshot,
				};
			}

			const data = await loadCheckInForm(latitude, longitude);
			if (!data)
			{
				this.#reportFormLoadFailure();

				return null;
			}

			cache.add({
				latitude,
				longitude,
				address: data.address,
				snapshot: data.snapshot,
			});

			return {
				...data,
				latitude,
				longitude,
			};
		}

		// Both branches of the load end here: a cached address spares the screen the geocoding, not the
		// form data, so a refusal of the server leaves it with nothing to show either way.
		#reportFormLoadFailure()
		{
			showErrorToast({
				message: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_ERROR'),
				layout: this.#layoutWidget,
			});

			setTimeout(() => {
				this.#layoutWidget.close();
			}, LOAD_FAILURE_CLOSE_DELAY);
		}

		#resizeBackdropHeight(isDisabled)
		{
			const height = CheckInForm.getBottomSheetHeight(isDisabled, Type.isStringFilled(this.props.title));

			this.currentBaseHeight = height;

			this.#layoutWidget.setBottomSheetParams({ mediumPositionHeight: height });
			this.#layoutWidget.setBottomSheetHeight(height);
		}

		#showConfirmOnFormClosing()
		{
			const { files } = this.state;
			const description = this.latestDescription;

			const hasDescription = Boolean(description && String(description).trim().length > 0);
			const hasFiles = Type.isArrayFilled(files);
			const hasAnyUserInfo = hasDescription || hasFiles;

			if (!hasAnyUserInfo)
			{
				this.#layoutWidget.close();

				return;
			}

			Haptics.impactLight();

			confirmClosing({
				hasSaveAndClose: false,
				title: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_CANCEL_TITLE'),
				onClose: () => this.#layoutWidget.close(),
			});
		}

		fadeOut()
		{
			return new Promise((resolve) => {
				this.viewRef?.animate({ opacity: 0, duration: 300 });
				setTimeout(() => resolve(), 300);
			});
		}

		fadeIn()
		{
			return new Promise((resolve) => {
				this.viewRef?.animate({ opacity: 1, duration: 300 });
				setTimeout(() => resolve(), 300);
			});
		}

		#onViewRef = (ref) => {
			this.viewRef = ref;
		};

		#scrollViewRef = null;

		#bindScrollViewRef = (ref) => {
			this.#scrollViewRef = ref;
		};

		render()
		{
			const { isLoading, isDisabled, isUnavailable, isPositionUnavailable } = this.state;

			if (isLoading)
			{
				return LoadingView({
					testId: this.getTestId,
					style: this.props.loadingViewStyle,
					title: this.props.title,
					onRef: this.#onViewRef,
					scrollViewRef: this.#bindScrollViewRef,
				});
			}

			if (isUnavailable)
			{
				return new UnsupportedMapView({ fromBackdrop: true });
			}

			if (isPositionUnavailable)
			{
				return new GeoUnavailableView({
					reason: GeoUnavailableReason.POSITION_UNAVAILABLE,
					onRetry: this.#onPositionRetry,
				});
			}

			if (isDisabled)
			{
				return new DisabledCheckInView({ onCheckInEnabled: this.#onCheckInEnabled });
			}

			const { snapshotUrl, address, files, dialogName, isSubmitting } = this.state;

			return CheckInView({
				snapshotUrl,
				address,
				files,
				dialogName,
				isSubmitting,
				title: this.props.title,
				testId: this.getTestId,
				hasInputError: this.#hasInputError,
				hasUploadingFiles: this.#hasUploadingFiles(),
				remainderCharacters: this.#remainderCharacters,
				onChangeDescription: this.#onChangeDescription,
				canUploadFiles: this.#canUploadFiles,
				onChangeFiles: this.#onChangeFiles,
				onAddFile: this.#onAddFile,
				fileFieldRef: this.#setFileFieldRef,
				parentWidget: this.#layoutWidget,
				onOpenChat: this.#openChatSelector,
				onClearChat: this.#clearChat,
				onSendCheckIn: this.#sendCheckIn,
				onRef: this.#onViewRef,
				scrollViewRef: this.#bindScrollViewRef,
			});
		}

		#onCheckInEnabled = () => {
			this.#resizeBackdropHeight(false);
			this.setState({ isDisabled: false });
		};

		get #hasInputError()
		{
			return isDescriptionStorageLengthExceeded(this.latestDescription);
		}

		get #remainderCharacters()
		{
			return getDescriptionStorageRemainder(this.latestDescription);
		}

		#hasSentMessageAddAnalytics = false;

		#refreshDescription = debounce(() => this.setState({}), 300);

		#onChangeDescription = (description) => {
			this.latestDescription = description;

			if (!this.#hasSentMessageAddAnalytics && description.trim().length > 0)
			{
				CheckInV3Analytics.sendMessageAdd();
				this.#hasSentMessageAddAnalytics = true;
			}

			this.#refreshDescription();
		};

		get #canUploadFiles()
		{
			return isModuleInstalled('disk');
		}

		#setFileFieldRef = (ref) => {
			this.fileFieldRef = ref;
		};

		#hasUploadingFiles()
		{
			return this.fileFieldRef?.hasUploadingFiles(true) ?? false;
		}

		#onChangeFiles = (files) => {
			if (!Array.isArray(files))
			{
				return;
			}

			const validFiles = files.filter((file) => !file.hasError);

			if (validFiles.length !== files.length && this.fileFieldRef)
			{
				this.fileFieldRef.queuedValue = null;
				this.fileFieldRef.preparedValue = validFiles;
			}

			this.setState({ files: validFiles });
		};

		#onAddFile = (preparedFiles) => {
			preparedFiles.forEach(() => CheckInV3Analytics.sendFileAdd());
		};

		#prepareFilesForSubmit()
		{
			const { files } = this.state;

			const uploadedFiles = buildUploadedFiles(files);

			const fileIds = files
				.filter((file) => file.isDiskFile && file.id)
				.map((file) => file.id);

			return { uploadedFiles, fileIds };
		}

		#openChatSelector = async () => {
			const { status, items } = await this.#selectChat();

			if (status === 'selected' && items.length > 0)
			{
				const [{ dialogId, title: dialogName }] = items;

				CheckInV3Analytics.sendChatAdd();
				this.setState({ dialogId, dialogName });
				this.#updateSelectedChatInCache(dialogId, dialogName);
			}
			else if (status === 'unselected')
			{
				this.#clearChat();
			}
		};

		#selectChat = async () => {
			const { EntitySelectorFactory } = await requireLazy('selector/widget/factory') ?? {};
			if (!EntitySelectorFactory)
			{
				return { status: 'cancelled', items: [] };
			}

			const { dialogId } = this.state;

			return new Promise((resolve) => {
				const cancel = () => resolve({ status: 'cancelled', items: [] });

				try
				{
					const selector = EntitySelectorFactory.createByType(EntitySelectorFactory.Type.CHAT, {
						tabs: ['tasks', 'channels'],
						allowMultipleSelection: false,
						closeOnSelect: true,
						selectedDialogIds: dialogId ? [dialogId] : [],
						unselectOnRepeatTap: true,
						context: 'mobile-stafftrack-check-in-chat',
						events: {
							onResult: resolve,
						},
					});

					if (!selector)
					{
						cancel();

						return;
					}

					Promise.resolve(selector.show({}, this.#layoutWidget)).catch(cancel);
				}
				catch (error)
				{
					console.error(error);
					cancel();
				}
			});
		};

		#clearChat = () => {
			this.setState({
				dialogId: null,
				dialogName: null,
			});
			this.#updateSelectedChatInCache(null, null);
		};

		#updateSelectedChatInCache(dialogId, dialogName)
		{
			Application.storage.setObject(CHAT_SELECTION_STORAGE_KEY, { dialogId, dialogName });
		}

		#sendCheckIn = async () => {
			if (this.#hasUploadingFiles() || this.#hasInputError)
			{
				return;
			}

			if (this.#shouldShowStartWorkDayConfirm())
			{
				this.#showConfirmStartWorkDay();

				return;
			}

			if (this.isTimeManIntegrationEnabled && this.isWorkDayExpired)
			{
				this.#showConfirmExpiredWorkDay();

				return;
			}

			if (!this.latitude || !this.longitude)
			{
				this.#layoutWidget.close(() => {
					showToast({ message: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_ERROR') });
				});

				return;
			}

			this.setState({ isSubmitting: true });

			const { snapshotUrl, address, dialogId, files } = this.state;
			const description = this.latestDescription;
			const { uploadedFiles, fileIds } = this.#prepareFilesForSubmit();

			const result = await dispatch(createCheckIn({
				entityType: CheckInTypeEnum.MANUAL.getValue(),
				latitude: this.latitude,
				longitude: this.longitude,
				address,
				description,
				files,
				uploadedFiles,
				fileIds,
				dialogIds: [dialogId],
				snapshotUrl: withCurrentDomain(snapshotUrl),
				locationExternalId: this.locationExternalId,
				locationSourceCode: this.locationSourceCode,
				skipWorkDayStart: this.confirmStartWorkDayResult === true,
			}));

			if (result.meta.requestStatus === 'rejected')
			{
				showErrorToast(
					{ message: getRefusalMessage(result.payload?.code) },
					this.#layoutWidget,
				);
				this.setState({ isSubmitting: false });

				return;
			}

			CheckInV3Analytics.sendCheckInSent(CheckinSentTypeEnum.MANUAL, {
				hasMessage: description.trim().length > 0,
				hasChat: Boolean(dialogId),
				hasFile: Type.isArrayFilled(files),
				element: this.#resolveAnalyticsElement(),
			});

			BX.postComponentEvent('stafftrack_add_check-in', []);

			if (this.props.onCheckInSent)
			{
				this.props.onCheckInSent();

				return;
			}

			const finalCoords = { latitude: this.latitude, longitude: this.longitude };
			const { shouldShowSuccessToast = true } = this.props;
			const checkIn = result.payload?.checkIn;
			this.#layoutWidget.close(() => {
				if (shouldShowSuccessToast)
				{
					this.#showSuccessToast(dialogId, checkIn);
				}
				this.props.onCheckInAdded?.(finalCoords);
			});
		};

		#showSuccessToast(dialogId, checkIn)
		{
			const toast = buildSuccessToast(dialogId, checkIn);
			const { successToastToken } = this.props;

			if (successToastToken)
			{
				CheckInForm.#handSuccessToastToOpener(toast, successToastToken);

				return;
			}

			Entry.showCheckInSuccessToast(toast);
		}

		static #handSuccessToastToOpener(toast, token)
		{
			let isSettled = false;
			let unconfirmedTimeoutId = null;

			const onShownByOpener = (confirmation) => {
				if (isSettled || confirmation?.token !== token)
				{
					return;
				}

				isSettled = true;
				clearTimeout(unconfirmedTimeoutId);
				BX.removeCustomEvent(SUCCESS_TOAST_SHOWN_EVENT, onShownByOpener);
			};

			BX.addCustomEvent(SUCCESS_TOAST_SHOWN_EVENT, onShownByOpener);

			unconfirmedTimeoutId = setTimeout(() => {
				if (isSettled)
				{
					return;
				}

				isSettled = true;
				BX.removeCustomEvent(SUCCESS_TOAST_SHOWN_EVENT, onShownByOpener);
				Entry.showCheckInSuccessToast({ ...toast, button: null, action: null, params: null });
			}, SUCCESS_TOAST_CONFIRMATION_DELAY + SUCCESS_TOAST_CONFIRMATION_GRACE);

			BX.postComponentEvent(SUCCESS_TOAST_EVENT, [{ ...toast, token, requestedAt: Date.now() }]);
		}

		// The source of the opening travels between the modules as the plain analytics value, so the sheet
		// is the one that reads it back into the vocabulary. A sheet opened by a source of SRC-01 names the
		// chat itself: both paths of the attach menu are entries of the chat, and the vocabulary of the send
		// knows every one of them by that single value - the paths are told apart by the opening event.
		#resolveAnalyticsElement()
		{
			if (this.sourceElement)
			{
				return CheckinSentElementEnum.CHAT;
			}

			return CheckinSentElementEnum.fromValue(this.props.analyticsElement);
		}

		#showConfirmExpiredWorkDay()
		{
			Haptics.notifyWarning();

			confirmDefaultAction({
				title: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_EXPIRED_WORKDAY_CONFIRM_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_EXPIRED_WORKDAY_CONFIRM_DESCRIPTION'),
				actionButtonText: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_EXPIRED_WORKDAY_CONFIRM_ACTION'),
				onAction: () => Entry.openTimemanPage(),
			});
		}

		#shouldShowStartWorkDayConfirm()
		{
			return this.isTimeManIntegrationEnabled
				&& this.isNotWorkingDay
				&& !this.isWorkDayOpened
				&& this.confirmStartWorkDayResult === null
			;
		}

		#showConfirmStartWorkDay()
		{
			Haptics.notifyWarning();

			confirmDefaultAction({
				title: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_START_WORKDAY_CONFIRM_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_START_WORKDAY_CONFIRM_DESCRIPTION'),
				actionButtonText: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_START_WORKDAY_CONFIRM_ACTION'),
				cancelButtonText: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_START_WORKDAY_CONFIRM_CANCEL'),
				onAction: () => {
					this.confirmStartWorkDayResult = false;
					void this.#sendCheckIn();
				},
				onCancel: () => {
					this.confirmStartWorkDayResult = true;
					void this.#sendCheckIn();
				},
			});
		}

		get #layoutWidget()
		{
			return this.props.layoutWidget;
		}
	}

	CheckInForm.defaultProps = {
		dialogId: null,
		dialogName: null,
		source: null,
		chatExpected: false,
		analyticsElement: null,
		loadingViewStyle: {},
		title: null,
		onCheckInSent: null,
		successToastToken: null,
		onCheckInAdded: null,
		shouldShowSuccessToast: true,
	};

	CheckInForm.propTypes = {
		layoutWidget: PropTypes.object.isRequired,
		dialogId: PropTypes.string,
		dialogName: PropTypes.string,
		source: PropTypes.string,
		chatExpected: PropTypes.bool,
		analyticsElement: PropTypes.string,
		loadingViewStyle: PropTypes.object,
		title: PropTypes.string,
		onCheckInSent: PropTypes.func,
		successToastToken: PropTypes.string,
		onCheckInAdded: PropTypes.func,
		shouldShowSuccessToast: PropTypes.bool,
	};

	module.exports = { CheckInForm };
});
