import { Loc, Text, Type, type JsonObject } from 'main.core';
import { SidePanel, type Slider } from 'main.sidepanel';
import { Center as NotificationCenter } from 'ui.notification';

import { NETWORK_ERROR_KEY } from '../../const/field-error';
import { EditMessageKey, FormModes, type FormModeCode, type FormModeSettings } from '../../const/form-mode';
import { mapOfficeToEditState } from '../../infrastructure/service/office-service/mappers';
import { officeService } from '../../infrastructure/service/office-service/office-service';
import {
	type CardSaveOutcome,
	type CardUpdateOutcome,
	type EditableOffice,
	type PhotoError,
	type UpdateOutcome,
	type UpdateRequest,
} from '../../infrastructure/service/office-service/types';
import { type useOfficeFormStore } from '../../model/office-form/office-form';
import {
	type OfficeFormEdit,
	type OfficeFormField,
	type OfficeFormFieldErrors,
	type OfficeFormPhoto,
} from '../../model/office-form/types';
import { type OfficeStaffStore } from '../../model/office-staff/office-staff';
import { mergeOnConflict } from '../merge-conflict/merge-conflict';
import { toStaffFailure, waitForStaffPreview } from '../preview-staff/preview-staff';
import { validateOffice } from '../validate-office/validate-office';

export const OFFICE_SAVED_EVENT = 'stafftrack:office-form:saved';
export const OFFICE_GONE_EVENT = 'stafftrack:office-form:gone';
export const OFFICE_DENIED_EVENT = 'stafftrack:office-form:denied';

const NotificationTestId = Object.freeze({
	Saved: 'stafftrack-office-form-saved-notification',
	Gone: 'stafftrack-office-form-gone-notification',
	Denied: 'stafftrack-office-form-denied-notification',
});

// Only takes the focus to the staff field: its text comes from the staff store
export const STAFF_ERROR_MARK = 'staff-failure';

const PHOTO_LIMIT_ERROR_CODE = 'STAFFTRACK_OFFICE_PHOTO_LIMIT_REACHED';
const SAVE_ATTEMPT_KEY_LENGTH = 32;

type OfficeFormStore = ReturnType<typeof useOfficeFormStore>;

export type SaveOfficeParams = {
	store: OfficeFormStore,
	slider: Slider,
	mode: FormModeCode,
	confirmGeoOverlap: boolean,
	staffStore?: OfficeStaffStore,
	// Resolves the fingerprint of the confirmed movers, or null when nothing is to be sent
	confirmMoves?: (options: { isRefreshed: boolean }) => Promise<string | null>,
};

export type { EditableOffice };

type Refusal = Extract<CardSaveOutcome | UpdateOutcome, { kind: 'invalid' | 'overlap' | 'failed' }>;

type ConfirmedMoves = {
	generation: number,
	fingerprint: string,
};

// A repeated save, after an overlap for one, does not ask again about the movers confirmed for the same preview
const confirmedMoves: WeakMap<OfficeStaffStore, ConfirmedMoves> = new WeakMap();

type Closing = {
	messageKey: string,
	notificationTestId: string,
	eventName: string,
	eventData: JsonObject,
};

function toMessages(errorKeys: Partial<Record<OfficeFormField, string>>): OfficeFormFieldErrors
{
	return Object.fromEntries(
		Object.entries(errorKeys).map(([field, key]) => [field, Loc.getMessage(key) ?? '']),
	);
}

// Every request of the form carries one key: the server answers a repeated save without saving twice
export function startOfficeEdit(store: OfficeFormStore, office: EditableOffice): void
{
	store.initEdit(mapOfficeToEditState(office), Text.getRandom(SAVE_ATTEMPT_KEY_LENGTH));
}

export async function saveOffice(params: SaveOfficeParams): Promise<void>
{
	const { store } = params;
	if (store.isSaving || !store.arePhotosReady)
	{
		return;
	}

	const errorKeys = validateOffice(store.current);

	store.setCommonError(null);
	store.setConflict(null);
	store.setFieldErrors(toMessages(errorKeys));
	if (Object.keys(errorKeys).length > 0)
	{
		return;
	}

	store.setSaving(true);

	if (store.edit === null)
	{
		await createOffice(params);
	}
	else
	{
		await updateOffice(params, store.edit);
	}
}

async function createOffice(params: SaveOfficeParams): Promise<void>
{
	const { store, confirmGeoOverlap, staffStore } = params;

	if (staffStore)
	{
		await waitForStaffPreview(staffStore);
	}

	if (staffStore?.hasSelection)
	{
		await createOfficeWithStaff(params, staffStore, false);

		return;
	}

	finishCreate(
		params,
		await officeService.add(store.current, store.photoTokens, confirmGeoOverlap, store.addressEdited),
	);
}

async function createOfficeWithStaff(
	params: SaveOfficeParams,
	staffStore: OfficeStaffStore,
	isRefreshed: boolean,
): Promise<void>
{
	const { store, confirmGeoOverlap } = params;

	if (!staffStore.isReady)
	{
		markStaffField(store);

		return;
	}

	const movesFingerprint = await askToConfirmMoves(params, staffStore, isRefreshed);
	if (movesFingerprint === null)
	{
		store.setSaving(false);

		return;
	}

	const outcome = await officeService.add(
		store.current,
		store.photoTokens,
		confirmGeoOverlap,
		store.addressEdited,
		{
			entities: staffStore.selection,
			excludedUserIds: staffStore.excludedUserIds,
			movesFingerprint,
		},
	);

	if (outcome.kind === 'movesChanged')
	{
		staffStore.applyPreview(outcome.preview, outcome.preview.excludedUserIds);
		await createOfficeWithStaff(params, staffStore, true);
	}
	else if (outcome.kind === 'staffRefused')
	{
		staffStore.fail(toStaffFailure(outcome.refusal, staffStore.selection, { atSave: true }));
		markStaffField(store);
	}
	else
	{
		finishCreate(params, outcome);
	}
}

function isConfirmed(staffStore: OfficeStaffStore, fingerprint: string): boolean
{
	const confirmed = confirmedMoves.get(staffStore);

	return confirmed?.generation === staffStore.generation && confirmed.fingerprint === fingerprint;
}

// Nobody is moved from another office unless the employee confirmed the current list of the movers
async function askToConfirmMoves(
	params: SaveOfficeParams,
	staffStore: OfficeStaffStore,
	isRefreshed: boolean,
): Promise<string | null>
{
	// A removal alone adds nobody, so nobody moves
	if (!staffStore.hasSelection)
	{
		return '';
	}

	const fingerprint = staffStore.preview?.movesFingerprint ?? null;
	if (fingerprint === null || staffStore.moversCount <= 0 || isConfirmed(staffStore, fingerprint))
	{
		return fingerprint;
	}

	const confirmedFingerprint = await params.confirmMoves?.({ isRefreshed }) ?? null;
	if (confirmedFingerprint === null)
	{
		return null;
	}

	if (confirmedFingerprint === staffStore.preview?.movesFingerprint)
	{
		confirmedMoves.set(staffStore, { generation: staffStore.generation, fingerprint: confirmedFingerprint });
	}

	return askToConfirmMoves(params, staffStore, true);
}

function markStaffField(store: OfficeFormStore): void
{
	store.setFieldErrors({ ...store.fieldErrors, staff: STAFF_ERROR_MARK });
	store.setSaving(false);
}

function finishCreate(params: SaveOfficeParams, outcome: CardSaveOutcome): void
{
	const { mode } = params;
	const settings = FormModes[mode];

	if (outcome.kind === 'created')
	{
		close(params, {
			messageKey: outcome.photoErrors.length > 0 ? settings.photoErrorsKey : settings.successKey,
			notificationTestId: NotificationTestId.Saved,
			eventName: OFFICE_SAVED_EVENT,
			eventData: { mode, office: outcome.office },
		});

		return;
	}

	showRefusal(params, outcome);
}

function toUpdateRequest(params: SaveOfficeParams, edit: OfficeFormEdit): UpdateRequest
{
	const { store, confirmGeoOverlap } = params;

	return {
		officeId: edit.officeId,
		values: store.current,
		version: edit.version,
		saveAttemptKey: edit.saveAttemptKey,
		photoTokens: store.photoTokens,
		removedPhotoIds: store.removedPhotoIds,
		confirmGeoOverlap,
		addressEdited: store.addressEdited,
	};
}

async function updateOffice(params: SaveOfficeParams, edit: OfficeFormEdit): Promise<void>
{
	const { staffStore } = params;

	if (staffStore?.hasStaffChange)
	{
		await updateOfficeWithStaff(params, edit, staffStore, false);

		return;
	}

	await finishUpdate(params, edit, await officeService.update(toUpdateRequest(params, edit)), false);
}

async function updateOfficeWithStaff(
	params: SaveOfficeParams,
	edit: OfficeFormEdit,
	staffStore: OfficeStaffStore,
	isRefreshed: boolean,
): Promise<void>
{
	const { store } = params;

	await waitForStaffPreview(staffStore);
	if (!staffStore.isReady)
	{
		markStaffField(store);

		return;
	}

	const movesFingerprint = await askToConfirmMoves(params, staffStore, isRefreshed);
	if (movesFingerprint === null)
	{
		store.setSaving(false);

		return;
	}

	const outcome = await officeService.update(toUpdateRequest(params, edit), {
		entities: staffStore.selection,
		removedUserIds: staffStore.removedUserIds,
		excludedUserIds: staffStore.excludedUserIds,
		movesFingerprint,
	});

	switch (outcome.kind)
	{
		case 'movesChanged':
			staffStore.applyPreview(outcome.preview, outcome.preview.excludedUserIds);
			await updateOfficeWithStaff(params, edit, staffStore, true);
			break;
		case 'staffRefused':
			staffStore.fail(toStaffFailure(outcome.refusal, staffStore.selection, { atSave: true, isEdit: true }));
			markStaffField(store);
			break;
		default:
			// The difference may be written already, and another one under the same key would be applied over it
			if (outcome.kind === 'failed' && outcome.reason === 'network')
			{
				staffStore.lock();
			}

			await finishUpdate(params, edit, outcome, true);
	}
}

async function finishUpdate(
	params: SaveOfficeParams,
	edit: OfficeFormEdit,
	outcome: CardUpdateOutcome,
	isStaffChanged: boolean,
): Promise<void>
{
	const { mode } = params;

	switch (outcome.kind)
	{
		case 'updated':
			close(params, {
				messageKey: getSavedMessageKey(FormModes[mode], outcome.photoErrors),
				notificationTestId: NotificationTestId.Saved,
				eventName: OFFICE_SAVED_EVENT,
				eventData: { mode, office: outcome.office, ...(isStaffChanged ? { isStaffChanged } : {}) },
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
				eventData: { officeId: edit.officeId },
			});
			break;
		case 'conflict':
			await mergeConflict(params, edit.officeId);
			break;
		default:
			showRefusal(params, outcome);
	}
}

// Someone else saved the office while the form was open: the form takes their changes and the user saves again
async function mergeConflict(params: SaveOfficeParams, officeId: number): Promise<void>
{
	const { store, mode, staffStore } = params;

	const outcome = await officeService.get(officeId);

	if (outcome.kind === 'notFound')
	{
		closeAsGone(params, officeId);

		return;
	}

	if (outcome.kind === 'loaded')
	{
		store.applyConflict(mergeOnConflict(
			store.initial,
			store.current,
			store.removedPhotoIds,
			store.photos.map((photo: OfficeFormPhoto) => photo.id),
			outcome.office,
		));

		// The staff changes stay as a difference: only the count they apply to is the fresh one
		if (staffStore && Type.isNumber(outcome.office.assignedCount))
		{
			staffStore.setAssignedCount(outcome.office.assignedCount);
		}
	}
	else
	{
		store.setCommonError(Loc.getMessage(FormModes[mode].commonErrorKey) ?? '');
	}

	store.setSaving(false);
}

function getSavedMessageKey(settings: FormModeSettings, photoErrors: PhotoError[]): string
{
	if (photoErrors.length === 0)
	{
		return settings.successKey;
	}

	const isPhotoLimitReached = photoErrors.some((error: PhotoError) => error.code === PHOTO_LIMIT_ERROR_CODE);

	return isPhotoLimitReached ? EditMessageKey.PhotoLimit : settings.photoErrorsKey;
}

function closeAsGone(params: SaveOfficeParams, officeId: number): void
{
	close(params, {
		messageKey: EditMessageKey.Gone,
		notificationTestId: NotificationTestId.Gone,
		eventName: OFFICE_GONE_EVENT,
		eventData: { officeId },
	});
}

function close(params: SaveOfficeParams, closing: Closing): void
{
	const { store, slider } = params;

	NotificationCenter.notify({ content: Loc.getMessage(closing.messageKey) ?? '', testId: closing.notificationTestId });
	SidePanel.Instance.postMessage(slider, closing.eventName, closing.eventData);
	// The form stays in the saving state while the slider closes: nothing may be sent twice
	store.setSaved(true);
	slider.close();
}

function showRefusal(params: SaveOfficeParams, refusal: Refusal): void
{
	const { store, mode } = params;

	store.setSaving(false);

	if (refusal.kind === 'invalid')
	{
		store.setFieldErrors(toMessages(refusal.fieldErrorKeys));
	}
	else if (refusal.kind === 'overlap')
	{
		store.setOverlap(refusal.overlap);
	}
	else
	{
		const errorKey = refusal.reason === 'network' ? NETWORK_ERROR_KEY : FormModes[mode].commonErrorKey;
		store.setCommonError(Loc.getMessage(errorKey) ?? '');
	}
}
