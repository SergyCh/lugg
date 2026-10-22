import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubToggleSettingView } from '../../component/setting-view/toggle-setting-view';
import { type SettingBadge } from '../../component/setting-meta/setting-meta';
import { useSettingState } from '../../context/settings-state';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'copilot_call_assessment';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_COPILOT_CALL_ASSESSMENT_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_COPILOT_CALL_ASSESSMENT_WHY',
);
const note = '';
const optionKey = 'crm_copilot_call_assessment_enabled';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_COPILOT_CALL_ASSESSMENT_BADGE',
	),
	design: 'outline-na',
};

export const CrmSettingsHubCopilotCallAssessmentSetting = defineComponent({
	name: 'CrmSettingsHubCopilotCallAssessmentSetting',
	components: {
		CrmSettingsHubToggleSettingView,
	},
	setup(): Object
	{
		useSettingState(settingId);

		return { badge, description, metaText, title };
	},
	template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_call_assessment"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubCopilotCallAssessmentSetting,
	searchText: [
		title,
		why,
		optionKey,
	],
};
