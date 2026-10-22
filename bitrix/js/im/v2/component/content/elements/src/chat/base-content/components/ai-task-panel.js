import { BIcon, Outline as OutlineIcons } from 'ui.icon-set.api.vue';

import { AiTaskStatus } from 'im.v2.const';
import { type AiTaskOperation, type ImModelChat } from 'im.v2.model';

import '../css/ai-task-panel.css';

const AriaRole = Object.freeze({
	alert: 'alert',
	status: 'status',
});

const AriaLive = Object.freeze({
	assertive: 'assertive',
	polite: 'polite',
});

// @vue/component
export const AiTaskPanel = {
	name: 'AiTaskPanel',
	components: { BIcon },
	props:
	{
		dialogId: {
			type: String,
			required: true,
		},
	},
	data()
	{
		return {
			dismissedAnchorId: null,
		};
	},
	computed:
	{
		OutlineIcons: () => OutlineIcons,
		dialog(): ImModelChat
		{
			return this.$store.getters['chats/get'](this.dialogId, true);
		},
		operation(): ?AiTaskOperation
		{
			return this.$store.getters['aiTask/getForChat'](this.dialog.chatId);
		},
		isVisible(): boolean
		{
			if (!this.operation?.visible)
			{
				return false;
			}

			return this.operation.anchorMessageId !== this.dismissedAnchorId;
		},
		isError(): boolean
		{
			return this.operation?.status === AiTaskStatus.notFound;
		},
		role(): string
		{
			return this.isError ? AriaRole.alert : AriaRole.status;
		},
		ariaLive(): string
		{
			return this.isError ? AriaLive.assertive : AriaLive.polite;
		},
		isAnalyzing(): boolean
		{
			// `null` is the local state before the first pull event arrives.
			const status = this.operation?.status ?? null;

			return status === null || status === AiTaskStatus.search;
		},
		hasMultipleMessages(): boolean
		{
			return (this.operation?.messageCount ?? 1) > 1;
		},
		statusText(): string
		{
			if (this.isError)
			{
				return this.loc('IM_CONTENT_AI_TASK_PANEL_ERROR');
			}

			if (this.isAnalyzing)
			{
				return this.hasMultipleMessages
					? this.loc('IM_CONTENT_AI_TASK_PANEL_ANALYZING_MULTIPLE')
					: this.loc('IM_CONTENT_AI_TASK_PANEL_ANALYZING');
			}

			return this.loc('IM_CONTENT_AI_TASK_PANEL_CREATING_TASK');
		},
	},
	methods:
	{
		onClose()
		{
			// Local dismiss only: does not cancel the server-side task creation.
			this.dismissedAnchorId = this.operation?.anchorMessageId ?? null;
		},
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
	},
	template: `
		<Transition name="bx-im-ai-task-panel-transition">
			<div v-if="isVisible" class="bx-im-ai-task-panel" :class="{ '--error': isError }" data-testid="ai-task-panel">
				<div
					class="bx-im-ai-task-panel__content"
					:role="role"
					:aria-live="ariaLive"
				>
					<span class="bx-im-ai-task-panel__icon" aria-hidden="true"></span>
					<span class="bx-im-ai-task-panel__text">{{ statusText }}</span>
				</div>
				<button
					type="button"
					class="bx-im-ai-task-panel__close"
					:aria-label="loc('IM_CONTENT_AI_TASK_PANEL_CLOSE')"
					data-testid="ai-task-panel-close-btn"
					@click="onClose"
				>
					<BIcon
						:name="OutlineIcons.CROSS_L"
						:hoverable="true"
						aria-hidden="true"
					/>
				</button>
			</div>
		</Transition>
	`,
};
