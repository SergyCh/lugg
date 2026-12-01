import { type GeoRadius } from '../../const/form-mode';

export type MapPoint = {
	latitude: number,
	longitude: number,
};

export type OfficeFormValues = {
	title: string,
	point: MapPoint | null,
	addressText: string,
	geoRadius: GeoRadius,
	workTimeFrom: number | null,
	workTimeTo: number | null,
};

export type OfficeCardField = 'title' | 'address' | 'geoRadius' | 'workTime';

export type OfficeFormField = OfficeCardField | 'staff';

export type OfficeFormFieldErrors = Partial<Record<OfficeFormField, string>>;

export type OfficeFormOverlap = {
	officeId: number,
	title: string,
	distance: number,
};

export type ExistingPhoto = {
	id: number,
	url: string,
	previewUrl: string,
};

export type OfficeEditState = {
	officeId: number,
	version: string,
	values: OfficeFormValues,
	photos: ExistingPhoto[],
};

// The id is the one the uploader gives its file
export type OfficeFormPhoto =
	| { id: string, status: 'uploading' }
	| { id: string, status: 'failed' }
	| { id: string, status: 'complete', token: string }
;

export type OfficeFormEdit = {
	officeId: number,
	version: string,
	saveAttemptKey: string,
};

export type OfficeFormConflict = {
	fields: OfficeCardField[],
	droppedPhotoCount: number,
};

export type ConflictMerge = {
	values: OfficeFormValues,
	initial: OfficeFormValues,
	initialPhotos: ExistingPhoto[],
	removedPhotoIds: number[],
	version: string,
	changedFields: OfficeCardField[],
	droppedPhotoIds: string[],
};

export type OfficeFormState = {
	initial: OfficeFormValues,
	current: OfficeFormValues,
	fieldErrors: OfficeFormFieldErrors,
	commonError: string | null,
	overlap: OfficeFormOverlap | null,
	isSaving: boolean,
	isSaved: boolean,
	photos: OfficeFormPhoto[],
	edit: OfficeFormEdit | null,
	initialPhotos: ExistingPhoto[],
	removedPhotoIds: number[],
	droppedPhotoIds: string[],
	conflict: OfficeFormConflict | null,
	addressEdited: boolean,
};
