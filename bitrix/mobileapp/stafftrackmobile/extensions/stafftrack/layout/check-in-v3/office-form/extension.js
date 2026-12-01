/**
 * @module stafftrack/layout/check-in-v3/office-form
 */
jn.define('stafftrack/layout/check-in-v3/office-form', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Alert, confirmDefaultAction, confirmDestructiveAction } = require('alert');
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { showErrorToast, showToast } = require('toast');
	const { debounce } = require('utils/function');
	const { isEmpty } = require('utils/object');
	const { createTestIdGenerator } = require('utils/test');
	const { Uuid } = require('utils/uuid');
	const { PerfPoint } = require('debug/prism');
	const { AddressEditorModes } = require('layout/ui/address-editor-opener');
	const { AddressValueConverter } = require('layout/ui/fields/address');
	const {
		addOffice,
		previewEmployees,
		updateOffice,
		AddOfficeOutcomeKind,
		PreviewOutcomeKind,
		UpdateOfficeOutcomeKind,
	} = require('stafftrack/layout/check-in-v3/office-form/src/api');
	const {
		keepAddressEditedAfterMerge,
		nextAddressEdited,
	} = require('stafftrack/layout/check-in-v3/office-form/src/address-edited');
	const { mergeOnConflict } = require('stafftrack/layout/check-in-v3/office-form/src/conflict-merge');
	const { OfficeFormDraft } = require('stafftrack/layout/check-in-v3/office-form/src/draft');
	const {
		hasStaffChanges,
		hasUnsavedChanges,
		officeToFormValues,
		restoreEditDraft,
		restoreEditStaff,
	} = require('stafftrack/layout/check-in-v3/office-form/src/edit-values');
	const { MoversSheet, MoversSheetMode } = require('stafftrack/layout/check-in-v3/office-form/src/movers-sheet');
	const {
		buildOfficeDto,
		buildPhotoTokens,
		buildRemovedPhotoIds,
		buildStaffChangePayload,
		buildStaffPayload,
	} = require('stafftrack/layout/check-in-v3/office-form/src/payload');
	const { OfficeFormView } = require('stafftrack/layout/check-in-v3/office-form/src/office-form-view');
	const { OFFICE_RADIUS_VALUES } = require('stafftrack/layout/check-in-v3/office-form/src/radius-field');
	const {
		SELECTION_LIMIT,
		adoptPreview,
		deriveEditStaff,
		deriveStaff,
		reconcileEcho,
		releaseReselected,
		toEntities,
		toSelection,
	} = require('stafftrack/layout/check-in-v3/office-form/src/staff');
	const { openStaffSelector } = require('stafftrack/layout/check-in-v3/office-form/src/staff-selector');
	const { StaffSheet } = require('stafftrack/layout/check-in-v3/office-form/src/staff-sheet');
	const {
		getAddressError,
		getChosenWorkTimeError,
		getFilesBlock,
		getTitleError,
		hasCoords,
		isNextDayEnd,
		normalizeAddressCoords,
		validateForm,
		OfficeFormErrorCode,
		OfficeFormFilesBlock,
	} = require('stafftrack/layout/check-in-v3/office-form/src/validation');

	const OfficeFormMode = Object.freeze({
		create: 'create',
		edit: 'edit',
	});

	const TITLE_MESSAGE_ID = {
		[OfficeFormMode.create]: 'M_STAFFTRACK_OFFICE_FORM_CREATE_TITLE',
		[OfficeFormMode.edit]: 'M_STAFFTRACK_OFFICE_FORM_EDIT_TITLE',
	};

	const EXIT_MESSAGE_ID = {
		[OfficeFormMode.create]: {
			title: 'M_STAFFTRACK_OFFICE_FORM_EXIT_TITLE',
			description: 'M_STAFFTRACK_OFFICE_FORM_EXIT_DESCRIPTION',
			cancel: 'M_STAFFTRACK_OFFICE_FORM_EXIT_CANCEL',
		},
		[OfficeFormMode.edit]: {
			title: 'M_STAFFTRACK_OFFICE_FORM_EDIT_EXIT_TITLE',
			description: 'M_STAFFTRACK_OFFICE_FORM_EDIT_EXIT_DESCRIPTION',
			cancel: 'M_STAFFTRACK_OFFICE_FORM_EDIT_EXIT_CANCEL',
		},
	};

	// the office as the card reads it anew
	const ReloadOutcomeKind = {
		loaded: 'loaded',
		notFound: 'notFound',
	};

	const CONFLICT_FIELD_MESSAGE_ID = {
		title: 'M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELD_TITLE',
		address: 'M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELD_ADDRESS',
		description: 'M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELD_DESCRIPTION',
		geoRadius: 'M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELD_RADIUS',
		workTime: 'M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELD_WORK_TIME',
	};

	const CONFLICT_FIELDS_SEPARATOR = ', ';

	const FALLBACK_SHEET_HEIGHT = 540;
	const SHEET_HEIGHT_RATIO = 0.85;

	// 50 m, the second of the offered radii; the set itself belongs to the field
	const DEFAULT_RADIUS_POSITION = 1;
	const DEFAULT_OFFICE_RADIUS = OFFICE_RADIUS_VALUES[DEFAULT_RADIUS_POSITION];

	const EMPTY_INPUT = {
		title: '',
		address: null,
		addressEdited: false,
		geoRadius: DEFAULT_OFFICE_RADIUS,
		workTimeFrom: null,
		workTimeTo: null,
		description: '',
		files: [],
		staffSelection: [],
		excludedUserIds: [],
		removedUserIds: [],
	};

	// The parts of the state the staff screen shows: it is drawn again once one of them is applied.
	const STAFF_STATE_KEYS = [
		'staffSelection',
		'excludedUserIds',
		'removedUserIds',
		'staffPreview',
		'staffStatus',
		'staffFailure',
	];

	const StaffStatus = {
		ready: 'ready',
		loading: 'loading',
		error: 'error',
	};

	// Found by the form itself: a selection longer than the server takes is not sent at all.
	const SELECTION_TOO_LONG = 'selectionTooLong';

	// The limit of the staff named when the server refuses a staff without stating it.
	const FALLBACK_STAFF_LIMIT = 1000;

	// The ceiling of the expanded selection of an edit, named when the refusal does not state it.
	const FALLBACK_SELECTION_CEILING = 5000;

	const STAFF_TITLES_SEPARATOR = ', ';

	const DRAFT_WRITE_DELAY = 500;

	const SERVER_ADD_PERF_POINT = 'Server Add';
	const SERVER_UPDATE_PERF_POINT = 'Server Update';
	const FIRST_ATTEMPT_PERF_LABEL = 'first attempt';
	const OVERLAP_CONFIRMED_PERF_LABEL = 'overlap confirmed';
	const EXCEPTION_PERF_STATUS = 'exception';
	const SERVER_PREVIEW_PERF_POINT = 'Server Preview';

	const ERROR_MESSAGE_ID = {
		[OfficeFormErrorCode.titleEmpty]: 'M_STAFFTRACK_OFFICE_FORM_NAME_ERROR',
		[OfficeFormErrorCode.titleTooLong]: 'M_STAFFTRACK_OFFICE_FORM_NAME_LENGTH_ERROR',
		[OfficeFormErrorCode.addressWithoutCoords]: 'M_STAFFTRACK_OFFICE_FORM_ADDRESS_ERROR',
		[OfficeFormErrorCode.addressTooLong]: 'M_STAFFTRACK_OFFICE_FORM_ADDRESS_LENGTH_ERROR',
		[OfficeFormErrorCode.descriptionTooLong]: 'M_STAFFTRACK_OFFICE_FORM_DESCRIPTION_LENGTH_ERROR',
		[OfficeFormErrorCode.workTimeIncomplete]: 'M_STAFFTRACK_OFFICE_FORM_WORK_TIME_ERROR',
		[OfficeFormErrorCode.workTimeSame]: 'M_STAFFTRACK_OFFICE_FORM_WORK_TIME_SAME_ERROR',
	};

	/**
	 * @param {StaffEntity} entity
	 * @return {string}
	 */
	const toStaffKey = ({ type, id }) => `${type}:${id}`;

	/**
	 * @param {StaffItem[]} left
	 * @param {StaffItem[]} right
	 * @return {boolean}
	 */
	const isSameSelection = (left, right) => {
		const rightKeys = new Set(right.map((item) => toStaffKey(item)));

		return left.length === right.length && left.every((item) => rightKeys.has(toStaffKey(item)));
	};

	const getSheetHeight = () => {
		const screenHeight = device?.screen?.height;

		return screenHeight > 0 ? Math.round(screenHeight * SHEET_HEIGHT_RATIO) : FALLBACK_SHEET_HEIGHT;
	};

	/**
	 * @param {OfficeEditCard} office
	 * @return {number}
	 */
	const readAssignedCount = (office) => (Type.isNumber(office?.assignedCount) ? office.assignedCount : 0);

	/**
	 * @extends {LayoutComponent<OfficeFormProps, OfficeFormState>}
	 */
	class OfficeForm extends LayoutComponent
	{
		/**
		 * @param {OfficeFormOpenOptions} [options]
		 * @return {Promise<?LayoutWidget>}
		 */
		static openInBottomSheet(options = {})
		{
			const { mode = OfficeFormMode.create, ...props } = options;
			const isEditMode = mode === OfficeFormMode.edit;
			if (isEditMode && !props.office)
			{
				return Promise.resolve(null);
			}

			return new BottomSheet({
				titleParams: {
					type: 'dialog',
					text: Loc.getMessage(TITLE_MESSAGE_ID[mode]),
				},
				component: (layoutWidget) => new this({ ...props, mode, layoutWidget }),
			})
				.setParentWidget(props.parentWidget ?? PageManager)
				.enableAdoptHeightByKeyboard()
				.setMediumPositionHeight(getSheetHeight())
				.enableResizeContent()
				.enableSwipe()
				.disableContentSwipe()
				.disableOnlyMediumPosition()
				.preventBottomSheetDismiss()
				.open()
			;
		}

		/**
		 * @param {OfficeFormProps} props
		 */
		constructor(props)
		{
			super(props);

			this.#draft = new OfficeFormDraft({ officeId: this.#isEditMode ? props.office.id : null });

			if (this.#isEditMode)
			{
				this.#initialValues = officeToFormValues(props.office);
				this.#version = props.office.version;
				this.#saveAttemptKey = Uuid.getV4();
				this.#assignedCount = readAssignedCount(props.office);
			}

			this.state = {
				...EMPTY_INPUT,
				...(this.#isEditMode ? this.#readEditStart(props.office) : this.#draft.read()),
				isSubmitting: false,
				workTimeError: null,
				descriptionError: null,
				staffPreview: null,
				staffStatus: StaffStatus.ready,
				staffFailure: null,
			};
			this.#staff = {
				preview: null,
				excludedUserIds: this.state.excludedUserIds,
				removedUserIds: this.state.removedUserIds,
			};

			this.getTestId = createTestIdGenerator({
				prefix: 'office-form',
				context: this,
			});

			this.handlePreventDismiss = () => this.#confirmClosing();
		}

		componentDidMount()
		{
			this.#layoutWidget.on('preventDismiss', this.handlePreventDismiss);

			// the preview is not kept in the draft: a restored selection is counted anew, with its exclusions
			if (this.#isEditMode ? hasStaffChanges(this.state) : Type.isArrayFilled(this.state.staffSelection))
			{
				this.#requestStaffPreview(this.state.staffSelection, { withoutSelection: true });
			}
		}

		componentWillUnmount()
		{
			this.#isUnmounted = true;
			this.#layoutWidget.off('preventDismiss', this.handlePreventDismiss);
		}

		render()
		{
			const { files, isSubmitting, workTimeError, description, descriptionError, staffStatus } = this.state;
			const values = this.#values;

			return OfficeFormView({
				isEditMode: this.#isEditMode,
				values,
				files,
				workTimeError,
				isWorkTimeNextDay: isNextDayEnd(values.workTimeFrom, values.workTimeTo),
				description,
				descriptionError,
				staff: this.#getStaffFieldValue(),
				isStaffReady: staffStatus === StaffStatus.ready,
				isSubmitting,
				hasUploadingPhotos: getFilesBlock(files) === OfficeFormFilesBlock.uploading,
				testId: this.getTestId,
				parentWidget: this.#layoutWidget,
				bindTitleFieldRef: this.#bindTitleFieldRef,
				bindAddressFieldRef: this.#bindAddressFieldRef,
				bindFileFieldRef: this.#bindFileFieldRef,
				validateTitle: this.#validateTitle,
				validateAddress: this.#validateAddress,
				onChangeTitle: this.#onChangeTitle,
				onChangeAddress: this.#onChangeAddress,
				onChangeDescription: this.#onChangeDescription,
				onChangeRadius: this.#onChangeRadius,
				onOpenStaffSelector: this.#onOpenStaffSelector,
				onOpenMovers: this.#onOpenMovers,
				onOpenStaff: this.#onOpenStaffSheet,
				onChangeWorkHours: this.#onChangeWorkHours,
				onChangeFiles: this.#onChangeFiles,
				onSubmit: this.#onSubmit,
			});
		}

		/** @type {OfficeFormDraft} a new office and each edited office keep drafts apart */
		#draft;

		/** @type {?OfficeFormEditValues} the office as the edit started from it */
		#initialValues = null;

		/** @type {?string} */
		#version = null;

		// one key for all the saves of an edit session: the server tells a repeat of a written save by it
		/** @type {?string} */
		#saveAttemptKey = null;

		// set once the office is saved or gone: a write the delay still holds must not bring the draft back
		#isDraftDiscarded = false;

		// the sheet may still be closed from outside while a request or the overlap dialog is pending
		#isUnmounted = false;

		#saveDraftLater = debounce(() => this.#saveDraft(), DRAFT_WRITE_DELAY);

		// every change of the selection starts a new generation: a late answer to an older one is dropped
		#staffGeneration = 0;

		// the confirmation sheet of the moves is open: a second tap on the button must not open another
		#isConfirmingMoves = false;

		// a tap while the selector is loaded and shown must not open another one; once shown, it covers the form
		#isOpeningStaffSelector = false;

		#lastStaffLimit = FALLBACK_STAFF_LIMIT;

		// the staff the edited office has as the card last read it: the field counts the changes from it
		#assignedCount = 0;

		// a tap while the staff screen is being opened or is open must not open another one
		#isStaffSheetOpen = false;

		/** @type {?IStaffSheet} */
		#staffSheet = null;

		// Set once a save of the edit may have been written without the form knowing: until the edit is
		// over, the staff changes are only shown, so that a repeat under the same key carries the same ones.
		#isStaffLocked = false;

		// the sheets read the staff right after it is changed, before the state may be applied
		/** @type {{ preview: ?StaffPreview, excludedUserIds: number[], removedUserIds: number[] }} */
		#staff = { preview: null, excludedUserIds: [], removedUserIds: [] };

		#getPreview = () => this.#staff.preview;

		#getExcludedUserIds = () => this.#staff.excludedUserIds;

		#getRemovedUserIds = () => this.#staff.removedUserIds;

		#isStaffLockedNow = () => this.#isStaffLocked;

		#titleFieldRef = null;

		#addressFieldRef = null;

		#fileFieldRef = null;

		#bindTitleFieldRef = (ref) => {
			this.#titleFieldRef = ref;
		};

		#bindAddressFieldRef = (ref) => {
			this.#addressFieldRef = ref;
		};

		#bindFileFieldRef = (ref) => {
			this.#fileFieldRef = ref;
		};

		#onChangeTitle = (title) => {
			this.#changeInput({ title });
		};

		#onChangeAddress = (value) => {
			const address = normalizeAddressCoords(value);

			this.#changeInput({
				address,
				addressEdited: nextAddressEdited(this.state.address, address, this.state.addressEdited),
			});
		};

		#onChangeDescription = (description) => {
			this.#changeInput({ description, descriptionError: null });
		};

		#onChangeRadius = (geoRadius) => {
			this.#changeInput({ geoRadius });
		};

		#onOpenStaffSelector = () => {
			this.#openStaffSelector(this.#layoutWidget);
		};

		/**
		 * @param {LayoutWidget} parentWidget
		 */
		#openStaffSelector(parentWidget)
		{
			if (this.#isOpeningStaffSelector || this.#isStaffLocked)
			{
				return;
			}

			this.#isOpeningStaffSelector = true;
			void openStaffSelector({
				selection: this.state.staffSelection,
				parentWidget,
				onClose: this.#onStaffSelectorClose,
			}).finally(() => {
				this.#isOpeningStaffSelector = false;
			});
		}

		/**
		 * @param {?StaffSelectorItem[]} selectorItems
		 */
		#onStaffSelectorClose = (selectorItems) => {
			if (this.#isUnmounted || this.#isStaffLocked)
			{
				return;
			}

			const selection = toSelection(selectorItems);
			const previousSelection = this.state.staffSelection;
			if (isSameSelection(selection, previousSelection))
			{
				// the same selection is counted again only when the count failed for no fault of it
				if (this.#isStaffPreviewRepeatable())
				{
					this.#repeatStaffPreview();
				}

				return;
			}

			// exclusions belong to the movers of the previous selection
			const patch = { staffSelection: selection, excludedUserIds: [] };
			if (this.#isEditMode)
			{
				patch.removedUserIds = releaseReselected(this.#getRemovedUserIds(), previousSelection, selection);
			}

			this.#changeInput(patch);
			this.#requestStaffPreview(selection);
		};

		#onOpenMovers = () => {
			this.#openMoversReview(this.#layoutWidget);
		};

		/**
		 * @param {LayoutWidget} parentWidget
		 */
		#openMoversReview(parentWidget)
		{
			if (this.#countMovers() <= 0)
			{
				return;
			}

			void MoversSheet.open({
				...this.#getMoversSheetOptions(),
				parentWidget,
				mode: MoversSheetMode.review,
				onRefused: this.#onMoversRefused,
			});
		}

		/**
		 * @return {Omit<MoversSheetOptions, 'mode'>}
		 */
		#getMoversSheetOptions()
		{
			const options = {
				selection: this.state.staffSelection,
				getPreview: this.#getPreview,
				getExcludedUserIds: this.#getExcludedUserIds,
				parentWidget: this.#layoutWidget,
				onToggle: this.#onToggleMover,
				onCountsChanged: this.#onMoversCountsChanged,
			};

			if (this.#isEditMode)
			{
				options.officeId = this.props.office.id;
				options.getRemovedUserIds = this.#getRemovedUserIds;
				options.isLocked = this.#isStaffLockedNow;
			}

			return options;
		}

		/**
		 * The edited office shows its staff on a screen of its own: the changes stay with the form, and
		 * the screen reads them through the getters.
		 */
		#onOpenStaffSheet = () => {
			if (this.#isUnmounted || this.#isStaffSheetOpen)
			{
				return;
			}

			this.#isStaffSheetOpen = true;
			void StaffSheet.open({
				officeId: this.props.office.id,
				parentWidget: this.#layoutWidget,
				getSummary: this.#getStaffSheetSummary,
				getRemovedUserIds: this.#getRemovedUserIds,
				isLocked: this.#isStaffLockedNow,
				onToggleRemoved: this.#onToggleRemoved,
				onOpenSelector: this.#onOpenSheetSelector,
				onOpenMovers: this.#onOpenSheetMovers,
				bindSheet: this.#bindStaffSheet,
			}).then((widget) => {
				if (!widget)
				{
					this.#isStaffSheetOpen = false;
				}
			});
		};

		/**
		 * @param {?IStaffSheet} sheet
		 */
		#bindStaffSheet = (sheet) => {
			this.#staffSheet = sheet;

			if (!sheet)
			{
				this.#isStaffSheetOpen = false;
			}
		};

		/**
		 * @param {LayoutWidget} sheetWidget
		 */
		#onOpenSheetSelector = (sheetWidget) => {
			this.#openStaffSelector(sheetWidget);
		};

		/**
		 * @param {LayoutWidget} sheetWidget
		 */
		#onOpenSheetMovers = (sheetWidget) => {
			this.#openMoversReview(sheetWidget);
		};

		/**
		 * A person is taken off or brought back without a request: the preview counts only those who join.
		 *
		 * @param {number} userId
		 */
		#onToggleRemoved = (userId) => {
			if (this.#isUnmounted || this.#isStaffLocked)
			{
				return;
			}

			const removedUserIds = this.#getRemovedUserIds();
			this.#changeInput({
				removedUserIds: removedUserIds.includes(userId)
					? removedUserIds.filter((removedUserId) => removedUserId !== userId)
					: [...removedUserIds, userId],
			});
		};

		/**
		 * The field is counted again from the preview at hand: a mark asks the server nothing.
		 *
		 * @param {number} userId
		 */
		#onToggleMover = (userId) => {
			if (this.#isUnmounted || this.#isStaffLocked)
			{
				return;
			}

			const excludedUserIds = this.#getExcludedUserIds();
			this.#changeInput({
				excludedUserIds: excludedUserIds.includes(userId)
					? excludedUserIds.filter((excludedUserId) => excludedUserId !== userId)
					: [...excludedUserIds, userId],
			});
		};

		/**
		 * @param {AdoptedPreview} adopted
		 */
		#onMoversCountsChanged = (adopted) => {
			if (!this.#isUnmounted)
			{
				this.#applyPreview(adopted);
			}
		};

		/**
		 * @param {StaffRefusal} refusal
		 */
		#onMoversRefused = (refusal) => {
			if (!this.#isUnmounted)
			{
				this.#refuseStaff(refusal, this.state.staffSelection);
			}
		};

		/**
		 * @return {number}
		 */
		#countMovers()
		{
			return deriveStaff(this.#getPreview(), this.#getExcludedUserIds()).moversCount;
		}

		#onRetryStaffPreview = () => {
			this.#repeatStaffPreview();
		};

		/**
		 * An edit restored from the draft is previewed even without a selection: the echo tells which of
		 * the removed are still on the staff.
		 *
		 * @param {StaffItem[]} selection
		 * @param {{ withoutSelection?: boolean }} [options]
		 */
		#requestStaffPreview(selection, { withoutSelection = false } = {})
		{
			this.#staffGeneration += 1;

			if (!Type.isArrayFilled(selection) && !withoutSelection)
			{
				this.#updateState({ staffPreview: null, staffStatus: StaffStatus.ready, staffFailure: null });

				return;
			}

			if (selection.length > SELECTION_LIMIT)
			{
				this.#updateState({
					staffPreview: null,
					staffStatus: StaffStatus.error,
					staffFailure: { kind: SELECTION_TOO_LONG },
				});

				return;
			}

			void this.#loadStaffPreview(selection, this.#staffGeneration);
		}

		#repeatStaffPreview()
		{
			if (this.state.staffStatus !== StaffStatus.error)
			{
				return;
			}

			void this.#loadStaffPreview(this.state.staffSelection, this.#staffGeneration);
		}

		/**
		 * A changed selection has already dropped its exclusions; a restored draft and a repeat send those at hand.
		 *
		 * @param {StaffItem[]} selection
		 * @param {number} generation
		 * @return {Promise<void>}
		 */
		async #loadStaffPreview(selection, generation)
		{
			const sent = this.#readStaffMarks();
			this.#updateState({ staffPreview: null, staffStatus: StaffStatus.loading, staffFailure: null });

			const point = new PerfPoint('StaffTrack Office Staff Preview', `${selection.length} elements`).start();
			let outcome = null;

			try
			{
				point.startPoint(SERVER_PREVIEW_PERF_POINT);
				outcome = await previewEmployees(
					toEntities(selection),
					sent.excludedUserIds,
					this.#isEditMode ? { officeId: this.props.office.id, removedUserIds: sent.removedUserIds } : {},
				);
			}
			finally
			{
				point.endPoint(SERVER_PREVIEW_PERF_POINT, {
					status: outcome?.kind ?? EXCEPTION_PERF_STATUS,
					itemsCount: outcome?.preview?.total ?? 0,
				});
				point.end();
			}

			if (this.#isUnmounted || generation !== this.#staffGeneration)
			{
				return;
			}

			this.#handlePreviewOutcome(outcome, selection, sent);
		}

		/**
		 * @return {SentStaffMarks}
		 */
		#readStaffMarks()
		{
			return {
				excludedUserIds: this.#getExcludedUserIds(),
				removedUserIds: this.#getRemovedUserIds(),
			};
		}

		/**
		 * @param {PreviewOutcome} outcome
		 * @param {StaffItem[]} selection
		 * @param {SentStaffMarks} sent
		 */
		#handlePreviewOutcome(outcome, selection, sent)
		{
			if (outcome.kind === PreviewOutcomeKind.preview)
			{
				this.#applyPreview(this.#adoptPreview(outcome.preview, sent));

				return;
			}

			this.#refuseStaff(outcome, selection);

			if (outcome.kind === PreviewOutcomeKind.error)
			{
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_PREVIEW_FAILED') },
					this.#layoutWidget,
				);
			}
		}

		/**
		 * A new office takes the echoed exclusions as they are. An edit keeps the marks set after the
		 * request as well, and of the removed only those the server still has on the staff.
		 *
		 * @param {StaffPreview} preview
		 * @param {SentStaffMarks} sent
		 * @return {AdoptedPreview}
		 */
		#adoptPreview(preview, sent)
		{
			if (!this.#isEditMode)
			{
				return adoptPreview(preview);
			}

			return {
				preview,
				excludedUserIds: reconcileEcho(sent.excludedUserIds, this.#getExcludedUserIds(), preview.excludedUserIds),
				removedUserIds: reconcileEcho(sent.removedUserIds, this.#getRemovedUserIds(), preview.removedUserIds),
			};
		}

		/**
		 * The server has kept only the exclusions that are still movers of the preview.
		 *
		 * @param {AdoptedPreview} adopted
		 * @param {function(): void} [callback]
		 */
		#applyPreview({ preview, excludedUserIds, removedUserIds }, callback)
		{
			const patch = { staffPreview: preview, excludedUserIds, staffStatus: StaffStatus.ready, staffFailure: null };
			if (removedUserIds)
			{
				patch.removedUserIds = removedUserIds;
			}

			this.#rememberStaffLimit(preview);
			this.#updateState(patch, callback);
			this.#saveDraftLater();
		}

		/**
		 * @param {StaffPreview} preview
		 */
		#rememberStaffLimit(preview)
		{
			if (preview.limit > 0)
			{
				this.#lastStaffLimit = preview.limit;
			}
		}

		/**
		 * The preview and the save refuse the staff alike, and the field names the refusal the same way.
		 *
		 * @param {StaffRefusal | { kind: 'error' }} outcome
		 * @param {StaffItem[]} selection
		 */
		#refuseStaff(outcome, selection)
		{
			this.#updateState({
				staffPreview: null,
				staffStatus: StaffStatus.error,
				staffFailure: this.#toStaffFailure(outcome, selection),
			});
		}

		/**
		 * The refused elements are named by the titles the selector gave them: the server returns
		 * the codes exactly as they were sent.
		 *
		 * @param {StaffRefusal | { kind: 'error' }} outcome
		 * @param {StaffItem[]} selection
		 * @return {StaffFailure}
		 */
		#toStaffFailure(outcome, selection)
		{
			if (outcome.kind === PreviewOutcomeKind.tooMany)
			{
				return { kind: outcome.kind, limit: outcome.limit > 0 ? outcome.limit : this.#lastStaffLimit };
			}

			if (outcome.kind === PreviewOutcomeKind.selectionTooLarge)
			{
				return { kind: outcome.kind, limit: outcome.limit > 0 ? outcome.limit : FALLBACK_SELECTION_CEILING };
			}

			if (outcome.kind === PreviewOutcomeKind.unsupported)
			{
				const titles = outcome.codes.map((code) => {
					const item = selection.find((selected) => toStaffKey(selected) === toStaffKey(code));

					return Type.isStringFilled(item?.title) ? item.title : String(code.id);
				});

				return { kind: outcome.kind, titles };
			}

			return { kind: outcome.kind };
		}

		/**
		 * @return {boolean}
		 */
		#isStaffPreviewRepeatable()
		{
			const { staffStatus, staffFailure } = this.state;

			return staffStatus === StaffStatus.error && (
				staffFailure?.kind === PreviewOutcomeKind.network
				|| staffFailure?.kind === PreviewOutcomeKind.error
			);
		}

		/**
		 * @return {StaffFieldValue | EditStaffFieldValue}
		 */
		#getStaffFieldValue()
		{
			const { staffSelection, staffPreview, excludedUserIds, staffStatus, staffFailure } = this.state;
			const status = {
				selectedCount: staffSelection.length,
				isLoading: staffStatus === StaffStatus.loading,
				error: this.#staffErrorMessage(staffFailure),
				onRetry: this.#isStaffPreviewRepeatable() ? this.#onRetryStaffPreview : null,
			};

			if (this.#isEditMode)
			{
				const summary = this.#getEditSummary();

				return {
					...status,
					count: summary.count,
					moversCount: summary.moved,
					summary,
					isLocked: this.#isStaffLocked,
				};
			}

			const { count, moversCount } = deriveStaff(staffPreview, excludedUserIds);

			return { ...status, count, moversCount };
		}

		/**
		 * @return {EditStaffSummary}
		 */
		#getEditSummary()
		{
			return deriveEditStaff(
				this.#assignedCount,
				this.#getPreview(),
				this.#getExcludedUserIds(),
				this.#getRemovedUserIds(),
			);
		}

		/**
		 * The add block of the staff screen names what was picked until the server has counted it.
		 *
		 * @return {StaffSheetSummary}
		 */
		#getStaffSheetSummary = () => {
			const { selectedCount, isLoading, error, onRetry } = this.#getStaffFieldValue();
			const { added, moved } = this.#getEditSummary();

			return {
				selectedCount,
				added: this.#getPreview() ? added : null,
				moved,
				isLoading,
				error,
				onRetry,
			};
		};

		/**
		 * @param {?StaffFailure} failure
		 * @return {?string}
		 */
		#staffErrorMessage(failure)
		{
			if (!failure)
			{
				return null;
			}

			switch (failure.kind)
			{
				case SELECTION_TOO_LONG:
				case PreviewOutcomeKind.tooManyCodes:
					return Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SELECTION_LIMIT_ERROR', {
						'#LIMIT#': String(SELECTION_LIMIT),
					});
				case PreviewOutcomeKind.tooMany:
					return Loc.getMessage(
						this.#isEditMode
							? 'M_STAFFTRACK_OFFICE_FORM_STAFF_EDIT_TOO_MANY_ERROR'
							: 'M_STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_ERROR',
						{ '#LIMIT#': String(failure.limit) },
					);
				case PreviewOutcomeKind.selectionTooLarge:
					return Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SELECTION_TOO_LARGE_ERROR', {
						'#LIMIT#': String(failure.limit),
					});
				case PreviewOutcomeKind.unsupported:
					return Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_UNSUPPORTED_ERROR', {
						'#TITLES#': failure.titles.join(STAFF_TITLES_SEPARATOR),
					});
				case PreviewOutcomeKind.network:
					return Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_NETWORK_ERROR');
				case PreviewOutcomeKind.error:
					return Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_PREVIEW_ERROR');
				default:
					return null;
			}
		}

		#onChangeWorkHours = ({ from, to }) => {
			const workTimeError = getChosenWorkTimeError(from, to);

			this.#changeInput({
				workTimeFrom: from,
				workTimeTo: to,
				workTimeError: workTimeError ? this.#errorMessage(workTimeError) : null,
			});
		};

		#onChangeFiles = (files) => {
			this.#changeInput({ files: Array.isArray(files) ? files : [] });
		};

		#changeInput(patch)
		{
			this.#updateState(patch);
			this.#saveDraftLater();
		}

		/**
		 * @param {Partial<OfficeFormState>} patch
		 * @param {function(): void} [callback]
		 */
		#updateState(patch, callback)
		{
			this.#staff = {
				preview: 'staffPreview' in patch ? patch.staffPreview : this.#staff.preview,
				excludedUserIds: 'excludedUserIds' in patch ? patch.excludedUserIds : this.#staff.excludedUserIds,
				removedUserIds: 'removedUserIds' in patch ? patch.removedUserIds : this.#staff.removedUserIds,
			};

			const isStaffChanged = STAFF_STATE_KEYS.some((key) => key in patch);
			this.setState(patch, () => {
				callback?.();

				if (isStaffChanged)
				{
					this.#staffSheet?.refresh();
				}
			});
		}

		#saveDraft()
		{
			if (!this.#isDraftDiscarded)
			{
				this.#draft.write(this.#isEditMode ? this.#editDraftValues : this.#draftValues);
			}
		}

		/**
		 * The card of the draft is taken for the same version alone, the change of the staff for any:
		 * a draft of another version keeps only the change of the staff.
		 *
		 * @param {OfficeEditCard} office
		 * @return {OfficeFormEditValues & EditStaffDraft}
		 */
		#readEditStart(office)
		{
			const draft = this.#draft.read();
			const card = restoreEditDraft(draft, office);
			const staff = restoreEditStaff(draft);

			if (draft && !card)
			{
				if (hasStaffChanges(staff))
				{
					this.#draft.write({ ...this.#initialValues, baseVersion: office.version, removedPhotoIds: [], ...staff });
				}
				else
				{
					this.#draft.clear();
				}
			}

			return { ...(card ?? this.#initialValues), ...staff };
		}

		#discardDraft()
		{
			this.#isDraftDiscarded = true;
			this.#draft.clear();
		}

		#onSubmit = () => {
			this.#submit();
		};

		#validateTitle = () => {
			const code = getTitleError(this.state.title);

			return code ? this.#errorMessage(code) : null;
		};

		#validateAddress = () => {
			const code = getAddressError(this.state.address);

			return code ? this.#errorMessage(code) : null;
		};

		#submit()
		{
			if (!this.#canSend() || this.#isConfirmingMoves)
			{
				return;
			}

			const errors = validateForm(this.#values);
			this.#showErrors(errors);

			const filesBlock = getFilesBlock(this.state.files);
			if (filesBlock === OfficeFormFilesBlock.error)
			{
				// the field names the refusal at the photo itself
				this.#fileFieldRef?.validate();
			}

			if (!isEmpty(errors) || filesBlock !== null)
			{
				return;
			}

			this.#confirmMovesAndSend(false);
		}

		/**
		 * @return {boolean}
		 */
		#canSend()
		{
			return !this.state.isSubmitting && !this.#isUnmounted && this.state.staffStatus === StaffStatus.ready;
		}

		/**
		 * Nobody is taken from another office without the employee seeing who: the confirmation holds
		 * for the list it showed alone, and closing the sheet in any other way sends nothing. A change
		 * that only takes people off asks nothing, and neither does a fresh list that moves nobody any more.
		 *
		 * @param {boolean} confirmGeoOverlap
		 */
		#confirmMovesAndSend(confirmGeoOverlap)
		{
			if (this.#countMovers() <= 0)
			{
				this.#sendWithStaff(confirmGeoOverlap);

				return;
			}

			this.#isConfirmingMoves = true;
			let sheetWidget = null;
			const settle = () => {
				this.#isConfirmingMoves = false;
			};

			MoversSheet.open({
				...this.#getMoversSheetOptions(),
				mode: MoversSheetMode.confirm,
				onCountsChanged: (adopted) => {
					if (this.#isUnmounted)
					{
						return;
					}

					this.#applyPreview(adopted, () => {
						if (this.#countMovers() > 0)
						{
							return;
						}

						settle();
						sheetWidget?.close();
						this.#sendWithStaff(confirmGeoOverlap);
					});
				},
				onConfirm: (movesFingerprint) => {
					settle();
					if (this.#isCurrentPreview(movesFingerprint))
					{
						this.#sendWithStaff(confirmGeoOverlap);
					}
				},
				onRefused: (refusal) => {
					settle();
					this.#onMoversRefused(refusal);
				},
				onDismiss: settle,
			})
				.then((widget) => {
					sheetWidget = widget;
				})
				.catch(settle)
			;
		}

		/**
		 * @param {string} movesFingerprint
		 * @return {boolean}
		 */
		#isCurrentPreview(movesFingerprint)
		{
			const preview = this.#getPreview();

			return preview !== null && preview.movesFingerprint === movesFingerprint;
		}

		/**
		 * @param {boolean} confirmGeoOverlap
		 */
		#sendWithStaff(confirmGeoOverlap)
		{
			if (this.#isEditMode)
			{
				void this.#sendEdit(confirmGeoOverlap, this.#buildStaffChange());

				return;
			}

			void this.#send(this.#buildStaff(), confirmGeoOverlap);
		}

		/**
		 * @return {?OfficeStaffChangePayload}
		 */
		#buildStaffChange()
		{
			const preview = this.#getPreview();

			return buildStaffChangePayload(
				this.state.staffSelection,
				deriveStaff(preview, this.#getExcludedUserIds()),
				preview,
				this.#getRemovedUserIds(),
			);
		}

		/**
		 * @return {?OfficeStaffPayload}
		 */
		#buildStaff()
		{
			const preview = this.#getPreview();

			return buildStaffPayload(
				this.state.staffSelection,
				deriveStaff(preview, this.#getExcludedUserIds()),
				preview,
			);
		}

		/**
		 * @param {?OfficeStaffPayload} staff
		 * @param {boolean} confirmGeoOverlap
		 * @return {Promise<void>}
		 */
		async #send(staff, confirmGeoOverlap)
		{
			if (!this.#canSend())
			{
				return;
			}

			this.setState({ isSubmitting: true });

			const point = new PerfPoint(
				'StaffTrack Office Add',
				confirmGeoOverlap ? OVERLAP_CONFIRMED_PERF_LABEL : FIRST_ATTEMPT_PERF_LABEL,
			).start();
			let outcome = null;
			let photosCount = 0;

			try
			{
				point.startPoint(SERVER_ADD_PERF_POINT);

				const officeDto = buildOfficeDto(this.#values);
				const photoTokens = buildPhotoTokens(this.state.files);
				photosCount = photoTokens.length;

				outcome = await addOffice({
					officeDto,
					photoTokens,
					confirmGeoOverlap,
					staff,
					addressEdited: this.state.addressEdited,
				});
			}
			finally
			{
				point.endPoint(SERVER_ADD_PERF_POINT, {
					status: outcome?.kind ?? EXCEPTION_PERF_STATUS,
					photosCount,
				});
				point.end();
			}

			this.#handleOutcome(outcome, staff, confirmGeoOverlap);
		}

		#showErrors(errors)
		{
			if (errors.title)
			{
				this.#titleFieldRef?.setError(this.#errorMessage(errors.title));
			}

			if (errors.address)
			{
				this.#refuseAddress(errors.address);
			}

			this.setState({
				workTimeError: errors.workTime ? this.#errorMessage(errors.workTime) : null,
				descriptionError: errors.description ? this.#errorMessage(errors.description) : null,
			});
		}

		// A point comes from the editor alone, so the refusal takes the employee back to it instead of
		// waiting at a field that cannot be filled in place.
		#refuseAddress(code)
		{
			this.#addressFieldRef?.setError(this.#errorMessage(code));

			if (this.#hasAddressText())
			{
				this.#addressFieldRef?.openEditor(AddressEditorModes.edit);
			}
		}

		/**
		 * The input and the selection outlive every refusal: only a created office discards the draft.
		 *
		 * @param {AddOfficeOutcome} outcome
		 * @param {?OfficeStaffPayload} staff
		 * @param {boolean} confirmGeoOverlap
		 */
		#handleOutcome(outcome, staff, confirmGeoOverlap)
		{
			if (outcome.kind === AddOfficeOutcomeKind.created)
			{
				this.#reportCreated(outcome);

				return;
			}

			if (this.#isUnmounted)
			{
				return;
			}

			this.setState({ isSubmitting: false });

			switch (outcome.kind)
			{
				case AddOfficeOutcomeKind.invalidDescription:
					// the server took the description for too long: the field names it, the input stays
					this.#showErrors({ description: OfficeFormErrorCode.descriptionTooLong });
					break;
				case AddOfficeOutcomeKind.overlap:
					this.#confirmGeoOverlap(outcome.office, staff);
					break;
				case AddOfficeOutcomeKind.movesChanged:
					this.#reconfirmMoves(outcome.preview, confirmGeoOverlap);
					break;
				case AddOfficeOutcomeKind.tooMany:
				case AddOfficeOutcomeKind.tooManyCodes:
				case AddOfficeOutcomeKind.unsupported:
					this.#refuseStaff(outcome, this.state.staffSelection);
					break;
				case AddOfficeOutcomeKind.network:
					showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_SAVE_ERROR') }, this.#layoutWidget);
					break;
				default:
					// the other refusals name no cause the employee can fix
					showErrorToast({ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_SAVE_FAILED') }, this.#layoutWidget);
			}
		}

		/**
		 * The moves changed after the preview: the fresh plan replaces it and the sheet loads the fresh
		 * list for a new confirmation. A plan that moves nobody any more is saved at once, the employee
		 * has already agreed to the save.
		 *
		 * @param {StaffPreview} preview
		 * @param {boolean} confirmGeoOverlap
		 * @param {?OfficeStaffChangePayload} [staff] the change of the staff the refused save carried
		 */
		#reconfirmMoves(preview, confirmGeoOverlap, staff = null)
		{
			this.#applyPreview(
				this.#adoptPreview(preview, staff ?? this.#readStaffMarks()),
				() => this.#confirmMovesAndSend(confirmGeoOverlap),
			);
		}

		/**
		 * @param {{ office: OfficeCard, photoErrors: OfficePhotoError[] }} outcome
		 */
		#reportCreated({ office, photoErrors })
		{
			this.#discardDraft();
			this.props.onOfficeCreated?.(office);

			const reportPhotoErrors = () => {
				if (Type.isArrayFilled(photoErrors))
				{
					showToast(
						{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_PHOTOS_NOT_ATTACHED') },
						this.props.parentWidget,
					);
				}
			};

			this.#closeThen(reportPhotoErrors);
		}

		/**
		 * @param {function(): void} afterClose
		 */
		#closeThen(afterClose)
		{
			if (this.#isUnmounted)
			{
				afterClose();

				return;
			}

			this.#layoutWidget.close(afterClose);
		}

		/**
		 * The consent repeats the request with the same staff and the same fingerprint of the moves.
		 *
		 * @param {OverlappedOffice} office
		 * @param {?OfficeStaffPayload} staff
		 */
		#confirmGeoOverlap(office, staff)
		{
			confirmDefaultAction({
				title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_GEO_OVERLAP_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_GEO_OVERLAP_DESCRIPTION', {
					'#TITLE#': office.title,
				}),
				actionButtonText: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_GEO_OVERLAP_CONFIRM'),
				cancelButtonText: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_GEO_OVERLAP_CANCEL'),
				onAction: () => {
					void this.#send(staff, true);
				},
			});
		}

		/**
		 * The whole card goes with the version it was opened at: the server refuses it once the office
		 * has changed since. The change of the staff goes along only when there is one.
		 *
		 * @param {boolean} confirmGeoOverlap
		 * @param {?OfficeStaffChangePayload} staff
		 * @return {Promise<void>}
		 */
		async #sendEdit(confirmGeoOverlap, staff)
		{
			if (!this.#canSend())
			{
				return;
			}

			this.setState({ isSubmitting: true });

			const point = new PerfPoint(
				'StaffTrack Office Update',
				confirmGeoOverlap ? OVERLAP_CONFIRMED_PERF_LABEL : FIRST_ATTEMPT_PERF_LABEL,
			).start();
			let outcome = null;
			let photosCount = 0;
			let removedPhotosCount = 0;

			try
			{
				point.startPoint(SERVER_UPDATE_PERF_POINT);

				const officeDto = buildOfficeDto(this.#values, { id: this.props.office.id });
				const photoTokens = buildPhotoTokens(this.state.files);
				const removedPhotoIds = buildRemovedPhotoIds(this.#initialValues.files, this.state.files);
				photosCount = photoTokens.length;
				removedPhotosCount = removedPhotoIds.length;

				outcome = await updateOffice({
					officeDto,
					version: this.#version,
					saveAttemptKey: this.#saveAttemptKey,
					photoTokens,
					removedPhotoIds,
					confirmGeoOverlap,
					addressEdited: this.state.addressEdited,
					...(staff ? { staff } : {}),
				});
			}
			finally
			{
				point.endPoint(SERVER_UPDATE_PERF_POINT, {
					status: outcome?.kind ?? EXCEPTION_PERF_STATUS,
					photosCount,
					removedPhotosCount,
					alreadySaved: outcome?.alreadySaved ?? false,
				});
				point.end();
			}

			this.#handleEditOutcome(outcome, staff, confirmGeoOverlap);
		}

		/**
		 * The outcomes about the office itself reach the card even from a form closed meanwhile.
		 *
		 * @param {UpdateOfficeOutcome} outcome
		 * @param {?OfficeStaffChangePayload} staff
		 * @param {boolean} confirmGeoOverlap
		 */
		#handleEditOutcome(outcome, staff, confirmGeoOverlap)
		{
			if (outcome.kind === UpdateOfficeOutcomeKind.updated)
			{
				this.#reportUpdated(outcome);

				return;
			}

			if (outcome.kind === UpdateOfficeOutcomeKind.notFound)
			{
				this.#reportGone();

				return;
			}

			if (outcome.kind === UpdateOfficeOutcomeKind.accessDenied)
			{
				this.#reportAccessDenied();

				return;
			}

			if (this.#isUnmounted)
			{
				return;
			}

			if (outcome.kind === UpdateOfficeOutcomeKind.conflict)
			{
				void this.#reconcileConflict();

				return;
			}

			if (outcome.kind === UpdateOfficeOutcomeKind.network)
			{
				// drawn together with the released button
				this.#lockStaff();
			}

			this.setState({ isSubmitting: false });

			switch (outcome.kind)
			{
				case UpdateOfficeOutcomeKind.invalidDescription:
					this.#showErrors({ description: OfficeFormErrorCode.descriptionTooLong });
					break;
				case UpdateOfficeOutcomeKind.overlap:
					this.#confirmEditGeoOverlap(outcome.office, staff);
					break;
				case UpdateOfficeOutcomeKind.movesChanged:
					this.#reconfirmMoves(outcome.preview, confirmGeoOverlap, staff);
					break;
				case UpdateOfficeOutcomeKind.tooMany:
				case UpdateOfficeOutcomeKind.tooManyCodes:
				case UpdateOfficeOutcomeKind.unsupported:
				case UpdateOfficeOutcomeKind.selectionTooLarge:
					this.#refuseStaff(outcome, this.state.staffSelection);
					break;
				case UpdateOfficeOutcomeKind.network:
					showErrorToast(
						{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_SAVE_ERROR') },
						this.#layoutWidget,
					);
					break;
				default:
					// a busy office included: the same button repeats the save
					showErrorToast(
						{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_SAVE_FAILED') },
						this.#layoutWidget,
					);
			}
		}

		/**
		 * The office was saved by another one since the form opened: the form reads it anew and brings
		 * the input to the fresh card, keeping the button blocked until then. Another conflict on the
		 * next save is brought the same way.
		 *
		 * @return {Promise<void>}
		 */
		async #reconcileConflict()
		{
			const outcome = await this.props.reloadOffice();

			if (outcome.kind === ReloadOutcomeKind.notFound)
			{
				this.#reportGone();

				return;
			}

			if (this.#isUnmounted)
			{
				return;
			}

			if (outcome.kind !== ReloadOutcomeKind.loaded)
			{
				this.setState({ isSubmitting: false });
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_SAVE_FAILED') },
					this.#layoutWidget,
				);

				return;
			}

			const { values, initialValues, version, changedByOther } = mergeOnConflict(
				this.#initialValues,
				this.#editValues,
				outcome.office,
			);

			this.#initialValues = initialValues;
			this.#version = version;
			this.#assignedCount = readAssignedCount(outcome.office);
			const addressEdited = keepAddressEditedAfterMerge(
				this.state.address,
				values.address,
				this.state.addressEdited,
			);
			this.setState({ ...values, addressEdited, isSubmitting: false }, () => this.#saveDraft());
			this.#reportConflict(changedByOther);
		}

		/**
		 * One action: the form already holds the fresh card, and there is nothing left to choose.
		 *
		 * @param {OfficeCardField[]} changedByOther
		 */
		#reportConflict(changedByOther)
		{
			const description = Type.isArrayFilled(changedByOther)
				? Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELDS', {
					'#FIELDS#': changedByOther
						.map((field) => Loc.getMessage(CONFLICT_FIELD_MESSAGE_ID[field]))
						.join(CONFLICT_FIELDS_SEPARATOR),
				})
				: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_GENERIC')
			;

			Alert.alert(
				Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_TITLE'),
				description,
				null,
				Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_OK'),
			);
		}

		/**
		 * @param {{ office: OfficeEditCard, photoErrors: OfficePhotoError[] }} outcome
		 */
		#reportUpdated({ office, photoErrors })
		{
			this.#discardDraft();
			this.props.onOfficeUpdated?.(office);

			this.#closeThen(() => {
				if (Type.isArrayFilled(photoErrors))
				{
					showToast(
						{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_PHOTOS_NOT_SAVED') },
						this.props.parentWidget,
					);
				}
			});
		}

		// The card names the deleted office itself as it closes.
		#reportGone()
		{
			this.#discardDraft();
			this.#closeThen(() => this.props.onOfficeGone?.());
		}

		// Nothing can be saved without the right: the form closes, and the card is read anew without its menu.
		#reportAccessDenied()
		{
			this.#discardDraft();
			this.props.onOfficeUpdated?.();

			this.#closeThen(() => {
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_ACCESS_DENIED') },
					this.props.parentWidget,
				);
			});
		}

		/**
		 * The save may have been written while its answer was lost: the change of the staff stays as it
		 * was sent, so that the server tells the repeat by its key. The card may still be changed, the
		 * server brings a changed card of a written save by itself.
		 */
		#lockStaff()
		{
			this.#isStaffLocked = true;
			this.#staffSheet?.refresh();
		}

		/**
		 * The consent repeats the save with the same change of the staff.
		 *
		 * @param {OverlappedOffice} office
		 * @param {?OfficeStaffChangePayload} staff
		 */
		#confirmEditGeoOverlap(office, staff)
		{
			confirmDefaultAction({
				title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_GEO_OVERLAP_TITLE'),
				description: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_GEO_OVERLAP_DESCRIPTION', {
					'#TITLE#': office.title,
				}),
				actionButtonText: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EDIT_GEO_OVERLAP_CONFIRM'),
				cancelButtonText: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_GEO_OVERLAP_CANCEL'),
				onAction: () => {
					void this.#sendEdit(true, staff);
				},
			});
		}

		#confirmClosing()
		{
			// the outcome of the request is shown on the form, so the form waits for it
			if (this.state.isSubmitting)
			{
				return;
			}

			if (!this.#hasInputToKeep())
			{
				this.#layoutWidget.close();

				return;
			}

			const messageId = EXIT_MESSAGE_ID[this.#mode];

			confirmDestructiveAction({
				title: Loc.getMessage(messageId.title),
				description: Loc.getMessage(messageId.description),
				destructionText: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_EXIT_CONFIRM'),
				cancelText: Loc.getMessage(messageId.cancel),
				onDestruct: () => {
					this.#saveDraft();
					this.#layoutWidget.close();
				},
			});
		}

		/**
		 * An edited office asks only for what differs from the office, a new one for anything entered.
		 *
		 * @return {boolean}
		 */
		#hasInputToKeep()
		{
			if (this.#isEditMode)
			{
				return hasUnsavedChanges(this.#initialValues, this.#editValues) || hasStaffChanges(this.state);
			}

			return this.#hasUserInput();
		}

		#hasUserInput()
		{
			const { title, address, workTimeFrom, workTimeTo, description, files, staffSelection } = this.state;

			return (
				Type.isStringFilled(title.trim())
				|| this.#hasAddressText()
				|| hasCoords(address)
				|| Type.isNumber(workTimeFrom)
				|| Type.isNumber(workTimeTo)
				|| Type.isStringFilled(description?.trim())
				|| Type.isArrayFilled(files)
				|| Type.isArrayFilled(staffSelection)
			);
		}

		#hasAddressText()
		{
			const { text } = AddressValueConverter.convertFromValue(this.state.address);

			return Type.isStringFilled(text);
		}

		#errorMessage(code)
		{
			return Loc.getMessage(ERROR_MESSAGE_ID[code]);
		}

		/**
		 * @return {OfficeFormValues}
		 */
		get #values()
		{
			const { title, address, geoRadius, workTimeFrom, workTimeTo, description } = this.state;

			return { title, address, geoRadius, workTimeFrom, workTimeTo, description };
		}

		/**
		 * @return {OfficeFormEditValues}
		 */
		get #editValues()
		{
			return { ...this.#values, files: this.state.files };
		}

		/**
		 * @return {OfficeFormDraftValues}
		 */
		get #draftValues()
		{
			const { addressEdited, staffSelection, excludedUserIds } = this.state;

			return { ...this.#values, addressEdited, staffSelection, excludedUserIds };
		}

		/**
		 * @return {OfficeFormEditDraftValues}
		 */
		get #editDraftValues()
		{
			return {
				...this.#values,
				addressEdited: this.state.addressEdited,
				baseVersion: this.#version,
				removedPhotoIds: buildRemovedPhotoIds(this.#initialValues.files, this.state.files),
				staffSelection: this.state.staffSelection,
				excludedUserIds: this.#getExcludedUserIds(),
				removedUserIds: this.#getRemovedUserIds(),
			};
		}

		get #layoutWidget()
		{
			return this.props.layoutWidget;
		}

		get #mode()
		{
			return this.props.mode ?? OfficeFormMode.create;
		}

		get #isEditMode()
		{
			return this.#mode === OfficeFormMode.edit;
		}
	}

	module.exports = { OfficeForm };
});
