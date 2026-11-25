import { defineComponent, type Component, type PropType } from 'ui.vue3';

import { Feature, FeatureManager } from 'im.v2.lib.feature';
import { type ImModelMessage } from 'im.v2.model';

import { SourceListButton } from '../source-list-button/list-button';
import { AiAssistantSearch } from '../blocks/ai-assistant-search/ai-assistant-search';
import { CardBlock } from '../blocks/card/card';
import { FormBlock } from '../blocks/form/form';
import { GalleryBlock } from '../blocks/gallery/gallery';
import { LineDivider } from '../blocks/line-divider/line-divider';
import { ListBlock } from '../blocks/list/list';
import { MapBlock } from '../blocks/map/map';
import { SpaceDivider } from '../blocks/space-divider/space-divider';
import { TableBlock } from '../blocks/table/table';
import { TextBlock } from '../blocks/text/text';
import { TitleBlock } from '../blocks/title/title';

const UNKNOWN_BLOCK_TYPE = 'unknown';

// Static block-type -> component map, built once at module load. The `form` block is not
// listed here on purpose: it is gated behind a server feature flag and resolved separately
// in getComponentNameByType.
const BLOCK_COMPONENT_MAP: { [blockType: string]: Component } = {
	title: TitleBlock,
	text: TextBlock,
	unorderedList: ListBlock,
	orderedList: ListBlock,
	map: MapBlock,
	table: TableBlock,
	lineDivider: LineDivider,
	spaceDivider: SpaceDivider,
	aiAssistantSearch: AiAssistantSearch,
	card: CardBlock,
	gallery: GalleryBlock,
};

// @vue/component
export const BuilderContent = defineComponent({
	name: 'BuilderContent',
	components: { SourceListButton, CardBlock } as {
		SourceListButton: typeof SourceListButton,
		CardBlock: typeof CardBlock,
	},
	props: {
		item: {
			type: Object as PropType<ImModelMessage>,
			required: true,
		},
		dialogId: {
			type: String,
			required: true,
		},
	},
	computed: {
		message(): ImModelMessage
		{
			return this.item;
		},
		messageBlocks(): Array<{ type: string; text: string }>
		{
			return this.$store.getters['messages/builder/getBlocks'](this.message.id);
		},
		hasBlocks(): boolean
		{
			return this.messageBlocks.length > 0;
		},
		maxWidthStyles(): { maxWidth?: string }
		{
			const REDUCED_WIDTH = 460;

			const blocksWithConstraints = new Set(['gallery', 'map']);
			const needMaxWidth = this.messageBlocks.some((block) => blocksWithConstraints.has(block.type));

			return needMaxWidth ? { maxWidth: `${REDUCED_WIDTH}px` } : {};
		},
	},
	methods: {
		getComponentNameByType(type: string): Component | string
		{
			// Defensive client-side gate: render the form block only when the server feature flag is on.
			// When it is off, `form` falls through to the unknown-type fallback — same path as any
			// unknown/unsupported block, so the rest of the message still renders.
			if (type === 'form')
			{
				return FeatureManager.isFeatureAvailable(Feature.isMessageFormBlockAvailable)
					? FormBlock
					: UNKNOWN_BLOCK_TYPE;
			}

			return BLOCK_COMPONENT_MAP[type] || UNKNOWN_BLOCK_TYPE;
		},
	},
	template: `
		<div v-if="hasBlocks" :style="maxWidthStyles">
			<component
				v-for="(block, index) in messageBlocks"
				:is="getComponentNameByType(block.type)"
				:key="index"
				:message="message"
				:block="block"
				:dialogId="dialogId"
			/>
			<SourceListButton :messageBlocks="messageBlocks" :messageId="message.id" />
		</div>
	`,
});
