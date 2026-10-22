import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'deal_automation';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DEAL_AUTOMATION_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DEAL_AUTOMATION_WHY',
);
const note = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DEAL_AUTOMATION_NOTE',
);
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/deal/automation/0/');
const options = {};

export const CrmSettingsHubDealAutomationLink = defineComponent({
	name: 'CrmSettingsHubDealAutomationSetting',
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

export const CrmSettingsHubDealAutomationSetting = CrmSettingsHubDealAutomationLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubDealAutomationLink,
	searchText: [
		title,
		why,
		note,
	],
};
