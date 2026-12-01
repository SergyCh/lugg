import { defineComponent, type Component, type PropType } from 'ui.vue3';
import { TextMd, TextSm } from 'ui.system.typography.vue';

import { type loadStaffMembers } from '../../feature/edit-staff/edit-staff';

import './member-row.css';

type MembersPage = Extract<Awaited<ReturnType<typeof loadStaffMembers>>, { kind: 'page' }>;

export type StaffMember = MembersPage['members'][number];

// A row of its own: a toggled mark draws again only its row, not the whole staff loaded page by page
export const MemberRow = defineComponent({
	name: 'StafftrackOfficeFormMemberRow',
	components: {
		TextMd,
		TextSm,
	},
	props: {
		member: {
			type: Object as PropType<StaffMember>,
			required: true,
		},
		isKept: {
			type: Boolean,
			required: true,
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		// The checkbox is loaded together with the staff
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
			return `${this.idPrefix}-${this.member.userId}-name`;
		},
		positionId(): string | null
		{
			return this.member.workPosition === null ? null : `${this.idPrefix}-${this.member.userId}-position`;
		},
	},
	methods: {
		handleToggle(): void
		{
			this.$emit('toggle', this.member.userId);
		},
	},
	template: `
		<li class="stafftrack-office-form-member-row" :data-testid="'stafftrack-office-form-member-' + member.userId">
			<component
				:is="checkbox"
				:modelValue="isKept"
				:disabled
				:aria-labelledby="nameId"
				:aria-describedby="positionId"
				@update:modelValue="handleToggle"
			/>
			<div class="stafftrack-office-form-member-row__person">
				<TextMd :id="nameId" tag="div">{{ member.name }}</TextMd>
				<TextSm
					v-if="positionId"
					:id="positionId"
					class="stafftrack-office-form-member-row__position"
					tag="div"
				>{{ member.workPosition }}</TextSm>
			</div>
		</li>
	`,
});
