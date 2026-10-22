import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubConfigSettingView } from '../../component/setting-view/config-setting-view';
import { type SettingBadge } from '../../component/setting-meta/setting-meta';
import { useSettingState } from '../../context/settings-state';
import { type ConfigTarget } from '../../lib/config-target';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'sms_limits';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_BADGE',
	),
	design: 'outline-na',
};
const target: ConfigTarget = { type: 'unavailable' };

export const CrmSettingsHubSmsLimitsSetting = defineComponent({
	name: 'CrmSettingsHubSmsLimitsSetting',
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
			setting-id="sms_limits"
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
	component: CrmSettingsHubSmsLimitsSetting,
	searchText: [
		title,
		why,
		note,
	],
};
