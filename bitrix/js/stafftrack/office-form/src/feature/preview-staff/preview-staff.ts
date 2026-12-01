import { Loc } from 'main.core';

import { officeService } from '../../infrastructure/service/office-service/office-service';
import {
	type MoversPageOutcome,
	type PreviewOutcome,
	type StaffScope,
} from '../../infrastructure/service/office-service/types';
import { type OfficeStaffStore } from '../../model/office-staff/office-staff';
import {
	type StaffEntity,
	type StaffFailure,
	type StaffItem,
	type StaffPreview,
} from '../../model/office-staff/types';

export const SELECTION_LIMIT = 50;

// The limits of the server when its refusal names none
const STAFF_LIMIT = 1000;
const SELECTION_CEILING = 5000;

const FailureMessageKey: Readonly<Record<StaffFailure['kind'], string>> = Object.freeze({
	tooManyCodes: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_CODES_ERROR',
	tooMany: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_ERROR',
	tooManyAdded: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_ADDED_ERROR',
	selectionTooLarge: 'STAFFTRACK_OFFICE_FORM_STAFF_SELECTION_TOO_LARGE_ERROR',
	tooManyRemoved: 'STAFFTRACK_OFFICE_FORM_STAFF_TOO_MANY_REMOVED_ERROR',
	unsupported: 'STAFFTRACK_OFFICE_FORM_STAFF_UNSUPPORTED_ERROR',
	network: 'STAFFTRACK_OFFICE_FORM_STAFF_NETWORK_ERROR',
	server: 'STAFFTRACK_OFFICE_FORM_STAFF_PREVIEW_ERROR',
});

const SAVE_CHANGED_KEY = 'STAFFTRACK_OFFICE_FORM_STAFF_SAVE_CHANGED_ERROR';

const USER_TYPE = 'user';

type PreviewRefusal = Exclude<PreviewOutcome, { kind: 'preview' }>;

// The save waits for the preview a store asked last
const previewRequests: WeakMap<OfficeStaffStore, Promise<void>> = new WeakMap();

function toKey(entity: StaffEntity): string
{
	return `${entity.type}:${entity.id}`;
}

function toSelectionKey(items: StaffItem[]): string
{
	return items.map((item: StaffItem) => toKey(item)).sort().join(',');
}

// The limit of an edit counts only the added: the saved staff is not in it
function readFailure(refusal: PreviewRefusal, selection: StaffItem[], isEdit: boolean): StaffFailure
{
	switch (refusal.kind)
	{
		case 'tooManyCodes':
			return { kind: 'tooManyCodes', limit: SELECTION_LIMIT };
		case 'tooMany':
			return {
				kind: isEdit ? 'tooManyAdded' : 'tooMany',
				limit: refusal.limit > 0 ? refusal.limit : STAFF_LIMIT,
			};
		case 'selectionTooLarge':
			return { kind: 'selectionTooLarge', limit: refusal.limit > 0 ? refusal.limit : SELECTION_CEILING };
		case 'tooManyRemoved':
			return { kind: 'tooManyRemoved', limit: refusal.limit > 0 ? refusal.limit : STAFF_LIMIT };
		case 'unsupported':
			return {
				kind: 'unsupported',
				titles: refusal.codes.map((code: StaffEntity) => {
					return selection.find((item: StaffItem) => toKey(item) === toKey(code))?.title ?? String(code.id);
				}),
			};
		default:
			return { kind: refusal.reason };
	}
}

export function toStaffFailure(
	refusal: PreviewRefusal,
	selection: StaffItem[],
	{ atSave = false, isEdit = false }: { atSave?: boolean, isEdit?: boolean } = {},
): StaffFailure
{
	const failure = readFailure(refusal, selection, isEdit);

	return atSave ? { ...failure, atSave } : failure;
}

export function describeStaffFailure(failure: StaffFailure): string
{
	const text = Loc.getMessage(FailureMessageKey[failure.kind], {
		'#LIMIT#': String(failure.limit ?? ''),
		'#TITLES#': failure.titles?.join(', ') ?? '',
	}) ?? '';

	return failure.atSave ? `${Loc.getMessage(SAVE_CHANGED_KEY) ?? ''} ${text}` : text;
}

export function isStaffFailureRetryable(failure: StaffFailure): boolean
{
	return failure.kind === 'network' || failure.kind === 'server';
}

// The plan of an edit is relative to the saved staff without the removed
function readScope(store: OfficeStaffStore): StaffScope
{
	return { officeId: store.officeId, removedUserIds: [...store.removedUserIds] };
}

function previewEmployees(store: OfficeStaffStore): Promise<PreviewOutcome>
{
	const excludedUserIds = [...store.excludedUserIds];

	return store.isEdit
		? officeService.previewEmployees(store.selection, excludedUserIds, readScope(store))
		: officeService.previewEmployees(store.selection, excludedUserIds)
	;
}

function previewMovers(store: OfficeStaffStore, page: number): Promise<MoversPageOutcome>
{
	const excludedUserIds = [...store.excludedUserIds];

	return store.isEdit
		? officeService.previewMovers(store.selection, excludedUserIds, page, readScope(store))
		: officeService.previewMovers(store.selection, excludedUserIds, page)
	;
}

async function requestPreview(store: OfficeStaffStore, generation: number): Promise<void>
{
	const outcome = await previewEmployees(store);
	if (generation !== store.generation)
	{
		return;
	}

	if (outcome.kind === 'preview')
	{
		store.applyPreview(outcome.preview, outcome.preview.excludedUserIds);
	}
	else
	{
		store.fail(toStaffFailure(outcome, store.selection, { isEdit: store.isEdit }));
	}
}

export function refreshStaffPreview(store: OfficeStaffStore): Promise<void>
{
	const request = requestPreview(store, store.startPreview());
	previewRequests.set(store, request);

	return request;
}

// A person named in the selector anew is added to the office, so the edit no longer takes them off it
function findNewlyNamedUserIds(items: StaffItem[], previous: StaffItem[]): number[]
{
	const previousKeys = new Set(previous.map((item: StaffItem) => toKey(item)));

	return items
		.filter((item: StaffItem) => item.type === USER_TYPE && !previousKeys.has(toKey(item)))
		.map((item: StaffItem) => Number(item.id))
	;
}

// A locked difference may already be written on the server: another one must not follow it
export async function changeStaffSelection(store: OfficeStaffStore, items: StaffItem[]): Promise<void>
{
	if (store.isLocked || toSelectionKey(items) === store.selectionKey)
	{
		return;
	}

	const previous = store.selection;
	store.setSelection(items);
	if (store.isEdit)
	{
		store.releaseRemoved(findNewlyNamedUserIds(items, previous));
	}

	if (items.length > SELECTION_LIMIT)
	{
		store.fail({ kind: 'tooManyCodes', limit: SELECTION_LIMIT });
	}
	else if (items.length > 0)
	{
		await refreshStaffPreview(store);
	}
}

// A selection changed while waiting is waited for too
export async function waitForStaffPreview(store: OfficeStaffStore): Promise<void>
{
	const request = previewRequests.get(store);
	await request;

	if (previewRequests.get(store) !== request)
	{
		await waitForStaffPreview(store);
	}
}

// The echo names the requested exclusions the changed plan still moves; one added meanwhile is unknown to it
function takeChangedHeader(store: OfficeStaffStore, header: StaffPreview): void
{
	const excludedUserIds = store.excludedUserIds.filter((userId: number) => header.excludedUserIds.includes(userId));

	store.applyPreview(header, excludedUserIds);
}

export async function loadMoversPage(store: OfficeStaffStore, page: number): Promise<MoversPageOutcome>
{
	const requestedGeneration = store.generation;

	const outcome = await previewMovers(store, page);

	const isCurrent = requestedGeneration === store.generation;
	if (isCurrent && outcome.kind === 'page' && outcome.header.movesFingerprint !== store.preview?.movesFingerprint)
	{
		takeChangedHeader(store, outcome.header);
	}

	return outcome;
}

export function toggleMoverExclusion(store: OfficeStaffStore, userId: number): void
{
	if (!store.isLocked)
	{
		store.toggleExcluded(userId);
	}
}
