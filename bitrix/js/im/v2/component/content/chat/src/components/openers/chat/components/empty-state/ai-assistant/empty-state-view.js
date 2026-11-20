import { Type } from 'main.core';

import { LocalStorageKey } from 'im.v2.const';

import { CopilotTextarea } from '../../../../../content/copilot/components/textarea';

import { AiAssistantSuggestion, AiAssistantSuggestionDesign } from './suggestion';

import './css/empty-state-view.css';

const EMPTY_STATE_TEXTAREA_MIN_HEIGHT = 100;

type SuggestionInput = string | { text: string };
type SuggestionItem = { text: string };

// @vue/component
export const AiAssistantEmptyStateView = {
	name: 'AiAssistantEmptyStateView',
	components: { AiAssistantSuggestion, CopilotTextarea },
	props: {
		suggestions: {
			type: Array,
			default: (): SuggestionInput[] => [],
		},
		dialogId: {
			type: String,
			default: '',
		},
		withDraft: {
			/** @type boolean | { draftDialogId: string } */
			type: [Boolean, Object],
			default: false,
		},
		withTextArea: {
			type: Boolean,
			default: false,
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		suggestionDesign: {
			type: String,
			default: AiAssistantSuggestionDesign.overlay,
		},
		deferredDialogPromise: {
			type: Object,
			default: null,
		},
		isFileUploadEnabled: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['selectSuggestion'],
	computed:
	{
		title(): string
		{
			return this.$Bitrix.Loc.getMessage('IM_CONTENT_AI_ASSISTANT_EMPTY_STATE_TITLE');
		},
		textareaHeightConfig(): { storageKey: string, minHeight: number }
		{
			return {
				storageKey: LocalStorageKey.textareaHeightAiAssistantEmptyState,
				minHeight: EMPTY_STATE_TEXTAREA_MIN_HEIGHT,
			};
		},
		normalizedSuggestions(): SuggestionItem[]
		{
			return this.suggestions
				.map((item) => (Type.isString(item) ? { text: item } : item))
				.filter((item) => item && item.text && item.text.length > 0);
		},
	},
	methods:
	{
		onChipClick(item: SuggestionItem): void
		{
			this.$emit('selectSuggestion', { text: item.text });
		},
	},
	template: `
		<div class="bx-im-ai-assistant-empty-state-view bx-im-ai-assistant-empty-state-view__scope" data-testid="im-ai-assistant-empty-state">
			<div v-if="title" class="bx-im-ai-assistant-empty-state-view__title">{{ title }}</div>
			<div v-if="withTextArea" class="bx-im-ai-assistant-empty-state-view__textarea">
				<CopilotTextarea
					:dialogId="dialogId"
					:disabled="disabled"
					:withDraft="withDraft"
					:deferredDialogPromise="deferredDialogPromise"
					:isFileUploadEnabled="isFileUploadEnabled"
					:heightConfig="textareaHeightConfig"
				/>
			</div>
			<div
				v-if="normalizedSuggestions.length > 0"
				class="bx-im-ai-assistant-empty-state-view__suggestions"
			>
				<AiAssistantSuggestion
					v-for="(item, index) in normalizedSuggestions"
					:key="index"
					:text="item.text"
					:design="suggestionDesign"
					data-testid="im-ai-assistant-empty-state-suggestion"
					@click="onChipClick(item)"
				/>
			</div>
		</div>
	`,
};
