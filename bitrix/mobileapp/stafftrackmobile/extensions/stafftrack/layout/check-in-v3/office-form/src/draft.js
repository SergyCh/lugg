/**
 * @module stafftrack/layout/check-in-v3/office-form/src/draft
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/draft', (require, exports, module) => {
	const { Type } = require('type');

	// A storage of its own: the autotests reset exactly this file between runs, not the shared one.
	const DRAFT_STORAGE_ID = 'stafftrack-office-form';
	const DRAFT_TTL_MS = 3_600_000;

	/**
	 * The record outlives the version of the form that wrote it, so an element it cannot name is
	 * dropped rather than trusted.
	 *
	 * @param {unknown} items
	 * @return {StaffItem[]}
	 */
	const readStaffSelection = (items) => {
		if (!Array.isArray(items))
		{
			return [];
		}

		return items
			.filter((item) => Type.isStringFilled(item?.type) && (Type.isNumber(item.id) || Type.isStringFilled(item.id)))
			.map(({ type, id, title, imageUrl }) => ({
				type,
				id,
				title: Type.isString(title) ? title : '',
				imageUrl: Type.isStringFilled(imageUrl) ? imageUrl : null,
			}))
		;
	};

	/**
	 * @param {unknown} ids
	 * @return {number[]}
	 */
	const readNumbers = (ids) => {
		return Array.isArray(ids) ? ids.filter((id) => Type.isNumber(id)) : [];
	};

	/**
	 * A new office: the input together with the staff it is created with.
	 *
	 * @type {OfficeFormDraftFormat<OfficeFormDraftValues>}
	 */
	const CREATION_FORMAT = {
		toRecord: ({
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			staffSelection,
			excludedUserIds,
		}) => ({
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			staffSelection,
			excludedUserIds,
		}),
		// a record written before photos were left out may still carry them
		fromRecord: ({ savedAt, files, staffSelection, excludedUserIds, addressEdited, ...values }) => ({
			...values,
			addressEdited: addressEdited === true,
			staffSelection: readStaffSelection(staffSelection),
			excludedUserIds: readNumbers(excludedUserIds),
		}),
	};

	/**
	 * An existing office: the card as the employee changed it, the version the change started from,
	 * the photos of the office removed from it and the change of its staff. A record written before
	 * the staff could be changed reads as no change of it.
	 *
	 * @type {OfficeFormDraftFormat<OfficeFormEditDraftValues>}
	 */
	const EDIT_FORMAT = {
		toRecord: ({
			baseVersion,
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			removedPhotoIds,
			staffSelection,
			excludedUserIds,
			removedUserIds,
		}) => ({
			baseVersion,
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			removedPhotoIds,
			staffSelection,
			excludedUserIds,
			removedUserIds,
		}),
		fromRecord: ({
			baseVersion,
			title,
			address,
			addressEdited,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			removedPhotoIds,
			staffSelection,
			excludedUserIds,
			removedUserIds,
		}) => ({
			baseVersion,
			title,
			address,
			addressEdited: addressEdited === true,
			geoRadius,
			workTimeFrom,
			workTimeTo,
			description,
			removedPhotoIds: readNumbers(removedPhotoIds),
			staffSelection: readStaffSelection(staffSelection),
			excludedUserIds: readNumbers(excludedUserIds),
			removedUserIds: readNumbers(removedUserIds),
		}),
	};

	/**
	 * What the employee entered into the office form, kept for an hour since the last change: the
	 * form closed on purpose or unloaded with the application opens where it was left. A new office
	 * has one draft, and each edited office has one of its own. Photos are not kept: an upload token
	 * is valid only within the session it was issued in. Nor is the preview of the staff: the form
	 * counts the restored selection anew.
	 */
	class OfficeFormDraft
	{
		#storage;

		#now;

		#key;

		#format;

		/**
		 * @param {OfficeFormDraftOptions} [options]
		 */
		constructor({ storage = Application.storageById(DRAFT_STORAGE_ID), now = Date.now, officeId = null } = {})
		{
			this.#storage = storage;
			this.#now = now;

			if (officeId === null)
			{
				this.#key = `stafftrack-office-form:draft:${env.userId}-${currentDomain}`;
				this.#format = CREATION_FORMAT;
			}
			else
			{
				this.#key = `stafftrack-office-form:draft:edit:${env.userId}-${officeId}-${currentDomain}`;
				this.#format = EDIT_FORMAT;
			}
		}

		/**
		 * @return {?(OfficeFormDraftValues | OfficeFormEditDraftValues)}
		 */
		read()
		{
			const record = this.#storage.getObject(this.#key, null);

			if (!record?.savedAt)
			{
				return null;
			}

			if (this.#now() - record.savedAt > DRAFT_TTL_MS)
			{
				this.clear();

				return null;
			}

			return this.#format.fromRecord(record);
		}

		/**
		 * @param {OfficeFormDraftValues | OfficeFormEditDraftValues} values
		 */
		write(values)
		{
			this.#storage.setObject(this.#key, { savedAt: this.#now(), ...this.#format.toRecord(values) });
		}

		// the storage has no removal: an empty record is what reading takes for no draft
		clear()
		{
			this.#storage.setObject(this.#key, {});
		}
	}

	module.exports = { OfficeFormDraft };
});
