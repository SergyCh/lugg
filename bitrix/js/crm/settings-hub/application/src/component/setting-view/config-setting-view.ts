import { defineComponent, onBeforeMount, type PropType } from 'ui.vue3';

import { CrmSettingsHubSettingField } from '../setting-field/setting-field';
import { CrmSettingsHubSettingMeta, type SettingBadge } from '../setting-meta/setting-meta';
import { CrmSettingsHubSettingRow } from '../setting-row/setting-row';
import { useSettingsStateContext } from '../../context/settings-state';
import { type ConfigTarget } from '../../lib/config-target';
import { type SettingId } from '../../model/types';

export const CrmSettingsHubConfigSettingView = defineComponent({
	name: 'CrmSettingsHubConfigSettingView',
	components: {
		CrmSettingsHubSettingField,
		CrmSettingsHubSettingMeta,
		CrmSettingsHubSettingRow,
	},
	props: {
		settingId: {
			type: String as PropType<SettingId>,
			required: true,
		},
		title: {
			type: String,
			required: true,
		},
		description: {
			type: String,
			default: '',
		},
		metaText: {
			type: String,
			default: '',
		},
		badge: {
			type: Object as PropType<SettingBadge | null>,
			default: null,
		},
		target: {
			type: Object as PropType<ConfigTarget | null>,
			default: null,
		},
	},
	emits: ['activate'],
	setup(props): Object
	{
		const settingsStateContext = useSettingsStateContext();
		onBeforeMount(() => {
			settingsStateContext.get(props.settingId);
		});

		return {};
	},
	template: `
		<CrmSettingsHubSettingRow :action="target" @activate="$emit('activate', $event)">
			<CrmSettingsHubSettingField
				:title="title"
				:description="description"
				:show-chevron="target !== null"
			>
				<template #meta>
					<CrmSettingsHubSettingMeta :text="metaText" :badge="badge"/>
				</template>
			</CrmSettingsHubSettingField>
		</CrmSettingsHubSettingRow>
	`,
});
