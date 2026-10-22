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

const settingId = 'payment_marketplace';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PAYMENT_MARKETPLACE_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PAYMENT_MARKETPLACE_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PAYMENT_MARKETPLACE_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const target: ConfigTarget = { type: 'unavailable' };

export const CrmSettingsHubPaymentMarketplaceSetting = defineComponent({
	name: 'CrmSettingsHubPaymentMarketplaceSetting',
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
			setting-id="payment_marketplace"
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
	component: CrmSettingsHubPaymentMarketplaceSetting,
	searchText: [
		title,
		why,
		note,
	],
};
