import { Text } from 'main.core';
import { defineComponent, markRaw, type Component } from 'ui.vue3';
import { mapState } from 'ui.vue3.pinia';
import { Alert } from 'ui.system.alert.vue';
import { AlertDesign } from 'ui.system.alert';
import { TextMd, TextSm } from 'ui.system.typography.vue';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';

import { loadMoversPage, toggleMoverExclusion } from '../../feature/preview-staff/preview-staff';
import { loadCheckbox } from '../../lib/lazy-checkbox/lazy-checkbox';
import { useOfficeStaffStore } from '../../model/office-staff/office-staff';
import { MoverRow, type Mover } from '../mover-row/mover-row';

import './movers-list.css';

type MoversPage = Extract<Awaited<ReturnType<typeof loadMoversPage>>, { kind: 'page' }>;

type MoversListSetup = {
	AirButtonStyle: typeof AirButtonStyle,
	AlertDesign: typeof AlertDesign,
	ButtonSize: typeof ButtonSize,
	idPrefix: string,
};

type MoversListData = {
	checkbox: Component | null,
	movers: Mover[],
	fingerprint: string | null,
	loadedPage: number,
	hasMore: boolean,
	isLoading: boolean,
	hasError: boolean,
	isReloaded: boolean,
};

export const MoversList = defineComponent({
	name: 'StafftrackOfficeFormMoversList',
	components: {
		Alert,
		MoverRow,
		TextMd,
		TextSm,
		UiButton,
	},
	props: {
		isRefreshed: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['loaded'],
	setup(): MoversListSetup
	{
		return {
			AirButtonStyle,
			AlertDesign,
			ButtonSize,
			idPrefix: `stafftrack-office-form-mover-${Text.getRandom(8).toLowerCase()}`,
		};
	},
	data(): MoversListData
	{
		return {
			checkbox: null,
			movers: [],
			fingerprint: null,
			loadedPage: 0,
			hasMore: false,
			isLoading: false,
			hasError: false,
			isReloaded: false,
		};
	},
	computed: {
		...mapState(useOfficeStaffStore, ['excludedUserIds', 'isEdit', 'isLocked']),
		descriptionKey(): string
		{
			return this.isEdit
				? 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EDIT_DESCRIPTION'
				: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_DESCRIPTION'
			;
		},
		excludedUserIdSet(): Set<number>
		{
			return new Set(this.excludedUserIds);
		},
		isEmpty(): boolean
		{
			return this.loadedPage > 0 && this.movers.length === 0;
		},
	},
	mounted(): void
	{
		void this.loadNextPage();
	},
	methods: {
		async loadNextPage(): Promise<void>
		{
			const page = this.loadedPage + 1;
			this.isLoading = true;
			this.hasError = false;

			const [outcome, isCheckboxLoaded] = await Promise.all([
				loadMoversPage(useOfficeStaffStore(this.$pinia), page),
				this.ensureCheckbox(),
			]);

			this.isLoading = false;
			if (outcome.kind !== 'page' || !isCheckboxLoaded)
			{
				this.hasError = true;

				return;
			}

			if (this.isStale(outcome))
			{
				await this.reloadFromFirstPage();

				return;
			}

			this.movers = [...this.movers, ...outcome.items];
			this.fingerprint = outcome.header.movesFingerprint;
			this.loadedPage = page;
			this.hasMore = outcome.hasMore;
			this.$emit('loaded', this.fingerprint);
		},
		// The server cuts the sorted movers of the plan by an offset, so a changed plan shifts rows across the pages
		isStale({ header, items }: MoversPage): boolean
		{
			if (this.loadedPage === 0)
			{
				return false;
			}

			if (header.movesFingerprint !== this.fingerprint)
			{
				return true;
			}

			const shownUserIds = new Set(this.movers.map((mover: Mover) => mover.userId));

			return items.some((mover: Mover) => shownUserIds.has(mover.userId));
		},
		reloadFromFirstPage(): Promise<void>
		{
			this.movers = [];
			this.fingerprint = null;
			this.loadedPage = 0;
			this.hasMore = false;
			this.isReloaded = true;
			this.$emit('loaded', null);

			return this.loadNextPage();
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
		toggle(userId: number): void
		{
			toggleMoverExclusion(useOfficeStaffStore(this.$pinia), userId);
		},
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
	`,
});
