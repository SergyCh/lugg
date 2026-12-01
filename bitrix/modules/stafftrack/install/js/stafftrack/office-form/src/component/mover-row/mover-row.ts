import { Loc } from 'main.core';
import { defineComponent, type Component, type PropType } from 'ui.vue3';
import { TextMd, TextSm } from 'ui.system.typography.vue';

import { type loadMoversPage } from '../../feature/preview-staff/preview-staff';

import './mover-row.css';

type MoversPage = Extract<Awaited<ReturnType<typeof loadMoversPage>>, { kind: 'page' }>;

export type Mover = MoversPage['items'][number];

// A row of its own: a toggled mark draws again only its row, not the whole list of up to a thousand movers
export const MoverRow = defineComponent({
	name: 'StafftrackOfficeFormMoverRow',
	components: {
		TextMd,
		TextSm,
	},
	props: {
		mover: {
			type: Object as PropType<Mover>,
			required: true,
		},
		isMoved: {
			type: Boolean,
			required: true,
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		// The checkbox is loaded together with the list
		checkbox: {
			type: Object as PropType<Component>,
			required: true,
		},
		idPrefix: {
			type: String,
			required: true,
		},
	},
	emits: ['toggle'],
	computed: {
		nameId(): string
		{
			return `${this.idPrefix}-${this.mover.userId}-name`;
		},
		officeId(): string
		{
			return `${this.idPrefix}-${this.mover.userId}-office`;
		},
		officeText(): string
		{
			const office = { '#OFFICE#': this.mover.fromOfficeTitle };

			return Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_FROM', office) ?? '';
		},
	},
	methods: {
		handleToggle(): void
		{
			this.$emit('toggle', this.mover.userId);
		},
	},
	template: `
		<li class="stafftrack-office-form-mover-row" :data-testid="'stafftrack-office-form-mover-' + mover.userId">
			<component
				:is="checkbox"
				:modelValue="isMoved"
				:disabled
				:aria-labelledby="nameId"
				:aria-describedby="officeId"
				@update:modelValue="handleToggle"
			/>
			<div class="stafftrack-office-form-mover-row__person">
				<TextMd :id="nameId" tag="div">{{ mover.name }}</TextMd>
				<TextSm
					:id="officeId"
					class="stafftrack-office-form-mover-row__office"
					tag="div"
				>{{ officeText }}</TextSm>
			</div>
		</li>
	`,
});
