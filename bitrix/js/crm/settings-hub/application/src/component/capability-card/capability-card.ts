import { defineComponent, type PropType } from 'ui.vue3';
import { locMixin } from 'ui.vue3.mixins.loc-mixin';
import { BIcon } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import { LabelSize, LabelStyle } from 'ui.system.label';
import { UiLabel } from 'ui.system.label.vue';

import { resolveSectionIcon } from '../../lib/section-icon';
import { type Capability } from '../../model/types';

type CapabilityBadge = Readonly<{
	text: string,
	style: string,
}>;

type InteractiveListeners = Readonly<{
	click: () => void,
	keydown: (event: KeyboardEvent) => void,
}> | Record<string, never>;

export const CrmSettingsHubCapabilityCard = defineComponent({
	name: 'CrmSettingsHubCapabilityCard',
	components: { BIcon, UiLabel },
	mixins: [locMixin],
	props: {
		capability: {
			type: Object as PropType<Capability>,
			required: true,
		},
		interactive: {
			type: Boolean,
			required: true,
		},
	},
	emits: ['select'],
	setup(): Object
	{
		return { LabelSize };
	},
	computed: {
		safeIcon(): string
		{
			return resolveSectionIcon(this.capability.icon);
		},
		badge(): CapabilityBadge | null
		{
			const badges: Record<string, CapabilityBadge> = {
				on: {
					text: this.loc('CRM_SETTINGS_HUB_CAP_STATE_ON'),
					style: LabelStyle.FILLED_SUCCESS,
				},
				partial: {
					text: this.loc('CRM_SETTINGS_HUB_CAP_STATE_PARTIAL'),
					style: LabelStyle.FILLED_WARNING,
				},
				off: {
					text: this.loc('CRM_SETTINGS_HUB_CAP_STATE_OFF'),
					style: LabelStyle.OUTLINE_NO_ACCENT,
				},
			};

			return badges[this.capability.state] ?? null;
		},
		interactiveAttributes(): Record<string, string | number>
		{
			return this.interactive ? { role: 'button', tabindex: 0 } : {};
		},
		interactiveListeners(): InteractiveListeners
		{
			return this.interactive
				? { click: this.handleSelect, keydown: this.handleKeydown }
				: {};
		},
	},
	methods: {
		handleSelect(): void
		{
			this.$emit('select', this.capability);
		},
		handleKeydown(event: KeyboardEvent): void
		{
			if (!['Enter', ' '].includes(event.key))
			{
				return;
			}

			event.preventDefault();
			this.handleSelect();
		},
	},
	template: `
		<div
			class="crm-settings-hub-application__cap-card"
			:class="{ '--clickable': interactive }"
			:data-testid="'crm-settings-hub-application-capability-' + capability.id"
			v-bind="interactiveAttributes"
			v-on="interactiveListeners"
		>
			<div class="crm-settings-hub-application__cap-card-head">
				<span class="crm-settings-hub-application__cap-icon"><BIcon :name="safeIcon"/></span>
				<UiLabel v-if="badge" :size="LabelSize.SM" :style="badge.style" :value="badge.text"/>
			</div>
			<span class="crm-settings-hub-application__cap-title">{{ capability.title }}</span>
			<span class="crm-settings-hub-application__cap-task">{{ capability.task }}</span>
		</div>
	`,
});
