import { Type } from 'main.core';

import { officeService } from '../../infrastructure/service/office-service/office-service';
import { type MembersPageOutcome } from '../../infrastructure/service/office-service/types';
import { type OfficeStaffStore } from '../../model/office-staff/office-staff';

// A shorter query lists the whole staff: the server searches from this length only
export const SEARCH_MIN_LENGTH = 3;

export type StaffMembersRequest = {
	afterUserId: number,
	query: string,
};

export function startStaffEdit(store: OfficeStaffStore, office: { id: number, assignedCount?: number }): void
{
	store.startEdit(office.id, Type.isNumber(office.assignedCount) ? office.assignedCount : 0);
}

// The removed are taken out of the saved staff, which the plan of the added never holds, so nothing is asked
export function toggleMemberRemoval(store: OfficeStaffStore, userId: number): void
{
	if (!store.isLocked)
	{
		store.toggleRemoved(userId);
	}
}

export function normalizeStaffQuery(text: string): string
{
	const query = text.trim();

	return query.length < SEARCH_MIN_LENGTH ? '' : query;
}

export function loadStaffMembers(
	store: OfficeStaffStore,
	{ afterUserId, query }: StaffMembersRequest,
): Promise<MembersPageOutcome>
{
	return officeService.listEmployees(store.officeId, afterUserId, normalizeStaffQuery(query));
}
