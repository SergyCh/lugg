import type { MenuItemOptions } from 'ui.vue3.components.menu';

import { MoveableBlock, Port, useBlockDiagram } from 'ui.block-diagram';

import { IconDivider, IconButton } from '../../../../shared/ui';
import {
	BlockContainer,
	BlockLayout,
	BlockHeader,
	BlockIcon,
	BlockComplexContent,
	BlockComplexPortPlaceholder,
	PortsLayout,
	BlockTopTitle,
} from '../../../../entities/blocks';
import {
	getBlockUserTitle,
	validationInputOutputRule,
	normalyzeInputOutputConnection,
	validationAuxRule,
	normalyzeAuxConnection,
	shouldAnimateBlock,
} from '../../../../entities/blocks';
import {
	DeleteBlockIconBtn,
	UpdatePublishedStatusLabel,
	ChangeActivationTopBtn,
} from '../../../../features/blocks';
import { BlockLayoutWidget } from '../block-layout/block-layout';

import { BlockMediator } from '../../lib';

import { PORT_TYPES } from '../../../../shared/constants';
import type { Block, BlockId } from '../../../../shared/types';

const MAX_AUX_COUNT = 5;
const DEFAULT_BLOCK_WIDTH = 260;
const SWITCH_NODE_ACTIVITY = 'SwitchNode';
const SWITCH_NODE_WIDTH = 180;
const SWITCH_NODE_MIN_RULES = 3;

import { useLoc } from '../../../../shared/composables';

type Props = {
	block: Block,
};

type Setup = {
	blockMediator: BlockMediator,
	getMessage: () => string,
	addConnection: (connection: Object) => void,
};

// @vue/component
export const BlockComplex = {
	name: 'block-complex',
	components: {
		MoveableBlock,
		BlockContainer,
		BlockLayout,
		BlockLayoutWidget,
		BlockHeader,
		BlockIcon,
		DeleteBlockIconBtn,
		IconDivider,
		IconButton,
		PortsLayout,
		BlockComplexContent,
		BlockComplexPortPlaceholder,
		UpdatePublishedStatusLabel,
		BlockTopTitle,
		Port,
		ChangeActivationTopBtn,
	},
	props: {
		/** @type Block */
		block: {
			type: Object,
			required: true,
		},
	},
	setup(props: Props): Setup
	{
		const { getMessage } = useLoc();
		const { addConnection } = useBlockDiagram();

		return {
			blockMediator: new BlockMediator(),
			// Stable prop references for the virtual input <Port> so it does not
			// re-render on every BlockComplex render (both live outside reactive
			// state: the rules array keeps its identity, the cache is per item.id).
			virtualInputValidationRules: [validationInputOutputRule],
			virtualInputPortCache: new Map(),
			validationInputOutputRule,
			normalyzeInputOutputConnection,
			validationAuxRule,
			normalyzeAuxConnection,
			getMessage,
			shouldAnimateBlock,
			addConnection,
		};
	},
	computed:
	{
		userTitle(): ?string
		{
			return getBlockUserTitle(this.block);
		},
		auxPortsCount(): number
		{
			return this.block.ports.filter((port) => port.type === PORT_TYPES.aux).length;
		},
		isSwitchNode(): boolean
		{
			return this.block.activity?.Type === SWITCH_NODE_ACTIVITY;
		},
		blockWidth(): number
		{
			if (this.isSwitchNode)
			{
				return SWITCH_NODE_WIDTH;
			}

			return this.block.dimensions?.width ?? DEFAULT_BLOCK_WIDTH;
		},
		minRuleItemsCount(): number | undefined
		{
			return this.isSwitchNode ? SWITCH_NODE_MIN_RULES : undefined;
		},
		contextMenuItems(): Array<MenuItemOptions>
		{
			return this.blockMediator.getCommonBlockMenuOptions(this.block);
		},
	},
	methods:
	{
		onAddPort({ title }: { title: string }): void
		{
			// Relation-placeholder drop keeps its prior behavior: create the port
			// only. Input-rule slots go through the engine virtual-port drop and
			// materialize + wire the connection in onMaterializeInputDrop().
			this.blockMediator.addComplexBlockPort(this.block, title);
		},
		onMaterializeInputDrop(item: { title: string }, connection: Object): void
		{
			const portId = this.blockMediator.addComplexBlockPort(this.block, item.title);
			if (!portId || !connection)
			{
				return;
			}

			this.addConnection({
				...this.normalyzeInputOutputConnection(connection),
				targetBlockId: this.block.id,
				targetPortId: portId,
			});
		},
		virtualInputPort(item: { id: string, title: string }): Object
		{
			return this.getVirtualInputEntry(item).port;
		},
		virtualInputDrop(item: { id: string, title: string }): (connection: Object) => void
		{
			return this.getVirtualInputEntry(item).onDrop;
		},
		getVirtualInputEntry(item: { id: string, title: string }): Object
		{
			const cached = this.virtualInputPortCache.get(item.id);
			if (cached && cached.title === item.title)
			{
				return cached;
			}

			// Only one input is droppable at a time; drop stale entries (the
			// placeholder gets a fresh id whenever input rules recompute).
			this.virtualInputPortCache.clear();
			const entry = {
				title: item.title,
				port: {
					id: item.id,
					title: item.title,
					type: PORT_TYPES.input,
					position: 'left',
				},
				onDrop: (connection: Object) => this.onMaterializeInputDrop(item, connection),
			};
			this.virtualInputPortCache.set(item.id, entry);

			return entry;
		},
		onAddAuxPort({ title }: { title: string }): void
		{
			if (this.auxPortsCount >= MAX_AUX_COUNT)
			{
				return;
			}

			this.blockMediator.addAuxPort(this.block, title);
		},
		onDeletedBlock(blockId: BlockId): void
		{
			this.blockMediator.hideCurrentBlockSettings(blockId);
			if (this.blockMediator.isCurrentComplexBlock(blockId))
			{
				this.blockMediator.resetComplexBlockSettings();
			}
		},
	},
	template: `
		<MoveableBlock :block="block">
			<template #default="{ isHighlighted, isDragged, isDisabled, isMakeNewConnection }">
				<BlockContainer
					:block="block"
					:width="blockWidth"
					:contextMenuItems="contextMenuItems"
					:highlighted="isHighlighted && !isDragged"
					:disabled="isDisabled"
					:hoverable="!isMakeNewConnection"
					@mouseup="blockMediator.handleMouseUp($event, block)"
					@mousedown="blockMediator.handleMouseDown($event)"
				>
					<template #default="{ isBlockActivated }">
						<BlockLayoutWidget
							:block="block"
							:moreMenuItems="contextMenuItems"
							:dragged="isDragged"
							:disabled="isDisabled"
							:hoverable="!isMakeNewConnection"
						>
							<template #top-menu-title>
								<BlockTopTitle
									:title="userTitle"
									:description="block.activity.Properties.EditorComment"
								/>
							</template>
							<template #top-menu>
								<DeleteBlockIconBtn
									:blockId="block.id"
									:disabled="isDisabled"
									@deletedBlock="onDeletedBlock($event)"
								/>
								<IconDivider/>
								<ChangeActivationTopBtn :block="block"/>
							</template>

							<template #header>
								<BlockHeader
									:block="block"
									:deactivated="!isBlockActivated"
								>
									<template #icon>
										<BlockIcon
											:iconName="block.node.icon"
											:iconColorIndex="block.node.colorIndex"
											:deactivated="!isBlockActivated"
											:blockId="block.id"
											:animate="shouldAnimateBlock(block)"
										/>
									</template>
								</BlockHeader>
							</template>

							<template #default>
								<BlockComplexContent
									:block="block"
									:ports="blockMediator.getComplexBlockPorts(block)"
									:title="blockMediator.getComplexBlockTitle(block)"
									:disabled="isDisabled"
									:deactivated="!isBlockActivated"
									:minRuleItemsCount="minRuleItemsCount"
								>
									<template #header="{ title }">
									</template>
									<template #portPlaceholder="{ item, isOutput, isNextDroppable, isInputDroppable, index, disabled }">
										<template v-if="isInputDroppable">
											<Port
												:block="block"
												:port="virtualInputPort(item)"
												:index="index"
												:disabled="disabled"
												:validationRules="virtualInputValidationRules"
												:position="'left'"
												:isVirtual="true"
												:onVirtualDrop="virtualInputDrop(item)"
											/>
											<span class="complex-block-port-placeholder-title">
												{{ item.title }}
											</span>
										</template>
										<BlockComplexPortPlaceholder
											v-else
											:title="item.title"
											:isOutput="isOutput"
											:isNextDroppable="isNextDroppable"
											@addPort="onAddPort($event)"
										/>
									</template>
									<template #port="{ item, disabled, position, index }">
										<Port
											:block="block"
											:port="item"
											:index="index"
											:disabled="disabled"
											:validationRules="[validationInputOutputRule]"
											:normalyzeConnectionFn="normalyzeInputOutputConnection"
											:position="position"
										/>
										<span class="block-complex__content_col-value-text">
											{{ item.title }}
										</span>
									</template>
									<template #auxSectionLabel>
										<div class="block-complex__aux-section-label">
											<span class="block-complex__aux-section-label-text">
												{{ getMessage('BIZPROCDESIGNER_EDITOR_COMPLEX_NODE_AUX_LAYOUT_TITLE') }}
											</span>
										</div>
									</template>
									<template #auxPort="{ item, index }">
										<Port
											:block="block"
											:port="item"
											:disabled="isDisabled"
											:styled="false"
											:validationRules="[validationAuxRule]"
											:normalyzeConnectionFn="normalyzeAuxConnection"
											:index="index"
											position="bottom"
										/>
									</template>
									<template #auxPortPlaceholder="{ item }">
										<BlockComplexPortPlaceholder
											:title="item.title"
											:isNextDroppable="true"
											@addPort="onAddAuxPort($event)"
										/>
									</template>
								</BlockComplexContent>
							</template>

							<template #status>
								<UpdatePublishedStatusLabel :block="block"/>
							</template>
						</BlockLayoutWidget>
					</template>
				</BlockContainer>
			</template>
		</MoveableBlock>
	`,
};
