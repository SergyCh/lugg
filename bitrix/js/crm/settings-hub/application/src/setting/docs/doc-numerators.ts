import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';

import { CrmSettingsHubSidePanelLink } from '../../component/side-panel-link/side-panel-link';
import { buildPortalUrl } from '../../lib/portal-url';
import { type SettingRegistration } from '../../model/types';

function getMessage(key: string): string
{
	return Loc.getMessage(key) ?? '';
}

const settingId = 'doc_numerators';
const title = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DOC_NUMERATORS_TITLE',
);
const why = getMessage(
	'CRM_SETTINGS_HUB_SETTING_DOC_NUMERATORS_WHY',
);
const note = '';
const optionKey = '';
const description = why || note || optionKey;
const metaText = [
	why !== '' && note !== '' ? note : '',
	optionKey === description ? '' : optionKey,
].filter((text) => text !== '').join(' - ');
const badge = null;
const url = buildPortalUrl('crm/configs/document_numerators/');
const options = {};

export const CrmSettingsHubDocNumeratorsLink = defineComponent({
	name: 'CrmSettingsHubDocNumeratorsSetting',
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

export const CrmSettingsHubDocNumeratorsSetting = CrmSettingsHubDocNumeratorsLink;

export const registration: SettingRegistration = {
	id: settingId,
	component: CrmSettingsHubDocNumeratorsLink,
	searchText: [
		title,
		why,
	],
};
