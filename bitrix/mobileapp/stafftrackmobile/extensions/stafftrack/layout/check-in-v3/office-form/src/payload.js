/**
 * @module stafftrack/layout/check-in-v3/office-form/src/payload
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/payload', (require, exports, module) => {
	const { Type } = require('type');
	const { toEntities } = require('stafftrack/layout/check-in-v3/office-form/src/staff');

	const ADDRESS_TEXT_INDEX = 0;
	const ADDRESS_COORDS_INDEX = 1;

	/**
	 * @param {?OfficeAddressValue} addressValue
	 * @return {{ text: string, latitude: ?number, longitude: ?number }}
	 */
	const readAddressValue = (addressValue) => {
		const value = Array.isArray(addressValue) ? addressValue : [];
		const coords = Array.isArray(value[ADDRESS_COORDS_INDEX]) ? value[ADDRESS_COORDS_INDEX] : [];
		const [latitude, longitude] = coords;

		return {
			text: Type.isStringFilled(value[ADDRESS_TEXT_INDEX]) ? value[ADDRESS_TEXT_INDEX].trim() : '',
			latitude: Type.isNumber(latitude) ? latitude : null,
			longitude: Type.isNumber(longitude) ? longitude : null,
		};
	};

	/**
	 * The card an office is created or updated from. Everything the employee left empty is left out of
	 * the card rather than sent as an empty value: the server tells a field that is not filled from a
	 * field that is filled wrong. An update replaces the whole card, so a field left out is cleared.
	 *
	 * @param {OfficeFormValues} values
	 * @param {{ id?: number }} [office] the office being updated
	 * @return {OfficeDto}
	 */
	const buildOfficeDto = (values, office = {}) => {
		const { text, latitude, longitude } = readAddressValue(values?.address);

		const officeDto = {};

		if (Type.isNumber(office.id))
		{
			officeDto.id = office.id;
		}

		officeDto.title = Type.isStringFilled(values?.title) ? values.title.trim() : '';

		if (Type.isNumber(values?.geoRadius))
		{
			officeDto.geoRadius = values.geoRadius;
		}

		if (latitude !== null && longitude !== null)
		{
			officeDto.latitude = latitude;
			officeDto.longitude = longitude;
		}

		if (text !== '')
		{
			officeDto.address = text;
		}

		// the day either states both of its ends or states none, and midnight is a valid end
		if (Type.isNumber(values?.workTimeFrom) && Type.isNumber(values?.workTimeTo))
		{
			officeDto.workTimeFrom = values.workTimeFrom;
			officeDto.workTimeTo = values.workTimeTo;
		}

		// the server cuts the edges and the line breaks of the description as it stores it
		if (Type.isStringFilled(values?.description) && values.description.trim() !== '')
		{
			officeDto.description = values.description;
		}

		return officeDto;
	};

	/**
	 * @param {OfficePhotoFile[]} files
	 * @return {string[]}
	 */
	const buildPhotoTokens = (files) => {
		if (!Type.isArrayFilled(files))
		{
			return [];
		}

		return files
			.filter((file) => !file?.isUploading && !file?.hasError && Type.isStringFilled(file?.token))
			.map((file) => file.token)
		;
	};

	/**
	 * @param {?OfficePhotoFile[]} files
	 * @return {number[]}
	 */
	const readExistingPhotoIds = (files) => {
		return (Array.isArray(files) ? files : [])
			.map((file) => file?.existingPhotoId)
			.filter((id) => Type.isNumber(id))
		;
	};

	/**
	 * The photos of the office the employee removed from the field: the server deletes them only
	 * together with the saved card.
	 *
	 * @param {?OfficePhotoFile[]} initialFiles
	 * @param {?OfficePhotoFile[]} currentFiles
	 * @return {number[]}
	 */
	const buildRemovedPhotoIds = (initialFiles, currentFiles) => {
		const kept = new Set(readExistingPhotoIds(currentFiles));

		return readExistingPhotoIds(initialFiles).filter((id) => !kept.has(id));
	};

	/**
	 * The exclusions are taken from the derived staff, the fingerprint from the current preview.
	 * A selection without a preview still travels, with an empty fingerprint: the server refuses any
	 * move nobody was shown and answers with the fresh plan, while dropping the staff would create
	 * the office without it.
	 *
	 * @param {StaffItem[]} selection
	 * @param {DerivedStaff} derived
	 * @param {?StaffPreview} preview
	 * @return {?OfficeStaffPayload}
	 */
	const buildStaffPayload = (selection, derived, preview) => {
		if (!Type.isArrayFilled(selection))
		{
			return null;
		}

		return {
			entities: toEntities(selection),
			excludedUserIds: derived.excluded,
			movesFingerprint: preview?.movesFingerprint ?? '',
		};
	};

	/**
	 * The change of the staff of an edited office, read as `buildStaffPayload` reads the staff of a new
	 * one. A change that only takes people off travels without codes.
	 *
	 * @param {StaffItem[]} selection
	 * @param {DerivedStaff} derived
	 * @param {?StaffPreview} preview
	 * @param {number[]} removedUserIds
	 * @return {?OfficeStaffChangePayload}
	 */
	const buildStaffChangePayload = (selection, derived, preview, removedUserIds) => {
		if (!Type.isArrayFilled(selection) && !Type.isArrayFilled(removedUserIds))
		{
			return null;
		}

		return {
			entities: toEntities(selection),
			removedUserIds: [...removedUserIds],
			excludedUserIds: derived.excluded,
			movesFingerprint: preview?.movesFingerprint ?? '',
		};
	};

	module.exports = {
		buildOfficeDto,
		buildPhotoTokens,
		buildRemovedPhotoIds,
		buildStaffPayload,
		buildStaffChangePayload,
	};
});
