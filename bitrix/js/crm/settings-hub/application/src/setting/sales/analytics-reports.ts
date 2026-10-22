import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubConfigSettingView } from '../../component/setting-view/config-setting-view';
import { useSettingState } from '../../context/settings-state';
import { type ConfigTarget } from '../../lib/config-target';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'analytics_reports';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ANALYTICS_REPORTS_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ANALYTICS_REPORTS_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_ANALYTICS_REPORTS_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const target: ConfigTarget = { type: 'unavailable' };

export const CrmSettingsHubAnalyticsReportsSetting = defineComponent({
	name: 'CrmSettingsHubAnalyticsReportsSetting',
	components: {
		CrmSettingsHubConfigSettingView,
	},
	emits: ['activate'],
	setup(): Object
	{
		useSettingState(settingId);

		return { badge, description, metaText, target, title };
	},
	template: `
		<CrmSettingsHubConfigSettingView
			setting-id="analytics_reports"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`,
});

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubAnalyticsReportsSetting,
	searchText: [
		title,
		why,
		note,
	],
};
