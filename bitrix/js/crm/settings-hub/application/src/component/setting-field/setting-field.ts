import { defineComponent } from 'ui.vue3';
import { BIcon, Outline } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';

import './setting-field.css';

export const CrmSettingsHubSettingField = defineComponent({
	name: 'CrmSettingsHubSettingField',
	components: { BIcon },
	props: {
		title: {
			type: String,
			required: true,
		},
		description: {
			type: String,
			default: '',
		},
		titleId: {
			type: String,
			default: '',
		},
		showChevron: {
			type: Boolean,
			default: false,
		},
	},
	setup(): Object
	{
		return { Outline };
	},
	computed: {
		hasControl(): boolean
		{
			return Boolean(this.$slots.control);
		},
	},
	template: `
		<div class="crm-settings-hub-application__setting-field" :class="{ '--no-toggle': !hasControl }">
			<div class="crm-settings-hub-application__setting-field-header">
				<slot name="control"/>
				<div :id="titleId || null" class="crm-settings-hub-application__setting-field-title">{{ title }}</div>
				<BIcon
					v-if="showChevron"
					:name="Outline.CHEVRON_RIGHT_M"
					class="crm-settings-hub-application__setting-field-chevron"
				/>
			</div>
			<div class="crm-settings-hub-application__setting-field-body">
				<div class="crm-settings-hub-application__setting-field-main">
					<div class="crm-settings-hub-application__setting-field-desc">{{ description }}</div>
					<slot name="value"/><slot name="meta"/><slot name="dependents"/>
				</div>
			</div>
		</div>
	`,
});
