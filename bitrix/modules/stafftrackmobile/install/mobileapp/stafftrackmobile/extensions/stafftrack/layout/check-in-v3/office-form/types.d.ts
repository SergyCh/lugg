/**
 * Value of the core address field, kept positionally as [text, coords, id, json]; coords are
 * [latitude, longitude], the order the maps of the module use. The card of an office reads the
 * first two members alone.
 */
declare type OfficeAddressValue = [string | null, number[], (number | string | null)?, (string | null)?];

/** Employee input of the form the card is built from. */
declare type OfficeFormValues = {
	title?: string,
	address?: OfficeAddressValue | null,
	geoRadius?: number | null,
	workTimeFrom?: number | null,
	workTimeTo?: number | null,
	description?: string,
};

/**
 * What a draft of the form keeps: the photos are left out, their upload tokens live within one
 * session, and so is the preview of the staff, counted anew for the restored selection.
 */
declare type OfficeFormDraftValues = OfficeFormValues & {
	addressEdited: boolean,
	staffSelection: StaffItem[],
	excludedUserIds: number[],
};

/**
 * The change of the staff an edit keeps in its draft: the selection with the titles of its elements,
 * the movers left where they are and the people taken off. It is restored whatever the version.
 */
declare type EditStaffDraft = {
	staffSelection: StaffItem[],
	excludedUserIds: number[],
	removedUserIds: number[],
};

/**
 * What a draft of an edited office keeps: the card as changed, the version of the office the edit
 * started from, the photos of the office removed in the form and the change of the staff. New photos
 * are left out.
 */
declare type OfficeFormEditDraftValues = OfficeFormValues & EditStaffDraft & {
	addressEdited: boolean,
	baseVersion: string,
	removedPhotoIds: number[],
};

/** How the values of one kind of draft are put into a record of the storage and read back. */
declare type OfficeFormDraftFormat<Values> = {
	toRecord: (values: Values) => Values,
	fromRecord: (record: Values & { savedAt: number }) => Values,
};

/**
 * `officeId` names the edited office whose draft it is; without it the draft is the one of a new
 * office. The storage and the clock are taken from outside by the tests alone.
 */
declare type OfficeFormDraftOptions = {
	officeId?: number | null,
	storage?: KeyValueStorage,
	now?: () => number,
};

/**
 * The card of an office as `stafftrack.Office.add` and `stafftrack.Office.update` take it. Working
 * hours are minutes from midnight and travel as a pair or not at all; a card that is being created
 * carries no id.
 */
declare type OfficeDto = {
	id?: number,
	title: string,
	geoRadius?: number,
	latitude?: number,
	longitude?: number,
	address?: string,
	workTimeFrom?: number,
	workTimeTo?: number,
	description?: string,
};

/**
 * Attachment of the file field as the form holds it while and after the upload. A photo the office
 * already has carries `existingPhotoId` and no token.
 */
declare type OfficePhotoFile = {
	token?: string,
	isUploading?: boolean,
	hasError?: boolean,
	existingPhotoId?: number,
	previewUrl?: string,
};

/**
 * The saved office as the server answers with it. Only what the offices tab and the form name is
 * fixed here: the rest of the card belongs to the server and travels through untouched.
 */
declare type OfficeCard = {
	id: number,
	title: string,
};

declare type OfficeFormMode = 'create' | 'edit';

/** The input of the form an existing office is edited from, photos included. */
declare type OfficeFormEditValues = OfficeFormValues & {
	addressEdited?: boolean,
	files: OfficePhotoFile[],
};

/** A field of the card as the edit compares it: the working hours are one field of two ends. */
declare type OfficeCardField = 'title' | 'address' | 'description' | 'geoRadius' | 'workTime';

/**
 * The input after another save of the office: the fresh card becomes what the edit starts from,
 * and `changedByOther` names the fields whose input was replaced by a different value.
 */
declare type ConflictMerge = {
	values: OfficeFormEditValues,
	initialValues: OfficeFormEditValues,
	version: string,
	changedByOther: OfficeCardField[],
};

declare type OfficeCardPhoto = {
	id: number,
	url: string,
	previewUrl: string,
};

/**
 * DTO-01: the card of an existing office as `stafftrack.Office.get` and `stafftrack.Office.update`
 * answer with it. `version` is opaque to the client and travels back exactly as it came.
 */
declare type OfficeEditCard = OfficeCard & {
	address: {
		value: string,
		latitude: number,
		longitude: number,
	},
	geoZoneRadius: number,
	workingHours: { from: string, to: string } | null,
	photos: OfficeCardPhoto[],
	canEdit: boolean,
	version: string,
	assignedCount: number,
	description: string,
};

/** A fresh read of an office; a deleted office is told apart from a failed request. */
declare type LoadOfficeOutcome =
	| { kind: 'loaded', office: OfficeEditCard }
	| { kind: 'notFound' }
	| { kind: 'error' };

/** A photo the office was saved without, as the successful answer reports it. */
declare type OfficePhotoError = {
	code: string,
	message: string,
};

/** The office the new one runs into, named to the employee deciding whether to create it anyway. */
declare type OverlappedOffice = {
	id: number,
	title: string,
	distance: number,
};

/** The overlapped office as the refusal carries it. */
declare type OverlapErrorData = {
	officeId?: number,
	title?: string,
	distance?: number,
};

/**
 * What the staff refusals carry: the limit of the staff or the ceiling of the selection, or the codes
 * the server did not take.
 */
declare type StaffRefusalData = {
	limit?: number,
	codes?: StaffEntity[],
};

/**
 * A refusal of an office action; which data it carries depends on the code. The refusal over
 * changed moves carries DTO-01 of the fresh plan, without the movers themselves.
 */
declare type OfficeActionError = {
	code?: string,
	customData?: OverlapErrorData & StaffRefusalData & StaffPreviewData,
};

/** The envelope both office actions answer with, before their data is read. */
declare type OfficeActionResponse = {
	status?: string,
	data?: unknown,
	errors?: OfficeActionError[],
};

/**
 * The answer of `stafftrack.Office.add` as far as the outcome is read from it. A server older than
 * the feature answers with the card alone, so everything beyond the status is optional here.
 */
declare type AddOfficeResponse = OfficeActionResponse & {
	data?: {
		office?: OfficeCard,
		assigned?: unknown,
		photoErrors?: OfficePhotoError[],
	},
};

/** Id of a selector element as it came: a number for a user, a string such as '5:F' for a department. */
declare type StaffEntityId = number | string;

/** An element of the staff as the server takes it: `type` is the entity id of the selector element. */
declare type StaffEntity = {
	type: string,
	id: StaffEntityId,
};

/** The pair the selector marks an element as selected by. */
declare type StaffSelectedId = [string, StaffEntityId];

/** An element the staff selector closes with; only what the form keeps is named. */
declare type StaffSelectorItem = {
	entityId?: string,
	id?: StaffEntityId,
	title?: string,
	imageUrl?: string,
	customData?: {
		sourceEntity?: {
			shortTitle?: string,
		},
	},
};

/** An element of the staff as the form keeps it and the draft stores it. */
declare type StaffItem = StaffEntity & {
	title: string,
	imageUrl: string | null,
};

/** An employee the new office takes over from another one. */
declare type StaffMover = {
	userId: number,
	name: string,
	avatar: string | null,
	fromOfficeId: number,
	fromOfficeTitle: string,
};

/** A mover as the server answers with it, before the types are checked. */
declare type StaffMoverData = Partial<Record<keyof StaffMover, unknown>>;

/** DTO-01 as the server answers with it, before the types are checked. */
declare type StaffPreviewData = {
	total?: unknown,
	limit?: unknown,
	addedCount?: unknown,
	moversCount?: unknown,
	movesFingerprint?: unknown,
	excludedUserIds?: unknown,
	removedUserIds?: unknown,
};

/**
 * The header of `stafftrack.Office.previewEmployees` and `stafftrack.Office.previewMovers`: how many
 * employees the selection expands to, how many of them join the office and how many are moved from
 * another office, all before the exclusions. A new office is joined by the whole selection; an edited
 * one only by those neither on its staff nor removed. `movesFingerprint` is opaque to the client and
 * empty when nobody is moved; `excludedUserIds` echoes the sent exclusions that are movers of this
 * plan, `removedUserIds` the sent removed who are still on the staff.
 */
declare type StaffPreview = {
	total: number,
	limit: number,
	addedCount: number,
	moversCount: number,
	movesFingerprint: string,
	excludedUserIds: number[],
	removedUserIds: number[],
};

/** The edited office and the people its edit takes off; without an office it is a new one. */
declare type StaffEditParams = {
	officeId?: number,
	removedUserIds?: number[],
};

declare type PreviewEmployeesResponse = OfficeActionResponse & {
	data?: StaffPreviewData,
};

/** The counters of the staff field after the exclusions, and the exclusions sent with the staff. */
declare type DerivedStaff = {
	count: number | null,
	excluded: number[],
	moversCount: number,
};

/**
 * The preview the form takes over and the exclusions the server kept for it; for an edit also the
 * removed that are still on the staff, when the preview was asked with them.
 */
declare type AdoptedPreview = {
	preview: StaffPreview,
	excludedUserIds: number[],
	removedUserIds?: number[],
};

/** The marks of an edit as a preview or a save was sent with them, to be matched with the echo. */
declare type SentStaffMarks = {
	excludedUserIds: number[],
	removedUserIds: number[],
};

/**
 * The data of every page request of the movers sheet; the exclusions and the removed are sorted
 * ascending. The office and the removed are sent for an edited office alone.
 */
declare type MoversActionParams = {
	entities: StaffEntity[],
	excludedUserIds: number[],
	officeId?: number,
	removedUserIds?: number[],
};

/** The staff field of an edited office: the staff after the save, and the changes it is made of. */
declare type EditStaffSummary = {
	count: number,
	added: number,
	removed: number,
	moved: number,
};

/** DTO-02: a page of the movers with the DTO-01 header of the plan it was built from. */
declare type MoversPageData = StaffPreviewData & {
	items?: unknown,
	hasMore?: unknown,
};

declare type MoversPageResponse = OfficeActionResponse & {
	data?: MoversPageData,
};

/** A row of the movers sheet, keyed by the employee; `isExcluded` is set from the form on every draw. */
declare type MoverRow = StaffMover & {
	id: number,
	isExcluded: boolean,
};

/** The refusals the preview and the save of an office share. */
declare type StaffRefusal =
	| { kind: 'tooMany', limit: number }
	| { kind: 'tooManyCodes' }
	| { kind: 'unsupported', codes: StaffEntity[] }
	| { kind: 'selectionTooLarge', limit: number }
	| { kind: 'network' };

/** What became of a preview request; the form never reads the response itself. */
declare type PreviewOutcome =
	| { kind: 'preview', preview: StaffPreview }
	| StaffRefusal
	| { kind: 'error' };

/** What became of a page request of the movers sheet. */
declare type MoversPageOutcome =
	| { kind: 'page', header: StaffPreview, items: Omit<MoverRow, 'isExcluded'>[], hasMore: boolean }
	| StaffRefusal
	| { kind: 'error' };

/** What the staff selector is opened with; it reports the elements it is closed with. */
declare type StaffSelectorOptions = {
	selection: StaffItem[],
	parentWidget: LayoutWidget,
	onClose: (selectorItems: StaffSelectorItem[] | null) => void,
};

declare type StaffStatus = 'ready' | 'loading' | 'error';

/**
 * Why the staff is not counted: a refusal of the preview, a failed request, or a selection longer
 * than the server takes, found before sending. The refused elements are kept by their titles.
 */
declare type StaffFailure =
	| { kind: 'selectionTooLong' }
	| { kind: 'tooMany', limit: number }
	| { kind: 'selectionTooLarge', limit: number }
	| { kind: 'tooManyCodes' }
	| { kind: 'unsupported', titles: string[] }
	| { kind: 'network' }
	| { kind: 'error' };

/**
 * What the staff field shows, derived by the form. `count` is null until the server has counted the
 * selection; `onRetry` is set for a lost connection and for a failed count.
 */
declare type StaffFieldValue = {
	selectedCount: number,
	count: number | null,
	moversCount: number,
	isLoading: boolean,
	error: string | null,
	onRetry: (() => void) | null,
};

/**
 * The staff field of an edited office: the staff after the save and its changes, and whether they
 * are only shown after a save of unknown outcome.
 */
declare type EditStaffFieldValue = StaffFieldValue & {
	summary: EditStaffSummary,
	isLocked: boolean,
};

/**
 * `mode` is `create` unless stated: the chip picks the staff in the selector, and with a `title` of
 * its own the field is the add block of the staff screen. In `edit` the chip shows `summary.count`
 * and calls `onOpen`, the changes are named under it, and `isLocked` explains why they are only shown.
 */
declare type StaffFieldProps = StaffFieldValue & {
	title?: string,
	mode?: OfficeFormMode,
	summary?: EditStaffSummary,
	isLocked?: boolean,
	disabled?: boolean,
	testId?: string,
	style?: ElementStyle,
	onOpen?: () => void,
	onOpenSelector?: () => void,
	onOpenMovers?: () => void,
};

/** `review` shows the movers from the field; `confirm` adds the button that lets the save go on. */
declare type MoversSheetMode = 'review' | 'confirm';

/**
 * The preview and the exclusions stay with the form: the sheet reads them through the getters and
 * keeps no copy. `onToggle` excludes a mover or brings them back; `onCountsChanged` hands over the
 * header of a fresh list; `onRefused` gets a staff refusal, after which the sheet is closed;
 * `onConfirm` gets the fingerprint of the list shown; `onDismiss` is called when the sheet is closed
 * in any way but the confirmation. An edited office is named by `officeId`: every request carries it
 * with the removed as they are at the request, and while `isLocked` the marks are only shown.
 */
declare type MoversSheetOptions = {
	mode: MoversSheetMode,
	selection: StaffItem[],
	getPreview: () => StaffPreview | null,
	getExcludedUserIds: () => number[],
	officeId?: number,
	getRemovedUserIds?: () => number[],
	isLocked?: () => boolean,
	parentWidget?: LayoutWidget,
	onToggle?: (userId: number) => void,
	onCountsChanged?: (adopted: AdoptedPreview) => void,
	onRefused?: (refusal: StaffRefusal) => void,
	onConfirm?: (movesFingerprint: string) => void,
	onDismiss?: () => void,
};

declare type MoversSheetProps = Omit<MoversSheetOptions, 'parentWidget'> & {
	layoutWidget: LayoutWidget,
};

/** A part of the movers sheet that is drawn again on its own: `renderContent` reads the sheet. */
declare type MoversSheetSlotProps = {
	renderContent: () => object | null,
	ref?: (ref: object) => void,
};

/** What the list hands to a row of the movers sheet. */
declare type MoverItemProps = {
	item: MoverRow,
	params: { onToggle?: (userId: number) => void },
	forwardRef?: (ref: object) => void,
};

/** An employee of the saved staff of the office as `stafftrack.Office.listEmployees` answers with it. */
declare type OfficeEmployee = {
	id: number,
	name: string,
	avatar: string | null,
	workPosition: string | null,
	presence: string | null,
};

/** A page of `stafftrack.Office.listEmployees`: the saved staff, 20 at a time, continued from `nextAfterUserId`. */
declare type OfficeEmployeesResponse = OfficeActionResponse & {
	data?: {
		employees?: OfficeEmployee[],
		nextAfterUserId?: number,
		hasMore?: boolean,
	},
};

/**
 * The add block of the staff screen as the form derives it: `added` and `moved` are counted after the
 * exclusions, and `added` is null until the server has counted the selection.
 */
declare type StaffSheetSummary = {
	selectedCount: number,
	added: number | null,
	moved: number,
	isLoading: boolean,
	error: string | null,
	onRetry: (() => void) | null,
};

/**
 * The changes of the staff stay with the form: the screen reads them through the getters and keeps
 * no copy. `onToggleRemoved` takes a person off the staff or brings them back; the selector and the
 * movers are opened by the form over the widget of the screen; `bindSheet` gets the screen once it is
 * shown, for the form to `refresh` it, and null once it is closed.
 */
declare type StaffSheetOptions = {
	officeId: number,
	parentWidget?: LayoutWidget,
	getSummary: () => StaffSheetSummary,
	getRemovedUserIds: () => number[],
	isLocked: () => boolean,
	onToggleRemoved: (userId: number) => void,
	onOpenSelector: (sheetWidget: LayoutWidget) => void,
	onOpenMovers: (sheetWidget: LayoutWidget) => void,
	bindSheet: (sheet: IStaffSheet | null) => void,
};

declare type StaffSheetProps = Omit<StaffSheetOptions, 'parentWidget'> & {
	layoutWidget: LayoutWidget,
};

/** What the form asks of an open staff screen. */
declare interface IStaffSheet {
	refresh(): void;
}

/** A row of the staff screen, keyed by the employee; `isRemoved` is set from the form on every draw. */
declare type StaffMemberRow = Pick<OfficeEmployee, 'id' | 'name' | 'avatar' | 'workPosition'> & {
	isRemoved: boolean,
};

/** What the list hands to a row of the staff screen. */
declare type StaffMemberItemProps = {
	item: StaffMemberRow,
	params: {
		onToggle?: (userId: number) => void,
		isLocked?: () => boolean,
	},
	forwardRef?: (ref: object) => void,
};

/**
 * `confirmGeoOverlap` is a decision here and a string on the wire: the transport serializes it, so
 * the form states the decision and never the spelling the server expects. The spelling of the wire
 * is taken as well, for a caller that already speaks it.
 */
declare type AddOfficeParams = {
	officeDto: OfficeDto,
	photoTokens?: string[],
	confirmGeoOverlap?: boolean | 'Y',
	staff?: OfficeStaffPayload | null,
	addressEdited?: boolean,
};

/**
 * The staff a new office is saved with: the exclusions of the form, and the fingerprint of the moves
 * exactly as the current preview gave it.
 */
declare type OfficeStaffPayload = {
	entities: StaffEntity[],
	excludedUserIds: number[],
	movesFingerprint: string,
};

/**
 * The change of the staff an edited office is saved with: the elements to add, the people to take
 * off, and the exclusions and the fingerprint of the moves as for a new office.
 */
declare type OfficeStaffChangePayload = OfficeStaffPayload & {
	removedUserIds: number[],
};

/**
 * What became of the request, and nothing beyond it: the form picks the phrases and never reads
 * the response itself.
 */
declare type AddOfficeOutcome =
	| { kind: 'created', office: OfficeCard, assigned: number, photoErrors: OfficePhotoError[] }
	| { kind: 'invalidDescription' }
	| { kind: 'overlap', office: OverlappedOffice }
	| { kind: 'movesChanged', preview: StaffPreview }
	| StaffRefusal
	| { kind: 'saveFailed' }
	| { kind: 'error', codes: string[] };

/**
 * The whole card with its id replaces the saved one; `removedPhotoIds` are photos of the office
 * removed in the form, applied by the server only together with the card, and so is `staff`.
 */
declare type UpdateOfficeParams = {
	officeDto: OfficeDto & { id: number },
	version: string,
	saveAttemptKey: string,
	photoTokens?: string[],
	removedPhotoIds?: number[],
	confirmGeoOverlap?: boolean | 'Y',
	staff?: OfficeStaffChangePayload | null,
	addressEdited?: boolean,
};

declare type UpdateOfficeResponse = OfficeActionResponse & {
	data?: {
		office?: OfficeEditCard,
		photoErrors?: OfficePhotoError[],
		alreadySaved?: boolean,
	},
};

/**
 * `alreadySaved` marks a repeat of a save attempt the server had already written: nothing is written
 * again. `error` also covers a busy office, a card the server refused as invalid, a refused key and
 * too many people taken off at once, told by its code.
 */
declare type UpdateOfficeOutcome =
	| { kind: 'updated', office: OfficeEditCard, photoErrors: OfficePhotoError[], alreadySaved: boolean }
	| { kind: 'invalidDescription' }
	| { kind: 'overlap', office: OverlappedOffice }
	| { kind: 'movesChanged', preview: StaffPreview }
	| { kind: 'conflict' }
	| { kind: 'notFound' }
	| { kind: 'accessDenied' }
	| { kind: 'saveFailed' }
	| StaffRefusal
	| { kind: 'error', codes: string[] };

/** Working hours of the office as the field reports the pair back, minutes from midnight. */
declare type WorkHoursValue = {
	from: number | null,
	to: number | null,
};

declare type RadiusFieldProps = {
	value?: number | null,
	disabled?: boolean,
	testId?: string,
	style?: ElementStyle,
	onChange?: (radius: number) => void,
};

/** `error` is the phrase of the pair: set, it marks both ends and is shown at the missing one. */
declare type WorkHoursFieldProps = {
	from?: number | null,
	to?: number | null,
	error?: string | null,
	/** the end falls on the next day, and the field marks it under the end */
	isNextDay?: boolean,
	disabled?: boolean,
	testId?: string,
	style?: ElementStyle,
	onChange?: (value: WorkHoursValue) => void,
};

/** `coords` are [latitude, longitude]; the map is mounted only while they are filled. */
declare type MiniMapProps = {
	coords?: number[] | null,
	photoUrl?: string | null,
	testId?: string,
	style?: ElementStyle,
};

/** `onChange` gets the text the field took: a refused change is not handed over, a cut paste comes cut. */
declare type OfficeDescriptionFieldProps = {
	testId: string,
	value: string,
	errorText?: string | null,
	onChange: (description: string) => void,
};

/** `refusedChanges` only counts the refusals, so that each of them draws the field anew. */
declare type OfficeDescriptionFieldState = {
	isTruncated: boolean,
	refusedChanges: number,
};

/**
 * Why a field was refused, by the codes of `OfficeFormErrorCode`: the check itself says nothing to
 * the employee, the form turns a code into a phrase and hands it to the field.
 */
declare type OfficeFormErrors = {
	title?: string,
	address?: string,
	description?: string,
	workTime?: string,
};

/** What the form asks of the fields it keeps a reference to. */
declare type OfficeFormFieldRef = {
	setError: (message: string) => void,
};

/** The photo field names the refusal of a failed upload at the photo itself. */
declare type OfficeFileFieldRef = {
	validate: () => boolean,
};

/** The address field is also reopened at its editor, the only place a point comes from. */
declare type OfficeAddressFieldRef = OfficeFormFieldRef & {
	openEditor: (mode: string) => void,
};

/**
 * What the offices tab states when it opens the form for a new office, and the card of an office
 * when it opens the form to edit it. The edit takes the office the card has just read; without it
 * the form is not opened. `onOfficeUpdated` goes without an office when the right to edit is lost.
 */
declare type OfficeFormOpenOptions = {
	mode?: OfficeFormMode,
	parentWidget?: LayoutWidget,
	onOfficeCreated?: (office: OfficeCard) => void,
	office?: OfficeEditCard,
	onOfficeUpdated?: (office?: OfficeEditCard) => void,
	onOfficeGone?: () => void,
	reloadOffice?: () => Promise<LoadOfficeOutcome>,
};

declare type OfficeFormProps = Omit<OfficeFormOpenOptions, 'mode'> & {
	mode: OfficeFormMode,
	layoutWidget: LayoutWidget,
};

/** `files` is the value of the photo field as it reports it back. */
declare type OfficeFormState = {
	title: string,
	address: OfficeAddressValue | null,
	addressEdited: boolean,
	geoRadius: number,
	workTimeFrom: number | null,
	workTimeTo: number | null,
	files: OfficePhotoFile[],
	staffSelection: StaffItem[],
	excludedUserIds: number[],
	removedUserIds: number[],
	isSubmitting: boolean,
	workTimeError: string | null,
	descriptionError: string | null,
	staffPreview: StaffPreview | null,
	staffStatus: StaffStatus,
	staffFailure: StaffFailure | null,
};

declare type OfficeFormViewProps = {
	isEditMode: boolean,
	values: OfficeFormValues,
	files: OfficePhotoFile[],
	workTimeError: string | null,
	isWorkTimeNextDay?: boolean,
	description: string,
	descriptionError: string | null,
	staff: StaffFieldValue | EditStaffFieldValue,
	isStaffReady: boolean,
	isSubmitting: boolean,
	hasUploadingPhotos: boolean,
	testId: (suffix?: string) => string,
	parentWidget: LayoutWidget,
	bindTitleFieldRef: (ref: OfficeFormFieldRef) => void,
	bindAddressFieldRef: (ref: OfficeAddressFieldRef) => void,
	bindFileFieldRef: (ref: OfficeFileFieldRef) => void,
	validateTitle: () => string | null,
	validateAddress: () => string | null,
	onChangeTitle: (title: string) => void,
	onChangeAddress: (address: OfficeAddressValue) => void,
	onChangeDescription: (description: string) => void,
	onChangeRadius: (geoRadius: number) => void,
	onOpenStaffSelector: () => void,
	onOpenMovers: () => void,
	onOpenStaff: () => void,
	onChangeWorkHours: (value: WorkHoursValue) => void,
	onChangeFiles: (files: OfficePhotoFile[]) => void,
	onSubmit: () => void,
};
