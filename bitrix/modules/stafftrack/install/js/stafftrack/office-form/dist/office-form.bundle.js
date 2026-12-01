/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, main_core_events, ui_buttons, ui_sidepanel_layout, ui_system_dialog, ui_vue3, ui_vue3_pinia, ui_vue3_mixins_locMixin, main_sidepanel, ui_notification, ui_vue3_components_button, location_osm, location_source, ui_system_input_vue, ui_system_typography_vue, ui_a11y, location_core, stafftrack_mapZoomControls, location_osm_checkInMaplibre, location_osm_maplibre, ui_system_alert_vue, ui_system_alert, ui_uploader_core, ui_uploader_tileWidget, ui_uploader_vue, ui_system_radiobutton_vue, ui_system_radiobutton, main_date, ui_datePicker, ui_iconSet_api_vue) {
	'use strict';

	const FormMode = Object.freeze({
		Create: 'create',
		Edit: 'edit'
	});
	const FormModes = Object.freeze({
		[FormMode.Create]: {
			titleKey: 'STAFFTRACK_OFFICE_FORM_CREATE_TITLE',
			saveButtonKey: 'STAFFTRACK_OFFICE_FORM_CREATE_SAVE_BUTTON',
			overlapKey: 'STAFFTRACK_OFFICE_FORM_CREATE_OVERLAP',
			overlapConfirmKey: 'STAFFTRACK_OFFICE_FORM_CREATE_OVERLAP_CONFIRM_BUTTON',
			commonErrorKey: 'STAFFTRACK_OFFICE_FORM_CREATE_COMMON_ERROR',
			successKey: 'STAFFTRACK_OFFICE_FORM_CREATE_SUCCESS',
			photoErrorsKey: 'STAFFTRACK_OFFICE_FORM_CREATE_SUCCESS_WITHOUT_PHOTOS',
			saveMethod: 'add'
		},
		[FormMode.Edit]: {
			titleKey: 'STAFFTRACK_OFFICE_FORM_EDIT_TITLE',
			saveButtonKey: 'STAFFTRACK_OFFICE_FORM_EDIT_SAVE_BUTTON',
			overlapKey: 'STAFFTRACK_OFFICE_FORM_EDIT_OVERLAP',
			overlapConfirmKey: 'STAFFTRACK_OFFICE_FORM_EDIT_OVERLAP_CONFIRM_BUTTON',
			commonErrorKey: 'STAFFTRACK_OFFICE_FORM_EDIT_COMMON_ERROR',
			successKey: 'STAFFTRACK_OFFICE_FORM_EDIT_SUCCESS',
			photoErrorsKey: 'STAFFTRACK_OFFICE_FORM_EDIT_SUCCESS_WITHOUT_PHOTOS',
			saveMethod: 'update'
		}
	});
	const EditMessageKey = Object.freeze({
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
			workTime: 'STAFFTRACK_OFFICE_FORM_CONFLICT_FIELD_WORK_TIME'
		})
	});
	const GEO_RADII = Object.freeze([30, 50, 100, 300]);
	const DEFAULT_GEO_RADIUS = 50;

	const FieldErrorKey = Object.freeze({
		Title: 'STAFFTRACK_OFFICE_FORM_ERROR_TITLE',
		Point: 'STAFFTRACK_OFFICE_FORM_ERROR_POINT',
		Address: 'STAFFTRACK_OFFICE_FORM_ERROR_ADDRESS',
		Radius: 'STAFFTRACK_OFFICE_FORM_ERROR_RADIUS',
		WorkTime: 'STAFFTRACK_OFFICE_FORM_ERROR_WORK_TIME'
	});
	const NETWORK_ERROR_KEY = 'STAFFTRACK_OFFICE_FORM_ERROR_NETWORK';

	const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
	const GEO_ZONE_OVERLAP_CODE = 'STAFFTRACK_OFFICE_GEO_ZONE_OVERLAP';
	const LEGACY_NOT_FOUND_CODE = 'OFFICE_NOT_FOUND';
	const MOVES_CHANGED_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_MOVES_CHANGED';
	const STAFF_TOO_MANY_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY';
	const STAFF_TOO_MANY_CODES_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY_CODES';
	const STAFF_UNSUPPORTED_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_UNSUPPORTED_CODE';
	const STAFF_SELECTION_TOO_LARGE_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_SELECTION_TOO_LARGE';
	const STAFF_TOO_MANY_USER_IDS_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY_USER_IDS';
	const FIELD_ERROR_BY_CODE = Object.freeze({
		STAFFTRACK_OFFICE_INVALID_TITLE: {
			field: 'title',
			key: FieldErrorKey.Title
		},
		STAFFTRACK_OFFICE_INVALID_COORDS: {
			field: 'address',
			key: FieldErrorKey.Point
		},
		STAFFTRACK_OFFICE_INVALID_ADDRESS: {
			field: 'address',
			key: FieldErrorKey.Address
		},
		STAFFTRACK_OFFICE_INVALID_RADIUS: {
			field: 'geoRadius',
			key: FieldErrorKey.Radius
		},
		STAFFTRACK_OFFICE_INVALID_WORK_TIME: {
			field: 'workTime',
			key: FieldErrorKey.WorkTime
		}
	});
	const UPDATE_REFUSALS = Object.freeze([{
		code: 'STAFFTRACK_OFFICE_VERSION_CONFLICT',
		kind: 'conflict'
	}, {
		code: 'STAFFTRACK_OFFICE_NOT_FOUND',
		kind: 'notFound'
	}, {
		code: 'STAFFTRACK_OFFICE_ACCESS_DENIED',
		kind: 'accessDenied'
	}]);
	const WORK_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
	const MINUTES_IN_HOUR$1 = 60;
	function mapValuesToDto(values) {
		const address = values.addressText.trim();
		return {
			title: values.title.trim(),
			latitude: values.point?.latitude ?? null,
			longitude: values.point?.longitude ?? null,
			geoRadius: values.geoRadius,
			address: address === '' ? null : address,
			workTimeFrom: values.workTimeFrom,
			workTimeTo: values.workTimeTo
		};
	}
	function mapEntitiesToDto(entities) {
		return entities.map(({
			type,
			id
		}) => ({
			type,
			id
		}));
	}
	function mapStaffToDto(staff) {
		return {
			entities: mapEntitiesToDto(staff.entities),
			excludedUserIds: [...staff.excludedUserIds],
			movesFingerprint: staff.movesFingerprint
		};
	}
	function mapScopeToDto(scope) {
		return scope === undefined ? {} : {
			officeId: scope.officeId,
			removedUserIds: [...scope.removedUserIds]
		};
	}
	function mapStaffChangeToDto(staff) {
		return {
			entities: mapEntitiesToDto(staff.entities),
			removedUserIds: [...staff.removedUserIds],
			excludedUserIds: [...staff.excludedUserIds],
			movesFingerprint: staff.movesFingerprint
		};
	}
	function readInteger(value) {
		const number = main_core.Type.isStringFilled(value) ? Number(value) : value;
		return main_core.Type.isInteger(number) ? number : 0;
	}
	function readString(value) {
		return main_core.Type.isString(value) ? value : '';
	}
	function readUserIds(userIds) {
		if (!main_core.Type.isArray(userIds)) {
			return [];
		}
		return userIds.map(userId => readInteger(userId)).filter(userId => userId > 0);
	}
	function readEntities(codes) {
		if (!main_core.Type.isArray(codes)) {
			return [];
		}
		return codes.flatMap(code => {
			if (!main_core.Type.isPlainObject(code) || !main_core.Type.isStringFilled(code.type)) {
				return [];
			}
			const {
				type,
				id
			} = code;
			return main_core.Type.isInteger(id) || main_core.Type.isStringFilled(id) ? [{
				type,
				id
			}] : [];
		});
	}
	function mapPreview(data) {
		return {
			total: readInteger(data?.total),
			limit: readInteger(data?.limit),
			moversCount: readInteger(data?.moversCount),
			movesFingerprint: readString(data?.movesFingerprint),
			excludedUserIds: readUserIds(data?.excludedUserIds)
		};
	}
	function mapEditPreview(data) {
		const preview = mapPreview(data);
		return {
			...preview,
			addedCount: main_core.Type.isNil(data?.addedCount) ? preview.total : readInteger(data?.addedCount),
			removedUserIds: readUserIds(data?.removedUserIds)
		};
	}
	function mapMover(mover) {
		const avatar = mover.avatar;
		return {
			userId: readInteger(mover.userId),
			name: readString(mover.name),
			avatar: main_core.Type.isStringFilled(avatar) ? avatar : null,
			fromOfficeId: readInteger(mover.fromOfficeId),
			fromOfficeTitle: readString(mover.fromOfficeTitle)
		};
	}
	function mapPreviewResponse(data) {
		return {
			kind: 'preview',
			preview: mapPreview(data)
		};
	}
	function mapEditPreviewResponse(data) {
		return {
			kind: 'preview',
			preview: mapEditPreview(data)
		};
	}
	function mapMoversPage(data, header) {
		const items = data?.items;
		const movers = main_core.Type.isArray(items) ? items.flatMap(item => main_core.Type.isPlainObject(item) ? [mapMover(item)] : []) : [];
		return {
			kind: 'page',
			header,
			items: movers.filter(mover => mover.userId > 0),
			hasMore: data?.hasMore === true
		};
	}
	function mapMoversPageResponse(data) {
		return mapMoversPage(data, mapPreview(data));
	}
	function mapEditMoversPageResponse(data) {
		return mapMoversPage(data, mapEditPreview(data));
	}
	function mapMember(member) {
		const {
			id,
			name,
			avatar,
			workPosition
		} = member;
		return {
			userId: readInteger(id),
			name: readString(name),
			avatar: main_core.Type.isStringFilled(avatar) ? avatar : null,
			workPosition: main_core.Type.isStringFilled(workPosition) ? workPosition : null
		};
	}
	function mapMembersPageResponse(data, afterUserId) {
		const employees = data?.employees;
		const members = main_core.Type.isArray(employees) ? employees.flatMap(row => main_core.Type.isPlainObject(row) ? [mapMember(row)] : []) : [];
		return {
			kind: 'page',
			members: members.filter(member => member.userId > 0),
			nextAfterUserId: main_core.Type.isNil(data?.nextAfterUserId) ? afterUserId : readInteger(data?.nextAfterUserId),
			hasMore: data?.hasMore === true
		};
	}
	function mapAddResponse(data) {
		return {
			kind: 'created',
			office: data.office,
			photoErrors: main_core.Type.isArray(data.photoErrors) ? data.photoErrors : []
		};
	}
	function mapUpdateResponse(data) {
		return {
			kind: 'updated',
			office: data.office,
			photoErrors: main_core.Type.isArray(data.photoErrors) ? data.photoErrors : [],
			alreadySaved: data.alreadySaved === true
		};
	}
	function mapGetResponse(data) {
		return main_core.Type.isPlainObject(data?.office) ? {
			kind: 'loaded',
			office: data.office
		} : {
			kind: 'failed'
		};
	}
	function hasError(errors, code) {
		return errors.some(error => error.code === code);
	}
	function mapOverlap(error) {
		const customData = error.customData ?? {};
		return {
			kind: 'overlap',
			overlap: {
				officeId: Number(customData.officeId),
				title: String(customData.title ?? ''),
				distance: Number(customData.distance)
			}
		};
	}
	function isNetworkFailure(errors) {
		return errors.length === 0 || hasError(errors, NETWORK_ERROR_CODE);
	}
	function mapNetworkOrOverlap(errors) {
		if (isNetworkFailure(errors)) {
			return {
				kind: 'failed',
				reason: 'network'
			};
		}
		const overlapError = errors.find(error => error.code === GEO_ZONE_OVERLAP_CODE);
		return overlapError ? mapOverlap(overlapError) : null;
	}
	function mapFieldErrors(errors) {
		const fieldErrorKeys = {};
		for (const error of errors) {
			const fieldError = FIELD_ERROR_BY_CODE[error.code];
			if (!fieldError) {
				return {
					kind: 'failed',
					reason: 'server'
				};
			}
			fieldErrorKeys[fieldError.field] ??= fieldError.key;
		}
		return {
			kind: 'invalid',
			fieldErrorKeys
		};
	}
	function mapLimitRefusal(errors, code, kind) {
		const error = errors.find(candidate => candidate.code === code);
		return error ? {
			kind,
			limit: readInteger(error.customData?.limit)
		} : null;
	}
	function mapStaffRefusal(errors) {
		const tooMany = errors.find(error => error.code === STAFF_TOO_MANY_CODE);
		if (tooMany) {
			return {
				kind: 'tooMany',
				limit: readInteger(tooMany.customData?.limit)
			};
		}
		if (hasError(errors, STAFF_TOO_MANY_CODES_CODE)) {
			return {
				kind: 'tooManyCodes'
			};
		}
		const unsupported = errors.find(error => error.code === STAFF_UNSUPPORTED_CODE);
		return unsupported ? {
			kind: 'unsupported',
			codes: readEntities(unsupported.customData?.codes)
		} : null;
	}
	function mapEditStaffRefusal(errors) {
		return mapStaffRefusal(errors) ?? mapLimitRefusal(errors, STAFF_SELECTION_TOO_LARGE_CODE, 'selectionTooLarge') ?? mapLimitRefusal(errors, STAFF_TOO_MANY_USER_IDS_CODE, 'tooManyRemoved');
	}
	function mapMovesChanged(errors, mapHeader) {
		const movesChanged = errors.find(error => error.code === MOVES_CHANGED_CODE);
		return movesChanged ? {
			kind: 'movesChanged',
			preview: mapHeader(movesChanged.customData)
		} : null;
	}
	function mapStaffRefused(refusal) {
		return refusal ? {
			kind: 'staffRefused',
			refusal
		} : null;
	}
	function mapAddFailure(failure) {
		const errors = failure?.errors ?? [];
		return mapNetworkOrOverlap(errors) ?? mapMovesChanged(errors, mapPreview) ?? mapStaffRefused(mapStaffRefusal(errors)) ?? mapFieldErrors(errors);
	}
	function mapStaffActionFailure(failure) {
		const errors = failure?.errors ?? [];
		if (isNetworkFailure(errors)) {
			return {
				kind: 'failed',
				reason: 'network'
			};
		}
		return mapStaffRefusal(errors) ?? {
			kind: 'failed',
			reason: 'server'
		};
	}
	function mapEditStaffActionFailure(failure) {
		const errors = failure?.errors ?? [];
		if (isNetworkFailure(errors)) {
			return {
				kind: 'failed',
				reason: 'network'
			};
		}
		return mapEditStaffRefusal(errors) ?? {
			kind: 'failed',
			reason: 'server'
		};
	}
	function mapMembersPageFailure(failure) {
		return {
			kind: 'failed',
			reason: isNetworkFailure(failure?.errors ?? []) ? 'network' : 'server'
		};
	}
	function mapUpdateFailure(failure) {
		const errors = failure?.errors ?? [];
		const refusal = UPDATE_REFUSALS.find(({
			code
		}) => hasError(errors, code));
		return mapNetworkOrOverlap(errors) ?? (refusal ? {
			kind: refusal.kind
		} : null) ?? mapMovesChanged(errors, mapEditPreview) ?? mapStaffRefused(mapEditStaffRefusal(errors)) ?? mapFieldErrors(errors);
	}
	function mapGetFailure(failure) {
		return hasError(failure?.errors ?? [], LEGACY_NOT_FOUND_CODE) ? {
			kind: 'notFound'
		} : {
			kind: 'failed'
		};
	}
	function parseWorkTime(time) {
		const match = WORK_TIME_PATTERN.exec(time);
		return match ? Number(match[1]) * MINUTES_IN_HOUR$1 + Number(match[2]) : null;
	}
	function mapWorkingHours(workingHours) {
		const from = workingHours === null ? null : parseWorkTime(workingHours.from);
		const to = workingHours === null ? null : parseWorkTime(workingHours.to);
		if (from === null || to === null) {
			return {
				workTimeFrom: null,
				workTimeTo: null
			};
		}
		return {
			workTimeFrom: from,
			workTimeTo: to
		};
	}
	function mapOfficeToEditState(office) {
		return {
			officeId: office.id,
			version: office.version,
			values: {
				title: office.title,
				point: {
					latitude: office.address.latitude,
					longitude: office.address.longitude
				},
				addressText: office.address.value ?? '',
				geoRadius: office.geoZoneRadius,
				...mapWorkingHours(office.workingHours)
			},
			photos: office.photos.map(({
				id,
				url,
				previewUrl
			}) => ({
				id,
				url,
				previewUrl
			}))
		};
	}

	const ADD_ACTION = 'stafftrack.Office.add';
	const UPDATE_ACTION = 'stafftrack.Office.update';
	const GET_ACTION = 'stafftrack.Office.get';
	const PREVIEW_EMPLOYEES_ACTION = 'stafftrack.Office.previewEmployees';
	const PREVIEW_MOVERS_ACTION = 'stafftrack.Office.previewMovers';
	const LIST_EMPLOYEES_ACTION = 'stafftrack.Office.listEmployees';
	const MOVERS_PAGE_SIZE = 50;
	class OfficeService {
		async add(values, photoTokens, confirmGeoOverlap, addressEdited, staff) {
			try {
				const response = await main_core.ajax.runAction(ADD_ACTION, {
					data: {
						fields: mapValuesToDto(values),
						photoTokens,
						confirmGeoOverlap: confirmGeoOverlap ? 'Y' : 'N',
						addressEdited: addressEdited ? 'Y' : 'N',
						...(staff === undefined ? {} : mapStaffToDto(staff))
					}
				});
				return mapAddResponse(response.data);
			} catch (failure) {
				return mapAddFailure(failure);
			}
		}
		async update(request, staff) {
			try {
				const response = await main_core.ajax.runAction(UPDATE_ACTION, {
					data: {
						fields: {
							id: request.officeId,
							...mapValuesToDto(request.values)
						},
						version: request.version,
						saveAttemptKey: request.saveAttemptKey,
						photoTokens: request.photoTokens,
						removedPhotoIds: request.removedPhotoIds,
						confirmGeoOverlap: request.confirmGeoOverlap ? 'Y' : 'N',
						addressEdited: request.addressEdited ? 'Y' : 'N',
						...(staff === undefined ? {} : mapStaffChangeToDto(staff))
					}
				});
				return mapUpdateResponse(response.data);
			} catch (failure) {
				return mapUpdateFailure(failure);
			}
		}
		async get(officeId) {
			try {
				const response = await main_core.ajax.runAction(GET_ACTION, {
					data: {
						officeId
					}
				});
				return mapGetResponse(response.data);
			} catch (failure) {
				return mapGetFailure(failure);
			}
		}
		async previewEmployees(entities, excludedUserIds, scope) {
			try {
				const response = await main_core.ajax.runAction(PREVIEW_EMPLOYEES_ACTION, {
					data: {
						entities: mapEntitiesToDto(entities),
						excludedUserIds,
						...mapScopeToDto(scope)
					}
				});
				return scope === undefined ? mapPreviewResponse(response.data) : mapEditPreviewResponse(response.data);
			} catch (failure) {
				const actionFailure = failure;
				return scope === undefined ? mapStaffActionFailure(actionFailure) : mapEditStaffActionFailure(actionFailure);
			}
		}
		async previewMovers(entities, excludedUserIds, page, scope) {
			try {
				const response = await main_core.ajax.runAction(PREVIEW_MOVERS_ACTION, {
					data: {
						entities: mapEntitiesToDto(entities),
						excludedUserIds,
						...mapScopeToDto(scope)
					},
					navigation: {
						page,
						size: MOVERS_PAGE_SIZE
					}
				});
				return scope === undefined ? mapMoversPageResponse(response.data) : mapEditMoversPageResponse(response.data);
			} catch (failure) {
				const actionFailure = failure;
				return scope === undefined ? mapStaffActionFailure(actionFailure) : mapEditStaffActionFailure(actionFailure);
			}
		}
		async listEmployees(officeId, afterUserId, query) {
			try {
				const response = await main_core.ajax.runAction(LIST_EMPLOYEES_ACTION, {
					data: {
						officeId,
						afterUserId,
						query
					}
				});
				return mapMembersPageResponse(response.data, afterUserId);
			} catch (failure) {
				return mapMembersPageFailure(failure);
			}
		}
	}
	const officeService = new OfficeService();

	const SEARCH_MIN_LENGTH = 3;
	function startStaffEdit(store, office) {
		store.startEdit(office.id, main_core.Type.isNumber(office.assignedCount) ? office.assignedCount : 0);
	}
	function toggleMemberRemoval(store, userId) {
		if (!store.isLocked) {
			store.toggleRemoved(userId);
		}
	}
	function normalizeStaffQuery(text) {
		const query = text.trim();
		return query.length < SEARCH_MIN_LENGTH ? '' : query;
	}
	function loadStaffMembers(store, {
		afterUserId,
		query
	}) {
		return officeService.listEmployees(store.officeId, afterUserId, normalizeStaffQuery(query));
	}

	const MAX_PHOTO_COUNT = 10;
	function createEmptyValues() {
		return {
			title: '',
			point: null,
			addressText: '',
			geoRadius: DEFAULT_GEO_RADIUS,
			workTimeFrom: null,
			workTimeTo: null
		};
	}
	function copyValues(values) {
		return {
			...values,
			point: values.point === null ? null : {
				...values.point
			}
		};
	}
	function copyPhotos(photos) {
		return photos.map(photo => ({
			...photo
		}));
	}
	function orderByAddition(photos, known) {
		const knownIds = known.map(photo => photo.id);
		const positionOf = photo => {
			const index = knownIds.indexOf(photo.id);
			return index === -1 ? knownIds.length : index;
		};
		return [...photos].sort((first, second) => positionOf(first) - positionOf(second));
	}
	function arePointsEqual(first, second) {
		if (first === null || second === null) {
			return first === second;
		}
		return first.latitude === second.latitude && first.longitude === second.longitude;
	}
	function areValuesEqual(first, second) {
		return first.title.trim() === second.title.trim() && first.addressText.trim() === second.addressText.trim() && arePointsEqual(first.point, second.point) && first.geoRadius === second.geoRadius && first.workTimeFrom === second.workTimeFrom && first.workTimeTo === second.workTimeTo;
	}
	const useOfficeFormStore = ui_vue3_pinia.defineStore('stafftrackOfficeForm', {
		state: () => ({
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
			addressEdited: false
		}),
		getters: {
			hasUnsavedChanges: state => {
				return state.photos.length > 0 || state.removedPhotoIds.length > 0 || !areValuesEqual(state.current, state.initial);
			},
			arePhotosReady: state => {
				return state.photos.every(photo => photo.status === 'complete');
			},
			photoTokens: state => {
				return state.photos.flatMap(photo => {
					return photo.status === 'complete' && !state.droppedPhotoIds.includes(photo.id) ? [photo.token] : [];
				});
			},
			shownPhotos: state => {
				return state.initialPhotos.filter(photo => !state.removedPhotoIds.includes(photo.id));
			}
		},
		actions: {
			init(values) {
				const initial = values ?? createEmptyValues();
				this.initial = copyValues(initial);
				this.current = copyValues(initial);
				this.addressEdited = false;
			},
			initEdit(state, saveAttemptKey) {
				this.init(state.values);
				this.edit = {
					officeId: state.officeId,
					version: state.version,
					saveAttemptKey
				};
				this.initialPhotos = copyPhotos(state.photos);
			},
			setValues(values) {
				const next = {
					...this.current,
					...values
				};
				if (!arePointsEqual(next.point, this.current.point) || next.geoRadius !== this.current.geoRadius) {
					this.overlap = null;
				}
				this.current = next;
			},
			setAddressEdited(isEdited) {
				this.addressEdited = isEdited;
			},
			setFieldErrors(errors) {
				this.fieldErrors = {
					...errors
				};
			},
			clearFieldError(field) {
				delete this.fieldErrors[field];
			},
			setCommonError(error) {
				this.commonError = error;
			},
			setOverlap(overlap) {
				this.overlap = overlap;
			},
			setSaving(isSaving) {
				this.isSaving = isSaving;
			},
			setSaved(isSaved) {
				this.isSaved = isSaved;
			},
			setPhotos(photos) {
				this.photos = orderByAddition(photos, this.photos);
			},
			markPhotoRemoved(photoId) {
				if (!this.removedPhotoIds.includes(photoId)) {
					this.removedPhotoIds = [...this.removedPhotoIds, photoId];
				}
			},
			applyConflict(merge) {
				this.initial = copyValues(merge.initial);
				this.current = copyValues(merge.values);
				this.initialPhotos = copyPhotos(merge.initialPhotos);
				this.removedPhotoIds = [...merge.removedPhotoIds];
				if (this.edit !== null) {
					this.edit = {
						...this.edit,
						version: merge.version
					};
				}
				this.photos = this.photos.filter(photo => !merge.droppedPhotoIds.includes(photo.id));
				this.droppedPhotoIds = [...merge.droppedPhotoIds];
				this.conflict = {
					fields: [...merge.changedFields],
					droppedPhotoCount: merge.droppedPhotoIds.length
				};
				this.overlap = null;
				this.fieldErrors = {};
			},
			clearDroppedPhotos() {
				this.droppedPhotoIds = [];
			},
			setConflict(conflict) {
				this.conflict = conflict;
			}
		}
	});

	const POINT_PRECISION = 7;
	function copyPoint(point) {
		return point === null ? null : {
			...point
		};
	}
	function normalizePoint(point) {
		return point === null ? null : [point.latitude.toFixed(POINT_PRECISION), point.longitude.toFixed(POINT_PRECISION)];
	}
	const MERGED_FIELDS = Object.freeze([{
		field: 'title',
		normalize: values => values.title.trim(),
		pick: values => ({
			title: values.title
		})
	}, {
		field: 'address',
		normalize: values => {
			return JSON.stringify([values.addressText.trim(), normalizePoint(values.point)]);
		},
		pick: values => ({
			addressText: values.addressText,
			point: copyPoint(values.point)
		})
	}, {
		field: 'geoRadius',
		normalize: values => String(values.geoRadius),
		pick: values => ({
			geoRadius: values.geoRadius
		})
	}, {
		field: 'workTime',
		normalize: values => JSON.stringify([values.workTimeFrom, values.workTimeTo]),
		pick: values => ({
			workTimeFrom: values.workTimeFrom,
			workTimeTo: values.workTimeTo
		})
	}]);
	function mergeOnConflict(base, mine, removedPhotoIds, newPhotoIds, fresh) {
		const theirs = mapOfficeToEditState(fresh);
		let values = {
			...mine,
			point: copyPoint(mine.point)
		};
		const changedFields = [];
		for (const {
			field,
			normalize,
			pick
		} of MERGED_FIELDS) {
			const theirValue = normalize(theirs.values);
			if (theirValue !== normalize(base)) {
				values = {
					...values,
					...pick(theirs.values)
				};
				if (theirValue !== normalize(mine)) {
					changedFields.push(field);
				}
			}
		}
		const theirPhotoIds = new Set(theirs.photos.map(photo => photo.id));
		const stillRemovedIds = removedPhotoIds.filter(photoId => theirPhotoIds.has(photoId));
		const shownCount = theirs.photos.filter(photo => !stillRemovedIds.includes(photo.id)).length;
		const freeSlots = Math.max(0, MAX_PHOTO_COUNT - shownCount);
		return {
			values,
			initial: theirs.values,
			initialPhotos: theirs.photos,
			removedPhotoIds: stillRemovedIds,
			version: fresh.version,
			changedFields,
			droppedPhotoIds: newPhotoIds.slice(freeSlots)
		};
	}

	const SELECTION_LIMIT = 50;
	const STAFF_LIMIT = 1000;
	const SELECTION_CEILING = 5000;
	const FailureMessageKey = Object.freeze({
		tooManyCodes: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_CODES_ERROR',
		tooMany: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_ERROR',
		tooManyAdded: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_ADDED_ERROR',
		selectionTooLarge: 'STAFFTRACK_OFFICE_FORM_STAFF_SELECTION_TOO_LARGE_ERROR',
		tooManyRemoved: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_REMOVED_ERROR',
		unsupported: 'STAFFTRACK_OFFICE_FORM_STAFF_UNSUPPORTED_ERROR',
		network: 'STAFFTRACK_OFFICE_FORM_STAFF_NETWORK_ERROR',
		server: 'STAFFTRACK_OFFICE_FORM_STAFF_PREVIEW_ERROR'
	});
	const SAVE_CHANGED_KEY = 'STAFFTRACK_OFFICE_FORM_STAFF_SAVE_CHANGED_ERROR';
	const USER_TYPE = 'user';
	const previewRequests = new WeakMap();
	function toKey$1(entity) {
		return `${entity.type}:${entity.id}`;
	}
	function toSelectionKey(items) {
		return items.map(item => toKey$1(item)).sort().join(',');
	}
	function readFailure(refusal, selection, isEdit) {
		switch (refusal.kind) {
			case 'tooManyCodes':
				return {
					kind: 'tooManyCodes',
					limit: SELECTION_LIMIT
				};
			case 'tooMany':
				return {
					kind: isEdit ? 'tooManyAdded' : 'tooMany',
					limit: refusal.limit > 0 ? refusal.limit : STAFF_LIMIT
				};
			case 'selectionTooLarge':
				return {
					kind: 'selectionTooLarge',
					limit: refusal.limit > 0 ? refusal.limit : SELECTION_CEILING
				};
			case 'tooManyRemoved':
				return {
					kind: 'tooManyRemoved',
					limit: refusal.limit > 0 ? refusal.limit : STAFF_LIMIT
				};
			case 'unsupported':
				return {
					kind: 'unsupported',
					titles: refusal.codes.map(code => {
						return selection.find(item => toKey$1(item) === toKey$1(code))?.title ?? String(code.id);
					})
				};
			default:
				return {
					kind: refusal.reason
				};
		}
	}
	function toStaffFailure(refusal, selection, {
		atSave = false,
		isEdit = false
	} = {}) {
		const failure = readFailure(refusal, selection, isEdit);
		return atSave ? {
			...failure,
			atSave
		} : failure;
	}
	function describeStaffFailure(failure) {
		const text = main_core.Loc.getMessage(FailureMessageKey[failure.kind], {
			'#LIMIT#': String(failure.limit ?? ''),
			'#TITLES#': failure.titles?.join(', ') ?? ''
		}) ?? '';
		return failure.atSave ? `${main_core.Loc.getMessage(SAVE_CHANGED_KEY) ?? ''} ${text}` : text;
	}
	function isStaffFailureRetryable(failure) {
		return failure.kind === 'network' || failure.kind === 'server';
	}
	function readScope(store) {
		return {
			officeId: store.officeId,
			removedUserIds: [...store.removedUserIds]
		};
	}
	function previewEmployees(store) {
		const excludedUserIds = [...store.excludedUserIds];
		return store.isEdit ? officeService.previewEmployees(store.selection, excludedUserIds, readScope(store)) : officeService.previewEmployees(store.selection, excludedUserIds);
	}
	function previewMovers(store, page) {
		const excludedUserIds = [...store.excludedUserIds];
		return store.isEdit ? officeService.previewMovers(store.selection, excludedUserIds, page, readScope(store)) : officeService.previewMovers(store.selection, excludedUserIds, page);
	}
	async function requestPreview(store, generation) {
		const outcome = await previewEmployees(store);
		if (generation !== store.generation) {
			return;
		}
		if (outcome.kind === 'preview') {
			store.applyPreview(outcome.preview, outcome.preview.excludedUserIds);
		} else {
			store.fail(toStaffFailure(outcome, store.selection, {
				isEdit: store.isEdit
			}));
		}
	}
	function refreshStaffPreview(store) {
		const request = requestPreview(store, store.startPreview());
		previewRequests.set(store, request);
		return request;
	}
	function findNewlyNamedUserIds(items, previous) {
		const previousKeys = new Set(previous.map(item => toKey$1(item)));
		return items.filter(item => item.type === USER_TYPE && !previousKeys.has(toKey$1(item))).map(item => Number(item.id));
	}
	async function changeStaffSelection(store, items) {
		if (store.isLocked || toSelectionKey(items) === store.selectionKey) {
			return;
		}
		const previous = store.selection;
		store.setSelection(items);
		if (store.isEdit) {
			store.releaseRemoved(findNewlyNamedUserIds(items, previous));
		}
		if (items.length > SELECTION_LIMIT) {
			store.fail({
				kind: 'tooManyCodes',
				limit: SELECTION_LIMIT
			});
		} else if (items.length > 0) {
			await refreshStaffPreview(store);
		}
	}
	async function waitForStaffPreview(store) {
		const request = previewRequests.get(store);
		await request;
		if (previewRequests.get(store) !== request) {
			await waitForStaffPreview(store);
		}
	}
	function takeChangedHeader(store, header) {
		const excludedUserIds = store.excludedUserIds.filter(userId => header.excludedUserIds.includes(userId));
		store.applyPreview(header, excludedUserIds);
	}
	async function loadMoversPage(store, page) {
		const requestedGeneration = store.generation;
		const outcome = await previewMovers(store, page);
		const isCurrent = requestedGeneration === store.generation;
		if (isCurrent && outcome.kind === 'page' && outcome.header.movesFingerprint !== store.preview?.movesFingerprint) {
			takeChangedHeader(store, outcome.header);
		}
		return outcome;
	}
	function toggleMoverExclusion(store, userId) {
		if (!store.isLocked) {
			store.toggleExcluded(userId);
		}
	}

	function validateOffice(values) {
		const errorKeys = {};
		if (values.title.trim() === '') {
			errorKeys.title = FieldErrorKey.Title;
		}
		if (values.point === null) {
			errorKeys.address = FieldErrorKey.Point;
		}
		if (values.workTimeFrom === null !== (values.workTimeTo === null)) {
			errorKeys.workTime = FieldErrorKey.WorkTime;
		}
		return errorKeys;
	}

	const OFFICE_SAVED_EVENT = 'stafftrack:office-form:saved';
	const OFFICE_GONE_EVENT = 'stafftrack:office-form:gone';
	const OFFICE_DENIED_EVENT = 'stafftrack:office-form:denied';
	const NotificationTestId = Object.freeze({
		Saved: 'stafftrack-office-form-saved-notification',
		Gone: 'stafftrack-office-form-gone-notification',
		Denied: 'stafftrack-office-form-denied-notification'
	});
	const STAFF_ERROR_MARK = 'staff-failure';
	const PHOTO_LIMIT_ERROR_CODE = 'STAFFTRACK_OFFICE_PHOTO_LIMIT_REACHED';
	const SAVE_ATTEMPT_KEY_LENGTH = 32;
	const confirmedMoves = new WeakMap();
	function toMessages(errorKeys) {
		return Object.fromEntries(Object.entries(errorKeys).map(([field, key]) => [field, main_core.Loc.getMessage(key) ?? '']));
	}
	function startOfficeEdit(store, office) {
		store.initEdit(mapOfficeToEditState(office), main_core.Text.getRandom(SAVE_ATTEMPT_KEY_LENGTH));
	}
	async function saveOffice(params) {
		const {
			store
		} = params;
		if (store.isSaving || !store.arePhotosReady) {
			return;
		}
		const errorKeys = validateOffice(store.current);
		store.setCommonError(null);
		store.setConflict(null);
		store.setFieldErrors(toMessages(errorKeys));
		if (Object.keys(errorKeys).length > 0) {
			return;
		}
		store.setSaving(true);
		if (store.edit === null) {
			await createOffice(params);
		} else {
			await updateOffice(params, store.edit);
		}
	}
	async function createOffice(params) {
		const {
			store,
			confirmGeoOverlap,
			staffStore
		} = params;
		if (staffStore) {
			await waitForStaffPreview(staffStore);
		}
		if (staffStore?.hasSelection) {
			await createOfficeWithStaff(params, staffStore, false);
			return;
		}
		finishCreate(params, await officeService.add(store.current, store.photoTokens, confirmGeoOverlap, store.addressEdited));
	}
	async function createOfficeWithStaff(params, staffStore, isRefreshed) {
		const {
			store,
			confirmGeoOverlap
		} = params;
		if (!staffStore.isReady) {
			markStaffField(store);
			return;
		}
		const movesFingerprint = await askToConfirmMoves(params, staffStore, isRefreshed);
		if (movesFingerprint === null) {
			store.setSaving(false);
			return;
		}
		const outcome = await officeService.add(store.current, store.photoTokens, confirmGeoOverlap, store.addressEdited, {
			entities: staffStore.selection,
			excludedUserIds: staffStore.excludedUserIds,
			movesFingerprint
		});
		if (outcome.kind === 'movesChanged') {
			staffStore.applyPreview(outcome.preview, outcome.preview.excludedUserIds);
			await createOfficeWithStaff(params, staffStore, true);
		} else if (outcome.kind === 'staffRefused') {
			staffStore.fail(toStaffFailure(outcome.refusal, staffStore.selection, {
				atSave: true
			}));
			markStaffField(store);
		} else {
			finishCreate(params, outcome);
		}
	}
	function isConfirmed(staffStore, fingerprint) {
		const confirmed = confirmedMoves.get(staffStore);
		return confirmed?.generation === staffStore.generation && confirmed.fingerprint === fingerprint;
	}
	async function askToConfirmMoves(params, staffStore, isRefreshed) {
		if (!staffStore.hasSelection) {
			return '';
		}
		const fingerprint = staffStore.preview?.movesFingerprint ?? null;
		if (fingerprint === null || staffStore.moversCount <= 0 || isConfirmed(staffStore, fingerprint)) {
			return fingerprint;
		}
		const confirmedFingerprint = (await params.confirmMoves?.({
			isRefreshed
		})) ?? null;
		if (confirmedFingerprint === null) {
			return null;
		}
		if (confirmedFingerprint === staffStore.preview?.movesFingerprint) {
			confirmedMoves.set(staffStore, {
				generation: staffStore.generation,
				fingerprint: confirmedFingerprint
			});
		}
		return askToConfirmMoves(params, staffStore, true);
	}
	function markStaffField(store) {
		store.setFieldErrors({
			...store.fieldErrors,
			staff: STAFF_ERROR_MARK
		});
		store.setSaving(false);
	}
	function finishCreate(params, outcome) {
		const {
			mode
		} = params;
		const settings = FormModes[mode];
		if (outcome.kind === 'created') {
			close(params, {
				messageKey: outcome.photoErrors.length > 0 ? settings.photoErrorsKey : settings.successKey,
				notificationTestId: NotificationTestId.Saved,
				eventName: OFFICE_SAVED_EVENT,
				eventData: {
					mode,
					office: outcome.office
				}
			});
			return;
		}
		showRefusal(params, outcome);
	}
	function toUpdateRequest(params, edit) {
		const {
			store,
			confirmGeoOverlap
		} = params;
		return {
			officeId: edit.officeId,
			values: store.current,
			version: edit.version,
			saveAttemptKey: edit.saveAttemptKey,
			photoTokens: store.photoTokens,
			removedPhotoIds: store.removedPhotoIds,
			confirmGeoOverlap,
			addressEdited: store.addressEdited
		};
	}
	async function updateOffice(params, edit) {
		const {
			staffStore
		} = params;
		if (staffStore?.hasStaffChange) {
			await updateOfficeWithStaff(params, edit, staffStore, false);
			return;
		}
		await finishUpdate(params, edit, await officeService.update(toUpdateRequest(params, edit)), false);
	}
	async function updateOfficeWithStaff(params, edit, staffStore, isRefreshed) {
		const {
			store
		} = params;
		await waitForStaffPreview(staffStore);
		if (!staffStore.isReady) {
			markStaffField(store);
			return;
		}
		const movesFingerprint = await askToConfirmMoves(params, staffStore, isRefreshed);
		if (movesFingerprint === null) {
			store.setSaving(false);
			return;
		}
		const outcome = await officeService.update(toUpdateRequest(params, edit), {
			entities: staffStore.selection,
			removedUserIds: staffStore.removedUserIds,
			excludedUserIds: staffStore.excludedUserIds,
			movesFingerprint
		});
		switch (outcome.kind) {
			case 'movesChanged':
				staffStore.applyPreview(outcome.preview, outcome.preview.excludedUserIds);
				await updateOfficeWithStaff(params, edit, staffStore, true);
				break;
			case 'staffRefused':
				staffStore.fail(toStaffFailure(outcome.refusal, staffStore.selection, {
					atSave: true,
					isEdit: true
				}));
				markStaffField(store);
				break;
			default:
				if (outcome.kind === 'failed' && outcome.reason === 'network') {
					staffStore.lock();
				}
				await finishUpdate(params, edit, outcome, true);
		}
	}
	async function finishUpdate(params, edit, outcome, isStaffChanged) {
		const {
			mode
		} = params;
		switch (outcome.kind) {
			case 'updated':
				close(params, {
					messageKey: getSavedMessageKey(FormModes[mode], outcome.photoErrors),
					notificationTestId: NotificationTestId.Saved,
					eventName: OFFICE_SAVED_EVENT,
					eventData: {
						mode,
						office: outcome.office,
						...(isStaffChanged ? {
							isStaffChanged
						} : {})
					}
				});
				break;
			case 'notFound':
				closeAsGone(params, edit.officeId);
				break;
			case 'accessDenied':
				close(params, {
					messageKey: EditMessageKey.AccessDenied,
					notificationTestId: NotificationTestId.Denied,
					eventName: OFFICE_DENIED_EVENT,
					eventData: {
						officeId: edit.officeId
					}
				});
				break;
			case 'conflict':
				await mergeConflict(params, edit.officeId);
				break;
			default:
				showRefusal(params, outcome);
		}
	}
	async function mergeConflict(params, officeId) {
		const {
			store,
			mode,
			staffStore
		} = params;
		const outcome = await officeService.get(officeId);
		if (outcome.kind === 'notFound') {
			closeAsGone(params, officeId);
			return;
		}
		if (outcome.kind === 'loaded') {
			store.applyConflict(mergeOnConflict(store.initial, store.current, store.removedPhotoIds, store.photos.map(photo => photo.id), outcome.office));
			if (staffStore && main_core.Type.isNumber(outcome.office.assignedCount)) {
				staffStore.setAssignedCount(outcome.office.assignedCount);
			}
		} else {
			store.setCommonError(main_core.Loc.getMessage(FormModes[mode].commonErrorKey) ?? '');
		}
		store.setSaving(false);
	}
	function getSavedMessageKey(settings, photoErrors) {
		if (photoErrors.length === 0) {
			return settings.successKey;
		}
		const isPhotoLimitReached = photoErrors.some(error => error.code === PHOTO_LIMIT_ERROR_CODE);
		return isPhotoLimitReached ? EditMessageKey.PhotoLimit : settings.photoErrorsKey;
	}
	function closeAsGone(params, officeId) {
		close(params, {
			messageKey: EditMessageKey.Gone,
			notificationTestId: NotificationTestId.Gone,
			eventName: OFFICE_GONE_EVENT,
			eventData: {
				officeId
			}
		});
	}
	function close(params, closing) {
		const {
			store,
			slider
		} = params;
		ui_notification.Center.notify({
			content: main_core.Loc.getMessage(closing.messageKey) ?? '',
			testId: closing.notificationTestId
		});
		main_sidepanel.SidePanel.Instance.postMessage(slider, closing.eventName, closing.eventData);
		store.setSaved(true);
		slider.close();
	}
	function showRefusal(params, refusal) {
		const {
			store,
			mode
		} = params;
		store.setSaving(false);
		if (refusal.kind === 'invalid') {
			store.setFieldErrors(toMessages(refusal.fieldErrorKeys));
		} else if (refusal.kind === 'overlap') {
			store.setOverlap(refusal.overlap);
		} else {
			const errorKey = refusal.reason === 'network' ? NETWORK_ERROR_KEY : FormModes[mode].commonErrorKey;
			store.setCommonError(main_core.Loc.getMessage(errorKey) ?? '');
		}
	}

	function toKey(item) {
		return `${item.type}:${item.id}`;
	}
	function countAdded(state) {
		if (state.preview === null) {
			return 0;
		}
		return (state.preview.addedCount ?? state.preview.total) - state.excludedUserIds.length;
	}
	function isStaffChanged(state) {
		return state.selection.length > 0 || state.removedUserIds.length > 0;
	}
	const useOfficeStaffStore = ui_vue3_pinia.defineStore('stafftrackOfficeStaff', {
		state: () => ({
			selection: [],
			preview: null,
			excludedUserIds: [],
			status: 'idle',
			failure: null,
			generation: 0,
			officeId: 0,
			assignedCount: 0,
			removedUserIds: [],
			isLocked: false
		}),
		getters: {
			hasSelection: state => {
				return state.selection.length > 0;
			},
			count: state => {
				return state.preview === null ? null : state.preview.total - state.excludedUserIds.length;
			},
			moversCount: state => {
				return state.preview === null ? 0 : state.preview.moversCount - state.excludedUserIds.length;
			},
			isReady: state => {
				return state.selection.length === 0 || state.status === 'ready';
			},
			isEdit: state => {
				return state.officeId > 0;
			},
			addedCount: state => {
				return countAdded(state);
			},
			removedCount: state => {
				return state.removedUserIds.length;
			},
			editCount: state => {
				return Math.max(0, state.assignedCount - state.removedUserIds.length + countAdded(state));
			},
			hasStaffChange: state => {
				return isStaffChanged(state);
			},
			hasUnsavedChanges: state => {
				return isStaffChanged(state);
			},
			selectionKey: state => {
				return state.selection.map(item => toKey(item)).sort().join(',');
			}
		},
		actions: {
			setSelection(items) {
				this.selection = items.map(item => ({
					...item
				}));
				this.preview = null;
				this.excludedUserIds = [];
				this.failure = null;
				this.status = 'idle';
				this.generation += 1;
			},
			startPreview() {
				this.generation += 1;
				this.status = 'loading';
				this.failure = null;
				return this.generation;
			},
			applyPreview(preview, excludedUserIds) {
				this.preview = {
					...preview,
					excludedUserIds: [...preview.excludedUserIds],
					...(preview.removedUserIds === undefined ? {} : {
						removedUserIds: [...preview.removedUserIds]
					})
				};
				this.excludedUserIds = [...excludedUserIds];
				this.status = 'ready';
				this.failure = null;
			},
			fail(failure) {
				this.failure = {
					...failure
				};
				this.preview = null;
				this.status = 'error';
			},
			toggleExcluded(userId) {
				this.excludedUserIds = this.excludedUserIds.includes(userId) ? this.excludedUserIds.filter(excludedId => excludedId !== userId) : [...this.excludedUserIds, userId];
			},
			startEdit(officeId, assignedCount) {
				this.officeId = officeId;
				this.assignedCount = assignedCount;
				this.removedUserIds = [];
				this.isLocked = false;
			},
			setAssignedCount(count) {
				this.assignedCount = count;
			},
			toggleRemoved(userId) {
				this.removedUserIds = this.removedUserIds.includes(userId) ? this.removedUserIds.filter(removedId => removedId !== userId) : [...this.removedUserIds, userId];
			},
			releaseRemoved(userIds) {
				this.removedUserIds = this.removedUserIds.filter(removedId => !userIds.includes(removedId));
			},
			lock() {
				this.isLocked = true;
			},
			reset() {
				this.selection = [];
				this.preview = null;
				this.excludedUserIds = [];
				this.failure = null;
				this.status = 'idle';
				this.generation += 1;
			}
		}
	});

	const RESOLVE_ZOOM = 18;
	function isLocation(value) {
		return main_core.Type.isObject(value) && main_core.Type.isStringFilled(value.name);
	}
	function toSuggestion(location) {
		const latitude = Number.parseFloat(location.latitude);
		const longitude = Number.parseFloat(location.longitude);
		if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
			return null;
		}
		const clarification = location.getFieldValue(location_core.LocationType.TMP_TYPE_CLARIFICATION);
		const text = main_core.Type.isStringFilled(clarification) ? `${location.name}, ${clarification}` : location.name;
		return {
			text,
			point: {
				latitude,
				longitude
			}
		};
	}
	class OsmAddressSource {
		#source;
		constructor(source) {
			this.#source = source;
		}
		async suggest(query) {
			try {
				const locations = await this.#source.autocompleteService.autocomplete(query, {
					biasPoint: null
				});
				if (!main_core.Type.isArray(locations)) {
					return [];
				}
				return locations.filter(location => isLocation(location)).map(location => toSuggestion(location)).filter(suggestion => suggestion !== null);
			} catch {
				return [];
			}
		}
		async resolvePoint(point) {
			try {
				const answer = await this.#source.geocodingService.reverse(new location_core.Point(String(point.latitude), String(point.longitude)), RESOLVE_ZOOM);
				const location = main_core.Type.isArray(answer) ? answer[0] : answer;
				return isLocation(location) ? location.name : null;
			} catch {
				return null;
			}
		}
	}

	const ADDRESS_MAX_LENGTH = 500;
	const SUGGEST_MIN_LENGTH = 4;
	const SUGGEST_DELAY_MS = 300;
	const RESOLVE_POINT_DELAY_MS = 700;
	function createOsmAddressSource(source) {
		return new OsmAddressSource(source);
	}
	function truncateAddress(text) {
		return text.slice(0, ADDRESS_MAX_LENGTH);
	}
	class AddressLookup {
		#source;
		#handlers;
		#suggestTimer = null;
		#suggestSeq = 0;
		#isSuggesting = false;
		#queuedRequest = null;
		#resolveTimer = null;
		#resolveSeq = 0;
		#isResolvePending = false;
		constructor(source, handlers) {
			this.#source = source;
			this.#handlers = handlers;
		}
		inputQuery(query) {
			this.#stopResolve();
			this.#cancelSuggest();
			if (query.trim().length < SUGGEST_MIN_LENGTH) {
				this.#handlers.onSuggestions([]);
				return;
			}
			const request = {
				query,
				seq: this.#suggestSeq
			};
			this.#suggestTimer = setTimeout(() => {
				this.#suggestTimer = null;
				void this.#runSuggest(request);
			}, SUGGEST_DELAY_MS);
		}
		pickSuggestion(suggestion) {
			this.#stopResolve();
			this.#cancelSuggest();
			this.#handlers.onSourceText(truncateAddress(suggestion.text), suggestion.point);
		}
		pickMapPoint(point) {
			this.#cancelResolve();
			const seq = this.#resolveSeq;
			this.#setResolvePending(true);
			this.#resolveTimer = setTimeout(() => {
				this.#resolveTimer = null;
				void this.#resolvePoint(point, seq);
			}, RESOLVE_POINT_DELAY_MS);
		}
		reset() {
			this.#stopResolve();
			this.#cancelSuggest();
			this.#queuedRequest = null;
		}
		destroy() {
			this.#cancelResolve();
			this.#cancelSuggest();
			this.#queuedRequest = null;
		}
		async #runSuggest(request) {
			if (this.#isSuggesting) {
				this.#queuedRequest = request;
				return;
			}
			this.#isSuggesting = true;
			const suggestions = await this.#source.suggest(request.query);
			this.#isSuggesting = false;
			if (request.seq === this.#suggestSeq) {
				this.#handlers.onSuggestions(suggestions);
			}
			const queued = this.#queuedRequest;
			this.#queuedRequest = null;
			if (queued !== null && queued.seq === this.#suggestSeq) {
				await this.#runSuggest(queued);
			}
		}
		async #resolvePoint(point, seq) {
			const text = await this.#source.resolvePoint(point);
			if (seq !== this.#resolveSeq) {
				return;
			}
			this.#setResolvePending(false);
			if (text !== null) {
				this.#handlers.onSourceText(truncateAddress(text), point);
			}
		}
		#cancelSuggest() {
			clearTimeout(this.#suggestTimer ?? undefined);
			this.#suggestTimer = null;
			this.#suggestSeq += 1;
		}
		#cancelResolve() {
			clearTimeout(this.#resolveTimer ?? undefined);
			this.#resolveTimer = null;
			this.#resolveSeq += 1;
		}
		#stopResolve() {
			this.#cancelResolve();
			this.#setResolvePending(false);
		}
		#setResolvePending(isPending) {
			if (this.#isResolvePending !== isPending) {
				this.#isResolvePending = isPending;
				this.#handlers.onResolvePendingChange(isPending);
			}
		}
	}

	function getFieldControl(field) {
		return field.querySelector('input');
	}
	function describeFieldControl(control, isInvalid, describedByIds) {
		if (isInvalid) {
			control.setAttribute('aria-invalid', 'true');
		} else {
			control.removeAttribute('aria-invalid');
		}
		if (describedByIds.length > 0) {
			control.setAttribute('aria-describedby', describedByIds.join(' '));
		} else {
			control.removeAttribute('aria-describedby');
		}
	}

	const OFFICE_FORM_MAP_ENGINE_CODE = 'stafftrack-office-form';
	const POINT_ZOOM = 16;
	class OfficeFormMapEngine extends location_osm_checkInMaplibre.CheckInMapServiceMapLibre {
		#marker = null;
		#onPick = null;
		sendEvent(type, data = {}) {
			main_core_events.EventEmitter.emit(this, type, data);
		}
		enablePointPicking(onPick) {
			this.#onPick = onPick;
			this.mapInstance?.on('click', this.#handleMapClick);
		}
		placePoint(coords) {
			this.#placeMarker(coords);
		}
		showPoint(coords) {
			this.#placeMarker(coords);
			this.mapInstance?.easeTo({
				center: this.toLngLat(coords),
				zoom: Math.max(this.mapInstance.getZoom(), POINT_ZOOM)
			});
		}
		getZoom() {
			return this.mapInstance?.getZoom() ?? null;
		}
		getZoomRange() {
			if (!this.mapInstance) {
				return null;
			}
			return {
				min: this.mapInstance.getMinZoom(),
				max: this.mapInstance.getMaxZoom()
			};
		}
		destroy() {
			this.mapInstance?.off('click', this.#handleMapClick);
			this.#marker?.remove();
			this.#marker = null;
			this.#onPick = null;
			super.destroy();
		}
		#handleMapClick = event => {
			this.#pick(event.lngLat);
		};
		#handleMarkerDragEnd = () => {
			if (this.#marker) {
				this.#pick(this.#marker.getLngLat());
			}
		};
		#pick({
			lat,
			lng
		}) {
			const coords = [lat, lng];
			this.#placeMarker(coords);
			this.#onPick?.(coords);
		}
		#placeMarker(coords) {
			if (this.#marker) {
				this.#marker.setLngLat(this.toLngLat(coords));
				return;
			}
			const marker = new location_osm_maplibre.maplibregl.Marker({
				draggable: true
			}).setLngLat(this.toLngLat(coords)).addTo(this.mapInstance);
			marker.on('dragend', this.#handleMarkerDragEnd);
			OfficeFormMapEngine.#hideFromAssistiveTech(marker.getElement());
			this.#marker = marker;
		}
		static #hideFromAssistiveTech(markerElement) {
			markerElement.removeAttribute('role');
			markerElement.removeAttribute('aria-label');
			markerElement.setAttribute('aria-hidden', 'true');
		}
	}
	location_osm.CheckInEngineRegistry.register(OFFICE_FORM_MAP_ENGINE_CODE, OfficeFormMapEngine);

	function toLatLng(point) {
		return [point.latitude, point.longitude];
	}
	function isSamePoint(first, second) {
		return first?.latitude === second?.latitude && first?.longitude === second?.longitude;
	}
	const MapPicker = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormMapPicker',
		props: {
			source: {
				type: Object,
				default: null
			},
			mapView: {
				type: Object,
				required: true
			},
			point: {
				type: Object,
				default: null
			}
		},
		emits: ['pick'],
		setup() {
			return {
				containerId: `stafftrack-office-form-map-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		data() {
			return {
				engine: null,
				zoomControls: null,
				resizeObserver: null,
				isMapReady: false,
				shownPoint: this.point
			};
		},
		watch: {
			point(point) {
				if (point === null || isSamePoint(point, this.shownPoint)) {
					return;
				}
				this.shownPoint = point;
				if (this.isMapReady) {
					this.engine?.showPoint(toLatLng(point));
				}
			}
		},
		mounted() {
			const engine = this.findEngine();
			if (engine) {
				this.engine = ui_vue3.markRaw(engine);
				this.zoomControls = ui_vue3.markRaw(new stafftrack_mapZoomControls.MapZoomControls({
					engine,
					container: this.$refs.frame,
					testIdPrefix: 'stafftrack-office-form-map'
				}));
				this.whenMapHasSize(() => this.initMap(engine));
			}
		},
		beforeUnmount() {
			this.resizeObserver?.disconnect();
			this.zoomControls?.destroy();
			this.engine?.destroy();
		},
		methods: {
			findEngine() {
				const engine = this.source?.checkinMap;
				return engine instanceof OfficeFormMapEngine ? engine : null;
			},
			whenMapHasSize(callback) {
				const container = this.$refs.map;
				if (container.isConnected && container.offsetWidth > 0) {
					callback();
					return;
				}
				const resizeObserver = new ResizeObserver(() => {
					if (!container.isConnected || container.offsetWidth === 0) {
						return;
					}
					resizeObserver.disconnect();
					this.resizeObserver = null;
					callback();
				});
				this.resizeObserver = ui_vue3.markRaw(resizeObserver);
				resizeObserver.observe(container);
			},
			initMap(engine) {
				const center = this.shownPoint ?? this.mapView.center;
				engine.init({
					containerId: `#${this.containerId}`,
					mapCenter: toLatLng(center),
					mapZoom: this.shownPoint ? POINT_ZOOM : this.mapView.zoom
				});
				engine.enablePointPicking(this.handlePick);
				if (this.shownPoint) {
					engine.placePoint(toLatLng(this.shownPoint));
				}
				this.$refs.map.querySelector('canvas')?.setAttribute('aria-label', main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_MAP_ARIA_LABEL') ?? '');
				this.isMapReady = true;
			},
			handlePick([latitude, longitude]) {
				this.shownPoint = {
					latitude,
					longitude
				};
				this.$emit('pick', {
					latitude,
					longitude,
					by: 'map'
				});
			}
		},
		template: `
		<div ref="frame" class="stafftrack-office-form-map-picker__frame">
			<div
				ref="map"
				:id="containerId"
				class="stafftrack-office-form-map-picker"
				data-testid="stafftrack-office-form-map"
			/>
		</div>
	`
	});

	const HINT_KEYS = {
		textEdited: 'STAFFTRACK_OFFICE_FORM_ADDRESS_HINT_TEXT_EDITED',
		pointMoved: 'STAFFTRACK_OFFICE_FORM_ADDRESS_HINT_POINT_MOVED'
	};
	function isSameValue(first, second) {
		return first.text === second.text && isSamePoint(first.point, second.point);
	}
	const AddressField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormAddressField',
		components: {
			BInput: ui_system_input_vue.BInput,
			MapPicker,
			TextMd: ui_system_typography_vue.TextMd,
			TextXs: ui_system_typography_vue.TextXs
		},
		props: {
			modelValue: {
				type: Object,
				required: true
			},
			addressSource: {
				type: Object,
				default: null
			},
			mapSource: {
				type: Object,
				default: null
			},
			mapView: {
				type: Object,
				required: true
			},
			error: {
				type: String,
				default: ''
			}
		},
		emits: ['update:modelValue', 'update:addressEdited'],
		setup() {
			const id = main_core.Text.getRandom(8).toLowerCase();
			return {
				listId: `stafftrack-office-form-address-list-${id}`,
				hintId: `stafftrack-office-form-address-hint-${id}`,
				errorId: `stafftrack-office-form-address-error-${id}`
			};
		},
		data() {
			return {
				lookup: null,
				focusZone: null,
				suggestions: [],
				activeIndex: null,
				textPoint: this.modelValue.point,
				sourceText: null,
				isResolvePending: false,
				knownValue: this.modelValue,
				baseText: this.modelValue.text
			};
		},
		computed: {
			isListOpen() {
				return this.suggestions.length > 0;
			},
			hintKind() {
				const {
					text,
					point
				} = this.modelValue;
				if (point === null || text.trim() === '' || this.isResolvePending) {
					return 'none';
				}
				if (!isSamePoint(this.textPoint, point)) {
					return 'pointMoved';
				}
				const {
					sourceText
				} = this;
				if (sourceText !== null && isSamePoint(sourceText.point, point) && text !== sourceText.text) {
					return 'textEdited';
				}
				return 'none';
			},
			isAddressEdited() {
				return this.modelValue.text.trim() !== this.baseText.trim();
			},
			hintText() {
				return this.hintKind === 'none' ? '' : main_core.Loc.getMessage(HINT_KEYS[this.hintKind]) ?? '';
			}
		},
		watch: {
			modelValue(value) {
				if (isSameValue(value, this.knownValue)) {
					return;
				}
				this.knownValue = value;
				this.textPoint = value.point;
				this.sourceText = null;
				this.baseText = value.text;
				this.closeList();
				this.lookup?.reset();
			},
			isAddressEdited(isEdited) {
				this.$emit('update:addressEdited', isEdited);
			},
			hintText(hintText) {
				if (hintText) {
					ui_a11y.LiveAnnouncer.announce(hintText);
				}
			}
		},
		mounted() {
			if (this.addressSource) {
				this.lookup = ui_vue3.markRaw(new AddressLookup(this.addressSource, {
					onSuggestions: this.handleSuggestions,
					onSourceText: this.handleSourceText,
					onResolvePendingChange: isPending => {
						this.isResolvePending = isPending;
					}
				}));
			}
			const control = this.getControl();
			control.setAttribute('role', 'combobox');
			control.setAttribute('aria-autocomplete', 'list');
			this.syncControlState();
			this.focusZone = ui_vue3.markRaw(new ui_a11y.FocusZone(this.$refs.list, {
				activeDescendantControl: control,
				focusInStrategy: 'initial',
				focusOutBehavior: 'wrap',
				onActiveDescendantChanged: option => {
					this.activeIndex = option ? Number(option.dataset.index) : null;
				}
			}));
			this.focusZone.activate();
		},
		updated() {
			this.syncControlState();
		},
		beforeUnmount() {
			this.lookup?.destroy();
			this.focusZone?.deactivate();
		},
		methods: {
			focus() {
				this.getControl().focus();
			},
			getControl() {
				return getFieldControl(this.$el);
			},
			syncControlState() {
				const control = this.getControl();
				control.setAttribute('aria-expanded', String(this.isListOpen));
				describeFieldControl(control, this.error !== '', [...(this.error === '' ? [] : [this.errorId]), ...(this.hintText ? [this.hintId] : [])]);
			},
			emitValue(value) {
				this.knownValue = value;
				this.$emit('update:modelValue', value);
			},
			handleInput(event) {
				const control = event.target;
				if (control.value.length > ADDRESS_MAX_LENGTH) {
					control.value = control.value.slice(0, ADDRESS_MAX_LENGTH);
				}
				this.textPoint = this.modelValue.point;
				this.emitValue({
					text: control.value,
					point: this.modelValue.point
				});
				this.lookup?.inputQuery(control.value);
			},
			handleMapPick({
				latitude,
				longitude
			}) {
				const point = {
					latitude,
					longitude
				};
				this.baseText = this.modelValue.text;
				this.emitValue({
					text: this.modelValue.text,
					point
				});
				this.lookup?.pickMapPoint(point);
			},
			handleSourceText(text, point) {
				this.sourceText = {
					text,
					point
				};
				this.textPoint = point;
				this.baseText = text;
				this.emitValue({
					text,
					point
				});
				ui_a11y.LiveAnnouncer.announce(main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_ADDRESS_FILLED', {
					'#ADDRESS#': text
				}) ?? '');
			},
			async handleSuggestions(suggestions) {
				const isFocused = document.activeElement === this.getControl();
				this.suggestions = isFocused ? suggestions : [];
				if (!this.isListOpen) {
					return;
				}
				ui_a11y.LiveAnnouncer.announce(main_core.Loc.getMessagePlural('STAFFTRACK_OFFICE_FORM_ADDRESS_SUGGESTIONS', suggestions.length, {
					'#COUNT#': String(suggestions.length)
				}) ?? '');
				await this.$nextTick();
				this.focusZone?.refreshElements();
			},
			handleKeydown(event) {
				if (!this.isListOpen) {
					return;
				}
				if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					this.closeList();
				} else if (event.key === 'Enter' && this.activeIndex !== null) {
					event.preventDefault();
					this.pickSuggestion(this.suggestions[this.activeIndex]);
				}
			},
			pickSuggestion(suggestion) {
				this.closeList();
				this.lookup?.pickSuggestion(suggestion);
			},
			closeList() {
				this.suggestions = [];
				this.activeIndex = null;
			}
		},
		template: `
		<div
			class="stafftrack-office-form-address-field"
			data-testid="stafftrack-office-form-address-field"
			@keydown="handleKeydown"
		>
			<div class="stafftrack-office-form-address-field__control">
				<BInput
					:modelValue="modelValue.text"
					:label="loc('STAFFTRACK_OFFICE_FORM_ADDRESS_LABEL')"
					:ariaLabel="loc('STAFFTRACK_OFFICE_FORM_ADDRESS_LABEL')"
					:error="error"
					stretched
					data-testid="stafftrack-office-form-address"
					@input="handleInput"
					@blur="closeList"
				/>
				<ul
					v-show="isListOpen"
					ref="list"
					:id="listId"
					role="listbox"
					:aria-label="loc('STAFFTRACK_OFFICE_FORM_ADDRESS_SUGGESTIONS_ARIA_LABEL')"
					class="stafftrack-office-form-address-field__list"
					data-testid="stafftrack-office-form-address-suggestions"
				>
					<li
						v-for="(suggestion, index) in suggestions"
						:key="index + suggestion.text"
						role="option"
						tabindex="-1"
						:data-index="index"
						:aria-selected="index === activeIndex"
						class="stafftrack-office-form-address-field__option"
						:class="{ '--active': index === activeIndex }"
						data-testid="stafftrack-office-form-address-suggestion"
						@mousedown.prevent
						@click="pickSuggestion(suggestion)"
					>
						<TextMd>{{ suggestion.text }}</TextMd>
					</li>
				</ul>
			</div>
			<TextXs
				v-if="hintText"
				tag="div"
				:id="hintId"
				class="stafftrack-office-form-address-field__hint"
				data-testid="stafftrack-office-form-address-hint"
			>{{ hintText }}</TextXs>
			<span v-if="error" :id="errorId" hidden>{{ error }}</span>
			<MapPicker
				:source="mapSource"
				:mapView="mapView"
				:point="modelValue.point"
				@pick="handleMapPick"
			/>
		</div>
	`
	});

	const CommonErrorAlert = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormCommonErrorAlert',
		components: {
			Alert: ui_system_alert_vue.Alert
		},
		props: {
			message: {
				type: String,
				required: true
			}
		},
		setup() {
			return {
				AlertDesign: ui_system_alert.AlertDesign
			};
		},
		watch: {
			message() {
				this.present();
			}
		},
		mounted() {
			this.present();
		},
		methods: {
			present() {
				this.$el.focus();
				ui_a11y.LiveAnnouncer.announce(this.message, 'assertive');
			}
		},
		template: `
		<div tabindex="-1">
			<Alert
				:design="AlertDesign.tintedAlert"
				data-testid="stafftrack-office-form-common-error"
			>{{ message }}</Alert>
		</div>
	`
	});

	const ConflictAlert = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormConflictAlert',
		components: {
			Alert: ui_system_alert_vue.Alert
		},
		props: {
			conflict: {
				type: Object,
				required: true
			}
		},
		setup() {
			return {
				AlertDesign: ui_system_alert.AlertDesign
			};
		},
		computed: {
			messages() {
				const {
					fields,
					droppedPhotoCount
				} = this.conflict;
				const messages = [];
				if (fields.length > 0) {
					const names = fields.map(field => main_core.Loc.getMessage(EditMessageKey.ConflictField[field]) ?? '');
					messages.push(main_core.Loc.getMessage(EditMessageKey.ConflictFields, {
						'#FIELDS#': names.join(', ')
					}) ?? '');
				}
				if (droppedPhotoCount > 0) {
					messages.push(main_core.Loc.getMessage(EditMessageKey.ConflictPhotosDropped, {
						'#COUNT#': String(droppedPhotoCount)
					}) ?? '');
				}
				return messages.length > 0 ? messages : [main_core.Loc.getMessage(EditMessageKey.ConflictGeneric) ?? ''];
			}
		},
		watch: {
			conflict() {
				this.present();
			}
		},
		mounted() {
			this.present();
		},
		methods: {
			present() {
				this.$el.focus();
				this.messages.forEach(message => ui_a11y.LiveAnnouncer.announce(message));
			}
		},
		template: `
		<div tabindex="-1" data-testid="stafftrack-office-form-conflict">
			<Alert :design="AlertDesign.tintedWarning">
				<div
					v-for="message in messages"
					:key="message"
					data-testid="stafftrack-office-form-conflict-message"
				>{{ message }}</div>
			</Alert>
		</div>
	`
	});

	const OverlapAlert = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormOverlapAlert',
		components: {
			Alert: ui_system_alert_vue.Alert,
			UiButton: ui_vue3_components_button.Button
		},
		props: {
			overlap: {
				type: Object,
				required: true
			},
			messageKey: {
				type: String,
				required: true
			},
			confirmKey: {
				type: String,
				required: true
			},
			isSaving: {
				type: Boolean,
				default: false
			},
			isDisabled: {
				type: Boolean,
				default: false
			}
		},
		emits: ['confirm'],
		setup() {
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize,
				AlertDesign: ui_system_alert.AlertDesign
			};
		},
		computed: {
			message() {
				return main_core.Loc.getMessage(this.messageKey, {
					'#TITLE#': this.overlap.title
				}) ?? '';
			}
		},
		watch: {
			overlap() {
				this.present();
			}
		},
		mounted() {
			this.present();
		},
		methods: {
			present() {
				this.$el.focus();
				ui_a11y.LiveAnnouncer.announce(this.message);
			}
		},
		template: `
		<div class="stafftrack-office-form-overlap-alert" tabindex="-1" data-testid="stafftrack-office-form-overlap">
			<Alert :design="AlertDesign.tintedWarning">
				<div class="stafftrack-office-form-overlap-alert__content">
					<div data-testid="stafftrack-office-form-overlap-message">{{ message }}</div>
					<div>
						<UiButton
							:size="ButtonSize.SMALL"
							:style="AirButtonStyle.OUTLINE"
							:text="loc(confirmKey)"
							:loading="isSaving"
							:disabled="isSaving || isDisabled"
							:dataset="{ testid: 'stafftrack-office-form-overlap-confirm' }"
							@click="$emit('confirm')"
						/>
					</div>
				</div>
			</Alert>
		</div>
	`
	});

	const PHOTO_UPLOAD_CONTROLLER = 'stafftrack.Internal.Integration.Disk.Office.UploadController';
	const EXISTING_PHOTO_SIZE = 640;
	function getPhotoLimit(shownPhotoCount) {
		return Math.max(MAX_PHOTO_COUNT, shownPhotoCount);
	}
	function toExistingFiles(shownPhotos, tiledPhotoIds) {
		return shownPhotos.flatMap((photo, index) => {
			if (tiledPhotoIds.includes(photo.id)) {
				return [];
			}
			const name = main_core.Loc.getMessage(EditMessageKey.ExistingPhotoName, {
				'#NUMBER#': String(index + 1)
			});
			return [{
				serverFileId: `office-photo-${photo.id}`,
				name: `${name}.jpg`,
				type: 'image/jpeg',
				width: EXISTING_PHOTO_SIZE,
				height: EXISTING_PHOTO_SIZE,
				serverPreviewUrl: photo.previewUrl,
				serverPreviewWidth: EXISTING_PHOTO_SIZE,
				serverPreviewHeight: EXISTING_PHOTO_SIZE,
				downloadUrl: photo.url,
				customData: {
					existingPhotoId: photo.id
				}
			}];
		});
	}
	function getExistingPhotoId(customData) {
		return customData.existingPhotoId;
	}
	function toPhoto(item) {
		if (item.status === ui_uploader_core.FileStatus.COMPLETE) {
			return {
				id: item.id,
				status: 'complete',
				token: String(item.serverFileId)
			};
		}
		return item.failed ? {
			id: item.id,
			status: 'failed'
		} : {
			id: item.id,
			status: 'uploading'
		};
	}
	const PhotoField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormPhotoField',
		components: {
			TextMd: ui_system_typography_vue.TextMd,
			TileWidgetComponent: ui_uploader_tileWidget.TileWidgetComponent
		},
		setup() {
			const {
				shownPhotos
			} = useOfficeFormStore();
			const adapter = ui_vue3.markRaw(new ui_uploader_vue.VueUploaderAdapter({
				controller: PHOTO_UPLOAD_CONTROLLER,
				multiple: true,
				acceptOnlyImages: true,
				maxFileCount: getPhotoLimit(shownPhotos.length),
				files: toExistingFiles(shownPhotos, [])
			}));
			return {
				adapter,
				items: adapter.getReactiveItems(),
				labelId: `stafftrack-office-form-photos-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeFormStore, ['initialPhotos', 'shownPhotos', 'droppedPhotoIds'])
		},
		watch: {
			items: {
				handler(items) {
					const newItems = items.filter(item => getExistingPhotoId(item.customData) === undefined);
					this.setPhotos(newItems.map(item => toPhoto(item)));
				},
				deep: true
			},
			initialPhotos() {
				this.syncWithMergedPhotos();
			},
			shownPhotos(shownPhotos) {
				this.adapter.getUploader().setMaxFileCount(getPhotoLimit(shownPhotos.length));
			}
		},
		created() {
			this.adapter.getUploader().subscribe(ui_uploader_core.UploaderEvent.FILE_REMOVE, this.handleFileRemove);
		},
		beforeUnmount() {
			this.adapter.getUploader().unsubscribe(ui_uploader_core.UploaderEvent.FILE_REMOVE, this.handleFileRemove);
			this.adapter.destroy();
		},
		methods: {
			...ui_vue3_pinia.mapActions(useOfficeFormStore, ['setPhotos', 'markPhotoRemoved', 'clearDroppedPhotos']),
			handleFileRemove(event) {
				const file = event.getData().file;
				const photoId = getExistingPhotoId(file.getCustomData());
				const removedPhoto = this.initialPhotos.find(photo => photo.id === photoId);
				if (removedPhoto) {
					this.markPhotoRemoved(removedPhoto.id);
				}
			},
			syncWithMergedPhotos() {
				const uploader = this.adapter.getUploader();
				const shownPhotoIds = this.shownPhotos.map(photo => photo.id);
				uploader.getFiles().forEach(file => {
					const photoId = getExistingPhotoId(file.getCustomData());
					const isGone = photoId !== undefined && !shownPhotoIds.includes(photoId);
					if (isGone || this.droppedPhotoIds.includes(file.getId())) {
						uploader.removeFile(file);
					}
				});
				uploader.setMaxFileCount(getPhotoLimit(shownPhotoIds.length));
				const tiledPhotoIds = uploader.getFiles().flatMap(file => {
					return getExistingPhotoId(file.getCustomData()) ?? [];
				});
				uploader.addFiles(toExistingFiles(this.shownPhotos, tiledPhotoIds));
				this.clearDroppedPhotos();
			}
		},
		template: `
		<div
			class="stafftrack-office-form-photo-field"
			role="group"
			:aria-labelledby="labelId"
			data-testid="stafftrack-office-form-photos"
		>
			<TextMd :id="labelId" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_PHOTOS_LABEL') }}</TextMd>
			<TileWidgetComponent :uploaderAdapter="adapter"/>
		</div>
	`
	});

	const RadiusField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormRadiusField',
		components: {
			RadioButton: ui_system_radiobutton_vue.RadioButton,
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm
		},
		props: {
			modelValue: {
				type: Number,
				required: true
			},
			error: {
				type: String,
				default: ''
			}
		},
		emits: ['update:modelValue'],
		setup() {
			return {
				radii: GEO_RADII,
				group: `stafftrack-office-form-radius-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		methods: {
			focus() {
				this.$el.querySelector('input:checked')?.focus();
			},
			optionId(radius) {
				return `${this.group}-${radius}`;
			},
			optionText(radius) {
				return main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_RADIUS_OPTION', {
					'#RADIUS#': String(radius)
				}) ?? '';
			}
		},
		template: `
		<div
			class="stafftrack-office-form-radius-field"
			role="radiogroup"
			:aria-labelledby="group"
			:aria-invalid="error ? 'true' : null"
			:aria-describedby="error ? group + '-error' : null"
			data-testid="stafftrack-office-form-radius"
		>
			<TextMd :id="group" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_RADIUS_LABEL') }}</TextMd>
			<div class="stafftrack-office-form-radius-field__options">
				<div
					v-for="radius in radii"
					:key="radius"
					class="stafftrack-office-form-radius-field__option"
				>
					<RadioButton
						:id="optionId(radius)"
						:group="group"
						:modelValue="modelValue === radius"
						:aria-label="optionText(radius)"
						:data-testid="'stafftrack-office-form-radius-' + radius"
						@update:modelValue="$emit('update:modelValue', radius)"
					/>
					<label :for="optionId(radius)" aria-hidden="true">
						<TextMd>{{ optionText(radius) }}</TextMd>
					</label>
				</div>
			</div>
			<TextSm
				v-if="error"
				:id="group + '-error'"
				class="stafftrack-office-form-radius-field__error"
				tag="div"
				data-testid="stafftrack-office-form-geo-radius-error"
			>{{ error }}</TextSm>
		</div>
	`
	});

	const StaffSummary = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormStaffSummary',
		components: {
			TextSm: ui_system_typography_vue.TextSm
		},
		props: {
			isLive: {
				type: Boolean,
				default: true
			}
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeStaffStore, ['editCount', 'addedCount', 'removedCount', 'moversCount', 'status']),
			isLoading() {
				return this.status === 'loading';
			},
			countText() {
				const count = {
					'#COUNT#': String(this.editCount)
				};
				return main_core.Loc.getMessagePlural('STAFFTRACK_OFFICE_FORM_STAFF_COUNT', this.editCount, count) ?? '';
			},
			parts() {
				const parts = [{
					key: 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_ADDED',
					count: this.isLoading ? 0 : this.addedCount
				}, {
					key: 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_REMOVED',
					count: this.removedCount
				}, {
					key: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS',
					count: this.isLoading ? 0 : this.moversCount
				}];
				return parts.filter(({
					count
				}) => count > 0).map(({
					key,
					count
				}) => main_core.Loc.getMessage(key, {
					'#COUNT#': String(count)
				}) ?? '');
			}
		},
		template: `
		<div class="stafftrack-office-form-staff-summary" :role="isLive ? 'status' : null">
			<TextSm tag="div" data-testid="stafftrack-office-form-staff-edit-count">{{ countText }}</TextSm>
			<div
				v-if="parts.length > 0 || isLoading"
				class="stafftrack-office-form-staff-summary__parts"
				data-testid="stafftrack-office-form-staff-edit-parts"
			>
				<TextSm v-for="part in parts" :key="part" tag="div">{{ part }}</TextSm>
				<TextSm v-if="isLoading" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_LOADING') }}</TextSm>
			</div>
		</div>
	`
	});

	const StaffEditField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormStaffEditField',
		components: {
			StaffSummary,
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm,
			UiButton: ui_vue3_components_button.Button
		},
		props: {
			error: {
				type: String,
				default: ''
			},
			isWindowOpen: {
				type: Boolean,
				default: false
			},
			disabled: {
				type: Boolean,
				default: false
			}
		},
		emits: ['open'],
		setup() {
			const id = `stafftrack-office-form-staff-edit-${main_core.Text.getRandom(8).toLowerCase()}`;
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize,
				labelId: `${id}-label`,
				errorId: `${id}-error`
			};
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeStaffStore, ['failure', 'isLocked']),
			isRetryable() {
				return this.failure !== null && isStaffFailureRetryable(this.failure);
			}
		},
		watch: {
			error() {
				this.describeControl();
			}
		},
		mounted() {
			void this.$nextTick(() => this.describeControl());
		},
		methods: {
			getOpenButton() {
				return this.$refs.open?.querySelector('button') ?? null;
			},
			focus() {
				this.getOpenButton()?.focus();
			},
			handleRetry() {
				void refreshStaffPreview(useOfficeStaffStore(this.$pinia));
			},
			describeControl() {
				const button = this.getOpenButton();
				if (button) {
					const hasError = this.error !== '';
					describeFieldControl(button, hasError, hasError ? [this.errorId] : []);
				}
			}
		},
		template: `
		<div
			class="stafftrack-office-form-staff-edit-field"
			role="group"
			:aria-labelledby="labelId"
			data-testid="stafftrack-office-form-staff-edit"
		>
			<TextMd :id="labelId" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_LABEL') }}</TextMd>
			<StaffSummary :isLive="!isWindowOpen"/>
			<div ref="open">
				<UiButton
					:size="ButtonSize.SMALL"
					:style="AirButtonStyle.OUTLINE"
					:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_OPEN')"
					:disabled="disabled"
					:dataset="{ testid: 'stafftrack-office-form-staff-edit-open' }"
					@click="$emit('open')"
				/>
			</div>
			<TextSm
				v-if="isLocked"
				class="stafftrack-office-form-staff-edit-field__hint"
				tag="div"
				data-testid="stafftrack-office-form-staff-edit-locked"
			>{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_LOCKED') }}</TextSm>
			<div v-if="error" class="stafftrack-office-form-staff-edit-field__error">
				<TextSm
					:id="errorId"
					class="stafftrack-office-form-staff-edit-field__error-text"
					tag="div"
					data-testid="stafftrack-office-form-staff-error"
				>{{ error }}</TextSm>
				<div v-if="isRetryable">
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-retry' }"
						@click="handleRetry"
					/>
				</div>
			</div>
		</div>
	`
	});

	const STRUCTURE_ENTITY_ID = 'structure-node';
	const STRUCTURE_TREE_TAB_ID = 'structure-departments-tab';
	const FLAT_ID_SUFFIX = ':F';
	function getRootIds(dialog) {
		const tab = dialog.getTab(STRUCTURE_TREE_TAB_ID);
		if (tab === null) {
			return [];
		}
		return tab.getRootNode().getChildren().getAll().map(node => String(node.getItem().getId()));
	}
	function guardStructureRoot(dialog) {
		let guardedIds = [];
		dialog.subscribe('onLoad', () => {
			const rootIds = getRootIds(dialog);
			rootIds.forEach(rootId => {
				dialog.removeItem(dialog.getItem([STRUCTURE_ENTITY_ID, `${rootId}${FLAT_ID_SUFFIX}`]));
				dialog.getItem([STRUCTURE_ENTITY_ID, rootId])?.setSearchable(false);
			});
			guardedIds = rootIds.flatMap(rootId => [rootId, `${rootId}${FLAT_ID_SUFFIX}`]);
		});
		dialog.subscribe('Item:onBeforeSelect', event => {
			const {
				item
			} = event.getData();
			if (item.getEntityId() === STRUCTURE_ENTITY_ID && guardedIds.includes(String(item.getId()))) {
				event.preventDefault();
			}
		});
	}

	const SELECTOR_CONTEXT = 'stafftrack-office-form-staff';
	const DEFAULT_LABEL_KEY = 'STAFFTRACK_OFFICE_FORM_STAFF_LABEL';
	function loadTagSelector() {
		return main_core.Runtime.loadExtension('ui.entity-selector').then(exports => exports.TagSelector);
	}
	function toTagOptions(items) {
		return items.map(({
			type,
			id,
			title,
			avatar
		}) => ({
			id,
			entityId: type,
			title,
			...(avatar === null ? {} : {
				avatar
			})
		}));
	}
	function createSelectorOptions(container, readonly, selection) {
		return {
			multiple: true,
			readonly,
			items: toTagOptions(selection),
			addButtonCaption: main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_ADD') ?? '',
			dialogOptions: {
				targetNode: container,
				context: SELECTOR_CONTEXT,
				preselectedItems: selection.map(({
					type,
					id
				}) => [type, id]),
				entities: [{
					id: 'user',
					options: {
						intranetUsersOnly: true,
						emailUsers: false,
						inviteEmployeeLink: false
					}
				}, {
					id: 'structure-node',
					options: {
						selectMode: 'usersAndDepartments',
						allowFlatDepartments: true,
						allowSelectRootDepartment: false,
						includedNodeEntityTypes: ['department']
					}
				}]
			}
		};
	}
	function toStaffItems(tags) {
		return tags.map(tag => ({
			type: tag.getEntityId(),
			id: tag.getId(),
			title: tag.getTitle(),
			avatar: tag.getAvatar()
		}));
	}
	const StaffField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormStaffField',
		components: {
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm,
			UiButton: ui_vue3_components_button.Button
		},
		props: {
			error: {
				type: String,
				default: ''
			},
			disabled: {
				type: Boolean,
				default: false
			},
			labelKey: {
				type: String,
				default: DEFAULT_LABEL_KEY
			},
			showSummary: {
				type: Boolean,
				default: true
			}
		},
		setup() {
			const id = `stafftrack-office-form-staff-${main_core.Text.getRandom(8).toLowerCase()}`;
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize,
				labelId: `${id}-label`,
				errorId: `${id}-error`
			};
		},
		data() {
			return {
				selector: null,
				selectorStatus: 'loading'
			};
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeStaffStore, ['selection', 'hasSelection', 'count', 'moversCount', 'status', 'failure', 'isLocked']),
			isReadonly() {
				return this.disabled || this.isLocked;
			},
			countText() {
				if (this.count === null) {
					const selected = {
						'#COUNT#': String(this.selection.length)
					};
					return main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_SELECTED', selected) ?? '';
				}
				const counted = {
					'#COUNT#': String(this.count)
				};
				return main_core.Loc.getMessagePlural('STAFFTRACK_OFFICE_FORM_STAFF_COUNT', this.count, counted) ?? '';
			},
			moversText() {
				return main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS', {
					'#COUNT#': String(this.moversCount)
				}) ?? '';
			},
			isRetryable() {
				return this.failure !== null && isStaffFailureRetryable(this.failure);
			}
		},
		watch: {
			error() {
				this.describeControl();
			},
			isReadonly(isReadonly) {
				this.selector?.setReadonly(isReadonly);
			}
		},
		mounted() {
			void this.loadSelector();
		},
		beforeUnmount() {
			this.selector?.getDialog()?.destroy();
			this.selector = null;
		},
		methods: {
			async loadSelector() {
				this.selectorStatus = 'loading';
				const TagSelectorClass = await loadTagSelector().catch(() => null);
				if (TagSelectorClass === null) {
					this.selectorStatus = 'failed';
					return;
				}
				const container = this.$refs.selector;
				if (container) {
					const options = createSelectorOptions(container, this.isReadonly, this.selection);
					this.renderSelector(new TagSelectorClass(options), container);
				}
			},
			renderSelector(selector, container) {
				const dialog = selector.getDialog();
				if (dialog) {
					guardStructureRoot(dialog);
					dialog.subscribe('onHide', this.flushSelection);
				}
				selector.subscribe('onAfterTagRemove', this.handleTagRemove);
				selector.renderTo(container);
				this.selector = ui_vue3.markRaw(selector);
				this.selectorStatus = 'ready';
				this.describeControl();
			},
			async handleSelectorRetry() {
				await this.loadSelector();
				if (document.activeElement === document.body) {
					this.focus();
				}
			},
			getStaffStore() {
				return useOfficeStaffStore(this.$pinia);
			},
			focus() {
				this.selector?.getAddButtonLink().focus();
			},
			flushSelection() {
				if (this.selector) {
					void changeStaffSelection(this.getStaffStore(), toStaffItems(this.selector.getTags()));
				}
			},
			whenSelectorClosed() {
				const dialog = this.selector?.getDialog();
				if (!dialog?.isOpen()) {
					return Promise.resolve();
				}
				return new Promise(resolve => {
					dialog.subscribeOnce('onHide', () => resolve());
				});
			},
			handleTagRemove() {
				if (!this.selector?.getDialog()?.isOpen()) {
					this.flushSelection();
				}
			},
			handleRetry() {
				void refreshStaffPreview(this.getStaffStore());
			},
			describeControl() {
				if (this.selector) {
					const hasError = this.error !== '';
					describeFieldControl(this.selector.getAddButtonLink(), hasError, hasError ? [this.errorId] : []);
				}
			}
		},
		template: `
		<div
			class="stafftrack-office-form-staff-field"
			role="group"
			:aria-labelledby="labelId"
			data-testid="stafftrack-office-form-staff"
		>
			<TextMd :id="labelId" tag="div">{{ loc(labelKey) }}</TextMd>
			<div v-show="selectorStatus === 'ready'" ref="selector"/>
			<div v-if="selectorStatus === 'loading'">
				<UiButton
					:size="ButtonSize.SMALL"
					:style="AirButtonStyle.OUTLINE"
					:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_ADD')"
					loading
					disabled
					:dataset="{ testid: 'stafftrack-office-form-staff-selector-loading' }"
				/>
			</div>
			<div v-else-if="selectorStatus === 'failed'" class="stafftrack-office-form-staff-field__error" role="alert">
				<TextSm
					class="stafftrack-office-form-staff-field__error-text"
					tag="div"
					data-testid="stafftrack-office-form-staff-selector-error"
				>{{ loc('STAFFTRACK_OFFICE_FORM_ERROR_NETWORK') }}</TextSm>
				<div>
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-selector-retry' }"
						@click="handleSelectorRetry"
					/>
				</div>
			</div>
			<div v-if="showSummary && hasSelection" class="stafftrack-office-form-staff-field__summary" role="status">
				<TextSm data-testid="stafftrack-office-form-staff-count">{{ countText }}</TextSm>
				<TextSm v-if="status === 'loading'">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_LOADING') }}</TextSm>
				<TextSm
					v-else-if="moversCount > 0"
					data-testid="stafftrack-office-form-staff-movers"
				>{{ moversText }}</TextSm>
			</div>
			<div v-if="error" class="stafftrack-office-form-staff-field__error">
				<TextSm
					:id="errorId"
					class="stafftrack-office-form-staff-field__error-text"
					tag="div"
					data-testid="stafftrack-office-form-staff-error"
				>{{ error }}</TextSm>
				<div v-if="isRetryable">
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-retry' }"
						@click="handleRetry"
					/>
				</div>
			</div>
		</div>
	`
	});

	const TITLE_MAX_LENGTH = 255;
	const TitleField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormTitleField',
		components: {
			BInput: ui_system_input_vue.BInput
		},
		props: {
			modelValue: {
				type: String,
				required: true
			},
			error: {
				type: String,
				default: ''
			}
		},
		emits: ['update:modelValue'],
		setup() {
			return {
				errorId: `stafftrack-office-form-title-error-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		mounted() {
			this.syncControl();
		},
		updated() {
			this.syncControl();
		},
		methods: {
			focus() {
				this.$refs.input.focus();
			},
			syncControl() {
				describeFieldControl(getFieldControl(this.$el), this.error !== '', this.error === '' ? [] : [this.errorId]);
			},
			handleInput(event) {
				const control = event.target;
				if (control.value.length > TITLE_MAX_LENGTH) {
					control.value = control.value.slice(0, TITLE_MAX_LENGTH);
				}
				this.$emit('update:modelValue', control.value);
			}
		},
		template: `
		<div>
			<BInput
				ref="input"
				:modelValue="modelValue"
				:label="loc('STAFFTRACK_OFFICE_FORM_TITLE_LABEL')"
				:ariaLabel="loc('STAFFTRACK_OFFICE_FORM_TITLE_LABEL')"
				:error="error"
				stretched
				data-testid="stafftrack-office-form-title"
				@input="handleInput"
			/>
			<span v-if="error" :id="errorId" hidden>{{ error }}</span>
		</div>
	`
	});

	const MINUTES_IN_HOUR = 60;
	const ENDS = ['from', 'to'];
	const LABEL_KEYS = {
		from: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_FROM_LABEL',
		to: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_TO_LABEL'
	};
	const CLEAR_KEYS = {
		from: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_FROM_CLEAR',
		to: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_TO_CLEAR'
	};
	const PICKER_OPENING_KEYS = new Set(['Enter', ' ', 'ArrowDown']);
	function toDate(minutes) {
		return ui_datePicker.createUtcDate(2000, 0, 1, Math.floor(minutes / MINUTES_IN_HOUR), minutes % MINUTES_IN_HOUR);
	}
	function toMinutes(date) {
		return date.getUTCHours() * MINUTES_IN_HOUR + date.getUTCMinutes();
	}
	const WorkTimeField = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormWorkTimeField',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			BInput: ui_system_input_vue.BInput
		},
		props: {
			from: {
				type: Number,
				default: null
			},
			to: {
				type: Number,
				default: null
			},
			error: {
				type: String,
				default: ''
			}
		},
		emits: ['update:from', 'update:to'],
		setup() {
			return {
				ENDS,
				LABEL_KEYS,
				CLEAR_KEYS,
				Outline: ui_iconSet_api_vue.Outline,
				pickers: new Map(),
				errorId: `stafftrack-office-form-work-time-error-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		mounted() {
			this.syncControls();
		},
		updated() {
			this.syncControls();
		},
		beforeUnmount() {
			this.pickers.forEach(picker => picker.destroy());
		},
		methods: {
			focus() {
				this.getInput(this.from === null ? 'from' : 'to').focus();
			},
			getInput(end) {
				return this.$refs[end][0];
			},
			syncControls() {
				ENDS.forEach(end => {
					const control = getFieldControl(this.getInput(end).$el);
					control.setAttribute('aria-haspopup', 'dialog');
					describeFieldControl(control, this.error !== '', this.error === '' ? [] : [this.errorId]);
				});
			},
			formatTime(minutes) {
				if (minutes === null) {
					return '';
				}
				return main_date.DateTimeFormat.format(main_date.DateTimeFormat.getFormat('SHORT_TIME_FORMAT'), toDate(minutes), null, true);
			},
			handleKeydown(event, end) {
				if (PICKER_OPENING_KEYS.has(event.key)) {
					event.preventDefault();
					this.openPicker(end);
				}
			},
			clear(end) {
				this.getInput(end).focus();
				this.$emit(`update:${end}`, null);
			},
			openPicker(end) {
				const picker = this.getPicker(end);
				const minutes = this[end];
				if (minutes === null) {
					picker.deselectAll({
						emitEvents: false
					});
				} else {
					picker.selectDate(toDate(minutes), {
						emitEvents: false
					});
				}
				picker.show();
			},
			getPicker(end) {
				let picker = this.pickers.get(end);
				if (!picker) {
					picker = new ui_datePicker.DatePicker({
						targetNode: this.getInput(end).$el,
						type: 'time',
						selectionMode: 'single',
						events: {
							[ui_datePicker.DatePickerEvent.SELECT]: event => {
								this.$emit(`update:${end}`, toMinutes(event.getData().date));
							}
						}
					});
					this.pickers.set(end, picker);
				}
				return picker;
			}
		},
		template: `
		<div class="stafftrack-office-form-work-time-field" data-testid="stafftrack-office-form-work-time">
			<div v-for="end in ENDS" :key="end" class="stafftrack-office-form-work-time-field__end">
				<BInput
					:ref="end"
					:modelValue="formatTime($props[end])"
					:label="loc(LABEL_KEYS[end])"
					:ariaLabel="loc(LABEL_KEYS[end])"
					:error="end === 'to' ? error : ''"
					readonly
					:data-testid="'stafftrack-office-form-work-time-' + end"
					@click="openPicker(end)"
					@keydown="handleKeydown($event, end)"
				/>
				<button
					v-if="$props[end] !== null"
					type="button"
					class="stafftrack-office-form-work-time-field__clear"
					:aria-label="loc(CLEAR_KEYS[end])"
					:data-testid="'stafftrack-office-form-work-time-' + end + '-clear'"
					@click="clear(end)"
				>
					<BIcon
						:name="Outline.CROSS_L"
						:size="20"
						color="var(--ui-color-base-3)"
						class="stafftrack-office-form-work-time-field__clear-icon"
					/>
				</button>
			</div>
			<span v-if="error" :id="errorId" hidden>{{ error }}</span>
		</div>
	`
	});

	function loadCheckbox() {
		return Promise.all([
		main_core.Runtime.loadExtension('ui.system.checkbox'), main_core.Runtime.loadExtension('ui.system.checkbox.vue')]).then(([, exports]) => exports.Checkbox);
	}

	const MoverRow = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormMoverRow',
		components: {
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm
		},
		props: {
			mover: {
				type: Object,
				required: true
			},
			isMoved: {
				type: Boolean,
				required: true
			},
			disabled: {
				type: Boolean,
				default: false
			},
			checkbox: {
				type: Object,
				required: true
			},
			idPrefix: {
				type: String,
				required: true
			}
		},
		emits: ['toggle'],
		computed: {
			nameId() {
				return `${this.idPrefix}-${this.mover.userId}-name`;
			},
			officeId() {
				return `${this.idPrefix}-${this.mover.userId}-office`;
			},
			officeText() {
				const office = {
					'#OFFICE#': this.mover.fromOfficeTitle
				};
				return main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_FROM', office) ?? '';
			}
		},
		methods: {
			handleToggle() {
				this.$emit('toggle', this.mover.userId);
			}
		},
		template: `
		<li class="stafftrack-office-form-mover-row" :data-testid="'stafftrack-office-form-mover-' + mover.userId">
			<component
				:is="checkbox"
				:modelValue="isMoved"
				:disabled
				:aria-labelledby="nameId"
				:aria-describedby="officeId"
				@update:modelValue="handleToggle"
			/>
			<div class="stafftrack-office-form-mover-row__person">
				<TextMd :id="nameId" tag="div">{{ mover.name }}</TextMd>
				<TextSm
					:id="officeId"
					class="stafftrack-office-form-mover-row__office"
					tag="div"
				>{{ officeText }}</TextSm>
			</div>
		</li>
	`
	});

	const MoversList = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormMoversList',
		components: {
			Alert: ui_system_alert_vue.Alert,
			MoverRow,
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm,
			UiButton: ui_vue3_components_button.Button
		},
		props: {
			isRefreshed: {
				type: Boolean,
				default: false
			}
		},
		emits: ['loaded'],
		setup() {
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				AlertDesign: ui_system_alert.AlertDesign,
				ButtonSize: ui_vue3_components_button.ButtonSize,
				idPrefix: `stafftrack-office-form-mover-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		data() {
			return {
				checkbox: null,
				movers: [],
				fingerprint: null,
				loadedPage: 0,
				hasMore: false,
				isLoading: false,
				hasError: false,
				isReloaded: false
			};
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeStaffStore, ['excludedUserIds', 'isEdit', 'isLocked']),
			descriptionKey() {
				return this.isEdit ? 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EDIT_DESCRIPTION' : 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_DESCRIPTION';
			},
			excludedUserIdSet() {
				return new Set(this.excludedUserIds);
			},
			isEmpty() {
				return this.loadedPage > 0 && this.movers.length === 0;
			}
		},
		mounted() {
			void this.loadNextPage();
		},
		methods: {
			async loadNextPage() {
				const page = this.loadedPage + 1;
				this.isLoading = true;
				this.hasError = false;
				const [outcome, isCheckboxLoaded] = await Promise.all([loadMoversPage(useOfficeStaffStore(this.$pinia), page), this.ensureCheckbox()]);
				this.isLoading = false;
				if (outcome.kind !== 'page' || !isCheckboxLoaded) {
					this.hasError = true;
					return;
				}
				if (this.isStale(outcome)) {
					await this.reloadFromFirstPage();
					return;
				}
				this.movers = [...this.movers, ...outcome.items];
				this.fingerprint = outcome.header.movesFingerprint;
				this.loadedPage = page;
				this.hasMore = outcome.hasMore;
				this.$emit('loaded', this.fingerprint);
			},
			isStale({
				header,
				items
			}) {
				if (this.loadedPage === 0) {
					return false;
				}
				if (header.movesFingerprint !== this.fingerprint) {
					return true;
				}
				const shownUserIds = new Set(this.movers.map(mover => mover.userId));
				return items.some(mover => shownUserIds.has(mover.userId));
			},
			reloadFromFirstPage() {
				this.movers = [];
				this.fingerprint = null;
				this.loadedPage = 0;
				this.hasMore = false;
				this.isReloaded = true;
				this.$emit('loaded', null);
				return this.loadNextPage();
			},
			async ensureCheckbox() {
				if (this.checkbox === null) {
					const checkbox = await loadCheckbox().catch(() => null);
					this.checkbox = checkbox === null ? null : ui_vue3.markRaw(checkbox);
				}
				return this.checkbox !== null;
			},
			toggle(userId) {
				toggleMoverExclusion(useOfficeStaffStore(this.$pinia), userId);
			}
		},
		template: `
		<div class="stafftrack-office-form-movers-list" tabindex="-1" data-testid="stafftrack-office-form-movers">
			<Alert v-if="isRefreshed || isReloaded" :design="AlertDesign.tintedWarning">
				{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CHANGED') }}
			</Alert>
			<template v-if="movers.length > 0">
				<TextMd tag="div">{{ loc(descriptionKey) }}</TextMd>
				<ul class="stafftrack-office-form-movers-list__items">
					<MoverRow
						v-for="mover in movers"
						:key="mover.userId"
						:mover
						:isMoved="!excludedUserIdSet.has(mover.userId)"
						:disabled="isLoading || isLocked"
						:checkbox
						:idPrefix
						@toggle="toggle"
					/>
				</ul>
			</template>
			<TextMd v-if="isEmpty" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EMPTY') }}</TextMd>
			<div v-if="hasError" class="stafftrack-office-form-movers-list__error" role="alert">
				<TextSm tag="div" class="stafftrack-office-form-movers-list__error-text">
					{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_PAGE_ERROR') }}
				</TextSm>
				<div>
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-movers-retry' }"
						@click="loadNextPage"
					/>
				</div>
			</div>
			<div v-else-if="hasMore">
				<UiButton
					:size="ButtonSize.SMALL"
					:style="AirButtonStyle.PLAIN_ACCENT"
					:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_MORE')"
					:loading="isLoading"
					:disabled="isLoading"
					:dataset="{ testid: 'stafftrack-office-form-movers-more' }"
					@click="loadNextPage"
				/>
			</div>
		</div>
	`
	});

	const LIST_SELECTOR = '[data-testid="stafftrack-office-form-movers"]';
	const ConfirmKey = Object.freeze({
		create: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CONFIRM',
		createNone: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CONFIRM_NONE',
		edit: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EDIT_CONFIRM',
		editNone: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EDIT_CONFIRM_NONE'
	});
	const DIALOG_WIDTH$1 = 500;
	function createButton(textKey, style, testId, onclick) {
		return new ui_buttons.Button({
			text: main_core.Loc.getMessage(textKey) ?? '',
			size: ui_buttons.ButtonSize.LARGE,
			style,
			useAirDesign: true,
			dataset: {
				testid: testId
			},
			onclick
		});
	}
	function openMoversDialog({
		pinia,
		isRefreshed
	}) {
		const staffStore = useOfficeStaffStore(pinia);
		const content = main_core.Tag.render`<div></div>`;
		const confirmKey = staffStore.isEdit ? ConfirmKey.edit : ConfirmKey.create;
		const confirmNoneKey = staffStore.isEdit ? ConfirmKey.editNone : ConfirmKey.createNone;
		let loadedFingerprint = null;
		let confirmedFingerprint = null;
		let dialog = null;
		const confirmButton = createButton(confirmKey, ui_buttons.AirButtonStyle.FILLED, 'stafftrack-office-form-movers-confirm', () => {
			confirmedFingerprint = loadedFingerprint;
			dialog?.hide();
		});
		const cancelButton = createButton('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CANCEL', ui_buttons.AirButtonStyle.PLAIN, 'stafftrack-office-form-movers-cancel', () => dialog?.hide());
		const syncConfirmButton = () => {
			const isEveryoneExcluded = staffStore.moversCount <= 0;
			const isListCurrent = loadedFingerprint !== null && loadedFingerprint === staffStore.preview?.movesFingerprint;
			confirmButton.setText(main_core.Loc.getMessage(isEveryoneExcluded ? confirmNoneKey : confirmKey) ?? '');
			confirmButton.setDisabled(!isListCurrent);
		};
		syncConfirmButton();
		const stopSync = staffStore.$subscribe(syncConfirmButton, {
			flush: 'sync',
			detached: true
		});
		const app = ui_vue3.BitrixVue.createApp(MoversList, {
			isRefreshed,
			onLoaded: fingerprint => {
				loadedFingerprint = fingerprint;
				syncConfirmButton();
			}
		});
		app.mixin(ui_vue3_mixins_locMixin.locMixin);
		app.use(pinia);
		app.mount(content);
		return new Promise(resolve => {
			dialog = new ui_system_dialog.Dialog({
				title: main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_TITLE') ?? '',
				content,
				leftButtons: [confirmButton, cancelButton],
				hasOverlay: true,
				width: DIALOG_WIDTH$1
			});
			dialog.subscribeOnce('onAfterShow', () => {
				content.querySelector(LIST_SELECTOR)?.focus();
			});
			dialog.subscribeOnce('onHide', () => {
				stopSync();
				resolve(confirmedFingerprint);
			});
			dialog.subscribeOnce('onAfterHide', () => {
				app.unmount();
			});
			dialog.show();
		});
	}

	const MemberRow = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormMemberRow',
		components: {
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm
		},
		props: {
			member: {
				type: Object,
				required: true
			},
			isKept: {
				type: Boolean,
				required: true
			},
			disabled: {
				type: Boolean,
				default: false
			},
			checkbox: {
				type: Object,
				required: true
			},
			idPrefix: {
				type: String,
				required: true
			}
		},
		emits: ['toggle'],
		computed: {
			nameId() {
				return `${this.idPrefix}-${this.member.userId}-name`;
			},
			positionId() {
				return this.member.workPosition === null ? null : `${this.idPrefix}-${this.member.userId}-position`;
			}
		},
		methods: {
			handleToggle() {
				this.$emit('toggle', this.member.userId);
			}
		},
		template: `
		<li class="stafftrack-office-form-member-row" :data-testid="'stafftrack-office-form-member-' + member.userId">
			<component
				:is="checkbox"
				:modelValue="isKept"
				:disabled
				:aria-labelledby="nameId"
				:aria-describedby="positionId"
				@update:modelValue="handleToggle"
			/>
			<div class="stafftrack-office-form-member-row__person">
				<TextMd :id="nameId" tag="div">{{ member.name }}</TextMd>
				<TextSm
					v-if="positionId"
					:id="positionId"
					class="stafftrack-office-form-member-row__position"
					tag="div"
				>{{ member.workPosition }}</TextSm>
			</div>
		</li>
	`
	});

	const SEARCH_DELAY_MS = 500;
	const StaffMembers = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormStaffMembers',
		components: {
			BInput: ui_system_input_vue.BInput,
			MemberRow,
			StaffField,
			StaffSummary,
			TextMd: ui_system_typography_vue.TextMd,
			TextSm: ui_system_typography_vue.TextSm,
			UiButton: ui_vue3_components_button.Button
		},
		setup() {
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize,
				idPrefix: `stafftrack-office-form-member-${main_core.Text.getRandom(8).toLowerCase()}`
			};
		},
		data() {
			return {
				checkbox: null,
				members: [],
				nextAfterUserId: 0,
				hasMore: false,
				isLoaded: false,
				isLoading: false,
				hasError: false,
				query: '',
				listedQuery: '',
				requestNumber: 0,
				searchTimer: null
			};
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeStaffStore, ['removedUserIds', 'failure', 'isLocked']),
			removedUserIdSet() {
				return new Set(this.removedUserIds);
			},
			staffError() {
				return this.failure === null ? '' : describeStaffFailure(this.failure);
			},
			isEmpty() {
				return this.isLoaded && !this.hasError && this.members.length === 0;
			},
			emptyKey() {
				return this.listedQuery === '' ? 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_EMPTY' : 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_NOT_FOUND';
			}
		},
		mounted() {
			void this.loadNextPage();
		},
		beforeUnmount() {
			clearTimeout(this.searchTimer ?? undefined);
		},
		methods: {
			async loadNextPage() {
				this.requestNumber += 1;
				const requestNumber = this.requestNumber;
				this.isLoading = true;
				this.hasError = false;
				const [outcome, isCheckboxLoaded] = await Promise.all([loadStaffMembers(useOfficeStaffStore(this.$pinia), {
					afterUserId: this.nextAfterUserId,
					query: this.listedQuery
				}), this.ensureCheckbox()]);
				if (requestNumber !== this.requestNumber) {
					return;
				}
				this.isLoading = false;
				if (outcome.kind !== 'page' || !isCheckboxLoaded) {
					this.hasError = true;
					return;
				}
				this.members = [...this.members, ...outcome.members];
				this.nextAfterUserId = outcome.nextAfterUserId;
				this.hasMore = outcome.hasMore;
				this.isLoaded = true;
			},
			async ensureCheckbox() {
				if (this.checkbox === null) {
					const checkbox = await loadCheckbox().catch(() => null);
					this.checkbox = checkbox === null ? null : ui_vue3.markRaw(checkbox);
				}
				return this.checkbox !== null;
			},
			handleQuery(query) {
				this.query = query;
				clearTimeout(this.searchTimer ?? undefined);
				this.searchTimer = setTimeout(() => this.search(), SEARCH_DELAY_MS);
			},
			search() {
				const query = normalizeStaffQuery(this.query);
				if (query === this.listedQuery) {
					return;
				}
				this.listedQuery = query;
				this.members = [];
				this.nextAfterUserId = 0;
				this.hasMore = false;
				this.isLoaded = false;
				void this.loadNextPage();
			},
			toggle(userId) {
				toggleMemberRemoval(useOfficeStaffStore(this.$pinia), userId);
			},
			flushSelection() {
				this.$refs.addBlock?.flushSelection();
			},
			focus() {
				this.$refs.search?.focus();
			}
		},
		template: `
		<div class="stafftrack-office-form-staff-members">
			<StaffSummary/>
			<StaffField
				ref="addBlock"
				labelKey="STAFFTRACK_OFFICE_FORM_STAFF_EDIT_ADD_LABEL"
				:showSummary="false"
				:error="staffError"
			/>
			<TextMd tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_DESCRIPTION') }}</TextMd>
			<BInput
				ref="search"
				:modelValue="query"
				:placeholder="loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_SEARCH')"
				:ariaLabel="loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_SEARCH')"
				withSearch
				stretched
				data-testid="stafftrack-office-form-staff-search"
				@update:modelValue="handleQuery"
			/>
			<ul v-if="members.length > 0 && checkbox" class="stafftrack-office-form-staff-members__items">
				<MemberRow
					v-for="member in members"
					:key="member.userId"
					:member
					:isKept="!removedUserIdSet.has(member.userId)"
					:disabled="isLoading || isLocked"
					:checkbox
					:idPrefix
					@toggle="toggle"
				/>
			</ul>
			<TextSm v-if="isEmpty" tag="div" class="stafftrack-office-form-staff-members__empty">
				{{ loc(emptyKey) }}
			</TextSm>
			<div v-if="hasError" class="stafftrack-office-form-staff-members__error" role="alert">
				<TextSm tag="div" class="stafftrack-office-form-staff-members__error-text">
					{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_PAGE_ERROR') }}
				</TextSm>
				<div>
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-members-retry' }"
						@click="loadNextPage"
					/>
				</div>
			</div>
			<div v-else-if="hasMore">
				<UiButton
					:size="ButtonSize.SMALL"
					:style="AirButtonStyle.PLAIN_ACCENT"
					:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_MORE')"
					:loading="isLoading"
					:disabled="isLoading"
					:dataset="{ testid: 'stafftrack-office-form-staff-members-more' }"
					@click="loadNextPage"
				/>
			</div>
		</div>
	`
	});

	const DIALOG_WIDTH = 500;
	const SLIDER_CLOSE_START_EVENT = 'SidePanel.Slider:onCloseStart';
	function openStaffDialog({
		pinia,
		slider
	}) {
		const content = main_core.Tag.render`<div></div>`;
		const app = ui_vue3.BitrixVue.createApp(StaffMembers);
		app.mixin(ui_vue3_mixins_locMixin.locMixin);
		app.use(pinia);
		const members = app.mount(content);
		let dialog = null;
		const hide = () => {
			dialog?.hide();
		};
		const doneButton = new ui_buttons.Button({
			text: main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_DONE') ?? '',
			size: ui_buttons.ButtonSize.LARGE,
			style: ui_buttons.AirButtonStyle.FILLED,
			useAirDesign: true,
			dataset: {
				testid: 'stafftrack-office-form-staff-done'
			},
			onclick: () => dialog?.hide()
		});
		return new Promise(resolve => {
			dialog = new ui_system_dialog.Dialog({
				title: main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_TITLE') ?? '',
				content,
				leftButtons: [doneButton],
				hasOverlay: true,
				width: DIALOG_WIDTH
			});
			dialog.subscribeOnce('onAfterShow', () => {
				members.focus();
			});
			dialog.subscribeOnce('onHide', () => {
				main_core_events.EventEmitter.unsubscribe(slider, SLIDER_CLOSE_START_EVENT, hide);
				members.flushSelection();
				resolve();
			});
			dialog.subscribeOnce('onAfterHide', () => {
				app.unmount();
			});
			main_core_events.EventEmitter.subscribe(slider, SLIDER_CLOSE_START_EVENT, hide);
			dialog.show();
		});
	}

	const FIELD_ORDER = ['title', 'address', 'geoRadius', 'workTime', 'staff'];
	function createMapSource({
		sourceCode,
		sourceParams,
		languageId,
		sourceLanguageId
	}) {
		const source = location_source.Factory.create(sourceCode, languageId, sourceLanguageId, {
			...sourceParams,
			mapEngine: OFFICE_FORM_MAP_ENGINE_CODE
		});
		return source instanceof location_osm.OSM ? ui_vue3.markRaw(source) : null;
	}
	const App = ui_vue3.defineComponent({
		name: 'StafftrackOfficeFormApp',
		components: {
			UiButton: ui_vue3_components_button.Button,
			AddressField,
			CommonErrorAlert,
			ConflictAlert,
			OverlapAlert,
			PhotoField,
			RadiusField,
			StaffEditField,
			StaffField,
			TitleField,
			WorkTimeField
		},
		props: {
			options: {
				type: Object,
				required: true
			},
			slider: {
				type: Object,
				required: true
			},
			footerContainer: {
				type: HTMLElement,
				required: true
			}
		},
		setup(props) {
			const mapSource = createMapSource(props.options.source);
			const addressSource = mapSource ? ui_vue3.markRaw(createOsmAddressSource(mapSource)) : null;
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize,
				mapSource,
				addressSource
			};
		},
		data() {
			return {
				isStaffWindowOpen: false
			};
		},
		computed: {
			...ui_vue3_pinia.mapState(useOfficeFormStore, ['current', 'fieldErrors', 'commonError', 'conflict', 'overlap', 'isSaving', 'arePhotosReady']),
			...ui_vue3_pinia.mapState(useOfficeStaffStore, {
				staffFailure: 'failure',
				staffSelectionKey: 'selectionKey'
			}),
			modeSettings() {
				return FormModes[this.options.mode];
			},
			isCreateMode() {
				return this.options.mode === FormMode.Create;
			},
			staffError() {
				return this.staffFailure === null ? '' : describeStaffFailure(this.staffFailure);
			},
			address() {
				return {
					text: this.current.addressText,
					point: this.current.point
				};
			}
		},
		watch: {
			fieldErrors: {
				handler(errors) {
					const field = FIELD_ORDER.find(name => Boolean(errors[name]));
					if (field) {
						this.$refs[field].focus();
					}
				},
				flush: 'post'
			},
			staffSelectionKey() {
				this.clearFieldError('staff');
			}
		},
		methods: {
			...ui_vue3_pinia.mapActions(useOfficeFormStore, ['setValues', 'clearFieldError', 'setAddressEdited']),
			handleAddressUpdate({
				text,
				point
			}) {
				this.setValues({
					addressText: text,
					point
				});
			},
			save(confirmGeoOverlap) {
				if (this.isStaffWindowOpen) {
					return;
				}
				const staffStore = this.isCreateMode ? this.takeStaffChoice() : useOfficeStaffStore(this.$pinia);
				const hasStaffChange = this.isCreateMode ? staffStore.hasSelection : staffStore.hasStaffChange;
				void saveOffice({
					store: useOfficeFormStore(this.$pinia),
					slider: this.slider,
					mode: this.options.mode,
					confirmGeoOverlap,
					...(hasStaffChange ? {
						staffStore,
						confirmMoves: this.askToConfirmMoves
					} : {})
				});
			},
			async openStaffWindow() {
				if (this.isStaffWindowOpen || this.isSaving) {
					return;
				}
				this.isStaffWindowOpen = true;
				await openStaffDialog({
					pinia: this.$pinia,
					slider: this.slider
				});
				this.isStaffWindowOpen = false;
				this.$refs.staff?.focus();
			},
			takeStaffChoice() {
				this.$refs.staff.flushSelection();
				return useOfficeStaffStore(this.$pinia);
			},
			async askToConfirmMoves(options) {
				if (this.isCreateMode) {
					await this.$refs.staff.whenSelectorClosed();
				}
				return openMoversDialog({
					pinia: this.$pinia,
					...options
				});
			},
			handleCancel() {
				this.slider.close();
			}
		},
		template: `
		<div class="stafftrack-office-form" data-testid="stafftrack-office-form">
			<CommonErrorAlert v-if="commonError" :message="commonError"/>
			<ConflictAlert v-if="conflict" :conflict="conflict"/>
			<OverlapAlert
				v-if="overlap"
				:overlap="overlap"
				:messageKey="modeSettings.overlapKey"
				:confirmKey="modeSettings.overlapConfirmKey"
				:isSaving="isSaving"
				:isDisabled="!arePhotosReady"
				@confirm="save(true)"
			/>
			<TitleField
				ref="title"
				:modelValue="current.title"
				:error="fieldErrors.title ?? ''"
				@update:modelValue="setValues({ title: $event })"
			/>
			<AddressField
				ref="address"
				:modelValue="address"
				:addressSource="addressSource"
				:mapSource="mapSource"
				:mapView="options.mapView"
				:error="fieldErrors.address ?? ''"
				@update:modelValue="handleAddressUpdate"
				@update:addressEdited="setAddressEdited"
			/>
			<RadiusField
				ref="geoRadius"
				:modelValue="current.geoRadius"
				:error="fieldErrors.geoRadius ?? ''"
				@update:modelValue="setValues({ geoRadius: $event })"
			/>
			<WorkTimeField
				ref="workTime"
				:from="current.workTimeFrom"
				:to="current.workTimeTo"
				:error="fieldErrors.workTime ?? ''"
				@update:from="setValues({ workTimeFrom: $event })"
				@update:to="setValues({ workTimeTo: $event })"
			/>
			<StaffField v-if="isCreateMode" ref="staff" :error="staffError"/>
			<StaffEditField
				v-else
				ref="staff"
				:error="staffError"
				:isWindowOpen="isStaffWindowOpen"
				:disabled="isSaving"
				@open="openStaffWindow"
			/>
			<PhotoField v-if="options.isPhotoUploadAvailable"/>
		</div>
		<Teleport :to="footerContainer">
			<UiButton
				:size="ButtonSize.MEDIUM"
				:style="AirButtonStyle.FILLED"
				:text="loc(modeSettings.saveButtonKey)"
				:loading="isSaving"
				:disabled="!arePhotosReady"
				:dataset="{ testid: 'stafftrack-office-form-save' }"
				@click="save(false)"
			/>
			<UiButton
				:size="ButtonSize.MEDIUM"
				:style="AirButtonStyle.PLAIN"
				:text="loc('STAFFTRACK_OFFICE_FORM_CANCEL_BUTTON')"
				:disabled="isSaving"
				:dataset="{ testid: 'stafftrack-office-form-cancel' }"
				@click="handleCancel"
			/>
		</Teleport>
	`
	});

	const SLIDER_CLOSE_EVENT = 'SidePanel.Slider:onClose';
	class OfficeForm {
		static async renderToSlider(slider, options) {
			const contentContainer = main_core.Tag.render`<div></div>`;
			const footerContainer = main_core.Tag.render`<div></div>`;
			const pinia = ui_vue3_pinia.createPinia();
			const store = useOfficeFormStore(pinia);
			const staffStore = useOfficeStaffStore(pinia);
			if (options.mode === FormMode.Edit) {
				const office = JSON.parse(JSON.stringify(options.office));
				startOfficeEdit(store, office);
				startStaffEdit(staffStore, office);
			} else {
				store.init(options.initialValues);
			}
			const app = ui_vue3.BitrixVue.createApp(App, {
				options,
				slider,
				footerContainer
			});
			app.mixin(ui_vue3_mixins_locMixin.locMixin);
			app.use(pinia);
			app.mount(contentContainer);
			const handleClose = OfficeForm.#createCloseGuard(slider, store, staffStore);
			main_core_events.EventEmitter.subscribe(slider, SLIDER_CLOSE_EVENT, handleClose, {
				compatMode: true
			});
			main_core_events.EventEmitter.subscribeOnce(slider, 'SidePanel.Slider:onDestroy', () => {
				main_core_events.EventEmitter.unsubscribe(slider, SLIDER_CLOSE_EVENT, handleClose);
				app.unmount();
			});
			const title = main_core.Loc.getMessage(FormModes[options.mode].titleKey) ?? '';
			slider.setTitle(title);
			return ui_sidepanel_layout.Layout.createContent({
				title,
				design: {
					section: false,
					alignButtonsLeft: true
				},
				content: () => contentContainer,
				buttons: () => [footerContainer]
			});
		}
		static #createCloseGuard(slider, store, staffStore) {
			let isCloseConfirmed = false;
			let dialog = null;
			const confirmClose = () => {
				isCloseConfirmed = true;
				dialog?.hide();
				slider.close();
			};
			return event => {
				if (store.isSaved) {
					return;
				}
				if (store.isSaving) {
					event.denyAction();
					return;
				}
				if (isCloseConfirmed || !(store.hasUnsavedChanges || staffStore.hasUnsavedChanges)) {
					return;
				}
				event.denyAction();
				if (dialog !== null) {
					return;
				}
				dialog = new ui_system_dialog.Dialog({
					title: main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_CLOSE_CONFIRM_TITLE') ?? '',
					content: main_core.Tag.render`<div data-testid="stafftrack-office-form-close-dialog">${main_core.Loc.getMessage('STAFFTRACK_OFFICE_FORM_CLOSE_CONFIRM_TEXT') ?? ''}</div>`,
					leftButtons: [OfficeForm.#createDialogButton({
						textKey: 'STAFFTRACK_OFFICE_FORM_CLOSE_CONFIRM_BUTTON',
						style: ui_buttons.AirButtonStyle.FILLED,
						testId: 'stafftrack-office-form-close-confirm',
						onclick: confirmClose
					}), OfficeForm.#createDialogButton({
						textKey: 'STAFFTRACK_OFFICE_FORM_CANCEL_BUTTON',
						style: ui_buttons.AirButtonStyle.PLAIN,
						testId: 'stafftrack-office-form-close-cancel',
						onclick: () => dialog?.hide()
					})],
					hasOverlay: true
				});
				dialog.subscribe('onHide', () => {
					dialog = null;
				});
				dialog.show();
			};
		}
		static #createDialogButton(options) {
			return new ui_buttons.Button({
				text: main_core.Loc.getMessage(options.textKey) ?? '',
				size: ui_buttons.ButtonSize.LARGE,
				style: options.style,
				useAirDesign: true,
				dataset: {
					testid: options.testId
				},
				onclick: options.onclick
			});
		}
	}

	exports.OfficeForm = OfficeForm;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.Event, BX.UI, BX.UI.SidePanel, BX.UI.System, BX.Vue3, BX.Vue3.Pinia, BX.Vue3.Mixins, BX.SidePanel, BX.UI.Notification, BX.Vue3.Components, BX.Location.OSM, BX.Location.Source, BX.UI.System.Input.Vue, BX.UI.System.Typography.Vue, BX.UI.Accessibility, BX.Location.Core, BX.Stafftrack, BX.Location.OSM, BX.Location.OSM, BX.UI.System.Alert.Vue, BX.UI.System.Alert, BX.UI.Uploader, BX.UI.Uploader, BX.UI.Uploader, BX.UI.System.RadioButton.Vue, BX.UI.System.RadioButton, BX.Main, BX.UI.DatePicker, BX.UI.IconSet);
//# sourceMappingURL=office-form.bundle.js.map
