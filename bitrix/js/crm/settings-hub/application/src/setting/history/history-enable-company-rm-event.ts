import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubToggleSettingView } from '../../component/setting-view/toggle-setting-view';
import { useSettingState } from '../../context/settings-state';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'history_enable_company_rm_event';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_COMPANY_RM_EVENT_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_COMPANY_RM_EVENT_WHY',
);
const note = '';
const optionKey = 'history_enable_company_rm_event';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;

export const CrmSettingsHubHistoryEnableCompanyRmEventSetting = defineComponent({
	name: 'CrmSettingsHubHistoryEnableCompanyRmEventSetting',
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
			setting-id="history_enable_company_rm_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubHistoryEnableCompanyRmEventSetting,
	searchText: [
		title,
		why,
		optionKey,
	],
};
