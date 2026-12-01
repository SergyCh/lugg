/**
 * @module stafftrack/layout/check-in-v3/office-form/src/api
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/api', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { Type } = require('type');

	const GEO_ZONE_OVERLAP_ERROR = 'STAFFTRACK_OFFICE_GEO_ZONE_OVERLAP';
	const STAFF_TOO_MANY_ERROR = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY';
	const STAFF_TOO_MANY_CODES_ERROR = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY_CODES';
	const STAFF_UNSUPPORTED_CODE_ERROR = 'STAFFTRACK_OFFICE_EMPLOYEE_UNSUPPORTED_CODE';
	const STAFF_MOVES_CHANGED_ERROR = 'STAFFTRACK_OFFICE_EMPLOYEE_MOVES_CHANGED';
	const STAFF_SELECTION_TOO_LARGE_ERROR = 'STAFFTRACK_OFFICE_EMPLOYEE_SELECTION_TOO_LARGE';
	const SAVE_FAILED_ERROR = 'STAFFTRACK_OFFICE_SAVE_FAILED';
	const VERSION_CONFLICT_ERROR = 'STAFFTRACK_OFFICE_VERSION_CONFLICT';
	const NOT_FOUND_ERROR = 'STAFFTRACK_OFFICE_NOT_FOUND';
	const ACCESS_DENIED_ERROR = 'STAFFTRACK_OFFICE_ACCESS_DENIED';
	const INVALID_DESCRIPTION_ERROR = 'STAFFTRACK_OFFICE_INVALID_DESCRIPTION';
	const NETWORK_ERROR = 'NETWORK_ERROR';
	const CONFIRMED = 'Y';
	const NOT_CONFIRMED = 'N';
	const ADDRESS_EDITED = 'Y';
	const ADDRESS_NOT_EDITED = 'N';
	const MOVERS_ACTION = 'stafftrack.Office.previewMovers';
	const MOVERS_PAGE_SIZE = 50;

	// The refusals both actions share: the staff is checked the same way on a preview and on a save.
	const RefusalKind = {
		tooMany: 'tooMany',
		tooManyCodes: 'tooManyCodes',
		unsupported: 'unsupported',
		selectionTooLarge: 'selectionTooLarge',
		network: 'network',
	};

	const AddOfficeOutcomeKind = {
		created: 'created',
		invalidDescription: 'invalidDescription',
		overlap: 'overlap',
		movesChanged: 'movesChanged',
		...RefusalKind,
		saveFailed: 'saveFailed',
		error: 'error',
	};

	const PreviewOutcomeKind = {
		preview: 'preview',
		...RefusalKind,
		error: 'error',
	};

	const MoversPageOutcomeKind = {
		page: 'page',
		...RefusalKind,
		error: 'error',
	};

	const UpdateOfficeOutcomeKind = {
		updated: 'updated',
		invalidDescription: 'invalidDescription',
		overlap: 'overlap',
		movesChanged: 'movesChanged',
		conflict: 'conflict',
		notFound: 'notFound',
		accessDenied: 'accessDenied',
		saveFailed: 'saveFailed',
		...RefusalKind,
		error: 'error',
	};

	/**
	 * @param {?OfficeActionResponse} response
	 * @return {OfficeActionError[]}
	 */
	const readErrors = (response) => (Array.isArray(response?.errors) ? response.errors : []);

	/**
	 * @param {OfficeActionError[]} errors
	 * @param {string} code
	 * @return {?OfficeActionError}
	 */
	const findError = (errors, code) => errors.find((error) => error?.code === code) ?? null;

	/**
	 * @param {OfficeActionError[]} errors
	 * @return {string[]}
	 */
	const readErrorCodes = (errors) => errors.map((error) => error?.code).filter((code) => Type.isStringFilled(code));

	const readInteger = (value) => {
		const number = Type.isStringFilled(value) ? Number(value) : value;

		return Type.isInteger(number) ? number : 0;
	};

	const readString = (value) => (Type.isString(value) ? value : '');

	/**
	 * @param {?OverlapErrorData} customData
	 * @return {OverlappedOffice}
	 */
	const readOverlappedOffice = (customData) => ({
		id: Type.isNumber(customData?.officeId) ? customData.officeId : 0,
		title: Type.isStringFilled(customData?.title) ? customData.title : '',
		distance: Type.isNumber(customData?.distance) ? customData.distance : 0,
	});

	/**
	 * The codes come back as the client sent them, so they are matched against the selection as they are.
	 *
	 * @param {unknown} codes
	 * @return {StaffEntity[]}
	 */
	const readStaffEntities = (codes) => {
		if (!Array.isArray(codes))
		{
			return [];
		}

		return codes
			.filter((code) => Type.isStringFilled(code?.type) && (Type.isNumber(code.id) || Type.isStringFilled(code.id)))
			.map(({ type, id }) => ({ type, id }))
		;
	};

	/**
	 * @param {OfficeActionError[]} errors
	 * @return {?StaffRefusal}
	 */
	const readRefusal = (errors) => {
		const tooMany = findError(errors, STAFF_TOO_MANY_ERROR);
		if (tooMany)
		{
			return {
				kind: RefusalKind.tooMany,
				limit: readInteger(tooMany.customData?.limit),
			};
		}

		if (findError(errors, STAFF_TOO_MANY_CODES_ERROR))
		{
			return { kind: RefusalKind.tooManyCodes };
		}

		const unsupported = findError(errors, STAFF_UNSUPPORTED_CODE_ERROR);
		if (unsupported)
		{
			return {
				kind: RefusalKind.unsupported,
				codes: readStaffEntities(unsupported.customData?.codes),
			};
		}

		const selectionTooLarge = findError(errors, STAFF_SELECTION_TOO_LARGE_ERROR);
		if (selectionTooLarge)
		{
			return {
				kind: RefusalKind.selectionTooLarge,
				limit: readInteger(selectionTooLarge.customData?.limit),
			};
		}

		if (findError(errors, NETWORK_ERROR))
		{
			return { kind: RefusalKind.network };
		}

		return null;
	};

	/**
	 * @param {?StaffMoverData} mover
	 * @return {StaffMover}
	 */
	const readMover = (mover) => ({
		userId: readInteger(mover?.userId),
		name: readString(mover?.name),
		avatar: Type.isStringFilled(mover?.avatar) ? mover.avatar : null,
		fromOfficeId: readInteger(mover?.fromOfficeId),
		fromOfficeTitle: readString(mover?.fromOfficeTitle),
	});

	/**
	 * @param {unknown} userIds
	 * @return {number[]}
	 */
	const readUserIds = (userIds) => {
		if (!Array.isArray(userIds))
		{
			return [];
		}

		return userIds.map((userId) => readInteger(userId)).filter((userId) => userId > 0);
	};

	/**
	 * The fingerprint is opaque to the client: it travels back to the server exactly as it came. A server
	 * that does not count the added separately adds the whole selection.
	 *
	 * @param {?StaffPreviewData} data
	 * @return {StaffPreview}
	 */
	const readPreview = (data) => {
		const total = readInteger(data?.total);

		return {
			total,
			limit: readInteger(data?.limit),
			addedCount: readInteger(data?.addedCount ?? total),
			moversCount: readInteger(data?.moversCount),
			movesFingerprint: readString(data?.movesFingerprint),
			excludedUserIds: readUserIds(data?.excludedUserIds),
			removedUserIds: readUserIds(data?.removedUserIds),
		};
	};

	/**
	 * The refusal carries the plan as it is now, for the employee to confirm the moves anew.
	 *
	 * @param {OfficeActionError[]} errors
	 * @return {?StaffPreview}
	 */
	const readChangedMoves = (errors) => {
		const movesChanged = findError(errors, STAFF_MOVES_CHANGED_ERROR);

		return movesChanged ? readPreview(movesChanged.customData) : null;
	};

	/**
	 * A server that knows nothing of the photos or of the overlap answers with the card alone, and
	 * that is a plain creation with nothing to report. The card is checked before anything else, so a
	 * description over the limit is refused on its own and is shown at its field.
	 *
	 * @param {?AddOfficeResponse} response
	 * @return {AddOfficeOutcome}
	 */
	const readAddOfficeOutcome = (response) => {
		if (response?.status === 'success' && response.data?.office)
		{
			return {
				kind: AddOfficeOutcomeKind.created,
				office: response.data.office,
				assigned: readInteger(response.data.assigned),
				photoErrors: response.data.photoErrors ?? [],
			};
		}

		const errors = readErrors(response);
		if (findError(errors, INVALID_DESCRIPTION_ERROR))
		{
			return { kind: AddOfficeOutcomeKind.invalidDescription };
		}

		const overlap = findError(errors, GEO_ZONE_OVERLAP_ERROR);
		if (overlap)
		{
			return {
				kind: AddOfficeOutcomeKind.overlap,
				office: readOverlappedOffice(overlap.customData),
			};
		}

		const freshPreview = readChangedMoves(errors);
		if (freshPreview)
		{
			return {
				kind: AddOfficeOutcomeKind.movesChanged,
				preview: freshPreview,
			};
		}

		const refusal = readRefusal(errors);
		if (refusal)
		{
			return refusal;
		}

		if (findError(errors, SAVE_FAILED_ERROR))
		{
			return { kind: AddOfficeOutcomeKind.saveFailed };
		}

		return {
			kind: AddOfficeOutcomeKind.error,
			codes: readErrorCodes(errors),
		};
	};

	const UPDATE_REFUSAL_KINDS = {
		[VERSION_CONFLICT_ERROR]: UpdateOfficeOutcomeKind.conflict,
		[NOT_FOUND_ERROR]: UpdateOfficeOutcomeKind.notFound,
		[ACCESS_DENIED_ERROR]: UpdateOfficeOutcomeKind.accessDenied,
		[SAVE_FAILED_ERROR]: UpdateOfficeOutcomeKind.saveFailed,
	};

	/**
	 * @param {?UpdateOfficeResponse} response
	 * @return {UpdateOfficeOutcome}
	 */
	const readUpdateOfficeOutcome = (response) => {
		if (response?.status === 'success' && response.data?.office)
		{
			return {
				kind: UpdateOfficeOutcomeKind.updated,
				office: response.data.office,
				photoErrors: response.data.photoErrors ?? [],
				alreadySaved: response.data.alreadySaved === true,
			};
		}

		const errors = readErrors(response);
		if (findError(errors, INVALID_DESCRIPTION_ERROR))
		{
			return { kind: UpdateOfficeOutcomeKind.invalidDescription };
		}

		const overlap = findError(errors, GEO_ZONE_OVERLAP_ERROR);
		if (overlap)
		{
			return {
				kind: UpdateOfficeOutcomeKind.overlap,
				office: readOverlappedOffice(overlap.customData),
			};
		}

		const freshPreview = readChangedMoves(errors);
		if (freshPreview)
		{
			return {
				kind: UpdateOfficeOutcomeKind.movesChanged,
				preview: freshPreview,
			};
		}

		const staffRefusal = readRefusal(errors);
		if (staffRefusal)
		{
			return staffRefusal;
		}

		const refusalCode = Object.keys(UPDATE_REFUSAL_KINDS).find((code) => findError(errors, code));
		if (refusalCode)
		{
			return { kind: UPDATE_REFUSAL_KINDS[refusalCode] };
		}

		return {
			kind: UpdateOfficeOutcomeKind.error,
			codes: readErrorCodes(errors),
		};
	};

	/**
	 * @param {?PreviewEmployeesResponse} response
	 * @return {PreviewOutcome}
	 */
	const readPreviewOutcome = (response) => {
		if (response?.status === 'success' && Type.isObject(response.data))
		{
			return {
				kind: PreviewOutcomeKind.preview,
				preview: readPreview(response.data),
			};
		}

		return readRefusal(readErrors(response)) ?? { kind: PreviewOutcomeKind.error };
	};

	/**
	 * A page of the movers sheet; the list keys its rows by `id`, so a row is keyed by its employee.
	 *
	 * @param {?MoversPageResponse} response
	 * @return {MoversPageOutcome}
	 */
	const readMoversPage = (response) => {
		if (response?.status === 'success' && Type.isObject(response.data))
		{
			const items = Array.isArray(response.data.items) ? response.data.items : [];

			return {
				kind: MoversPageOutcomeKind.page,
				header: readPreview(response.data),
				items: items
					.map((item) => readMover(item))
					.filter((mover) => mover.userId > 0)
					.map((mover) => ({ ...mover, id: mover.userId })),
				hasMore: response.data.hasMore === true,
			};
		}

		return readRefusal(readErrors(response)) ?? { kind: MoversPageOutcomeKind.error };
	};

	/**
	 * A rejected call never reached the server, so it is the same outage as a network error.
	 *
	 * @template T
	 * @param {RunActionExecutor} executor
	 * @param {function(?OfficeActionResponse): T} readOutcome
	 * @return {Promise<T>}
	 */
	const requestOutcome = (executor, readOutcome) => {
		return new Promise((resolve) => {
			void executor
				.setHandler((response) => resolve(readOutcome(response)))
				.call()
				.catch(() => resolve({ kind: RefusalKind.network }))
			;
		});
	};

	// The flag is a decision of the employee here and a string on the wire: the server reads the
	// confirmation as 'y'/'1'/'true', so a boolean serialized by the transport would confirm nothing.
	const toConfirmationFlag = (confirmGeoOverlap) => {
		return confirmGeoOverlap === true || confirmGeoOverlap === CONFIRMED ? CONFIRMED : NOT_CONFIRMED;
	};

	const toAddressEditedFlag = (addressEdited) => {
		return addressEdited === true ? ADDRESS_EDITED : ADDRESS_NOT_EDITED;
	};

	/**
	 * @param {AddOfficeParams} params
	 * @return {Promise<AddOfficeOutcome>}
	 */
	const addOffice = ({
		officeDto,
		photoTokens = [],
		confirmGeoOverlap = false,
		staff = null,
		addressEdited = false,
	}) => {
		// The action builds its OfficeDto from the `fields` key, as the shift action of the core does.
		const params = {
			fields: officeDto,
			photoTokens,
			confirmGeoOverlap: toConfirmationFlag(confirmGeoOverlap),
			addressEdited: toAddressEditedFlag(addressEdited),
		};

		// without a staff the request stays exactly the one sent before the staff existed
		if (staff)
		{
			params.entities = staff.entities;
			params.excludedUserIds = staff.excludedUserIds;
			params.movesFingerprint = staff.movesFingerprint;
		}

		return requestOutcome(new RunActionExecutor('stafftrack.Office.add', params), readAddOfficeOutcome);
	};

	/**
	 * The version and the save attempt key travel exactly as the form holds them: the client never reads them.
	 *
	 * @param {UpdateOfficeParams} params
	 * @return {Promise<UpdateOfficeOutcome>}
	 */
	const updateOffice = ({
		officeDto,
		version,
		saveAttemptKey,
		photoTokens = [],
		removedPhotoIds = [],
		confirmGeoOverlap = false,
		staff = null,
		addressEdited = false,
	}) => {
		const params = {
			fields: officeDto,
			version,
			saveAttemptKey,
			photoTokens,
			removedPhotoIds,
			confirmGeoOverlap: toConfirmationFlag(confirmGeoOverlap),
			addressEdited: toAddressEditedFlag(addressEdited),
		};

		// without a change of the staff the request stays exactly the one sent before the change existed
		if (staff)
		{
			params.entities = staff.entities;
			params.removedUserIds = staff.removedUserIds;
			params.excludedUserIds = staff.excludedUserIds;
			params.movesFingerprint = staff.movesFingerprint;
		}

		return requestOutcome(new RunActionExecutor('stafftrack.Office.update', params), readUpdateOfficeOutcome);
	};

	/**
	 * The answer changes with every selection, so it is kept out of the response cache. The exclusions
	 * affect nothing but their echo: the server keeps those of them that are still moved. Without an
	 * office the request stays the one of a new office.
	 *
	 * @param {StaffEntity[]} entities
	 * @param {number[]} excludedUserIds
	 * @param {StaffEditParams} [edit]
	 * @return {Promise<PreviewOutcome>}
	 */
	const previewEmployees = (entities, excludedUserIds = [], { officeId = 0, removedUserIds = [] } = {}) => {
		const params = { entities, excludedUserIds };

		if (officeId > 0)
		{
			params.officeId = officeId;
			params.removedUserIds = removedUserIds;
		}

		const executor = new RunActionExecutor('stafftrack.Office.previewEmployees', params).setCacheId('');

		return requestOutcome(executor, readPreviewOutcome);
	};

	module.exports = {
		addOffice,
		updateOffice,
		previewEmployees,
		readMoversPage,
		readAddOfficeOutcome,
		readUpdateOfficeOutcome,
		AddOfficeOutcomeKind,
		UpdateOfficeOutcomeKind,
		PreviewOutcomeKind,
		MoversPageOutcomeKind,
		MOVERS_ACTION,
		MOVERS_PAGE_SIZE,
	};
});
