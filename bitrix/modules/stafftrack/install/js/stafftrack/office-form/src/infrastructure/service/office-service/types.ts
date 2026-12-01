import { type JsonObject } from 'main.core';

import {
	type ExistingPhoto,
	type OfficeFormField,
	type OfficeFormOverlap,
	type OfficeFormValues,
} from '../../../model/office-form/types';
import { type StaffEntity, type StaffPreview } from '../../../model/office-staff/types';

export type OfficeDto = {
	title: string,
	latitude: number | null,
	longitude: number | null,
	geoRadius: number,
	address: string | null,
	workTimeFrom: number | null,
	workTimeTo: number | null,
};

// The office card of the server as the offices page reads it; the form passes it on untouched
export type Office = JsonObject & {
	id: number,
	title: string,
};

export type EditableOffice = Office & {
	address: {
		value: string | null,
		latitude: number,
		longitude: number,
	},
	geoZoneRadius: number,
	workingHours: { from: string, to: string } | null,
	photos: ExistingPhoto[],
	version: string,
	canEdit: boolean,
	assignedCount: number,
};

export type PhotoError = {
	code: string,
	message: string,
};

export type AddResponseData = {
	office: Office,
	photoErrors: PhotoError[],
};

export type UpdateRequest = {
	officeId: number,
	values: OfficeFormValues,
	version: string,
	saveAttemptKey: string,
	photoTokens: string[],
	removedPhotoIds: number[],
	confirmGeoOverlap: boolean,
	addressEdited: boolean,
};

export type UpdateResponseData = {
	office: Office,
	photoErrors: PhotoError[],
	alreadySaved: boolean,
};

export type GetResponseData = {
	office: EditableOffice,
};

export type ActionError = {
	code: string,
	message?: string,
	customData?: Record<string, unknown> | null,
};

export type ActionFailure = {
	errors?: ActionError[],
};

export type StaffPayload = {
	entities: StaffEntity[],
	excludedUserIds: number[],
	movesFingerprint: string,
};

// The difference of the staff of an edited office: whom the form adds and whom it takes off
export type StaffChangePayload = StaffPayload & {
	removedUserIds: number[],
};

// The plan of an edit is relative to the saved staff of the office
export type StaffScope = {
	officeId: number,
	removedUserIds: number[],
};

export type StaffPreviewDto = {
	total: number,
	limit: number,
	addedCount: number,
	moversCount: number,
	movesFingerprint: string,
	excludedUserIds: number[],
	removedUserIds: number[],
};

export type StaffMover = {
	userId: number,
	name: string,
	avatar: string | null,
	fromOfficeId: number,
	fromOfficeTitle: string,
};

export type MoversPageDto = StaffPreviewDto & {
	items: StaffMover[],
	hasMore: boolean,
};

export type StaffMember = {
	userId: number,
	name: string,
	avatar: string | null,
	workPosition: string | null,
};

export type StaffMemberDto = {
	id: number,
	name: string,
	avatar: string | null,
	workPosition: string | null,
};

export type MembersPageDto = {
	employees: StaffMemberDto[],
	nextAfterUserId: number,
	hasMore: boolean,
};

export type StaffRefusal =
	| { kind: 'tooMany', limit: number }
	| { kind: 'tooManyCodes' }
	| { kind: 'unsupported', codes: StaffEntity[] }
	| { kind: 'selectionTooLarge', limit: number }
	| { kind: 'tooManyRemoved', limit: number }
;

export type SaveOutcome =
	| { kind: 'created', office: Office, photoErrors: PhotoError[] }
	| { kind: 'invalid', fieldErrorKeys: Partial<Record<OfficeFormField, string>> }
	| { kind: 'overlap', overlap: OfficeFormOverlap }
	| { kind: 'movesChanged', preview: StaffPreview }
	| { kind: 'staffRefused', refusal: StaffRefusal }
	| { kind: 'failed', reason: 'server' | 'network' }
;

// The server answers about the staff only when the staff is sent
export type CardSaveOutcome = Exclude<SaveOutcome, { kind: 'movesChanged' | 'staffRefused' }>;

export type PreviewOutcome =
	| { kind: 'preview', preview: StaffPreview }
	| StaffRefusal
	| { kind: 'failed', reason: 'server' | 'network' }
;

export type MoversPageOutcome =
	| { kind: 'page', header: StaffPreview, items: StaffMover[], hasMore: boolean }
	| StaffRefusal
	| { kind: 'failed', reason: 'server' | 'network' }
;

export type MembersPageOutcome =
	| { kind: 'page', members: StaffMember[], nextAfterUserId: number, hasMore: boolean }
	| { kind: 'failed', reason: 'network' | 'server' }
;

export type UpdateOutcome =
	| { kind: 'updated', office: Office, photoErrors: PhotoError[], alreadySaved: boolean }
	| { kind: 'invalid', fieldErrorKeys: Partial<Record<OfficeFormField, string>> }
	| { kind: 'overlap', overlap: OfficeFormOverlap }
	| { kind: 'conflict' }
	| { kind: 'notFound' }
	| { kind: 'accessDenied' }
	| { kind: 'movesChanged', preview: StaffPreview }
	| { kind: 'staffRefused', refusal: StaffRefusal }
	| { kind: 'failed', reason: 'server' | 'network' }
;

export type CardUpdateOutcome = Exclude<UpdateOutcome, { kind: 'movesChanged' | 'staffRefused' }>;

export type ReadOutcome =
	| { kind: 'loaded', office: EditableOffice }
	| { kind: 'notFound' }
	| { kind: 'failed' }
;
