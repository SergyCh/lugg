import { Loc } from 'main.core';
import { defineComponent, type PropType } from 'ui.vue3';
import { Alert } from 'ui.system.alert.vue';
import { AlertDesign } from 'ui.system.alert';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';
import { LiveAnnouncer } from 'ui.a11y';

import { type OfficeFormOverlap } from '../../model/office-form/types';

import './overlap-alert.css';

export const OverlapAlert = defineComponent({
	name: 'StafftrackOfficeFormOverlapAlert',
	components: {
		Alert,
		UiButton,
	},
	props: {
		overlap: {
			type: Object as PropType<OfficeFormOverlap>,
			required: true,
		},
		messageKey: {
			type: String,
			required: true,
		},
		confirmKey: {
			type: String,
			required: true,
		},
		isSaving: {
			type: Boolean,
			default: false,
		},
		isDisabled: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['confirm'],
	setup(): Object
	{
		return { AirButtonStyle, ButtonSize, AlertDesign };
	},
	computed: {
		message(): string
		{
			return Loc.getMessage(this.messageKey, { '#TITLE#': this.overlap.title }) ?? '';
		},
	},
	watch: {
		// Every answer of the server about an overlap is shown anew, even for the same office
		overlap(): void
		{
			this.present();
		},
	},
	mounted(): void
	{
		this.present();
	},
	methods: {
		present(): void
		{
			(this.$el as HTMLElement).focus();
			LiveAnnouncer.announce(this.message);
		},
	},
	template: `
		<div class="stafftrack-office-form-overlap-alert" tabindex="-1" data-testid="stafftrack-office-form-overlap">
			<Alert :design="AlertDesign.tintedWarning">
				<div class="stafftrack-office-form-overlap-alert__content">
					<div data-testid="stafftrack-office-form-overlap-message">{{ message }}</div>
					<div>
						<UiButton
							:size="ButtonSize.SMALL"
							:style="AirButtonStyle.OUTLINE"
							:text="loc(confirmKey)"
							:loading="isSaving"
							:disabled="isSaving || isDisabled"
							:dataset="{ testid: 'stafftrack-office-form-overlap-confirm' }"
							@click="$emit('confirm')"
						/>
					</div>
				</div>
			</Alert>
		</div>
	`,
});
