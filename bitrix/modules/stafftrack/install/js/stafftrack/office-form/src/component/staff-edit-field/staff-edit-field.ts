import { Text } from 'main.core';
import { defineComponent } from 'ui.vue3';
import { mapState } from 'ui.vue3.pinia';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';
import { TextMd, TextSm } from 'ui.system.typography.vue';

import { isStaffFailureRetryable, refreshStaffPreview } from '../../feature/preview-staff/preview-staff';
import { describeFieldControl } from '../../lib/field-control/field-control';
import { useOfficeStaffStore } from '../../model/office-staff/office-staff';
import { StaffSummary } from '../staff-summary/staff-summary';

import './staff-edit-field.css';

type StaffEditFieldSetup = {
	AirButtonStyle: typeof AirButtonStyle,
	ButtonSize: typeof ButtonSize,
	labelId: string,
	errorId: string,
};

// The field of an edit only sums the staff up: the staff itself is changed in its window
export const StaffEditField = defineComponent({
	name: 'StafftrackOfficeFormStaffEditField',
	components: {
		StaffSummary,
		TextMd,
		TextSm,
		UiButton,
	},
	props: {
		error: {
			type: String,
			default: '',
		},
		isWindowOpen: {
			type: Boolean,
			default: false,
		},
		disabled: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['open'],
	setup(): StaffEditFieldSetup
	{
		const id = `stafftrack-office-form-staff-edit-${Text.getRandom(8).toLowerCase()}`;

		return {
			AirButtonStyle,
			ButtonSize,
			labelId: `${id}-label`,
			errorId: `${id}-error`,
		};
	},
	computed: {
		...mapState(useOfficeStaffStore, ['failure', 'isLocked']),
		isRetryable(): boolean
		{
			return this.failure !== null && isStaffFailureRetryable(this.failure);
		},
	},
	watch: {
		error(): void
		{
			this.describeControl();
		},
	},
	// The button puts its own element in place of a placeholder only once it is mounted itself
	mounted(): void
	{
		void this.$nextTick(() => this.describeControl());
	},
	methods: {
		getOpenButton(): HTMLButtonElement | null
		{
			return (this.$refs.open as HTMLElement | undefined)?.querySelector('button') ?? null;
		},
		focus(): void
		{
			this.getOpenButton()?.focus();
		},
		handleRetry(): void
		{
			void refreshStaffPreview(useOfficeStaffStore(this.$pinia));
		},
		describeControl(): void
		{
			const button = this.getOpenButton();
			if (button)
			{
				const hasError = this.error !== '';
				describeFieldControl(button, hasError, hasError ? [this.errorId] : []);
			}
		},
	},
	template: `
		<div
			class="stafftrack-office-form-staff-edit-field"
			role="group"
			:aria-labelledby="labelId"
			data-testid="stafftrack-office-form-staff-edit"
		>
			<TextMd :id="labelId" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_LABEL') }}</TextMd>
			<StaffSummary :isLive="!isWindowOpen"/>
			<div ref="open">
				<UiButton
					:size="ButtonSize.SMALL"
					:style="AirButtonStyle.OUTLINE"
					:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_OPEN')"
					:disabled="disabled"
					:dataset="{ testid: 'stafftrack-office-form-staff-edit-open' }"
					@click="$emit('open')"
				/>
			</div>
			<TextSm
				v-if="isLocked"
				class="stafftrack-office-form-staff-edit-field__hint"
				tag="div"
				data-testid="stafftrack-office-form-staff-edit-locked"
			>{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_LOCKED') }}</TextSm>
			<div v-if="error" class="stafftrack-office-form-staff-edit-field__error">
				<TextSm
					:id="errorId"
					class="stafftrack-office-form-staff-edit-field__error-text"
					tag="div"
					data-testid="stafftrack-office-form-staff-error"
				>{{ error }}</TextSm>
				<div v-if="isRetryable">
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-retry' }"
						@click="handleRetry"
					/>
				</div>
			</div>
		</div>
	`,
});
