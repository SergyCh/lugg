import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { type SettingBadge } from '../../component/setting-meta/setting-meta';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'external_sale';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_BADGE',
	),
	design: 'filled-warning',
};
const url = buildPortalUrl('crm/configs/external_sale/');
const options = {};

export const CrmSettingsHubExternalSaleLink = defineComponent({
	name: 'CrmSettingsHubExternalSaleSetting',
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

export const CrmSettingsHubExternalSaleSetting = CrmSettingsHubExternalSaleLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubExternalSaleLink,
	searchText: [
		title,
		why,
		note,
	],
};
