import { BIcon, Outline } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';

import { EventType, ActionByRole } from 'im.v2.const';
import { AvatarSize, ChatAvatar } from 'im.v2.component.elements.avatar';
import { Feature, FeatureManager } from 'im.v2.lib.feature';
import { PermissionManager } from 'im.v2.lib.permission';
import { ChatHeader } from 'im.v2.component.content.elements';

import { SubscribeToggle } from './subscribe-toggle';

import '../css/header.css';

import type { EventEmitter } from 'main.core.events';
import type { ImModelChat } from 'im.v2.model';

// @vue/component
export const CommentsHeader = {
	name: 'CommentsHeader',
	components: { ChatHeader, ChatAvatar, SubscribeToggle, BIcon },
	props:
	{
		dialogId: {
			type: String,
			default: '',
		},
		channelId: {
			type: String,
			required: true,
		},
	},
	setup(): Object
	{
		return { Outline };
	},
	computed:
	{
		AvatarSize: () => AvatarSize,
		channel(): ImModelChat
		{
			return this.$store.getters['chats/get'](this.channelId, true);
		},
		showSubscribeToggle(): boolean
		{
			return PermissionManager.getInstance().canPerformActionByRole(ActionByRole.subscribeToComments, this.dialogId);
		},
		isAirDesignEnabled(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isAirDesignEnabled);
		},
	},
	methods:
	{
		onBackClick()
		{
			this.getEmitter().emit(EventType.dialog.closeComments);
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
	},
	template: `
		<ChatHeader
			:dialogId="dialogId"
			class="bx-im-comment-header__container"
			:class="{'--air': isAirDesignEnabled}"
		>
			<template #left>
				<BIcon
					v-if="isAirDesignEnabled"
					:name="Outline.CHEVRON_LEFT_L"
					:hoverable="true"
					class="bx-im-comment-header__back-icon"
					data-testid="im-comments-header-back-btn"
					@click="onBackClick"
				/>
				<div v-else @click="onBackClick" class="bx-im-comment-header__back"></div>
				<div class="bx-im-comment-header__info">
					<div class="bx-im-comment-header__title">{{ loc('IM_CONTENT_COMMENTS_HEADER_TITLE') }}</div>
					<div class="bx-im-comment-header__subtitle">
						<div class="bx-im-comment-header__subtitle_avatar">
							<ChatAvatar :avatarDialogId="channelId" :size="AvatarSize.XS" />
						</div>
						<div class="bx-im-comment-header__subtitle_text --ellipsis">{{ channel.name }}</div>
					</div>
				</div>
			</template>
			<template v-if="showSubscribeToggle" #before-actions>
				<SubscribeToggle :dialogId="dialogId" />
			</template>
		</ChatHeader>
	`,
};
