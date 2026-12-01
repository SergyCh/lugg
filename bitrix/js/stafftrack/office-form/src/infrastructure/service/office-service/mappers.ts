import { Type } from 'main.core';

import { FieldErrorKey } from '../../../const/field-error';
import { type GeoRadius } from '../../../const/form-mode';
import {
	type OfficeEditState,
	type OfficeFormField,
	type OfficeFormOverlap,
	type OfficeFormValues,
} from '../../../model/office-form/types';
import { type StaffEntity, type StaffPreview } from '../../../model/office-staff/types';

import {
	type ActionError,
	type ActionFailure,
	type AddResponseData,
	type EditableOffice,
	type GetResponseData,
	type MembersPageDto,
	type MembersPageOutcome,
	type MoversPageDto,
	type MoversPageOutcome,
	type OfficeDto,
	type PreviewOutcome,
	type ReadOutcome,
	type SaveOutcome,
	type StaffChangePayload,
	type StaffMember,
	type StaffMover,
	type StaffPayload,
	type StaffPreviewDto,
	type StaffRefusal,
	type StaffScope,
	type UpdateOutcome,
	type UpdateResponseData,
} from './types';

const NETWORK_ERROR_CODE = 'NETWORK_ERROR';
const GEO_ZONE_OVERLAP_CODE = 'STAFFTRACK_OFFICE_GEO_ZONE_OVERLAP';
const LEGACY_NOT_FOUND_CODE = 'OFFICE_NOT_FOUND';
const MOVES_CHANGED_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_MOVES_CHANGED';
const STAFF_TOO_MANY_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY';
const STAFF_TOO_MANY_CODES_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY_CODES';
const STAFF_UNSUPPORTED_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_UNSUPPORTED_CODE';
const STAFF_SELECTION_TOO_LARGE_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_SELECTION_TOO_LARGE';
const STAFF_TOO_MANY_USER_IDS_CODE = 'STAFFTRACK_OFFICE_EMPLOYEE_TOO_MANY_USER_IDS';

const FIELD_ERROR_BY_CODE: Readonly<Record<string, { field: OfficeFormField, key: string }>> = Object.freeze({
	STAFFTRACK_OFFICE_INVALID_TITLE: { field: 'title', key: FieldErrorKey.Title },
	STAFFTRACK_OFFICE_INVALID_COORDS: { field: 'address', key: FieldErrorKey.Point },
	STAFFTRACK_OFFICE_INVALID_ADDRESS: { field: 'address', key: FieldErrorKey.Address },
	STAFFTRACK_OFFICE_INVALID_RADIUS: { field: 'geoRadius', key: FieldErrorKey.Radius },
	STAFFTRACK_OFFICE_INVALID_WORK_TIME: { field: 'workTime', key: FieldErrorKey.WorkTime },
});

// In the order of precedence: one refusal may carry several codes
const UPDATE_REFUSALS: ReadonlyArray<{ code: string, kind: 'conflict' | 'notFound' | 'accessDenied' }> = Object.freeze([
	{ code: 'STAFFTRACK_OFFICE_VERSION_CONFLICT', kind: 'conflict' },
	{ code: 'STAFFTRACK_OFFICE_NOT_FOUND', kind: 'notFound' },
	{ code: 'STAFFTRACK_OFFICE_ACCESS_DENIED', kind: 'accessDenied' },
]);

const WORK_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTES_IN_HOUR = 60;

type NetworkOrOverlapRefusal =
	| { kind: 'overlap', overlap: OfficeFormOverlap }
	| { kind: 'failed', reason: 'network' }
;

type FieldRefusal =
	| { kind: 'invalid', fieldErrorKeys: Partial<Record<OfficeFormField, string>> }
	| { kind: 'failed', reason: 'server' }
;

type StaffActionFailure = StaffRefusal | { kind: 'failed', reason: 'server' | 'network' };

type MovesChanged = { kind: 'movesChanged', preview: StaffPreview };

type StaffRefused = { kind: 'staffRefused', refusal: StaffRefusal };

export function mapValuesToDto(values: OfficeFormValues): OfficeDto
{
	const address = values.addressText.trim();

	return {
		title: values.title.trim(),
		latitude: values.point?.latitude ?? null,
		longitude: values.point?.longitude ?? null,
		geoRadius: values.geoRadius,
		address: address === '' ? null : address,
		workTimeFrom: values.workTimeFrom,
		workTimeTo: values.workTimeTo,
	};
}

// Only the codes of the selector travel: the titles and avatars stay in the form
export function mapEntitiesToDto(entities: StaffEntity[]): StaffEntity[]
{
	return entities.map(({ type, id }: StaffEntity) => ({ type, id }));
}

export function mapStaffToDto(staff: StaffPayload): StaffPayload
{
	return {
		entities: mapEntitiesToDto(staff.entities),
		excludedUserIds: [...staff.excludedUserIds],
		movesFingerprint: staff.movesFingerprint,
	};
}

export function mapScopeToDto(scope: StaffScope | undefined): Partial<StaffScope>
{
	return scope === undefined ? {} : { officeId: scope.officeId, removedUserIds: [...scope.removedUserIds] };
}

export function mapStaffChangeToDto(staff: StaffChangePayload): StaffChangePayload
{
	return {
		entities: mapEntitiesToDto(staff.entities),
		removedUserIds: [...staff.removedUserIds],
		excludedUserIds: [...staff.excludedUserIds],
		movesFingerprint: staff.movesFingerprint,
	};
}

function readInteger(value: unknown): number
{
	const number = Type.isStringFilled(value) ? Number(value) : value;

	return Type.isInteger(number) ? number : 0;
}

function readString(value: unknown): string
{
	return Type.isString(value) ? value : '';
}

function readUserIds(userIds: unknown): number[]
{
	if (!Type.isArray(userIds))
	{
		return [];
	}

	return userIds.map((userId: unknown) => readInteger(userId)).filter((userId: number) => userId > 0);
}

// The codes come back as the form sent them
function readEntities(codes: unknown): StaffEntity[]
{
	if (!Type.isArray(codes))
	{
		return [];
	}

	return codes.flatMap((code: unknown): StaffEntity[] => {
		if (!Type.isPlainObject(code) || !Type.isStringFilled(code.type))
		{
			return [];
		}

		const { type, id } = code;

		return Type.isInteger(id) || Type.isStringFilled(id) ? [{ type, id }] : [];
	});
}

// The fingerprint is opaque to the form: it goes back to the server exactly as it came
function mapPreview(data: Record<string, unknown> | null | undefined): StaffPreview
{
	return {
		total: readInteger(data?.total),
		limit: readInteger(data?.limit),
		moversCount: readInteger(data?.moversCount),
		movesFingerprint: readString(data?.movesFingerprint),
		excludedUserIds: readUserIds(data?.excludedUserIds),
	};
}

// A header without the added count is read as one adding everybody it counts
function mapEditPreview(data: Record<string, unknown> | null | undefined): StaffPreview
{
	const preview = mapPreview(data);

	return {
		...preview,
		addedCount: Type.isNil(data?.addedCount) ? preview.total : readInteger(data?.addedCount),
		removedUserIds: readUserIds(data?.removedUserIds),
	};
}

function mapMover(mover: Record<string, unknown>): StaffMover
{
	const avatar = mover.avatar;

	return {
		userId: readInteger(mover.userId),
		name: readString(mover.name),
		avatar: Type.isStringFilled(avatar) ? avatar : null,
		fromOfficeId: readInteger(mover.fromOfficeId),
		fromOfficeTitle: readString(mover.fromOfficeTitle),
	};
}

export function mapPreviewResponse(data: StaffPreviewDto | null | undefined): PreviewOutcome
{
	return { kind: 'preview', preview: mapPreview(data) };
}

export function mapEditPreviewResponse(data: StaffPreviewDto | null | undefined): PreviewOutcome
{
	return { kind: 'preview', preview: mapEditPreview(data) };
}

function mapMoversPage(data: MoversPageDto | null | undefined, header: StaffPreview): MoversPageOutcome
{
	const items: unknown = data?.items;
	const movers = Type.isArray(items)
		? items.flatMap((item: unknown): StaffMover[] => (Type.isPlainObject(item) ? [mapMover(item)] : []))
		: [];

	return {
		kind: 'page',
		header,
		items: movers.filter((mover: StaffMover) => mover.userId > 0),
		hasMore: data?.hasMore === true,
	};
}

export function mapMoversPageResponse(data: MoversPageDto | null | undefined): MoversPageOutcome
{
	return mapMoversPage(data, mapPreview(data));
}

export function mapEditMoversPageResponse(data: MoversPageDto | null | undefined): MoversPageOutcome
{
	return mapMoversPage(data, mapEditPreview(data));
}

function mapMember(member: Record<string, unknown>): StaffMember
{
	const { id, name, avatar, workPosition } = member;

	return {
		userId: readInteger(id),
		name: readString(name),
		avatar: Type.isStringFilled(avatar) ? avatar : null,
		workPosition: Type.isStringFilled(workPosition) ? workPosition : null,
	};
}

export function mapMembersPageResponse(
	data: MembersPageDto | null | undefined,
	afterUserId: number,
): MembersPageOutcome
{
	const employees: unknown = data?.employees;
	const members = Type.isArray(employees)
		? employees.flatMap((row: unknown): StaffMember[] => (Type.isPlainObject(row) ? [mapMember(row)] : []))
		: [];

	return {
		kind: 'page',
		members: members.filter((member: StaffMember) => member.userId > 0),
		nextAfterUserId: Type.isNil(data?.nextAfterUserId) ? afterUserId : readInteger(data?.nextAfterUserId),
		hasMore: data?.hasMore === true,
	};
}

export function mapAddResponse(data: AddResponseData): SaveOutcome
{
	return {
		kind: 'created',
		office: data.office,
		photoErrors: Type.isArray(data.photoErrors) ? data.photoErrors : [],
	};
}

export function mapUpdateResponse(data: UpdateResponseData): UpdateOutcome
{
	return {
		kind: 'updated',
		office: data.office,
		photoErrors: Type.isArray(data.photoErrors) ? data.photoErrors : [],
		alreadySaved: data.alreadySaved === true,
	};
}

export function mapGetResponse(data: GetResponseData | null | undefined): ReadOutcome
{
	return Type.isPlainObject(data?.office) ? { kind: 'loaded', office: data.office } : { kind: 'failed' };
}

function hasError(errors: ActionError[], code: string): boolean
{
	return errors.some((error) => error.code === code);
}

function mapOverlap(error: ActionError): NetworkOrOverlapRefusal
{
	const customData = error.customData ?? {};

	return {
		kind: 'overlap',
		overlap: {
			officeId: Number(customData.officeId),
			title: String(customData.title ?? ''),
			distance: Number(customData.distance),
		},
	};
}

function isNetworkFailure(errors: ActionError[]): boolean
{
	return errors.length === 0 || hasError(errors, NETWORK_ERROR_CODE);
}

function mapNetworkOrOverlap(errors: ActionError[]): NetworkOrOverlapRefusal | null
{
	if (isNetworkFailure(errors))
	{
		return { kind: 'failed', reason: 'network' };
	}

	const overlapError = errors.find((error) => error.code === GEO_ZONE_OVERLAP_CODE);

	return overlapError ? mapOverlap(overlapError) : null;
}

function mapFieldErrors(errors: ActionError[]): FieldRefusal
{
	const fieldErrorKeys: Partial<Record<OfficeFormField, string>> = {};
	for (const error of errors)
	{
		const fieldError = FIELD_ERROR_BY_CODE[error.code];
		if (!fieldError)
		{
			return { kind: 'failed', reason: 'server' };
		}

		fieldErrorKeys[fieldError.field] ??= fieldError.key;
	}

	return { kind: 'invalid', fieldErrorKeys };
}

function mapLimitRefusal(
	errors: ActionError[],
	code: string,
	kind: 'selectionTooLarge' | 'tooManyRemoved',
): StaffRefusal | null
{
	const error = errors.find((candidate) => candidate.code === code);

	return error ? { kind, limit: readInteger(error.customData?.limit) } : null;
}

function mapStaffRefusal(errors: ActionError[]): StaffRefusal | null
{
	const tooMany = errors.find((error) => error.code === STAFF_TOO_MANY_CODE);
	if (tooMany)
	{
		return { kind: 'tooMany', limit: readInteger(tooMany.customData?.limit) };
	}

	if (hasError(errors, STAFF_TOO_MANY_CODES_CODE))
	{
		return { kind: 'tooManyCodes' };
	}

	const unsupported = errors.find((error) => error.code === STAFF_UNSUPPORTED_CODE);

	return unsupported ? { kind: 'unsupported', codes: readEntities(unsupported.customData?.codes) } : null;
}

// The ceiling of the expansion and the limit of the removed are refusals only for an edited office
function mapEditStaffRefusal(errors: ActionError[]): StaffRefusal | null
{
	return mapStaffRefusal(errors)
		?? mapLimitRefusal(errors, STAFF_SELECTION_TOO_LARGE_CODE, 'selectionTooLarge')
		?? mapLimitRefusal(errors, STAFF_TOO_MANY_USER_IDS_CODE, 'tooManyRemoved')
	;
}

// The refusal of the save carries the plan as it is now
function mapMovesChanged(
	errors: ActionError[],
	mapHeader: (data: Record<string, unknown> | null | undefined) => StaffPreview,
): MovesChanged | null
{
	const movesChanged = errors.find((error) => error.code === MOVES_CHANGED_CODE);

	return movesChanged ? { kind: 'movesChanged', preview: mapHeader(movesChanged.customData) } : null;
}

function mapStaffRefused(refusal: StaffRefusal | null): StaffRefused | null
{
	return refusal ? { kind: 'staffRefused', refusal } : null;
}

export function mapAddFailure(failure: ActionFailure | null | undefined): SaveOutcome
{
	const errors = failure?.errors ?? [];

	return mapNetworkOrOverlap(errors)
		?? mapMovesChanged(errors, mapPreview)
		?? mapStaffRefused(mapStaffRefusal(errors))
		?? mapFieldErrors(errors)
	;
}

// A lost right and a selection over the limit of an edit are not the fault of the selection
export function mapStaffActionFailure(failure: ActionFailure | null | undefined): StaffActionFailure
{
	const errors = failure?.errors ?? [];
	if (isNetworkFailure(errors))
	{
		return { kind: 'failed', reason: 'network' };
	}

	return mapStaffRefusal(errors) ?? { kind: 'failed', reason: 'server' };
}

// The right to edit the office and the office itself are not the fault of the selection either
export function mapEditStaffActionFailure(failure: ActionFailure | null | undefined): StaffActionFailure
{
	const errors = failure?.errors ?? [];
	if (isNetworkFailure(errors))
	{
		return { kind: 'failed', reason: 'network' };
	}

	return mapEditStaffRefusal(errors) ?? { kind: 'failed', reason: 'server' };
}

export function mapMembersPageFailure(failure: ActionFailure | null | undefined): MembersPageOutcome
{
	return { kind: 'failed', reason: isNetworkFailure(failure?.errors ?? []) ? 'network' : 'server' };
}

export function mapUpdateFailure(failure: ActionFailure | null | undefined): UpdateOutcome
{
	const errors = failure?.errors ?? [];
	const refusal = UPDATE_REFUSALS.find(({ code }) => hasError(errors, code));

	return mapNetworkOrOverlap(errors)
		?? (refusal ? { kind: refusal.kind } : null)
		?? mapMovesChanged(errors, mapEditPreview)
		?? mapStaffRefused(mapEditStaffRefusal(errors))
		?? mapFieldErrors(errors)
	;
}

export function mapGetFailure(failure: ActionFailure | null | undefined): ReadOutcome
{
	return hasError(failure?.errors ?? [], LEGACY_NOT_FOUND_CODE) ? { kind: 'notFound' } : { kind: 'failed' };
}

function parseWorkTime(time: string): number | null
{
	const match = WORK_TIME_PATTERN.exec(time);

	return match ? Number(match[1]) * MINUTES_IN_HOUR + Number(match[2]) : null;
}

function mapWorkingHours(
	workingHours: EditableOffice['workingHours'],
): Pick<OfficeFormValues, 'workTimeFrom' | 'workTimeTo'>
{
	const from = workingHours === null ? null : parseWorkTime(workingHours.from);
	const to = workingHours === null ? null : parseWorkTime(workingHours.to);
	if (from === null || to === null)
	{
		return { workTimeFrom: null, workTimeTo: null };
	}

	return { workTimeFrom: from, workTimeTo: to };
}

export function mapOfficeToEditState(office: EditableOffice): OfficeEditState
{
	return {
		officeId: office.id,
		version: office.version,
		values: {
			title: office.title,
			point: { latitude: office.address.latitude, longitude: office.address.longitude },
			addressText: office.address.value ?? '',
			geoRadius: office.geoZoneRadius as GeoRadius,
			...mapWorkingHours(office.workingHours),
		},
		photos: office.photos.map(({ id, url, previewUrl }) => ({ id, url, previewUrl })),
	};
}
