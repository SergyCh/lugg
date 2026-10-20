import { type JsonObject } from 'main.core';
import { type EventEmitter } from 'main.core.events';

import { ChatSearchInput, ForwardSearch, type ForwardSectionId } from 'im.v2.component.search';
import { EventType, RecentType, SoundType } from 'im.v2.const';
import { Analytics } from 'im.v2.lib.analytics';
import { Notifier } from 'im.v2.lib.notifier';
import { SoundNotificationManager } from 'im.v2.lib.sound-notification';
import { SendingService } from 'im.v2.provider.service.sending';

import { ForwardNavigation } from './components/navigation/navigation';
import { ForwardSectionConfig, type ForwardSectionItem } from './const/section-config';
import { isCurrentUserGuest } from './helpers/current-user';
import { openForwardChat } from './helpers/open-forward-chat';

import './forward-content.css';

// @vue/component
export const ForwardContent = {
	name: 'ForwardContent',
	components: { ForwardNavigation, ForwardSearch, ChatSearchInput },
	props:
	{
		messagesIds: {
			type: Array,
			required: true,
		},
		dialogId: {
			type: String,
			required: true,
		},
		directForward: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['close'],
	data(): JsonObject
	{
		return {
			searchQuery: '',
			isLoading: false,
			currentSection: null,
		};
	},
	computed:
	{
		navigationSections(): ForwardSectionItem[]
		{
			if (isCurrentUserGuest())
			{
				return [];
			}

			return Object.values(ForwardSectionConfig).filter((section) => section.isAvailable());
		},
	},
	created()
	{
		this.currentSection = this.navigationSections[0]?.type ?? RecentType.default;
	},
	beforeUnmount()
	{
		Analytics.getInstance().messageForward.onClosePopup();
	},
	methods:
	{
		onSelectSection(section: ForwardSectionId)
		{
			this.currentSection = section;
		},
		onLoading(value: boolean)
		{
			this.isLoading = value;
		},
		onUpdateSearch(query: string)
		{
			Analytics.getInstance().messageForward.onStartSearch({
				dialogId: this.dialogId,
				section: this.currentSection,
			});
			this.searchQuery = query.trim().toLowerCase();
		},
		isSelfChat(dialogId: string): boolean
		{
			return this.$store.getters['chats/isSelfChat'](dialogId);
		},
		async forwardDirectly(forwardDialogId: string)
		{
			await SendingService.getInstance().forwardMessages({
				forwardIds: this.messagesIds,
				dialogId: forwardDialogId,
			});

			Notifier.message.onForwardComplete(this.messagesIds, () => {
				void openForwardChat(forwardDialogId);
			});
			SoundNotificationManager.getInstance().playOnce(SoundType.send);
		},
		async onSelectItem(event: {dialogId: string, nativeEvent: KeyboardEvent})
		{
			const { dialogId: forwardDialogId } = event;

			this.getEmitter().emit(EventType.dialog.closeBulkActionsMode, {
				dialogId: this.dialogId,
			});

			const isSelfChatForward = this.isSelfChat(forwardDialogId);
			const isSelfChatOpen = this.isSelfChat(this.dialogId);
			if (this.directForward || (isSelfChatForward && !isSelfChatOpen))
			{
				void this.forwardDirectly(forwardDialogId);
			}
			else
			{
				await openForwardChat(forwardDialogId);
				this.getEmitter().emit(EventType.textarea.insertForward, {
					messagesIds: this.messagesIds,
					dialogId: forwardDialogId,
				});
			}

			this.$emit('close');
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
	},
	template: `
		<div class="bx-im-entity-selector-forward__container">
			<div class="bx-im-entity-selector-forward__input">
				<ChatSearchInput
					:searchMode="true"
					:isLoading="isLoading"
					:withIcon="false"
					:delayForFocusOnStart="1"
					@updateSearch="onUpdateSearch"
				/>
			</div>
			<ForwardNavigation
				v-if="navigationSections.length > 0"
				:sections="navigationSections"
				:currentSection="currentSection"
				@selectSection="onSelectSection"
			/>
			<div class="bx-im-entity-selector-forward__search-result-container">
				<ForwardSearch
					:query="searchQuery"
					:dialogId="dialogId"
					:recentSection="currentSection"
					@clickItem="onSelectItem"
					@loading="onLoading"
				/>
			</div>
		</div>
	`,
};
