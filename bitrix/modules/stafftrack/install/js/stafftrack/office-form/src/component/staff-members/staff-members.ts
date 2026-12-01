import { Text } from 'main.core';
import { defineComponent, markRaw, type Component } from 'ui.vue3';
import { mapState } from 'ui.vue3.pinia';
import { BInput } from 'ui.system.input.vue';
import { TextMd, TextSm } from 'ui.system.typography.vue';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';

import {
	loadStaffMembers,
	normalizeStaffQuery,
	toggleMemberRemoval,
} from '../../feature/edit-staff/edit-staff';
import { describeStaffFailure } from '../../feature/preview-staff/preview-staff';
import { loadCheckbox } from '../../lib/lazy-checkbox/lazy-checkbox';
import { useOfficeStaffStore } from '../../model/office-staff/office-staff';
import { MemberRow, type StaffMember } from '../member-row/member-row';
import { StaffField } from '../staff-field/staff-field';
import { StaffSummary } from '../staff-summary/staff-summary';

import './staff-members.css';

const SEARCH_DELAY_MS = 500;

type StaffMembersSetup = {
	AirButtonStyle: typeof AirButtonStyle,
	ButtonSize: typeof ButtonSize,
	idPrefix: string,
};

type StaffMembersData = {
	checkbox: Component | null,
	members: StaffMember[],
	nextAfterUserId: number,
	hasMore: boolean,
	isLoaded: boolean,
	isLoading: boolean,
	hasError: boolean,
	query: string,
	listedQuery: string,
	requestNumber: number,
	searchTimer: ReturnType<typeof setTimeout> | null,
};

export const StaffMembers = defineComponent({
	name: 'StafftrackOfficeFormStaffMembers',
	components: {
		BInput,
		MemberRow,
		StaffField,
		StaffSummary,
		TextMd,
		TextSm,
		UiButton,
	},
	setup(): StaffMembersSetup
	{
		return {
			AirButtonStyle,
			ButtonSize,
			idPrefix: `stafftrack-office-form-member-${Text.getRandom(8).toLowerCase()}`,
		};
	},
	data(): StaffMembersData
	{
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
			searchTimer: null,
		};
	},
	computed: {
		...mapState(useOfficeStaffStore, ['removedUserIds', 'failure', 'isLocked']),
		// A set: a mark of every row asks it, and the staff grows by pages into the hundreds
		removedUserIdSet(): Set<number>
		{
			return new Set(this.removedUserIds);
		},
		staffError(): string
		{
			return this.failure === null ? '' : describeStaffFailure(this.failure);
		},
		isEmpty(): boolean
		{
			return this.isLoaded && !this.hasError && this.members.length === 0;
		},
		// The search looks only among those already in the office
		emptyKey(): string
		{
			return this.listedQuery === ''
				? 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_EMPTY'
				: 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_NOT_FOUND'
			;
		},
	},
	mounted(): void
	{
		void this.loadNextPage();
	},
	beforeUnmount(): void
	{
		clearTimeout(this.searchTimer ?? undefined);
	},
	methods: {
		// The answer to an older query or page comes too late once another one is asked
		async loadNextPage(): Promise<void>
		{
			this.requestNumber += 1;
			const requestNumber = this.requestNumber;
			this.isLoading = true;
			this.hasError = false;

			const [outcome, isCheckboxLoaded] = await Promise.all([
				loadStaffMembers(useOfficeStaffStore(this.$pinia), {
					afterUserId: this.nextAfterUserId,
					query: this.listedQuery,
				}),
				this.ensureCheckbox(),
			]);
			if (requestNumber !== this.requestNumber)
			{
				return;
			}

			this.isLoading = false;
			if (outcome.kind !== 'page' || !isCheckboxLoaded)
			{
				this.hasError = true;

				return;
			}

			this.members = [...this.members, ...outcome.members];
			this.nextAfterUserId = outcome.nextAfterUserId;
			this.hasMore = outcome.hasMore;
			this.isLoaded = true;
		},
		async ensureCheckbox(): Promise<boolean>
		{
			if (this.checkbox === null)
			{
				const checkbox = await loadCheckbox().catch((): null => null);
				this.checkbox = checkbox === null ? null : markRaw(checkbox);
			}

			return this.checkbox !== null;
		},
		handleQuery(query: string): void
		{
			this.query = query;
			clearTimeout(this.searchTimer ?? undefined);
			this.searchTimer = setTimeout(() => this.search(), SEARCH_DELAY_MS);
		},
		// A query too short for the search lists the whole staff
		search(): void
		{
			const query = normalizeStaffQuery(this.query);
			if (query === this.listedQuery)
			{
				return;
			}

			this.listedQuery = query;
			this.members = [];
			this.nextAfterUserId = 0;
			this.hasMore = false;
			this.isLoaded = false;
			void this.loadNextPage();
		},
		toggle(userId: number): void
		{
			toggleMemberRemoval(useOfficeStaffStore(this.$pinia), userId);
		},
		flushSelection(): void
		{
			(this.$refs.addBlock as { flushSelection(): void } | undefined)?.flushSelection();
		},
		focus(): void
		{
			(this.$refs.search as { focus(): void } | undefined)?.focus();
		},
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
	`,
});
