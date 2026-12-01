import { defineStore } from 'ui.vue3.pinia';

import { DEFAULT_GEO_RADIUS } from '../../const/form-mode';

import {
	type ConflictMerge,
	type ExistingPhoto,
	type MapPoint,
	type OfficeEditState,
	type OfficeFormConflict,
	type OfficeFormField,
	type OfficeFormFieldErrors,
	type OfficeFormOverlap,
	type OfficeFormPhoto,
	type OfficeFormState,
	type OfficeFormValues,
} from './types';

export const MAX_PHOTO_COUNT = 10;

function createEmptyValues(): OfficeFormValues
{
	return {
		title: '',
		point: null,
		addressText: '',
		geoRadius: DEFAULT_GEO_RADIUS,
		workTimeFrom: null,
		workTimeTo: null,
	};
}

function copyValues(values: OfficeFormValues): OfficeFormValues
{
	return {
		...values,
		point: values.point === null ? null : { ...values.point },
	};
}

function copyPhotos(photos: ExistingPhoto[]): ExistingPhoto[]
{
	return photos.map((photo: ExistingPhoto) => ({ ...photo }));
}

// The uploader may report its tiles in any order, the form keeps the order they were added in
function orderByAddition(photos: OfficeFormPhoto[], known: OfficeFormPhoto[]): OfficeFormPhoto[]
{
	const knownIds = known.map((photo: OfficeFormPhoto) => photo.id);
	const positionOf = (photo: OfficeFormPhoto): number => {
		const index = knownIds.indexOf(photo.id);

		return index === -1 ? knownIds.length : index;
	};

	return [...photos].sort((first, second) => positionOf(first) - positionOf(second));
}

function arePointsEqual(first: MapPoint | null, second: MapPoint | null): boolean
{
	if (first === null || second === null)
	{
		return first === second;
	}

	return first.latitude === second.latitude && first.longitude === second.longitude;
}

function areValuesEqual(first: OfficeFormValues, second: OfficeFormValues): boolean
{
	return first.title.trim() === second.title.trim()
		&& first.addressText.trim() === second.addressText.trim()
		&& arePointsEqual(first.point, second.point)
		&& first.geoRadius === second.geoRadius
		&& first.workTimeFrom === second.workTimeFrom
		&& first.workTimeTo === second.workTimeTo;
}

export const useOfficeFormStore = defineStore('stafftrackOfficeForm', {
	state: (): OfficeFormState => ({
		initial: createEmptyValues(),
		current: createEmptyValues(),
		fieldErrors: {},
		commonError: null,
		overlap: null,
		isSaving: false,
		isSaved: false,
		photos: [],
		edit: null,
		initialPhotos: [],
		removedPhotoIds: [],
		droppedPhotoIds: [],
		conflict: null,
		addressEdited: false,
	}),
	getters: {
		hasUnsavedChanges: (state: OfficeFormState): boolean => {
			return state.photos.length > 0
				|| state.removedPhotoIds.length > 0
				|| !areValuesEqual(state.current, state.initial);
		},
		arePhotosReady: (state: OfficeFormState): boolean => {
			return state.photos.every((photo: OfficeFormPhoto) => photo.status === 'complete');
		},
		photoTokens: (state: OfficeFormState): string[] => {
			return state.photos.flatMap((photo: OfficeFormPhoto) => {
				return photo.status === 'complete' && !state.droppedPhotoIds.includes(photo.id) ? [photo.token] : [];
			});
		},
		shownPhotos: (state: OfficeFormState): ExistingPhoto[] => {
			return state.initialPhotos.filter((photo: ExistingPhoto) => !state.removedPhotoIds.includes(photo.id));
		},
	},
	actions: {
		init(values: OfficeFormValues | null): void
		{
			const initial = values ?? createEmptyValues();

			this.initial = copyValues(initial);
			this.current = copyValues(initial);
			this.addressEdited = false;
		},
		initEdit(state: OfficeEditState, saveAttemptKey: string): void
		{
			this.init(state.values);
			this.edit = { officeId: state.officeId, version: state.version, saveAttemptKey };
			this.initialPhotos = copyPhotos(state.photos);
		},
		setValues(values: Partial<OfficeFormValues>): void
		{
			const next = { ...this.current, ...values };
			// The server checked the overlap for the previous geozone only
			if (!arePointsEqual(next.point, this.current.point) || next.geoRadius !== this.current.geoRadius)
			{
				this.overlap = null;
			}

			this.current = next;
		},
		setAddressEdited(isEdited: boolean): void
		{
			this.addressEdited = isEdited;
		},
		setFieldErrors(errors: OfficeFormFieldErrors): void
		{
			this.fieldErrors = { ...errors };
		},
		// The errors object stays the same, so the form does not move the focus to the next error
		clearFieldError(field: OfficeFormField): void
		{
			delete this.fieldErrors[field];
		},
		setCommonError(error: string | null): void
		{
			this.commonError = error;
		},
		setOverlap(overlap: OfficeFormOverlap | null): void
		{
			this.overlap = overlap;
		},
		setSaving(isSaving: boolean): void
		{
			this.isSaving = isSaving;
		},
		setSaved(isSaved: boolean): void
		{
			this.isSaved = isSaved;
		},
		setPhotos(photos: OfficeFormPhoto[]): void
		{
			this.photos = orderByAddition(photos, this.photos);
		},
		markPhotoRemoved(photoId: number): void
		{
			if (!this.removedPhotoIds.includes(photoId))
			{
				this.removedPhotoIds = [...this.removedPhotoIds, photoId];
			}
		},
		applyConflict(merge: ConflictMerge): void
		{
			this.initial = copyValues(merge.initial);
			this.current = copyValues(merge.values);
			this.initialPhotos = copyPhotos(merge.initialPhotos);
			this.removedPhotoIds = [...merge.removedPhotoIds];
			if (this.edit !== null)
			{
				this.edit = { ...this.edit, version: merge.version };
			}

			this.photos = this.photos.filter((photo: OfficeFormPhoto) => !merge.droppedPhotoIds.includes(photo.id));
			this.droppedPhotoIds = [...merge.droppedPhotoIds];
			this.conflict = { fields: [...merge.changedFields], droppedPhotoCount: merge.droppedPhotoIds.length };
			this.overlap = null;
			this.fieldErrors = {};
		},
		clearDroppedPhotos(): void
		{
			this.droppedPhotoIds = [];
		},
		setConflict(conflict: OfficeFormConflict | null): void
		{
			this.conflict = conflict;
		},
	},
});
