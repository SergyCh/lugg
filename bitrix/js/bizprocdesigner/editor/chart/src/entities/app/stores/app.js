import { defineStore } from 'ui.vue3.pinia';

type AppState = {
	isShowRightPanel: boolean;
	isShownPreviewPanel: boolean;
	isShownDebugBar: boolean;
	isRulesPanelShown: boolean;
	isDataInspectorPanelShown: boolean;
};

export const useAppStore = defineStore('bizprocdesigner-app-store', {
	state: (): AppState => ({
		isShownRightPanel: false,
		isShownPreviewPanel: false,
		isShownDebugBar: false,
		isRulesPanelShown: false,
		isDataInspectorPanelShown: false,
	}),
	actions:
	{
		showRightPanel(): void
		{
			this.isShownRightPanel = true;
		},
		hideRightPanel(): void
		{
			this.isRulesPanelShown = false;
			this.isDataInspectorPanelShown = false;
			this.isShownRightPanel = false;
			this.isShownPreviewPanel = false;
		},
		setShowPreviewPanel(isShow: boolean): void
		{
			this.isShownPreviewPanel = isShow;
		},
		showPreviewPanel(): void
		{
			this.isShownPreviewPanel = true;
		},
		showDebugBar(): void
		{
			this.isShownDebugBar = true;
		},
		hideDebugBar(): void
		{
			this.isShownDebugBar = false;
		},
		toggleDebugBar(): void
		{
			this.isShownDebugBar = !this.isShownDebugBar;
		},
		toggleSettingsRulesPanel(isShown: boolean): void
		{
			this.isRulesPanelShown = isShown;
		},
		toggleDataInspectorPanel(): void
		{
			this.isDataInspectorPanelShown = !this.isDataInspectorPanelShown;
		},
		setDebugEnabled(value): void
		{
			this.isShownDebugBar = value;
		},
	},
});
