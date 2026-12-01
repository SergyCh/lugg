/**
 * @module stafftrack/layout/check-in-v3/office-form/src/edit-values
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/edit-values', (require, exports, module) => {
	const { Type } = require('type');
	const { AddressValueConverter } = require('layout/ui/fields/address');
	const { isEqual } = require('utils/object');
	const { withCurrentDomain } = require('utils/url');
	const { buildRemovedPhotoIds } = require('stafftrack/layout/check-in-v3/office-form/src/payload');

	const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
	const MINUTES_IN_HOUR = 60;
	const HOURS_IN_DAY = 24;

	// the office keeps images alone, and the field shows a preview only for a type it knows as an image
	const EXISTING_PHOTO_TYPE = 'image/jpeg';

	const COORDS_PRECISION = 7;

	/**
	 * @param {?string} time "HH:MM"
	 * @return {?number} minutes from midnight
	 */
	const parseMinutes = (time) => {
		const match = Type.isString(time) ? TIME_PATTERN.exec(time) : null;
		if (!match)
		{
			return null;
		}

		const hours = Number(match[1]);
		const minutes = Number(match[2]);
		if (hours >= HOURS_IN_DAY || minutes >= MINUTES_IN_HOUR)
		{
			return null;
		}

		return hours * MINUTES_IN_HOUR + minutes;
	};

	/**
	 * The photos of the office go into the photo field as already uploaded: they carry no token, so
	 * the save never attaches them again, and removing one only changes the value of the field.
	 *
	 * @param {OfficeCardPhoto[]} photos
	 * @return {OfficePhotoFile[]}
	 */
	const existingPhotosToFiles = (photos) => {
		return (Array.isArray(photos) ? photos : []).map((photo) => ({
			id: photo.id,
			name: '',
			type: EXISTING_PHOTO_TYPE,
			url: withCurrentDomain(photo.url),
			previewUrl: withCurrentDomain(photo.previewUrl || photo.url),
			existingPhotoId: photo.id,
		}));
	};

	/**
	 * The card of an office as the form edits it. Working hours come as a pair or not at all, just as
	 * the form sends them.
	 *
	 * @param {OfficeEditCard} office
	 * @return {OfficeFormEditValues}
	 */
	const officeToFormValues = (office) => {
		const hours = office.workingHours;
		let workTimeFrom = hours ? parseMinutes(hours.from) : null;
		let workTimeTo = hours ? parseMinutes(hours.to) : null;
		if (workTimeFrom === null || workTimeTo === null)
		{
			workTimeFrom = null;
			workTimeTo = null;
		}

		return {
			title: office.title,
			address: AddressValueConverter.convertToValue({
				text: office.address.value || null,
				coords: [office.address.latitude, office.address.longitude],
			}),
			addressEdited: false,
			geoRadius: office.geoZoneRadius,
			workTimeFrom,
			workTimeTo,
			description: office.description ?? '',
			files: existingPhotosToFiles(office.photos),
		};
	};

	/**
	 * The shape the fields of the card are compared in: the address goes together with its point.
	 *
	 * @param {OfficeFormValues} values
	 * @return {Record<OfficeCardField, string | number | null>}
	 */
	const normalize = (values) => {
		const { text, coords } = AddressValueConverter.convertFromValue(values.address);
		const addressText = Type.isString(text) ? text.trim() : '';
		const point = (Array.isArray(coords) ? coords : []).map((part) => Number(part).toFixed(COORDS_PRECISION));

		return {
			title: Type.isString(values.title) ? values.title.trim() : '',
			address: `${addressText}|${point.join(',')}`,
			geoRadius: values.geoRadius ?? null,
			workTime: [values.workTimeFrom ?? null, values.workTimeTo ?? null].join('-'),
			description: Type.isString(values.description) ? values.description.trim() : '',
		};
	};

	/**
	 * Only a difference from the office asks before the exit: a field, a removed photo or a new one.
	 *
	 * @param {OfficeFormEditValues} initial
	 * @param {OfficeFormEditValues} current
	 * @return {boolean}
	 */
	const hasUnsavedChanges = (initial, current) => {
		return (
			!isEqual(normalize(initial), normalize(current))
			|| buildRemovedPhotoIds(initial.files, current.files).length > 0
			|| current.files.some((file) => !file.existingPhotoId)
		);
	};

	/**
	 * A draft started from another version of the office would only run into a conflict, so it is
	 * restored for the same version alone. The photos removed in it are removed only among the ones
	 * the office still holds.
	 *
	 * @param {?OfficeFormEditDraftValues} draft
	 * @param {OfficeEditCard} office
	 * @return {?OfficeFormEditValues}
	 */
	const restoreEditDraft = (draft, office) => {
		if (!draft || draft.baseVersion !== office.version)
		{
			return null;
		}

		const base = officeToFormValues(office);
		const {
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			removedPhotoIds,
		} = draft;
		const removed = new Set(removedPhotoIds);

		return {
			...base,
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			files: base.files.filter((file) => !removed.has(file.existingPhotoId)),
		};
	};

	/**
	 * The change of the staff is kept apart from the version of the card: it names only what the edit
	 * adds and takes off, and so it outlives another save of the office.
	 *
	 * @param {?OfficeFormEditDraftValues} draft
	 * @return {EditStaffDraft}
	 */
	const restoreEditStaff = (draft) => ({
		staffSelection: draft?.staffSelection ?? [],
		excludedUserIds: draft?.excludedUserIds ?? [],
		removedUserIds: draft?.removedUserIds ?? [],
	});

	/**
	 * The exclusions belong to the movers of the selection and change nothing without it.
	 *
	 * @param {{ staffSelection: StaffItem[], removedUserIds: number[] }} staff
	 * @return {boolean}
	 */
	const hasStaffChanges = ({ staffSelection, removedUserIds }) => {
		return Type.isArrayFilled(staffSelection) || Type.isArrayFilled(removedUserIds);
	};

	module.exports = {
		hasStaffChanges,
		hasUnsavedChanges,
		normalize,
		officeToFormValues,
		restoreEditDraft,
		restoreEditStaff,
	};
});
