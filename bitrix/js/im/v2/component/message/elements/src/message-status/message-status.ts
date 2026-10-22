import { defineComponent, type PropType } from 'ui.vue3';

import { Core } from 'im.v2.application.core';
import { OwnMessageStatus as StatusType } from 'im.v2.const';
import { DateCode, DateFormatter } from 'im.v2.lib.date-formatter';
import { type ImModelMessage } from 'im.v2.model';

import './message-status.css';

// @vue/component
export const MessageStatus = defineComponent({
	name: 'MessageStatus',
	props: {
		item: {
			type: Object as PropType<ImModelMessage>,
			required: true,
		},
		isOverlay: {
			type: Boolean,
			default: false,
		},
	},
	computed: {
		message(): ImModelMessage
		{
			return this.item;
		},
		formattedDate(): string
		{
			return DateFormatter.formatByCode(this.message.date, (DateCode as { shortTimeFormat: string }).shortTimeFormat);
		},
		isSelfMessage(): boolean
		{
			return this.message.authorId === Core.getUserId();
		},
		messageStatus(): $Values<typeof StatusType>
		{
			if (this.message.error)
			{
				return StatusType.error;
			}

			if (this.message.sending)
			{
				return StatusType.sending;
			}

			if (this.message.viewedByOthers)
			{
				return StatusType.viewed;
			}

			return StatusType.sent;
		},
	},
	methods: {
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
	},
	template: `
		<div class="bx-im-message-status__container" :class="{'--overlay': isOverlay}">
			<div v-if="message.isEdited && !message.isDeleted" class="bx-im-message-status__edit-mark">
				{{ loc('IM_MESSENGER_MESSAGE_EDITED') }}
			</div>
			<div class="bx-im-message-status__date" :class="{'--overlay': isOverlay}">
				{{ formattedDate }}
			</div>
			<div v-if="isSelfMessage" :class="'--' + messageStatus" class="bx-im-message-status__icon"></div>
		</div>
	`,
});
