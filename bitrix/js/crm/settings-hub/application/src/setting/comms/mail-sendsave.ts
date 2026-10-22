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

const settingId = 'mail_sendsave';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge: SettingBadge = {
	text: getMessage(
		'CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_BADGE',
	),
	design: 'outline-na',
};
const url = buildPortalUrl('crm/configs/sendsave/');
const options = {};

export const CrmSettingsHubMailSendsaveLink = defineComponent({
	name: 'CrmSettingsHubMailSendsaveSetting',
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

export const CrmSettingsHubMailSendsaveSetting = CrmSettingsHubMailSendsaveLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubMailSendsaveLink,
	searchText: [
		title,
		why,
		note,
	],
};
