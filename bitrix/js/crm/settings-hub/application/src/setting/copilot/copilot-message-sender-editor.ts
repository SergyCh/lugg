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

const settingId = 'copilot_message_sender_editor';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_COPILOT_MESSAGE_SENDER_EDITOR_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_COPILOT_MESSAGE_SENDER_EDITOR_WHY',
);
const note = '';
const optionKey = 'crm_copilot_message_sender_editor_enabled';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_COPILOT_MESSAGE_SENDER_EDITOR_BADGE',
	),
	design: 'outline-na',
};

export const CrmSettingsHubCopilotMessageSenderEditorSetting = defineComponent({
	name: 'CrmSettingsHubCopilotMessageSenderEditorSetting',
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
			setting-id="copilot_message_sender_editor"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubCopilotMessageSenderEditorSetting,
	searchText: [
		title,
		why,
		optionKey,
	],
};
