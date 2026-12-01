import './reaction-mode-selector.css';

// Base extension provides the runtime BX.UI.System.RadioButton.Vue global and the DS radio CSS
import 'ui.system.radiobutton';
import { RadioButton } from 'ui.system.radiobutton.vue';

import { getCurrentInstance } from 'ui.vue3';

import { useLoc } from '../../../../shared/composables';
import { REACTION_MODE_ACTIVITY_TYPES } from '../../../../shared/constants';

// Prefix only: each mounted selector gets a per-instance group name so two open
// node-settings panels never share one native radio group and toggle each other.
const REACTION_MODE_RADIO_GROUP_PREFIX = 'bizprocdesigner-reaction-mode';

// @vue/component
export const ReactionModeSelector = {
	name: 'ReactionModeSelector',
	components: {
		RadioButton,
	},
	props:
	{
		modelValue:
		{
			type: String,
			required: true,
		},
	},
	emits: ['update:modelValue'],
	setup(): { getMessage: Function, radioGroup: string }
	{
		const { getMessage } = useLoc();
		const uid = getCurrentInstance()?.uid ?? '';

		return { getMessage, radioGroup: `${REACTION_MODE_RADIO_GROUP_PREFIX}-${uid}` };
	},
	computed:
	{
		options(): Array<{ value: string, title: string, testId: string }>
		{
			return [
				{
					value: REACTION_MODE_ACTIVITY_TYPES.FIELDS_CHANGED,
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_REACTION_MODE_FIELDS'),
					testId: 'reactionModeOptionFields',
				},
				{
					value: REACTION_MODE_ACTIVITY_TYPES.ANY_CHANGE,
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_REACTION_MODE_ANY'),
					testId: 'reactionModeOptionAny',
				},
			];
		},
	},
	methods:
	{
		isSelected(value: string): boolean
		{
			return this.modelValue === value;
		},
		handleSelect(value: string, isChecked: boolean): void
		{
			if (isChecked && value !== this.modelValue)
			{
				this.$emit('update:modelValue', value);
			}
		},
	},
	template: `
		<div
			class="editor-chart-reaction-mode-selector"
			:data-test-id="$testId('reactionModeSelector')"
		>
			<div class="editor-chart-reaction-mode-selector__title">
				{{ getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_REACTION_MODE_TITLE') }}
			</div>
			<label
				v-for="option in options"
				:key="option.value"
				class="editor-chart-reaction-mode-selector__option"
				:class="{ '--selected': isSelected(option.value) }"
				:data-test-id="$testId(option.testId)"
			>
				<RadioButton
					:group="radioGroup"
					:modelValue="isSelected(option.value)"
					@update:modelValue="handleSelect(option.value, $event)"
				/>
				<span class="editor-chart-reaction-mode-selector__option-title">
					{{ option.title }}
				</span>
			</label>
		</div>
	`,
};
