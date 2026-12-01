/** Options of `CheckInDescriptionEditor.open`. */
declare type CheckInDescriptionEditorOpenOptions = {
	parentWidget: LayoutWidget,
	description?: string,
	files?: CheckInDescriptionFile[],
	dialogId?: string | null,
	dialogName?: string | null,
	dialogAvatar?: string | null,
	onChange?: ((draft: CheckInDescriptionDraft) => void) | null,
	onFilesUpdate?: ((files: CheckInDescriptionFile[]) => void) | null,
};

declare type CheckInDescriptionEditorProps = {
	layoutWidget: LayoutWidget,
	description?: string,
	files?: CheckInDescriptionFile[],
	dialogId?: string | null,
	dialogName?: string | null,
	dialogAvatar?: string | null,
	onChange?: ((draft: CheckInDescriptionDraft) => void) | null,
	onFilesUpdate?: ((files: CheckInDescriptionFile[]) => void) | null,
};

/**
 * The description is missing here on purpose: it lives in a field of the editor, because a state
 * refreshed by a debounce loses the tail of a fast input.
 */
declare type CheckInDescriptionEditorState = {
	files: CheckInDescriptionFile[],
	dialogId: string | null,
	dialogName: string | null,
	dialogAvatar?: string | null,
};

/**
 * Payload of `onChange` - the draft returned to the hosting block on closing. `hasUploadingFiles`
 * comes from the file field: only the editor holds it, and the block needs the flag to keep the
 * check-in from leaving without a part of the attachments.
 *
 * The flag of the draft is a snapshot of the moment of the closing. An upload that finishes later
 * is reported separately, through `onFilesUpdate`.
 */
declare type CheckInDescriptionDraft = {
	description: string,
	files: CheckInDescriptionFile[],
	hasUploadingFiles: boolean,
	dialogId: string | null,
	dialogName: string | null,
	dialogAvatar?: string | null,
};

/** Fields of the file of the file field the editor reads. */
declare type CheckInDescriptionFile = {
	id?: string | number,
	token?: string,
	posterToken?: string,
	isDiskFile?: boolean,
	isUploading?: boolean,
	hasError?: boolean,
};

/** Surface of the file field ref the editor relies on. */
declare type CheckInDescriptionFileFieldRef = {
	hasUploadingFiles: (checkUuid?: boolean) => boolean,
	queuedValue: CheckInDescriptionFile[] | null,
	preparedValue: CheckInDescriptionFile[] | null,
};

/** Props of the field of the description - the part of the props of the view it reads. */
declare type CheckInDescriptionInputProps = {
	testId: (suffix?: string) => string,
	description: string,
	hasInputError: boolean,
	maxLength: number,
	remainderCharacters: number,
	onChangeDescription: (description: string) => void,
};

/** The height the field is drawn to: the place the sheet leaves it, measured on the layout. */
declare type CheckInDescriptionInputState = {
	height: number,
};

declare type CheckInDescriptionEditorViewProps = {
	testId: (suffix?: string) => string,
	description: string,
	files: CheckInDescriptionFile[],
	dialogName: string | null,
	hasInputError: boolean,
	maxLength: number,
	remainderCharacters: number,
	canUploadFiles: boolean,
	isSaveDisabled: boolean,
	parentWidget: LayoutWidget,
	onChangeDescription: (description: string) => void,
	onChangeFiles: (files: CheckInDescriptionFile[]) => void,
	fileFieldRef: (ref: CheckInDescriptionFileFieldRef) => void,
	onOpenChat: () => void,
	onSave: () => void,
};
