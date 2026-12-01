import { mapOfficeToEditState } from '../../infrastructure/service/office-service/mappers';
import { type EditableOffice } from '../../infrastructure/service/office-service/types';
import { MAX_PHOTO_COUNT } from '../../model/office-form/office-form';
import {
	type ConflictMerge,
	type ExistingPhoto,
	type MapPoint,
	type OfficeCardField,
	type OfficeFormValues,
} from '../../model/office-form/types';

const POINT_PRECISION = 7;

type MergedField = {
	field: OfficeCardField,
	// Two values of the field are the same when their normal forms are
	normalize: (values: OfficeFormValues) => string,
	pick: (values: OfficeFormValues) => Partial<OfficeFormValues>,
};

function copyPoint(point: MapPoint | null): MapPoint | null
{
	return point === null ? null : { ...point };
}

function normalizePoint(point: MapPoint | null): string[] | null
{
	return point === null ? null : [point.latitude.toFixed(POINT_PRECISION), point.longitude.toFixed(POINT_PRECISION)];
}

// The address text and its point move together, and so do both ends of the working day
const MERGED_FIELDS: ReadonlyArray<MergedField> = Object.freeze([
	{
		field: 'title',
		normalize: (values: OfficeFormValues) => values.title.trim(),
		pick: (values: OfficeFormValues) => ({ title: values.title }),
	},
	{
		field: 'address',
		normalize: (values: OfficeFormValues) => {
			return JSON.stringify([values.addressText.trim(), normalizePoint(values.point)]);
		},
		pick: (values: OfficeFormValues) => ({ addressText: values.addressText, point: copyPoint(values.point) }),
	},
	{
		field: 'geoRadius',
		normalize: (values: OfficeFormValues) => String(values.geoRadius),
		pick: (values: OfficeFormValues) => ({ geoRadius: values.geoRadius }),
	},
	{
		field: 'workTime',
		normalize: (values: OfficeFormValues) => JSON.stringify([values.workTimeFrom, values.workTimeTo]),
		pick: (values: OfficeFormValues) => ({ workTimeFrom: values.workTimeFrom, workTimeTo: values.workTimeTo }),
	},
]);

/**
 * A field someone else changed takes their value even over the input of the user, the rest keep the input.
 * New photos that no longer fit the limit are dropped from the last added; existing photos never are.
 */
export function mergeOnConflict(
	base: OfficeFormValues,
	mine: OfficeFormValues,
	removedPhotoIds: number[],
	newPhotoIds: string[],
	fresh: EditableOffice,
): ConflictMerge
{
	const theirs = mapOfficeToEditState(fresh);
	let values: OfficeFormValues = { ...mine, point: copyPoint(mine.point) };
	const changedFields: OfficeCardField[] = [];
	for (const { field, normalize, pick } of MERGED_FIELDS)
	{
		const theirValue = normalize(theirs.values);
		if (theirValue !== normalize(base))
		{
			values = { ...values, ...pick(theirs.values) };
			if (theirValue !== normalize(mine))
			{
				changedFields.push(field);
			}
		}
	}

	const theirPhotoIds = new Set(theirs.photos.map((photo: ExistingPhoto) => photo.id));
	const stillRemovedIds = removedPhotoIds.filter((photoId: number) => theirPhotoIds.has(photoId));
	const shownCount = theirs.photos.filter((photo: ExistingPhoto) => !stillRemovedIds.includes(photo.id)).length;
	const freeSlots = Math.max(0, MAX_PHOTO_COUNT - shownCount);

	return {
		values,
		initial: theirs.values,
		initialPhotos: theirs.photos,
		removedPhotoIds: stillRemovedIds,
		version: fresh.version,
		changedFields,
		droppedPhotoIds: newPhotoIds.slice(freeSlots),
	};
}
