/**
 * One of the InlineFormState values of src/geo-controller. The set of states is a runtime
 * constant of the state machine, so it is not duplicated here as an enum.
 */
declare type InlineFormStateValue = string;

/**
 * One of the InlineFormStubReason values of src/geo-controller: why the block shows the stub.
 * Meaningful in the stub state alone and, like the states, kept as a runtime constant.
 */
declare type InlineFormStubReasonValue = string;

declare type InlineCheckInFormProps = {
	parentWidget: LayoutWidget,
	isDayStartCheckInEnabled?: boolean,
	onStateChange?: ((snapshot: InlineCheckInStateSnapshot) => void) | null,
	onDescriptionEditorToggle?: ((isOpen: boolean) => void) | null,
	testId?: string | null,
};

declare type InlineCheckInFormState = {
	blockState: InlineFormStateValue,
	isAutoCheckInEnabled: boolean,
};

/** Payload of `onStateChange`: everything the hosting box needs after a change of the block. */
declare type InlineCheckInStateSnapshot = {
	state: InlineFormStateValue,
	isReady: boolean,
	hasUploadingFiles: boolean,
	contentHeight: number,
};

/**
 * Settings of `stafftrackmobile.v2.CheckIn.Settings.getSettings`. Only the flag of the badge is
 * fixed here: the block reads nothing else from them.
 */
declare type InlineCheckInSettings = {
	isAutoCheckInEnabledInSettings?: boolean,
};

/**
 * Employee input the block owns. `hasUploadingFiles` is reported by the description editor and
 * recomputed from the attachments themselves: an upload started in an editor session the employee
 * has already left is invisible to the file field of the next one.
 */
declare type InlineCheckInDraft = {
	description: string,
	files: InlineCheckInFile[],
	hasUploadingFiles: boolean,
	dialogId: string | null,
	dialogName: string | null,
	dialogAvatar?: string | null,
};

declare type InlineCheckInFile = {
	token?: string,
	posterToken?: string,
	isDiskFile?: boolean,
	id?: string | number,
	isUploading?: boolean,
	hasError?: boolean,
};

declare type InlineViewProps = {
	state: InlineFormStateValue,
	stubReason?: InlineFormStubReasonValue | null,
	/** Whether the skeleton covers the automatic repeat: meaningful in the loading state alone. */
	isRetryingPosition?: boolean,
	testId: (suffix?: string) => string,
	snapshotUrl?: string,
	address?: string,
	description: string,
	isAutoCheckInEnabled?: boolean,
	onRequestGeoAccess: () => void,
	onDescriptionClick: () => void,
	onPreviewHeightChange?: ((height: number) => void) | null,
	dialogName?: string | null,
	chatAvatarUri?: string | null,
	onChatClick?: (() => void) | null,
	filesButton?: object | null,
};

declare type InlinePreviewActionProps = {
	testId: string,
	icon: object,
	isActive: boolean,
	onClick?: (() => void) | null,
	counter?: number | null,
	avatarUri?: string | null,
};

declare type InlineCheckInAddress = {
	address: string,
	signedAddress?: string,
	locationExternalId?: string | null,
	locationSourceCode?: string | null,
};

declare type InlineCheckInSnapshot = {
	imageUrl: string,
	signedImageUrl?: string,
};

/**
 * The block forwards the user DTO to the users redux slice as is, so only the field the slice
 * keys entities by is fixed here; the full shape belongs to that slice.
 */
declare type InlineCheckInUser = {
	id: string | number,
};

/**
 * Bootstrap of `stafftrackmobile.v2.CheckIn.loadCheckInForm` enriched by the geo controller with
 * the coordinates of the request. Fields the block does not read are intentionally left out.
 */
declare type InlineCheckInFormData = {
	latitude: number,
	longitude: number,
	address?: InlineCheckInAddress,
	snapshot?: InlineCheckInSnapshot,
	users?: InlineCheckInUser[],
	dialogId?: string | null,
	dialogName?: string | null,
	dialogAvatar?: string | null,
};

declare type InlineCheckInPayloadParams = {
	formData: InlineCheckInFormData,
	draft: InlineCheckInDraft,
};

declare type InlineCheckInPayload = {
	entityType: number,
	latitude: number,
	longitude: number,
	address?: string,
	description: string,
	files: InlineCheckInFile[],
	uploadedFiles: CheckInUploadedFile[],
	fileIds: Array<string | number>,
	dialogIds: Array<string | null>,
	snapshotUrl?: string,
	locationExternalId?: string | null,
	locationSourceCode?: string | null,
	skipWorkDayStart: boolean,
};

/**
 * Input of the pure transition of the state machine. Mount events carry the whole precondition,
 * and the timeout of the watchdog carries the phase it gave up in. The flags of the location
 * service and of the refused permission take no part in the transition itself: they only pick
 * what the stub says. `canRetryPosition` is the one exception - a refusal carrying it keeps the
 * block under the skeleton instead of taking it to the stub.
 */
declare type InlineFormTransitionEvent = {
	type: string,
	isMapSupported?: boolean,
	isDayStartCheckInEnabled?: boolean,
	isPermissionGranted?: boolean,
	isLocationServiceDisabled?: boolean,
	isPermissionDenied?: boolean,
	hasPosition?: boolean,
	/** Whether the refused request is one the run may still repeat; the controller counts the repeats. */
	canRetryPosition?: boolean,
};

/**
 * Outcome of a position request. The coordinates are there on success alone, and anything without
 * finite ones counts as a refusal; `isPermissionDenied` is raised only where the device refused
 * the permission itself, so an unknown refusal stays about the position.
 */
declare type InlineFormPositionResult = {
	latitude?: number,
	longitude?: number,
	isPermissionDenied?: boolean,
};

declare type InlineFormGeoStatus = {
	isLocationServiceEnabled?: boolean,
	isUserApproximatePermissionGranted?: boolean,
	isUserPrecisePermissionGranted?: boolean,
};

declare type InlineFormGeoPort = {
	getLocationStatus: () => Promise<InlineFormGeoStatus | null>,
	isLocationPermissionGranted: (status: InlineFormGeoStatus | null) => boolean,
	/** Reads the status itself: the unknown state is answered with `false` before the machine sees it. */
	isLocationServiceDisabled: () => Promise<boolean>,
	getPositionSilently: () => Promise<InlineFormPositionResult | null>,
	requestPositionWithAlert: () => Promise<InlineFormPositionResult | null>,
};

declare type InlineFormGeoCacheEntry = {
	latitude: number,
	longitude: number,
	address: InlineCheckInAddress,
	snapshot: InlineCheckInSnapshot,
};

/** Surface of CheckInCacheStorage the controller relies on. */
declare type InlineFormCachePort = {
	findByRadius: (latitude: number, longitude: number) => InlineFormGeoCacheEntry | null,
	add: (entry: InlineFormGeoCacheEntry) => void,
};

/**
 * Collaborators of the geo controller. Everything is injected: the controller has no
 * dependencies of its own and knows nothing about layout.
 */
declare type GeoControllerPorts = {
	isMapSupported: () => boolean,
	isDayStartCheckInEnabled: () => boolean,
	geo: InlineFormGeoPort,
	cache: InlineFormCachePort,
	loadForm: (latitude?: number, longitude?: number) => Promise<InlineCheckInFormData | null>,
	onStateChange: (state: InlineFormStateValue, formData: InlineCheckInFormData | null) => void,
};
