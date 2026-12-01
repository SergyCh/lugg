import { defineComponent } from 'ui.vue3';
import { Alert } from 'ui.system.alert.vue';
import { AlertDesign } from 'ui.system.alert';
import { LiveAnnouncer } from 'ui.a11y';

export const CommonErrorAlert = defineComponent({
	name: 'StafftrackOfficeFormCommonErrorAlert',
	components: {
		Alert,
	},
	props: {
		message: {
			type: String,
			required: true,
		},
	},
	setup(): Object
	{
		return { AlertDesign };
	},
	watch: {
		message(): void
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
			LiveAnnouncer.announce(this.message, 'assertive');
		},
	},
	template: `
		<div tabindex="-1">
			<Alert
				:design="AlertDesign.tintedAlert"
				data-testid="stafftrack-office-form-common-error"
			>{{ message }}</Alert>
		</div>
	`,
});
