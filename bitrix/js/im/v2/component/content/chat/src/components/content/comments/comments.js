import { BaseChatContent } from 'im.v2.component.content.elements';
import { UserRole } from 'im.v2.const';
import { type ImModelChat } from 'im.v2.model';

import { ChannelSubscribeBar } from '../channel/components/subscribe-bar';
import { CommentsHeader } from './components/header';
import { CommentsDialog } from './components/dialog';
import { CommentsTextarea } from './components/textarea';

import './css/comments-content.css';

export const CommentsContent = {
	name: 'CommentsContent',
	components: { BaseChatContent, CommentsHeader, CommentsDialog, CommentsTextarea, ChannelSubscribeBar },
	props:
	{
		dialogId: {
			type: String,
			required: true,
		},
		channelId: {
			type: String,
			required: true,
		},
	},
	computed:
	{
		dialog(): ImModelChat
		{
			return this.$store.getters['chats/get'](this.dialogId, true);
		},
		isGuest(): boolean
		{
			return this.dialog.role === UserRole.guest;
		},
	},
	template: `
		<BaseChatContent :dialogId="dialogId" :withOverlayBlockedPanel="isGuest">
			<template #header>
				<CommentsHeader :dialogId="dialogId" :channelId="channelId" :key="dialogId" />
			</template>
			<template #dialog>
				<CommentsDialog :dialogId="dialogId" :key="dialogId" />
			</template>
			<template #join-panel>
				<ChannelSubscribeBar :dialogId="dialogId" :key="dialogId" />
			</template>
			<template #textarea="{ onTextareaMount }">
				<CommentsTextarea :dialogId="dialogId" :key="dialogId" @mounted="onTextareaMount" />
			</template>
		</BaseChatContent>
	`,
};
