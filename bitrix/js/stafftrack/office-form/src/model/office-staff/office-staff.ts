import { defineStore } from 'ui.vue3.pinia';

import {
	type OfficeStaffState,
	type StaffFailure,
	type StaffItem,
	type StaffPreview,
} from './types';

function toKey(item: StaffItem): string
{
	return `${item.type}:${item.id}`;
}

function countAdded(state: OfficeStaffState): number
{
	if (state.preview === null)
	{
		return 0;
	}

	return (state.preview.addedCount ?? state.preview.total) - state.excludedUserIds.length;
}

function isStaffChanged(state: OfficeStaffState): boolean
{
	return state.selection.length > 0 || state.removedUserIds.length > 0;
}

export const useOfficeStaffStore = defineStore('stafftrackOfficeStaff', {
	state: (): OfficeStaffState => ({
		selection: [],
		preview: null,
		excludedUserIds: [],
		status: 'idle',
		failure: null,
		generation: 0,
		officeId: 0,
		assignedCount: 0,
		removedUserIds: [],
		isLocked: false,
	}),
	getters: {
		hasSelection: (state: OfficeStaffState): boolean => {
			return state.selection.length > 0;
		},
		count: (state: OfficeStaffState): number | null => {
			return state.preview === null ? null : state.preview.total - state.excludedUserIds.length;
		},
		moversCount: (state: OfficeStaffState): number => {
			return state.preview === null ? 0 : state.preview.moversCount - state.excludedUserIds.length;
		},
		isReady: (state: OfficeStaffState): boolean => {
			return state.selection.length === 0 || state.status === 'ready';
		},
		isEdit: (state: OfficeStaffState): boolean => {
			return state.officeId > 0;
		},
		addedCount: (state: OfficeStaffState): number => {
			return countAdded(state);
		},
		removedCount: (state: OfficeStaffState): number => {
			return state.removedUserIds.length;
		},
		// An estimate: changes of the staff made by others meanwhile are not in it
		editCount: (state: OfficeStaffState): number => {
			return Math.max(0, state.assignedCount - state.removedUserIds.length + countAdded(state));
		},
		hasStaffChange: (state: OfficeStaffState): boolean => {
			return isStaffChanged(state);
		},
		hasUnsavedChanges: (state: OfficeStaffState): boolean => {
			return isStaffChanged(state);
		},
		selectionKey: (state: OfficeStaffState): string => {
			return state.selection.map((item: StaffItem) => toKey(item)).sort().join(',');
		},
	},
	actions: {
		// A new generation makes the answer to the previous selection stale
		setSelection(items: StaffItem[]): void
		{
			this.selection = items.map((item: StaffItem) => ({ ...item }));
			this.preview = null;
			this.excludedUserIds = [];
			this.failure = null;
			this.status = 'idle';
			this.generation += 1;
		},
		startPreview(): number
		{
			this.generation += 1;
			this.status = 'loading';
			this.failure = null;

			return this.generation;
		},
		applyPreview(preview: StaffPreview, excludedUserIds: number[]): void
		{
			this.preview = {
				...preview,
				excludedUserIds: [...preview.excludedUserIds],
				...(preview.removedUserIds === undefined ? {} : { removedUserIds: [...preview.removedUserIds] }),
			};
			this.excludedUserIds = [...excludedUserIds];
			this.status = 'ready';
			this.failure = null;
		},
		fail(failure: StaffFailure): void
		{
			this.failure = { ...failure };
			this.preview = null;
			this.status = 'error';
		},
		toggleExcluded(userId: number): void
		{
			this.excludedUserIds = this.excludedUserIds.includes(userId)
				? this.excludedUserIds.filter((excludedId: number) => excludedId !== userId)
				: [...this.excludedUserIds, userId];
		},
		startEdit(officeId: number, assignedCount: number): void
		{
			this.officeId = officeId;
			this.assignedCount = assignedCount;
			this.removedUserIds = [];
			this.isLocked = false;
		},
		setAssignedCount(count: number): void
		{
			this.assignedCount = count;
		},
		toggleRemoved(userId: number): void
		{
			this.removedUserIds = this.removedUserIds.includes(userId)
				? this.removedUserIds.filter((removedId: number) => removedId !== userId)
				: [...this.removedUserIds, userId];
		},
		releaseRemoved(userIds: number[]): void
		{
			this.removedUserIds = this.removedUserIds.filter((removedId: number) => !userIds.includes(removedId));
		},
		// The difference went to the server and may already be written: another one must not go after it
		lock(): void
		{
			this.isLocked = true;
		},
		// The generation goes on: an answer still on its way must not match a later preview
		reset(): void
		{
			this.selection = [];
			this.preview = null;
			this.excludedUserIds = [];
			this.failure = null;
			this.status = 'idle';
			this.generation += 1;
		},
	},
});

export type OfficeStaffStore = ReturnType<typeof useOfficeStaffStore>;
