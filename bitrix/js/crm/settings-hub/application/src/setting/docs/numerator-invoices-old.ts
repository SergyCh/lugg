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

const settingId = 'numerator_invoices_old';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_BADGE',
	),
	design: 'filled-warning',
};
const target: ConfigTarget = { type: 'unavailable' };

export const CrmSettingsHubNumeratorInvoicesOldSetting = defineComponent({
	name: 'CrmSettingsHubNumeratorInvoicesOldSetting',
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
			setting-id="numerator_invoices_old"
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
	component: CrmSettingsHubNumeratorInvoicesOldSetting,
	searchText: [
		title,
		why,
		note,
	],
};
