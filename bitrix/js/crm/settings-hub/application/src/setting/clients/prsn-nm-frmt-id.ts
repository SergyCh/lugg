import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSelectSettingView } from '../../component/setting-view/select-setting-view';
import { useSettingState } from '../../context/settings-state';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'prsn_nm_frmt_id';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_WHY',
);
const note = '';
const optionKey = 'prsn_nm_frmt_id';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const options = [
	{
		value: '1',
		label: getMessage('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_1'),
	},
	{
		value: '6',
		label: getMessage('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_6'),
	},
	{
		value: '2',
		label: getMessage('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_2'),
	},
	{
		value: '3',
		label: getMessage('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_3'),
	},
	{
		value: '4',
		label: getMessage('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_4'),
	},
	{
		value: '5',
		label: getMessage('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_5'),
	},
];
const badge = null;

export const CrmSettingsHubPrsnNmFrmtIdSetting = defineComponent({
	name: 'CrmSettingsHubPrsnNmFrmtIdSetting',
	components: {
		CrmSettingsHubSelectSettingView,
	},
	setup(): Object
	{
		useSettingState(settingId);

		return { badge, description, metaText, options, title };
	},
	template: `
		<CrmSettingsHubSelectSettingView
			setting-id="prsn_nm_frmt_id"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubPrsnNmFrmtIdSetting,
	searchText: [
		title,
		why,
		optionKey,
		...options.map(({ label }) => label),
	],
};
