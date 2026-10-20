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
};

declare type InlineCheckInFile = {
	token?: string,
	isDiskFile?: boolean,
	id?: string | number,
	isUploading?: boolean,
	hasError?: boolean,
};

declare type InlineViewProps = {
	state: InlineFormStateValue,
	stubReason?: InlineFormStubReasonValue | null,
	testId: (suffix?: string) => string,
	snapshotUrl?: string,
	address?: string,
	description: string,
	isAutoCheckInEnabled?: boolean,
	onRequestGeoAccess: () => void,
	onDescriptionClick: () => void,
	onPreviewHeightChange?: ((height: number) => void) | null,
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
	uploadedFiles: string[],
	fileIds: Array<string | number>,
	dialogIds: Array<string | null>,
	snapshotUrl?: string,
	locationExternalId?: string | null,
	locationSourceCode?: string | null,
	skipWorkDayStart: boolean,
};

/**
 * Input of the pure transition of the state machine. Mount events carry the whole precondition,
 * and the timeout of the watchdog carries the phase it gave up in.
 */
declare type InlineFormTransitionEvent = {
	type: string,
	isMapSupported?: boolean,
	isDayStartCheckInEnabled?: boolean,
	isPermissionGranted?: boolean,
	hasPosition?: boolean,
};

/** Success of a position request: anything without finite coordinates counts as a refusal. */
declare type InlineFormPosition = {
	latitude: number,
	longitude: number,
};

declare type InlineFormGeoStatus = {
	isLocationServiceEnabled?: boolean,
	isUserApproximatePermissionGranted?: boolean,
	isUserPrecisePermissionGranted?: boolean,
};

declare type InlineFormGeoPort = {
	getLocationStatus: () => Promise<InlineFormGeoStatus | null>,
	isLocationPermissionGranted: (status: InlineFormGeoStatus | null) => boolean,
	getPositionSilently: () => Promise<InlineFormPosition | null>,
	requestPositionWithAlert: () => Promise<InlineFormPosition | null>,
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
