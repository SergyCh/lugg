/**
 * @module stafftrack/layout/check-in-v3/office-form/src/conflict-merge
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/conflict-merge', (require, exports, module) => {
	const { normalize, officeToFormValues } = require('stafftrack/layout/check-in-v3/office-form/src/edit-values');
	const { buildRemovedPhotoIds } = require('stafftrack/layout/check-in-v3/office-form/src/payload');

	// A field of the card and the values of the form it is kept in, in the order of the form: the working hours
	// are one field.
	const CARD_FIELD_KEYS = Object.freeze({
		title: ['title'],
		address: ['address'],
		description: ['description'],
		geoRadius: ['geoRadius'],
		workTime: ['workTimeFrom', 'workTimeTo'],
	});

	const CARD_FIELDS = Object.keys(CARD_FIELD_KEYS);

	/**
	 * The photos the office holds now, less the ones the employee removed, and the new ones of the
	 * employee after them.
	 *
	 * @param {OfficePhotoFile[]} baseFiles
	 * @param {OfficePhotoFile[]} mineFiles
	 * @param {OfficePhotoFile[]} theirsFiles
	 * @return {OfficePhotoFile[]}
	 */
	const mergePhotos = (baseFiles, mineFiles, theirsFiles) => {
		const removedByMe = new Set(buildRemovedPhotoIds(baseFiles, mineFiles));
		const kept = theirsFiles.filter((file) => !removedByMe.has(file.existingPhotoId));

		return [...kept, ...mineFiles.filter((file) => !file.existingPhotoId)];
	};

	/**
	 * Three points of the card: what the edit started from, what the employee has now and what the
	 * office holds after another save. A field another one changed takes their value; a field only
	 * the employee changed keeps the input.
	 *
	 * @param {OfficeFormEditValues} base
	 * @param {OfficeFormEditValues} mine
	 * @param {OfficeEditCard} freshOffice
	 * @return {ConflictMerge}
	 */
	const mergeOnConflict = (base, mine, freshOffice) => {
		const theirs = officeToFormValues(freshOffice);
		const normalizedBase = normalize(base);
		const normalizedMine = normalize(mine);
		const normalizedTheirs = normalize(theirs);
		const values = { ...mine };
		const changedByOther = [];

		CARD_FIELDS.forEach((field) => {
			if (normalizedTheirs[field] === normalizedBase[field])
			{
				return;
			}

			CARD_FIELD_KEYS[field].forEach((key) => {
				values[key] = theirs[key];
			});

			if (normalizedTheirs[field] !== normalizedMine[field])
			{
				changedByOther.push(field);
			}
		});

		values.files = mergePhotos(base.files, mine.files, theirs.files);

		return { values, initialValues: theirs, version: freshOffice.version, changedByOther };
	};

	module.exports = { mergeOnConflict };
});
