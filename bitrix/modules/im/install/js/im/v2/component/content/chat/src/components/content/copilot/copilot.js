import { Feature, FeatureManager } from 'im.v2.lib.feature';

import { BaseChatContent } from 'im.v2.component.content.elements';

import { CopilotChatHeader } from './components/header';
import { CopilotTextarea } from './components/textarea';

// @vue/component
export const CopilotContent = {
	name: 'CopilotContent',
	components: { BaseChatContent, CopilotChatHeader, CopilotTextarea },
	props:
	{
		dialogId: {
			type: String,
			default: '',
		},
		backgroundId: {
			type: String,
			default: null,
		},
		heightConfig: {
			/** @type {{ storageKey?: string, minHeight?: number }} */
			type: Object,
			default: undefined,
		},
	},
	computed: {
		isFileUploadEnabled(): boolean
		{
			return FeatureManager.isFeatureAvailable(Feature.isCopilotFileUploadAvailable);
		},
		isTempChat(): boolean
		{
			return this.$store.getters['copilot/chats/isTempChat'](this.dialogId);
		},
		withDropArea(): boolean
		{
			return this.dialogId !== '' && !this.isTempChat && this.isFileUploadEnabled;
		},
	},
	template: `
		<BaseChatContent :dialogId="dialogId" :backgroundId="backgroundId" :withDropArea="withDropArea">
			<template #header>
				<slot name="header">
					<CopilotChatHeader :dialogId="dialogId" :key="dialogId"/>
				</slot>
			</template>
			<template v-if="$slots.dialog" #dialog>
				<slot name="dialog"></slot>
			</template>
			<template #textarea="{ onTextareaMount }">
				<CopilotTextarea
					:dialogId="dialogId"
					:isFileUploadEnabled="isFileUploadEnabled"
					:heightConfig="heightConfig"
					:key="dialogId"
					@mounted="onTextareaMount"
				/>
			</template>
		</BaseChatContent>
	`,
};
