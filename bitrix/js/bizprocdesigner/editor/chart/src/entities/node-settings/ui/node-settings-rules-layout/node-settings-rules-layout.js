import './style.css';

import { BIcon } from 'ui.icon-set.api.vue';

import { useLoc } from '../../../../shared/composables';
import { PORT_TYPES } from '../../../../shared/constants';

import { DragRuleEntity } from '../../directives/drag-rule-entity';

// eslint-disable-next-line no-unused-vars
import type { TRuleCard, NodeSettings, OrderPayload } from '../../types';

// @vue/component
export const NodeSettingsRulesLayout = {
	name: 'NodeSettingsRulesLayout',
	components: { BIcon },
	directives: { 'drag-construction': DragRuleEntity },
	props:
	{
		/** @type NodeSettings */
		nodeSettings:
		{
			type: Object,
			required: true,
		},
		/** @type Port */
		currentRule:
		{
			type: [Object, null],
			required: true,
		},
		isSaving:
		{
			type: Boolean,
			required: true,
		},
	},
	emits: ['close', 'drop', 'scroll-layout'],
	setup(): { getMessage: () => string; }
	{
		const { getMessage } = useLoc();

		return { getMessage };
	},
	computed:
	{
		ruleCards(): Array<TRuleCard>
		{
			const store = this.currentRule.type === PORT_TYPES.input
				? this.nodeSettings.rules
				: this.nodeSettings.relations
			;

			return store.get(this.currentRule.id).ruleCards;
		},
	},
	methods:
	{
		onDrop(payload: OrderPayload): void
		{
			this.$emit('drop', payload);
		},
	},
	template: `
		<div
			class="editor-chart-node-settings-rules-layout"
			:class="{ '--saving': isSaving }"
		>
			<div class="editor-chart-node-settings-rules-layout__header">
				<BIcon
					:size="20"
					:data-test-id="$testId('complexNodeRuleSettingsClose')"
					name="arrow-left-l"
					color="#828b95"
					class="editor-chart-node-settings-rules-layout__header_back"
					@click="$emit('close')"
				/>
				<span class="editor-chart-node-settings-rules-layout__header_label">
					{{ getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_RULES_LAYOUT_TITLE') }}
				</span>
				<slot name="rules-dropdown" />
				<div v-if="$slots['header-right']"
					class="editor-chart-node-settings-rules-layout__header-right"
				>
					<slot name="header-right" />
				</div>
			</div>
			<div
				class="editor-chart-node-settings-rules-layout__content"
				v-drag-construction="onDrop"
				@scroll="$emit('scroll-layout')"
			>
				<slot
					v-for="ruleCard in ruleCards"
					:key="ruleCard.id"
					:ruleCard="ruleCard"
					name="ruleCard"
				/>
				<slot v-if="ruleCards.length === 0"
					name="addRuleCardButton"
				/>
			</div>
			<div class="editor-chart-node-settings-rules-layout__footer">
				<slot name="actions" />
			</div>
		</div>
	`,
};
