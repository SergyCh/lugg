import { Loc } from 'main.core';
import { AirButtonStyle, Button as ToggleButton } from 'ui.vue3.components.button';
import { Outline } from 'ui.icon-set.api.core';
import { mapActions, mapState } from 'ui.vue3.pinia';

import { useNodeDataInspectorStore } from '../../../../shared/stores/node-data-inspector-store';
import { useAppStore } from '../../../../entities/app';

// @vue/component
export const ToggleInspectorControl = {
	name: 'ToggleInspectorControl',
	components: {
		ToggleButton,
	},
	computed: {
		...mapState(useAppStore, ['isDataInspectorPanelShown']),
		buttonStyle(): string
		{
			return AirButtonStyle.OUTLINE_ACCENT_2;
		},
		buttonText(): string
		{
			return this.isDataInspectorPanelShown
				? Loc.getMessage('BIZPROCDESIGNER_EDITOR_NODE_DATA_INSPECTOR_TOGGLE_BUTTON_HIDE')
				: Loc.getMessage('BIZPROCDESIGNER_EDITOR_NODE_DATA_INSPECTOR_TOGGLE_BUTTON_SHOW')
			;
		},
		buttonIcon(): string
		{
			return this.isDataInspectorPanelShown
				? Outline.CROSSED_EYE
				: Outline.OBSERVER
			;
		},
	},
	methods: {
		...mapActions(useAppStore, ['toggleDataInspectorPanel']),
		...mapActions(useNodeDataInspectorStore, ['resetGridView']),
		toggleInspector(): void
		{
			this.toggleDataInspectorPanel();
			this.resetGridView();
		},
	},
	template: `
		<ToggleButton
			:style="buttonStyle"
			:text="buttonText"
			:leftIcon="buttonIcon"
			wide
			@click="toggleInspector"
		/>
	`,
};
