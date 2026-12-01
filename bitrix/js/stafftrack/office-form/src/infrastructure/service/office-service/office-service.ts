import { ajax } from 'main.core';

import { type OfficeFormValues } from '../../../model/office-form/types';
import { type StaffEntity } from '../../../model/office-staff/types';

import {
	mapAddFailure,
	mapAddResponse,
	mapEditMoversPageResponse,
	mapEditPreviewResponse,
	mapEditStaffActionFailure,
	mapEntitiesToDto,
	mapGetFailure,
	mapGetResponse,
	mapMembersPageFailure,
	mapMembersPageResponse,
	mapMoversPageResponse,
	mapPreviewResponse,
	mapScopeToDto,
	mapStaffActionFailure,
	mapStaffChangeToDto,
	mapStaffToDto,
	mapUpdateFailure,
	mapUpdateResponse,
	mapValuesToDto,
} from './mappers';
import {
	type ActionFailure,
	type CardSaveOutcome,
	type CardUpdateOutcome,
	type MembersPageOutcome,
	type MoversPageOutcome,
	type PreviewOutcome,
	type ReadOutcome,
	type SaveOutcome,
	type StaffChangePayload,
	type StaffPayload,
	type StaffScope,
	type UpdateOutcome,
	type UpdateRequest,
} from './types';

const ADD_ACTION = 'stafftrack.Office.add';
const UPDATE_ACTION = 'stafftrack.Office.update';
const GET_ACTION = 'stafftrack.Office.get';
const PREVIEW_EMPLOYEES_ACTION = 'stafftrack.Office.previewEmployees';
const PREVIEW_MOVERS_ACTION = 'stafftrack.Office.previewMovers';
const LIST_EMPLOYEES_ACTION = 'stafftrack.Office.listEmployees';

// The largest page the server gives
export const MOVERS_PAGE_SIZE = 50;

class OfficeService
{
	// Without the staff the request and its answers stay the ones of an office without it
	add(
		values: OfficeFormValues,
		photoTokens: string[],
		confirmGeoOverlap: boolean,
		addressEdited: boolean,
	): Promise<CardSaveOutcome>;

	add(
		values: OfficeFormValues,
		photoTokens: string[],
		confirmGeoOverlap: boolean,
		addressEdited: boolean,
		staff?: StaffPayload,
	): Promise<SaveOutcome>;

	async add(
		values: OfficeFormValues,
		photoTokens: string[],
		confirmGeoOverlap: boolean,
		addressEdited: boolean,
		staff?: StaffPayload,
	): Promise<SaveOutcome>
	{
		try
		{
			const response = await ajax.runAction(ADD_ACTION, {
				data: {
					fields: mapValuesToDto(values),
					photoTokens,
					confirmGeoOverlap: confirmGeoOverlap ? 'Y' : 'N',
					addressEdited: addressEdited ? 'Y' : 'N',
					...(staff === undefined ? {} : mapStaffToDto(staff)),
				},
			});

			return mapAddResponse(response.data);
		}
		catch (failure)
		{
			return mapAddFailure(failure as ActionFailure);
		}
	}

	// Without the staff the request and its answers stay the ones of an edit of the card alone
	update(request: UpdateRequest): Promise<CardUpdateOutcome>;

	update(request: UpdateRequest, staff: StaffChangePayload): Promise<UpdateOutcome>;

	async update(request: UpdateRequest, staff?: StaffChangePayload): Promise<UpdateOutcome>
	{
		try
		{
			const response = await ajax.runAction(UPDATE_ACTION, {
				data: {
					fields: { id: request.officeId, ...mapValuesToDto(request.values) },
					version: request.version,
					saveAttemptKey: request.saveAttemptKey,
					photoTokens: request.photoTokens,
					removedPhotoIds: request.removedPhotoIds,
					confirmGeoOverlap: request.confirmGeoOverlap ? 'Y' : 'N',
					addressEdited: request.addressEdited ? 'Y' : 'N',
					...(staff === undefined ? {} : mapStaffChangeToDto(staff)),
				},
			});

			return mapUpdateResponse(response.data);
		}
		catch (failure)
		{
			return mapUpdateFailure(failure as ActionFailure);
		}
	}

	async get(officeId: number): Promise<ReadOutcome>
	{
		try
		{
			const response = await ajax.runAction(GET_ACTION, { data: { officeId } });

			return mapGetResponse(response.data);
		}
		catch (failure)
		{
			return mapGetFailure(failure as ActionFailure);
		}
	}

	// Without a scope the plan is the one of a new office
	async previewEmployees(
		entities: StaffEntity[],
		excludedUserIds: number[],
		scope?: StaffScope,
	): Promise<PreviewOutcome>
	{
		try
		{
			const response = await ajax.runAction(PREVIEW_EMPLOYEES_ACTION, {
				data: { entities: mapEntitiesToDto(entities), excludedUserIds, ...mapScopeToDto(scope) },
			});

			return scope === undefined ? mapPreviewResponse(response.data) : mapEditPreviewResponse(response.data);
		}
		catch (failure)
		{
			const actionFailure = failure as ActionFailure;

			return scope === undefined
				? mapStaffActionFailure(actionFailure)
				: mapEditStaffActionFailure(actionFailure)
			;
		}
	}

	async previewMovers(
		entities: StaffEntity[],
		excludedUserIds: number[],
		page: number,
		scope?: StaffScope,
	): Promise<MoversPageOutcome>
	{
		try
		{
			const response = await ajax.runAction(PREVIEW_MOVERS_ACTION, {
				data: { entities: mapEntitiesToDto(entities), excludedUserIds, ...mapScopeToDto(scope) },
				navigation: { page, size: MOVERS_PAGE_SIZE },
			});

			return scope === undefined
				? mapMoversPageResponse(response.data)
				: mapEditMoversPageResponse(response.data)
			;
		}
		catch (failure)
		{
			const actionFailure = failure as ActionFailure;

			return scope === undefined
				? mapStaffActionFailure(actionFailure)
				: mapEditStaffActionFailure(actionFailure)
			;
		}
	}

	async listEmployees(officeId: number, afterUserId: number, query: string): Promise<MembersPageOutcome>
	{
		try
		{
			const response = await ajax.runAction(LIST_EMPLOYEES_ACTION, {
				data: { officeId, afterUserId, query },
			});

			return mapMembersPageResponse(response.data, afterUserId);
		}
		catch (failure)
		{
			return mapMembersPageFailure(failure as ActionFailure);
		}
	}
}

export const officeService = new OfficeService();
