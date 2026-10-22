import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'payment_systems';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PAYMENT_SYSTEMS_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_PAYMENT_SYSTEMS_WHY',
);
const note = '';
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/configs/ps/');
const options = {};

export const CrmSettingsHubPaymentSystemsLink = defineComponent({
	name: 'CrmSettingsHubPaymentSystemsSetting',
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

export const CrmSettingsHubPaymentSystemsSetting = CrmSettingsHubPaymentSystemsLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubPaymentSystemsLink,
	searchText: [
		title,
		why,
	],
};
