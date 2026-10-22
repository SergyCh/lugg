/**
 * @module stafftrack/layout/check-in-v2/box
 */
jn.define('stafftrack/layout/check-in-v2/box', (require, exports, module) => {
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
	const { Geo, GeoStatus } = require('utils/geo');
	const { debounce } = require('utils/function');
	const { createTestIdGenerator } = require('utils/test');
	const { withCurrentDomain } = require('utils/url');
	const { PropTypes } = require('utils/validation');
	const { Entry } = require('stafftrack/entry');
	const { CheckInTypeEnum } = require('stafftrack/check-in-v2/enums');
	const { CheckInCacheStorage } = require('stafftrack/check-in-v2/cache');
	const { DisabledCheckInView } = require('stafftrack/layout/check-in-v2/disabled-view');
	const { BaseCheckInBox } = require('stafftrack/layout/check-in-v2/box/src/base-view');
	const { LoadingCheckInBox } = require('stafftrack/layout/check-in-v2/box/src/loading-view');
	const { loadCheckInForm, addCheckIn } = require('stafftrack/layout/check-in-v2/box/src/api');
	const {
		WORKTIME_COMMANDS,
		computeIsExpiredFromRecord,
		computeIsExpiredFromPull,
	} = require('stafftrack/layout/check-in-v2/box/src/workday-expired');
	const { selectIsCheckInToolEnabled } = require('stafftrack/statemanager/redux/slices/settings/selector');
	const { loadCheckInToolAvailability } = require('stafftrack/statemanager/redux/slices/settings/tools');
	const { Feature } = require('stafftrack/feature');
	const { UnsupportedMapView } = require('stafftrack/layout/check-in-v2/unsupported-map-view');

	const BACKDROP_BASE_HEIGHT = 395;
	const BACKDROP_DISABLED_HEIGHT = 500;
	const MAX_DESCRIPTION_LENGTH = 255;
	const PULL_DEBOUNCE_DELAY = 500;
	const IOS_KEYBOARD_OFFSET = 350;
	const IS_IOS = Application.getPlatform() === 'ios';

	class CheckInBox extends LayoutComponent
	{
		/**
		 * @param options
		 * @param {PageManager} [options.parentWidget=PageManager]
		 * @param {Number} [options.dialogId]
		 * @param {String} [options.dialogName]
		 */
		static open(options)
		{
			void new BottomSheet({
				titleParams: {
					type: 'dialog',
					text: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_TITLE'),
				},
				component: (layoutWidget) => {
					return new this({
						layoutWidget,
						dialogId: options?.dialogId,
						dialogName: options?.dialogName,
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

		constructor(props)
		{
			super(props);

			this.unsubscribeStore = null;

			this.state = {
				isLoading: true,
				isDisabled: true,
				isSubmitting: false,
				isUnavailable: false,
				snapshotUrl: null,
				address: null,
				description: '',
				files: [],
				dialogId: null,
				dialogName: null,
			};

			this.latitude = null;
			this.longitude = null;
			this.locationExternalId = null;
			this.locationSourceCode = null;
			this.isTimeManIntegrationEnabled = false;

			this.currentBaseHeight = BACKDROP_BASE_HEIGHT;

			this.getTestId = createTestIdGenerator({ context: this });

			this.handlePreventDismiss = () => this.#showConfirmOnFormClosing();
			this.handleKeyboardWillShow = this.#handleKeyboardWillShow.bind(this);
			this.handleKeyboardWillHide = this.#handleKeyboardWillHide.bind(this);
		}

		async componentDidMount()
		{
			this.#subscribeEvents();
			this.#subscribeStore();

			if (!Feature.isCheckinMapSupported())
			{
				this.#resizeBackdropHeight(true);
				this.setState({
					isLoading: false,
					isUnavailable: true,
				});

				return;
			}

			const [geoResult] = await Promise.all([
				new Geo().requestPosition(),
				loadCheckInToolAvailability(true),
			]);

			if (geoResult.status !== GeoStatus.SUCCESS)
			{
				this.#layoutWidget.close();

				return;
			}

			const initialState = await this.#getInitialState(geoResult);
			if (initialState)
			{
				this.#resizeBackdropHeight(initialState.isDisabled);
				this.setState(initialState);
			}
		}

		componentWillUnmount()
		{
			this.#unsubscribeEvents();
			this.unsubscribeStore?.();
		}

		#subscribeEvents()
		{
			this.#layoutWidget.on('preventDismiss', this.handlePreventDismiss);
			BX.addCustomEvent('onPullEvent-timeman', this.#handlePullEvent);

			if (IS_IOS)
			{
				Keyboard.on(Keyboard.Event.WillShow, this.handleKeyboardWillShow);
				Keyboard.on(Keyboard.Event.WillHide, this.handleKeyboardWillHide);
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
			if (isExpired !== this.isWorkDayExpired)
			{
				this.isWorkDayExpired = isExpired;
				this.setState({});
			}
		}, PULL_DEBOUNCE_DELAY);

		#subscribeStore()
		{
			this.isCheckInToolEnabled = selectIsCheckInToolEnabled(store.getState());

			this.unsubscribeStore = store.subscribe(() => {
				const isCheckInToolEnabled = selectIsCheckInToolEnabled(store.getState());

				if (isCheckInToolEnabled !== this.isCheckInToolEnabled)
				{
					this.isCheckInToolEnabled = isCheckInToolEnabled;
					const isDisabled = isCheckInToolEnabled !== true;
					this.#resizeBackdropHeight(isDisabled);
					this.setState({ isDisabled });

					BX.postComponentEvent(`check-in-settings:${isDisabled ? 'disabled' : 'enabled'}`);
				}
			});
		}

		async #getInitialState({ latitude, longitude })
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

			if (Type.isArrayFilled(users))
			{
				dispatch(usersUpserted(users));
			}

			const isCheckInToolEnabled = selectIsCheckInToolEnabled(store.getState());

			return {
				isLoading: false,
				isDisabled: isCheckInToolEnabled !== true,
				snapshotUrl: snapshot?.imageUrl,
				address: address?.address,
				dialogId: this.props.dialogId ?? dialogId,
				dialogName: this.props.dialogName ?? dialogName,
			};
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
				showErrorToast({
					message: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_ERROR'),
					layout: this.#layoutWidget,
				});

				setTimeout(() => {
					this.#layoutWidget.close();
				}, 3600);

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

		#resizeBackdropHeight(isDisabled)
		{
			const height = isDisabled ? BACKDROP_DISABLED_HEIGHT : BACKDROP_BASE_HEIGHT;

			this.currentBaseHeight = height;
			this.#layoutWidget.setBottomSheetParams({ mediumPositionHeight: height });
			this.#layoutWidget.setBottomSheetHeight(height);
		}

		#showConfirmOnFormClosing()
		{
			const { description, files } = this.state;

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

		render()
		{
			const { isLoading, isDisabled, isUnavailable } = this.state;

			if (isLoading)
			{
				return LoadingCheckInBox({ testId: this.getTestId });
			}

			if (isUnavailable)
			{
				return new UnsupportedMapView({ fromBackdrop: true });
			}

			if (isDisabled)
			{
				return new DisabledCheckInView({ onCheckInEnabled: this.#onCheckInEnabled });
			}

			const { snapshotUrl, address, files, dialogName, isSubmitting } = this.state;

			return BaseCheckInBox({
				snapshotUrl,
				address,
				files,
				dialogName,
				isSubmitting,
				testId: this.getTestId,
				hasInputError: this.#hasInputError,
				hasUploadingFiles: this.#hasUploadingFiles(),
				remainderCharacters: this.#remainderCharacters,
				onChangeDescription: this.#onChangeDescription,
				canUploadFiles: this.#canUploadFiles,
				onChangeFiles: this.#onChangeFiles,
				fileFieldRef: this.#setFileFieldRef,
				parentWidget: this.#layoutWidget,
				onOpenChat: this.#openChatSelector,
				onClearChat: this.#clearChat,
				onSendCheckIn: this.#sendCheckIn,
			});
		}

		#onCheckInEnabled = () => {
			this.#resizeBackdropHeight(false);
			this.setState({ isDisabled: false });
		};

		get #hasInputError()
		{
			return this.state.description.length >= MAX_DESCRIPTION_LENGTH;
		}

		get #remainderCharacters()
		{
			return MAX_DESCRIPTION_LENGTH - this.state.description.length;
		}

		#onChangeDescription = debounce((description) => this.setState({ description }), 300);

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

		#prepareFilesForSubmit()
		{
			const { files } = this.state;

			const uploadedFiles = files
				.filter((file) => file.token)
				.map((file) => file.token);

			const fileIds = files
				.filter((file) => file.isDiskFile && file.id)
				.map((file) => file.id);

			return { uploadedFiles, fileIds };
		}

		#openChatSelector = async () => {
			const { dialogId = null, dialogName = null } = await this.#selectChat();

			if (dialogId && dialogName)
			{
				this.setState({ dialogId, dialogName });
			}
		};

		#selectChat = async () => {
			const { DialogSelector } = await requireLazy('im:messenger/api/dialog-selector');
			if (!DialogSelector)
			{
				return {};
			}

			const result = await new DialogSelector().show({
				title: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_CHAT_SELECTOR_TITLE'),
				layout: this.#layoutWidget,
			});

			return {
				dialogId: result?.dialogId,
				dialogName: result?.name,
			};
		};

		#clearChat = () => {
			this.setState({
				dialogId: null,
				dialogName: null,
			});
		};

		#sendCheckIn = async () => {
			if (this.#hasUploadingFiles())
			{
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

			const { description, snapshotUrl, address, dialogId } = this.state;
			const { uploadedFiles, fileIds } = this.#prepareFilesForSubmit();

			const response = await addCheckIn({
				uploadedFiles,
				fileIds,
				description,
				address,
				entityType: CheckInTypeEnum.MANUAL.getValue(),
				latitude: this.latitude,
				longitude: this.longitude,
				dialogIds: [dialogId],
				snapshotUrl: withCurrentDomain(snapshotUrl),
				locationExternalId: this.locationExternalId,
				locationSourceCode: this.locationSourceCode,
			});
			if (!response)
			{
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_ERROR') },
					this.#layoutWidget,
				);
				this.setState({ isSubmitting: false });

				return;
			}

			BX.postComponentEvent('stafftrack_add_check-in', []);

			this.#layoutWidget.close(() => {
				showToast({ message: Loc.getMessage('M_STAFFTRACK_ADD_CHECK_IN_SUCCESS_TOAST') });
			});
		};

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

		get #layoutWidget()
		{
			return this.props.layoutWidget;
		}
	}

	CheckInBox.defaultProps = {
		dialogId: null,
		dialogName: null,
	};

	CheckInBox.propTypes = {
		layoutWidget: PropTypes.object.isRequired,
		dialogId: PropTypes.string,
		dialogName: PropTypes.string,
	};

	module.exports = { CheckInBox };
});
