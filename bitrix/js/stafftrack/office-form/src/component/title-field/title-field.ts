import { Text } from 'main.core';
import { defineComponent } from 'ui.vue3';
import { BInput } from 'ui.system.input.vue';

import { describeFieldControl, getFieldControl } from '../../lib/field-control/field-control';

const TITLE_MAX_LENGTH = 255;

export const TitleField = defineComponent({
	name: 'StafftrackOfficeFormTitleField',
	components: {
		BInput,
	},
	props: {
		modelValue: {
			type: String,
			required: true,
		},
		error: {
			type: String,
			default: '',
		},
	},
	emits: ['update:modelValue'],
	setup(): { errorId: string }
	{
		return {
			errorId: `stafftrack-office-form-title-error-${Text.getRandom(8).toLowerCase()}`,
		};
	},
	mounted(): void
	{
		this.syncControl();
	},
	updated(): void
	{
		this.syncControl();
	},
	methods: {
		focus(): void
		{
			(this.$refs.input as { focus(): void }).focus();
		},
		syncControl(): void
		{
			describeFieldControl(getFieldControl(this.$el), this.error !== '', this.error === '' ? [] : [this.errorId]);
		},
		// BInput has no maxlength and forwards no attributes to its control, so the limit is applied to the control
		handleInput(event: InputEvent): void
		{
			const control = event.target as HTMLInputElement;
			if (control.value.length > TITLE_MAX_LENGTH)
			{
				control.value = control.value.slice(0, TITLE_MAX_LENGTH);
			}

			this.$emit('update:modelValue', control.value);
		},
	},
	template: `
		<div>
			<BInput
				ref="input"
				:modelValue="modelValue"
				:label="loc('STAFFTRACK_OFFICE_FORM_TITLE_LABEL')"
				:ariaLabel="loc('STAFFTRACK_OFFICE_FORM_TITLE_LABEL')"
				:error="error"
				stretched
				data-testid="stafftrack-office-form-title"
				@input="handleInput"
			/>
			<span v-if="error" :id="errorId" hidden>{{ error }}</span>
		</div>
	`,
});
