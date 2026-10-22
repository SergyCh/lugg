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

const settingId = 'act_cal_show_compl_call';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_CALL_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_CALL_WHY',
);
const note = '';
const optionKey = 'act_cal_show_compl_call';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_CALL_BADGE',
	),
	design: 'outline-na',
};

export const CrmSettingsHubActCalShowComplCallSetting = defineComponent({
	name: 'CrmSettingsHubActCalShowComplCallSetting',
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
			setting-id="act_cal_show_compl_call"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubActCalShowComplCallSetting,
	searchText: [
		title,
		why,
		optionKey,
	],
};
