export const FormMode = Object.freeze({
	Create: 'create',
	Edit: 'edit',
});

export type FormModeCode = typeof FormMode[keyof typeof FormMode];

export type FormModeSettings = {
	titleKey: string,
	saveButtonKey: string,
	overlapKey: string,
	overlapConfirmKey: string,
	commonErrorKey: string,
	successKey: string,
	photoErrorsKey: string,
	saveMethod: 'add' | 'update',
};

export const FormModes: Readonly<Record<FormModeCode, FormModeSettings>> = Object.freeze({
	[FormMode.Create]: {
		titleKey: 'STAFFTRACK_OFFICE_FORM_CREATE_TITLE',
		saveButtonKey: 'STAFFTRACK_OFFICE_FORM_CREATE_SAVE_BUTTON',
		overlapKey: 'STAFFTRACK_OFFICE_FORM_CREATE_OVERLAP',
		overlapConfirmKey: 'STAFFTRACK_OFFICE_FORM_CREATE_OVERLAP_CONFIRM_BUTTON',
		commonErrorKey: 'STAFFTRACK_OFFICE_FORM_CREATE_COMMON_ERROR',
		successKey: 'STAFFTRACK_OFFICE_FORM_CREATE_SUCCESS',
		photoErrorsKey: 'STAFFTRACK_OFFICE_FORM_CREATE_SUCCESS_WITHOUT_PHOTOS',
		saveMethod: 'add',
	},
	[FormMode.Edit]: {
		titleKey: 'STAFFTRACK_OFFICE_FORM_EDIT_TITLE',
		saveButtonKey: 'STAFFTRACK_OFFICE_FORM_EDIT_SAVE_BUTTON',
		overlapKey: 'STAFFTRACK_OFFICE_FORM_EDIT_OVERLAP',
		overlapConfirmKey: 'STAFFTRACK_OFFICE_FORM_EDIT_OVERLAP_CONFIRM_BUTTON',
		commonErrorKey: 'STAFFTRACK_OFFICE_FORM_EDIT_COMMON_ERROR',
		successKey: 'STAFFTRACK_OFFICE_FORM_EDIT_SUCCESS',
		photoErrorsKey: 'STAFFTRACK_OFFICE_FORM_EDIT_SUCCESS_WITHOUT_PHOTOS',
		saveMethod: 'update',
	},
});

export const EditMessageKey = Object.freeze({
	Gone: 'STAFFTRACK_OFFICE_FORM_EDIT_GONE',
	AccessDenied: 'STAFFTRACK_OFFICE_FORM_EDIT_ACCESS_DENIED',
	PhotoLimit: 'STAFFTRACK_OFFICE_FORM_EDIT_SUCCESS_PHOTO_LIMIT',
	ConflictFields: 'STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_FIELDS',
	ConflictPhotosDropped: 'STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_PHOTOS_DROPPED',
	ConflictGeneric: 'STAFFTRACK_OFFICE_FORM_EDIT_CONFLICT_GENERIC',
	ExistingPhotoName: 'STAFFTRACK_OFFICE_FORM_EXISTING_PHOTO_NAME',
	ConflictField: Object.freeze({
		title: 'STAFFTRACK_OFFICE_FORM_CONFLICT_FIELD_TITLE',
		address: 'STAFFTRACK_OFFICE_FORM_CONFLICT_FIELD_ADDRESS',
		geoRadius: 'STAFFTRACK_OFFICE_FORM_CONFLICT_FIELD_RADIUS',
		workTime: 'STAFFTRACK_OFFICE_FORM_CONFLICT_FIELD_WORK_TIME',
	}),
});

export type GeoRadius = 30 | 50 | 100 | 300;

export const GEO_RADII: ReadonlyArray<GeoRadius> = Object.freeze([30, 50, 100, 300]);

export const DEFAULT_GEO_RADIUS: GeoRadius = 50;
