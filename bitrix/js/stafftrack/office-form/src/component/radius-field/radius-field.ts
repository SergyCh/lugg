import { Loc, Text as TextUtils } from 'main.core';
import { defineComponent, type PropType } from 'ui.vue3';
import { RadioButton } from 'ui.system.radiobutton.vue';
// The Vue component ships in the parent bundle, and ui.system.radiobutton.vue does not load it by itself
import 'ui.system.radiobutton';
import { TextMd, TextSm } from 'ui.system.typography.vue';

import { GEO_RADII, type GeoRadius } from '../../const/form-mode';

import './radius-field.css';

export const RadiusField = defineComponent({
	name: 'StafftrackOfficeFormRadiusField',
	components: {
		RadioButton,
		TextMd,
		TextSm,
	},
	props: {
		modelValue: {
			type: Number as PropType<GeoRadius>,
			required: true,
		},
		error: {
			type: String,
			default: '',
		},
	},
	emits: ['update:modelValue'],
	setup(): { radii: ReadonlyArray<GeoRadius>, group: string }
	{
		return {
			radii: GEO_RADII,
			group: `stafftrack-office-form-radius-${TextUtils.getRandom(8).toLowerCase()}`,
		};
	},
	methods: {
		focus(): void
		{
			(this.$el as HTMLElement).querySelector<HTMLInputElement>('input:checked')?.focus();
		},
		optionId(radius: GeoRadius): string
		{
			return `${this.group}-${radius}`;
		},
		optionText(radius: GeoRadius): string
		{
			return Loc.getMessage('STAFFTRACK_OFFICE_FORM_RADIUS_OPTION', { '#RADIUS#': String(radius) }) ?? '';
		},
	},
	template: `
		<div
			class="stafftrack-office-form-radius-field"
			role="radiogroup"
			:aria-labelledby="group"
			:aria-invalid="error ? 'true' : null"
			:aria-describedby="error ? group + '-error' : null"
			data-testid="stafftrack-office-form-radius"
		>
			<TextMd :id="group" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_RADIUS_LABEL') }}</TextMd>
			<div class="stafftrack-office-form-radius-field__options">
				<div
					v-for="radius in radii"
					:key="radius"
					class="stafftrack-office-form-radius-field__option"
				>
					<RadioButton
						:id="optionId(radius)"
						:group="group"
						:modelValue="modelValue === radius"
						:aria-label="optionText(radius)"
						:data-testid="'stafftrack-office-form-radius-' + radius"
						@update:modelValue="$emit('update:modelValue', radius)"
					/>
					<label :for="optionId(radius)" aria-hidden="true">
						<TextMd>{{ optionText(radius) }}</TextMd>
					</label>
				</div>
			</div>
			<TextSm
				v-if="error"
				:id="group + '-error'"
				class="stafftrack-office-form-radius-field__error"
				tag="div"
				data-testid="stafftrack-office-form-geo-radius-error"
			>{{ error }}</TextSm>
		</div>
	`,
});
