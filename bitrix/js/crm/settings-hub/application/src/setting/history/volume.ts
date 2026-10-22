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

const settingId = 'volume';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_VOLUME_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_VOLUME_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_VOLUME_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_VOLUME_BADGE',
	),
	design: 'outline-na',
};
const target: ConfigTarget = { type: 'unavailable' };

export const CrmSettingsHubVolumeSetting = defineComponent({
	name: 'CrmSettingsHubVolumeSetting',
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
			setting-id="volume"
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
	component: CrmSettingsHubVolumeSetting,
	searchText: [
		title,
		why,
		note,
	],
};
