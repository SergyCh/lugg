import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'currencies';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_CURRENCIES_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_CURRENCIES_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_CURRENCIES_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/configs/currency/');
const options = { cacheable: false };

export const CrmSettingsHubCurrenciesLink = defineComponent({
	name: 'CrmSettingsHubCurrenciesSetting',
	components: {
		CrmSettingsHubSidePanelLink,
	},
	setup(): Object
	{
		return { badge, description, metaText, options, settingId, title, url };
	},
	template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`,
});

export const CrmSettingsHubCurrenciesSetting = CrmSettingsHubCurrenciesLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubCurrenciesLink,
	searchText: [
		title,
		why,
		note,
	],
};
