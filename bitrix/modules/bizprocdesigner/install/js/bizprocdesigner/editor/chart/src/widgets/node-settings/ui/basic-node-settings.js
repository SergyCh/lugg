import { useHistory } from 'ui.block-diagram';
import { mapState, mapWritableState, mapActions } from 'ui.vue3.pinia';
import { Outline } from 'ui.icon-set.api.vue';

import { FeatureCode } from 'bizprocdesigner.feature';

import { diagramStore as useDiagramStore } from '../../../entities/blocks';
import { useNodeSettingsStore, NodeSettingsPreview, getPortsSignature } from '../../../entities/node-settings';
import { EditNodeSettingsForm, AddSettingsItem, RelationsBlock, DataViewsSection } from '../../../features/node-settings';

import { useFeature } from '../../../shared/composables';
import { type Port } from '../../../shared/types';
import { NODE_SETTINGS_TABS, isDataViewsAllowedBlockType } from '../../../shared/constants';

// @vue/component
export const BasicNodeSettings = {
	name: 'BasicNodeSettings',
	components: {
		EditNodeSettingsForm,
		NodeSettingsPreview,
		AddSettingsItem,
		RelationsBlock,
		DataViewsSection,
	},
	setup(): { ruleIcon: string; makeSnapshot: () => void }
	{
		const { makeSnapshot } = useHistory();

		return {
			// '+ Add expert settings' link per mockup 935:82878 (node 935:82383)
			ruleIcon: Outline.PLUS_M,
			makeSnapshot,
		};
	},
	computed:
	{
		...mapState(useDiagramStore, ['connections']),
		...mapState(useNodeSettingsStore, ['block', 'nodeSettings', 'ports']),
		...mapWritableState(useNodeSettingsStore, ['selectedTabId']),
		isDataViewsSectionShown(): boolean
		{
			const { isFeatureAvailable } = useFeature();

			return isDataViewsAllowedBlockType(this.block?.type)
				&& isFeatureAvailable(FeatureCode.dataTables);
		},
	},
	methods:
	{
		...mapActions(useNodeSettingsStore, [
			'setCurrentRule',
			'deleteRuleSettings',
			'deletePort',
		]),
		...mapActions(useDiagramStore, [
			'publicDraft',
			'getBlockAncestorsByInputPortId',
			'deleteConnectionByBlockIdAndPortId',
		]),
		onShowConstructions(port: Port): void
		{
			this.selectedTabId = NODE_SETTINGS_TABS.rules;
			this.setCurrentRule(port);
		},
		async deleteRule(ruleId: string): Promise<void>
		{
			const prevConnectionsCount = this.connections.length;
			const prevPortsSignature = getPortsSignature(this.ports);
			this.deletePort(ruleId);
			const { outputPortsToDelete } = this.deleteRuleSettings(ruleId);
			outputPortsToDelete.forEach((portId) => {
				this.deletePort(portId);
				this.deleteConnectionByBlockIdAndPortId(this.block.id, portId);
			});
			this.deleteConnectionByBlockIdAndPortId(this.block.id, ruleId);
			const isConnectionRemoved = this.connections.length < prevConnectionsCount;
			if (isConnectionRemoved)
			{
				await this.publicDraft();
			}
			const isCanvasChanged = getPortsSignature(this.ports) !== prevPortsSignature
				|| isConnectionRemoved;
			if (isCanvasChanged)
			{
				this.makeSnapshot();
			}
		},
	},
	template: `
		<EditNodeSettingsForm>
			<template #preview="{ port }">
				<NodeSettingsPreview
					:port="port"
					:nodeSettings="nodeSettings"
					:connectedBlocks="getBlockAncestorsByInputPortId(block, port)"
					@showConstructions="onShowConstructions(port)"
					@deletePreview="deleteRule(port.id)"
				>
					{{ port.title }}
				</NodeSettingsPreview>
			</template>

			<template #storages>
				<DataViewsSection v-if="isDataViewsSectionShown" :block="block"/>
			</template>

			<template #addSettingsItem="{ text, itemType }">
				<AddSettingsItem
					:itemType="itemType"
					:iconName="ruleIcon"
				>
					{{ text }}
				</AddSettingsItem>
			</template>
			<RelationsBlock />
		</EditNodeSettingsForm>
	`,
};
