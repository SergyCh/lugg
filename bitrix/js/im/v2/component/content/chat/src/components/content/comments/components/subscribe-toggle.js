import { Switcher } from 'ui.vue3.components.switcher';

import { Toggle, ToggleSize } from 'im.v2.component.elements.toggle';
import { Feature, FeatureManager } from 'im.v2.lib.feature';
import { CommentsService } from 'im.v2.provider.service.comments';

import '../css/follow-toggle.css';

import type { JsonObject } from 'main.core';
import type { ImModelChat } from 'im.v2.model';

// @vue/component
export const SubscribeToggle = {
	name: 'SubscribeToggle',
	components: { Toggle, Switcher },
	props:
	{
		dialogId: {
			type: String,
			required: true,
		},
	},
	data(): JsonObject
	{
		return {};
	},
	computed:
	{
		ToggleSize: () => ToggleSize,
		isAirDesignEnabled(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isAirDesignEnabled);
		},
		dialog(): ImModelChat
		{
			return this.$store.getters['chats/get'](this.dialogId, true);
		},
		postMessageId(): ?number
		{
			return this.$store.getters['messages/comments/getMessageIdByChatId'](this.dialog.chatId);
		},
		isSubscribed(): boolean
		{
			return this.$store.getters['messages/comments/isUserSubscribed'](this.postMessageId);
		},
	},
	methods:
	{
		onToggleClick(): void
		{
			if (this.isSubscribed)
			{
				CommentsService.unsubscribe(this.postMessageId);

				return;
			}

			CommentsService.subscribe(this.postMessageId);
		},
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
	},
	template: `
		<div @click="onToggleClick" class="bx-im-comments-header-follow__container" :class="{'--air': isAirDesignEnabled}" data-testid="im-comments-header-follow-toggle">
			<div class="bx-im-comments-header-follow__text">{{ loc('IM_CONTENT_COMMENTS_FOLLOW_TOGGLE_TEXT') }}</div>
			<Switcher
				v-if="isAirDesignEnabled"
				:is-checked="isSubscribed"
				:options="{ size: 'small', useAirDesign: true }"
				class="bx-im-comments-header-follow__switcher"
			/>
			<Toggle v-else :size="ToggleSize.M" :isEnabled="isSubscribed" />
		</div>
	`,
};
