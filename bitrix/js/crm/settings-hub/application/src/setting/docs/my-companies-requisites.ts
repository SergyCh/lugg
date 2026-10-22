import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'my_companies_requisites';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_MY_COMPANIES_REQUISITES_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_MY_COMPANIES_REQUISITES_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_MY_COMPANIES_REQUISITES_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/configs/mycompany/');
const options = {};

export const CrmSettingsHubMyCompaniesRequisitesLink = defineComponent({
	name: 'CrmSettingsHubMyCompaniesRequisitesSetting',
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

export const CrmSettingsHubMyCompaniesRequisitesSetting = CrmSettingsHubMyCompaniesRequisitesLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubMyCompaniesRequisitesLink,
	searchText: [
		title,
		why,
		note,
	],
};
