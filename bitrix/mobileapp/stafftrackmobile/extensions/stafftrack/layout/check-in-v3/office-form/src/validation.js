/**
 * @module stafftrack/layout/check-in-v3/office-form/src/validation
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/validation', (require, exports, module) => {
	// The predicates repeat those of `Type` from the stdlib: the module stays a leaf that runs without
	// the runtime of the application.
	const isNumber = (value) => typeof value === 'number' && !Number.isNaN(value);
	const isInteger = (value) => isNumber(value) && value % 1 === 0;
	const isStringFilled = (value) => typeof value === 'string' && value !== '';
	const {
		countCharacters,
		DESCRIPTION_MAX_LENGTH,
	} = require('stafftrack/layout/check-in-v3/office-form/src/description');

	const ADDRESS_TEXT_INDEX = 0;
	const ADDRESS_COORDS_INDEX = 1;

	// the limits of the server card, counted in characters as the server counts them
	const TITLE_MAX_LENGTH = 255;
	const ADDRESS_MAX_LENGTH = 500;

	const OfficeFormErrorCode = Object.freeze({
		titleEmpty: 'titleEmpty',
		titleTooLong: 'titleTooLong',
		addressWithoutCoords: 'addressWithoutCoords',
		addressTooLong: 'addressTooLong',
		descriptionTooLong: 'descriptionTooLong',
		workTimeIncomplete: 'workTimeIncomplete',
		workTimeSame: 'workTimeSame',
	});

	const OfficeFormFilesBlock = Object.freeze({
		uploading: 'uploading',
		error: 'error',
	});

	/**
	 * An office stands at a point, and only the editor of the address gives one: a card without the
	 * pair of numbers is refused by the server, so the form never lets it leave.
	 *
	 * @param {?OfficeAddressValue} addressValue
	 * @return {boolean}
	 */
	const hasCoords = (addressValue) => {
		const coords = Array.isArray(addressValue) ? addressValue[ADDRESS_COORDS_INDEX] : null;

		return Array.isArray(coords) && isNumber(coords[0]) && isNumber(coords[1]);
	};

	/**
	 * @param {?string} title
	 * @return {?string} a value of OfficeFormErrorCode
	 */
	const getTitleError = (title) => {
		const trimmed = isStringFilled(title) ? title.trim() : '';

		if (trimmed === '')
		{
			return OfficeFormErrorCode.titleEmpty;
		}

		return countCharacters(trimmed) > TITLE_MAX_LENGTH ? OfficeFormErrorCode.titleTooLong : null;
	};

	/**
	 * @param {?OfficeAddressValue} addressValue
	 * @return {?string} a value of OfficeFormErrorCode
	 */
	const getAddressError = (addressValue) => {
		if (!hasCoords(addressValue))
		{
			return OfficeFormErrorCode.addressWithoutCoords;
		}

		const text = addressValue[ADDRESS_TEXT_INDEX];
		const trimmed = isStringFilled(text) ? text.trim() : '';

		return countCharacters(trimmed) > ADDRESS_MAX_LENGTH ? OfficeFormErrorCode.addressTooLong : null;
	};

	/**
	 * The editor of the address gives the point as the strings of the location entity; the form keeps it
	 * as numbers, and a pair that does not read as two numbers is no point at all.
	 *
	 * @param {?OfficeAddressValue} addressValue
	 * @return {?OfficeAddressValue}
	 */
	const normalizeAddressCoords = (addressValue) => {
		if (!Array.isArray(addressValue))
		{
			return addressValue;
		}

		const coords = addressValue[ADDRESS_COORDS_INDEX];
		const toNumber = (part) => (isStringFilled(part) || isNumber(part) ? Number(part) : Number.NaN);
		const pair = Array.isArray(coords) && coords.length === 2 ? coords.map((part) => toNumber(part)) : [];
		const normalized = [...addressValue];

		normalized[ADDRESS_COORDS_INDEX] = pair.length === 2 && pair.every((part) => Number.isFinite(part)) ? pair : [];

		return normalized;
	};

	/**
	 * The day either states both of its ends or stays unsaid, and an office works without them. An end
	 * earlier than the start is a night shift ending on the next day; an end equal to the start is a day
	 * of no length.
	 *
	 * @param {?number} from minutes since midnight
	 * @param {?number} to minutes since midnight
	 * @return {?string} a value of OfficeFormErrorCode
	 */
	const getWorkTimeError = (from, to) => {
		const hasFrom = isNumber(from);
		const hasTo = isNumber(to);

		if (hasFrom !== hasTo)
		{
			return OfficeFormErrorCode.workTimeIncomplete;
		}

		return hasFrom && from === to ? OfficeFormErrorCode.workTimeSame : null;
	};

	/**
	 * A pair is checked as soon as it is chosen, but only for what the choice itself got wrong: a pair
	 * still being filled in is refused at the submit alone.
	 *
	 * @param {?number} from minutes since midnight
	 * @param {?number} to minutes since midnight
	 * @return {?string} a value of OfficeFormErrorCode
	 */
	const getChosenWorkTimeError = (from, to) => {
		const error = getWorkTimeError(from, to);

		return error === OfficeFormErrorCode.workTimeSame ? error : null;
	};

	/**
	 * @param {?number} from minutes since midnight
	 * @param {?number} to minutes since midnight
	 * @return {boolean} the end falls on the next day, midnight included
	 */
	const isNextDayEnd = (from, to) => isInteger(from) && isInteger(to) && to < from;

	/**
	 * @param {OfficeFormValues} values
	 * @return {OfficeFormErrors}
	 */
	const validateForm = (values) => {
		const errors = {};

		const titleError = getTitleError(values?.title);
		if (titleError)
		{
			errors.title = titleError;
		}

		const addressError = getAddressError(values?.address);
		if (addressError)
		{
			errors.address = addressError;
		}

		// the server takes the description without its edge spaces, and a draft may hold one longer than the limit
		const description = isStringFilled(values?.description) ? values.description.trim() : '';
		if (countCharacters(description) > DESCRIPTION_MAX_LENGTH)
		{
			errors.description = OfficeFormErrorCode.descriptionTooLong;
		}

		const workTimeError = getWorkTimeError(values?.workTimeFrom, values?.workTimeTo);
		if (workTimeError)
		{
			errors.workTime = workTimeError;
		}

		return errors;
	};

	/**
	 * The photos travel with the card in one request, so the card waits for every upload. An upload in
	 * progress outranks a failed one: its outcome may still change what the employee has to fix.
	 *
	 * @param {?OfficePhotoFile[]} files
	 * @return {?string} a value of OfficeFormFilesBlock, or null when nothing holds the card back
	 */
	const getFilesBlock = (files) => {
		if (!Array.isArray(files))
		{
			return null;
		}

		if (files.some((file) => Boolean(file?.isUploading)))
		{
			return OfficeFormFilesBlock.uploading;
		}

		if (files.some((file) => Boolean(file?.hasError)))
		{
			return OfficeFormFilesBlock.error;
		}

		return null;
	};

	module.exports = {
		validateForm,
		getWorkTimeError,
		getChosenWorkTimeError,
		isNextDayEnd,
		getTitleError,
		getAddressError,
		hasCoords,
		normalizeAddressCoords,
		getFilesBlock,
		OfficeFormErrorCode,
		OfficeFormFilesBlock,
	};
});
