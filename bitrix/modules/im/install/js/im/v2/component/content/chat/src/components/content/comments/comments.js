import { BaseChatContent } from 'im.v2.component.content.elements';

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
	template: `
		<BaseChatContent :dialogId="dialogId">
			<template #header>
				<CommentsHeader :dialogId="dialogId" :channelId="channelId" :key="dialogId" />
			</template>
			<template #dialog>
				<CommentsDialog :dialogId="dialogId" :key="dialogId" />
			</template>
			<template #join-panel>
				<ChannelSubscribeBar :dialogId="dialogId" :key="dialogId" />
			</template>
			<template #textarea>
				<CommentsTextarea :dialogId="dialogId" :key="dialogId" />
			</template>
		</BaseChatContent>
	`,
};
