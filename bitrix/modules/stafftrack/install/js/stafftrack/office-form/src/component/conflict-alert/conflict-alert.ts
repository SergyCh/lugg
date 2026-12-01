import { Loc } from 'main.core';
import { defineComponent, type PropType } from 'ui.vue3';
import { Alert } from 'ui.system.alert.vue';
import { AlertDesign } from 'ui.system.alert';
import { LiveAnnouncer } from 'ui.a11y';

import { EditMessageKey } from '../../const/form-mode';
import { type OfficeCardField, type OfficeFormConflict } from '../../model/office-form/types';

export const ConflictAlert = defineComponent({
	name: 'StafftrackOfficeFormConflictAlert',
	components: {
		Alert,
	},
	props: {
		conflict: {
			type: Object as PropType<OfficeFormConflict>,
			required: true,
		},
	},
	setup(): Object
	{
		return { AlertDesign };
	},
	computed: {
		messages(): string[]
		{
			const { fields, droppedPhotoCount } = this.conflict;
			const messages: string[] = [];
			if (fields.length > 0)
			{
				const names = fields.map((field: OfficeCardField) => Loc.getMessage(EditMessageKey.ConflictField[field]) ?? '');
				messages.push(Loc.getMessage(EditMessageKey.ConflictFields, { '#FIELDS#': names.join(', ') }) ?? '');
			}

			if (droppedPhotoCount > 0)
			{
				messages.push(Loc.getMessage(
					EditMessageKey.ConflictPhotosDropped,
					{ '#COUNT#': String(droppedPhotoCount) },
				) ?? '');
			}

			return messages.length > 0 ? messages : [Loc.getMessage(EditMessageKey.ConflictGeneric) ?? ''];
		},
	},
	watch: {
		conflict(): void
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
			this.messages.forEach((message: string) => LiveAnnouncer.announce(message));
		},
	},
	template: `
		<div tabindex="-1" data-testid="stafftrack-office-form-conflict">
			<Alert :design="AlertDesign.tintedWarning">
				<div
					v-for="message in messages"
					:key="message"
					data-testid="stafftrack-office-form-conflict-message"
				>{{ message }}</div>
			</Alert>
		</div>
	`,
});
