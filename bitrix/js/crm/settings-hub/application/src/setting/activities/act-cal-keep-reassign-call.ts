import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubToggleSettingView } from '../../component/setting-view/toggle-setting-view';
import { useSettingState } from '../../context/settings-state';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'act_cal_keep_reassign_call';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ACT_CAL_KEEP_REASSIGN_CALL_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ACT_CAL_KEEP_REASSIGN_CALL_WHY',
);
const note = '';
const optionKey = 'act_cal_keep_reassign_call';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;

export const CrmSettingsHubActCalKeepReassignCallSetting = defineComponent({
	name: 'CrmSettingsHubActCalKeepReassignCallSetting',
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
			setting-id="act_cal_keep_reassign_call"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubActCalKeepReassignCallSetting,
	searchText: [
		title,
		why,
		optionKey,
	],
};
