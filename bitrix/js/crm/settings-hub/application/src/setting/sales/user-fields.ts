import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'user_fields';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_USER_FIELDS_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_USER_FIELDS_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_USER_FIELDS_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/configs/fields/');
const options = {};

export const CrmSettingsHubUserFieldsLink = defineComponent({
	name: 'CrmSettingsHubUserFieldsSetting',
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

export const CrmSettingsHubUserFieldsSetting = CrmSettingsHubUserFieldsLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubUserFieldsLink,
	searchText: [
		title,
		why,
		note,
	],
};
