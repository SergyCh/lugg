import { defineStore } from 'ui.vue3.pinia';

type SettingsState = {
	isLoading: boolean;
	block: Block;
	ruleForm: HTMLElement;
	isRuleSaving: boolean;
};

export const useCommonNodeSettingsStore = defineStore('bizprocdesigner-common-node-settings-store', {
	state: (): SettingsState => ({
		isLoading: false,
		block: null,
		ruleForm: null,
		isRuleSaving: false,
	}),
	getters:
	{
		isVisible: (state) => {
			return state.block !== null;
		},
	},
	actions:
	{
		isCurrentBlock(blockId): boolean
		{
			return this.block?.id === blockId;
		},
		showSettings(block): void
		{
			this.block = block;
		},
		hideSettings(): void
		{
			this.block = null;
			this.ruleForm = null;
			this.isRuleSaving = false;
		},
		setRuleForm(form: HTMLElement): void
		{
			this.ruleForm = form;
		},
		setRuleSaving(isSaving: boolean): void
		{
			this.isRuleSaving = isSaving;
		},
	},
});
