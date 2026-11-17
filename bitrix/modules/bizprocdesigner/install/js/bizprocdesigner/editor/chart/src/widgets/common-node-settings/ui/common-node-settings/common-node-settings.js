import { mapState, mapActions } from 'ui.vue3.pinia';
import {
	CommonNodeSettingsForm,
	CommonNodeSettingsPreview,
	useCommonNodeSettingsStore,
} from '../../../../entities/common-node-settings';
import {
	diagramStore as useDiagramStore,
	BlockIcon,
} from '../../../../entities/blocks';
import { useAppStore } from '../../../../entities/app';

const ACTIVITY_NAME = 'SetupTemplateActivity';

// @vue/components
export const CommonNodeSettings = {
	name: 'CommonNodeSettings',
	components: {
		CommonNodeSettingsForm,
		CommonNodeSettingsPreview,
		BlockIcon,
	},
	computed: {
		...mapState(useCommonNodeSettingsStore, [
			'isVisible',
			'block',
			'ruleForm',
			'isRuleSaving',
		]),
		...mapState(useDiagramStore, [
			'documentType',
		]),
		...mapState(useAppStore, [
			'isShownRightPanel',
			'isRulesPanelShown',
		]),
		isSetupTemplateActivity(): boolean
		{
			return this.block.activity.Type === ACTIVITY_NAME;
		},
	},
	methods: {
		...mapActions(useAppStore, ['hideRightPanel', 'setShowPreviewPanel', 'toggleSettingsRulesPanel']),
		...mapActions(useCommonNodeSettingsStore, [
			'hideSettings',
			'setRuleForm',
			'setRuleSaving',
		]),
		onCloseSettings(): void
		{
			this.hideSettings();
			this.hideRightPanel();
		},
		onShowRules(): void
		{
			this.toggleSettingsRulesPanel(true);
		},
		onSaveRule(isFormSubmitted: boolean): void
		{
			if (isFormSubmitted)
			{
				this.toggleSettingsRulesPanel(false);
				this.setRuleForm(null);
			}

			this.setRuleSaving(false);
		},
		onRender(form: HTMLElement): void
		{
			this.setRuleForm(form);
		},
	},
	template: `
		<CommonNodeSettingsForm
			v-if="isVisible"
			:block="block"
			:documentType="documentType"
			:panelAlreadyOpened="isShownRightPanel"
			:ruleForm="ruleForm"
			:isRulesPanelShown="isRulesPanelShown"
			:isRuleSaving="isRuleSaving"
			:isSetupTemplateActivity="isSetupTemplateActivity"
			@close="onCloseSettings"
			@showPreview="setShowPreviewPanel"
			@render="onRender"
			@submit="onSaveRule"
		>
			<template #header-icon>
				<BlockIcon
					:iconName="block?.node?.icon"
					:iconColorIndex="block?.node?.colorIndex"
				/>
			</template>

			<template
				v-if="!isSetupTemplateActivity"
				#data-inspector-toggle
			>
				<slot name="data-inspector-toggle" />
			</template>

			<template #common-node-settings-preview="{ title }">
				<CommonNodeSettingsPreview
					:title="title"
					@showRules="onShowRules"
				/>
			</template>
		</CommonNodeSettingsForm>
	`,
};
