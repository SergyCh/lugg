import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'stop_list';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_STOP_LIST_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_STOP_LIST_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_STOP_LIST_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/configs/exclusion/');
const options = {};

export const CrmSettingsHubStopListLink = defineComponent({
	name: 'CrmSettingsHubStopListSetting',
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

export const CrmSettingsHubStopListSetting = CrmSettingsHubStopListLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubStopListLink,
	searchText: [
		title,
		why,
		note,
	],
};
