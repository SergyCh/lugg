import { Event, Type, type JsonObject } from 'main.core';
import { type EventEmitter } from 'main.core.events';
import { type BitrixVueComponentProps } from 'ui.vue3';
import { PopupManager } from 'main.popup';

import { EventType, PopupType, SpecialMentionDialogId, TextareaTarget } from 'im.v2.const';
import { ScrollWithGradient } from 'im.v2.component.elements.scroll-with-gradient';
import { Utils } from 'im.v2.lib.utils';
import { Core } from 'im.v2.application.core';

import { MentionInsertManager } from './classes/insert-manager';
import { getMarginTop, getNewScrollPosition } from '../helpers/helpers';
import { AllParticipantsItem } from './mention-item/components/all-participants-item';
import { CopilotItem } from './mention-item/components/copilot-item';
import { DefaultItem } from './mention-item/components/default-item';

import '../css/mention-item.css';

const GRADIENT_HEIGHT = 13;

// @vue/component
export const MentionItemsContainer = {
	name: 'MentionItemsContainer',
	components: { AllParticipantsItem, CopilotItem, DefaultItem, ScrollWithGradient },
	provide(): JsonObject
	{
		return {
			mentionInsertTarget: this.target,
		};
	},
	props: {
		dialogId: {
			type: String,
			required: true,
		},
		items: {
			type: Array,
			required: true,
		},
		participantsIds: {
			type: Set,
			default: () => new Set(),
		},
		query: {
			type: String,
			default: '',
		},
		target: {
			type: String,
			default: TextareaTarget.main,
		},
		resolveItemComponent: {
			type: Function,
			default: null,
		},
		onItemSelect: {
			type: Function,
			default: null,
		},
		selectEventType: {
			type: String,
			default: EventType.mention.selectItem,
		},
	},
	emits: ['close'],
	data(): JsonObject
	{
		return {
			// the highlight holds a person, not a row number: the result is rebuilt while the pointer
			// stands still, and a kept number would point at somebody else
			selectedItemId: null,
		};
	},
	computed: {
		GRADIENT_HEIGHT: () => GRADIENT_HEIGHT,
		// a person gone from the result leaves no row to highlight, so the first one takes the highlight
		selectedIndex(): number
		{
			const index = this.items.findIndex((item) => item.id === this.selectedItemId);

			return index === -1 ? 0 : index;
		},
		preparedQuery(): string
		{
			return this.query.trim().toLowerCase();
		},
		copilotBotDialogId(): ?string
		{
			return this.$store.getters['users/bots/getCopilotBotDialogId'];
		},
	},
	watch: {
		preparedQuery()
		{
			this.selectedItemId = null;
		},
	},
	created() {
		Event.bind(window, 'keydown', this.onKeyDown);
		this.getEmitter().subscribe(this.selectEventType, this.onInsertMentionText);
	},
	beforeUnmount()
	{
		Event.unbind(window, 'keydown', this.onKeyDown);
		this.getEmitter().unsubscribe(this.selectEventType, this.onInsertMentionText);
	},
	methods: {
		isParticipant(id: string): boolean
		{
			const currentUserId = Core.getUserId().toString();
			if (currentUserId === id)
			{
				return true;
			}

			return this.participantsIds.has(id);
		},
		getComponentToShow(id: string): BitrixVueComponentProps
		{
			if (this.resolveItemComponent)
			{
				return this.resolveItemComponent(id);
			}

			const components = {
				[SpecialMentionDialogId.allParticipants]: AllParticipantsItem,
				[this.copilotBotDialogId]: CopilotItem,
				default: DefaultItem,
			};

			return components[id] ?? components.default;
		},
		onScroll()
		{
			PopupManager.getPopupById(PopupType.mentionAddToChatDropdown)?.close();
		},
		onKeyDown(event: KeyboardEvent)
		{
			if (this.items.length === 0)
			{
				return;
			}

			const isStepDown = Utils.key.isCombination(event, 'ArrowDown');
			const isStepUp = Utils.key.isCombination(event, 'ArrowUp');
			// a key that moves nothing in the list leaves the highlight alone: pinning it to a person on
			// every keydown would stop it from following the first row, and the lookup of the row below
			// would force a layout on every character typed
			if (!isStepDown && !isStepUp)
			{
				return;
			}

			const lastIndex = this.items.length - 1;
			let nextIndex = this.selectedIndex;

			if (isStepDown)
			{
				nextIndex = nextIndex === lastIndex ? 0 : nextIndex + 1;
			}

			if (isStepUp)
			{
				nextIndex = nextIndex === 0 ? lastIndex : nextIndex - 1;
			}

			this.selectedItemId = this.items[nextIndex].id;

			this.scrollToSelectedItem();
		},
		// the row is looked up after the highlight is settled: a person gone from the result has no row
		scrollToSelectedItem()
		{
			const element = this.getDomElementByIndex(this.selectedIndex);
			if (!element)
			{
				return;
			}

			const scrollContainer = this.$refs['scroll-gradient'].getContainer();
			const marginTop = getMarginTop(this.$refs['popup-items']);

			scrollContainer.scrollTop = getNewScrollPosition(element, scrollContainer, marginTop);
		},
		getDomElementByIndex(index: number): ?HTMLElement
		{
			return this.$refs['popup-items'].querySelector(`[data-index="${index}"]`);
		},
		onItemHover(id: string)
		{
			this.selectedItemId = id;
		},
		onInsertMentionText()
		{
			if (!Type.isArrayFilled(this.items))
			{
				return;
			}

			this.insertMentionText(this.items[this.selectedIndex].id);
		},
		onItemClick(id: string)
		{
			this.insertMentionText(id);
			this.$emit('close');
		},
		insertMentionText(id: string)
		{
			if (this.onItemSelect)
			{
				const selectedItem = this.items.find((item) => item.id === id);
				if (selectedItem)
				{
					this.onItemSelect(selectedItem);
				}

				return;
			}

			const insertManager = new MentionInsertManager({ emitter: this.getEmitter() });
			insertManager.insert({
				id,
				dialogId: this.dialogId,
				query: this.query,
				target: this.target,
				isParticipant: this.isParticipant(id),
			});
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
	},
	template: `
		<ScrollWithGradient
			v-if="items.length > 0"
			ref="scroll-gradient"
			:gradientSize="GRADIENT_HEIGHT"
			@scroll="onScroll"
		>
			<div class="bx-im-mention-popup-content__items" ref="popup-items">
				<component
					v-for="(item, index) in items"
					:data-index="index"
					:is="getComponentToShow(item.id)"
					:isParticipant="isParticipant(item.id)"
					:item="item"
					:query="query"
					:dialogId="dialogId"
					:selected="index === selectedIndex"
					data-testid="im-mention-item"
					@click="onItemClick(item.id)"
					@close="$emit('close')"
					@mouseover="onItemHover(item.id)"
				/>
			</div>
		</ScrollWithGradient>
	`,
};
