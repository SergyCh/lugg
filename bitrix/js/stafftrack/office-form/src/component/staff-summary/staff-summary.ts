import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';
import { mapState } from 'ui.vue3.pinia';
import { TextSm } from 'ui.system.typography.vue';

import { useOfficeStaffStore } from '../../model/office-staff/office-staff';

import './staff-summary.css';

export const StaffSummary = defineComponent({
	name: 'StafftrackOfficeFormStaffSummary',
	components: {
		TextSm,
	},
	props: {
		// The field and the window show the same summary, and only one of them may announce it
		isLive: {
			type: Boolean,
			default: true,
		},
	},
	computed: {
		...mapState(useOfficeStaffStore, ['editCount', 'addedCount', 'removedCount', 'moversCount', 'status']),
		isLoading(): boolean
		{
			return this.status === 'loading';
		},
		countText(): string
		{
			const count = { '#COUNT#': String(this.editCount) };

			return Loc.getMessagePlural('STAFFTRACK_OFFICE_FORM_STAFF_COUNT', this.editCount, count) ?? '';
		},
		// The added and the moved come from the preview, so a running one shows the loading instead of them
		parts(): string[]
		{
			const parts = [
				{ key: 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_ADDED', count: this.isLoading ? 0 : this.addedCount },
				{ key: 'STAFFTRACK_OFFICE_FORM_STAFF_EDIT_REMOVED', count: this.removedCount },
				{ key: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS', count: this.isLoading ? 0 : this.moversCount },
			];

			return parts
				.filter(({ count }) => count > 0)
				.map(({ key, count }) => Loc.getMessage(key, { '#COUNT#': String(count) }) ?? '')
			;
		},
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
	`,
});
