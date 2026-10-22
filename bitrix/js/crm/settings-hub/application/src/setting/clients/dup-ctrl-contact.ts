import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubToggleSettingView } from '../../component/setting-view/toggle-setting-view';
import { useSettingState } from '../../context/settings-state';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'dup_ctrl_contact';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DUP_CTRL_CONTACT_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DUP_CTRL_CONTACT_WHY',
);
const note = '';
const optionKey = 'dup_ctrl';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;

export const CrmSettingsHubDupCtrlContactSetting = defineComponent({
	name: 'CrmSettingsHubDupCtrlContactSetting',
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
			setting-id="dup_ctrl_contact"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubDupCtrlContactSetting,
	searchText: [
		title,
		why,
		optionKey,
	],
};
