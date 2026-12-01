declare type CheckInFormOpenOptions = {
	parentWidget?: object,
	dialogId?: string | null,
	dialogName?: string | null,
	analyticsElement?: string | null,
};

declare type CheckInFormProps = {
	layoutWidget: object,
	dialogId?: string | null,
	dialogName?: string | null,
	source?: string | null,
	chatExpected?: boolean,
	analyticsElement?: string | null,
	loadingViewStyle?: object,
	title?: string | null,
	onCheckInSent?: (() => void) | null,
	successToastToken?: string | null,
};

declare type CheckInFormFile = {
	token?: string,
	posterToken?: string,
	isDiskFile?: boolean,
	id?: string | number,
	hasError?: boolean,
};

declare type CheckInFormState = {
	isLoading: boolean,
	isDisabled: boolean,
	isSubmitting: boolean,
	isUnavailable: boolean,
	isPositionUnavailable: boolean,
	snapshotUrl: string | null,
	address: string | null,
	files: CheckInFormFile[],
	dialogId: string | null,
	dialogName: string | null,
};

declare type CheckInViewProps = {
	snapshotUrl: string | null,
	address: string | null,
	files: CheckInFormFile[],
	dialogName: string | null,
	isSubmitting: boolean,
	title?: string | null,
	testId: (suffix?: string) => string,
	hasInputError: boolean,
	hasUploadingFiles: boolean,
	remainderCharacters: number,
	onChangeDescription: (description: string) => void,
	canUploadFiles: boolean,
	onChangeFiles: (files: CheckInFormFile[]) => void,
	fileFieldRef: (ref: object) => void,
	onRef: (ref: object) => void,
	scrollViewRef?: (ref: object | null) => void,
	parentWidget: object,
	onOpenChat: () => void,
	onClearChat: () => void,
	onSendCheckIn: () => void,
};

declare type LoadingViewProps = {
	testId?: (suffix?: string) => string,
	onRef: (ref: object) => void,
	scrollViewRef?: (ref: object | null) => void,
	style: object,
	title?: string | null,
};
