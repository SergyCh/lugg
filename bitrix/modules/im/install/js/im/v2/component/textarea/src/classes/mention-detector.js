import { EventEmitter } from 'main.core.events';

import { EventType, type ApplicationContext } from 'im.v2.const';

const MentionSymbols: Set<string> = new Set(['@', '+']);
const WAIT_FOR_NEXT_SYMBOL_TIME = 10;
const WAIT_FOR_LAST_SYMBOL_TIME = 10;

export const MentionDetectorEvents = Object.freeze({
	showMentionPopup: 'showMentionPopup',
	hideMentionPopup: 'hideMentionPopup',
});

type MentionDetectorPayload = {
	textareaElement: HTMLTextAreaElement,
	context: ApplicationContext,
};

export class MentionDetector extends EventEmitter
{
	#mentionPopupOpened: boolean = false;
	#mentionSymbol: string = '';
	#textarea: HTMLTextAreaElement;
	#emitter: EventEmitter;
	#pendingChecks: Set<number> = new Set();

	static eventNamespace = 'BX.Messenger.v2.Textarea.MentionDetector';

	constructor(payload: MentionDetectorPayload)
	{
		super();
		this.setEventNamespace(MentionDetector.eventNamespace);

		const { textareaElement, context: { emitter } } = payload;
		this.#textarea = textareaElement;
		this.#emitter = emitter;
	}

	onActiveMentionKeyDown(event): void
	{
		if (!this.#mentionPopupOpened)
		{
			return;
		}

		this.#onOpenedMentionKeyDown(event);
	}

	onKeyDown(event): void
	{
		this.#onClosedMentionKeyDown(event);
	}

	onMentionPopupClose(): void
	{
		this.#mentionPopupOpened = false;
	}

	refresh(): void
	{
		const textBeforeCursor = this.#getTextBeforeCursor();
		const mentionSymbolIndex = this.#getLastMentionSymbolIndex(textBeforeCursor);
		if (mentionSymbolIndex < 0)
		{
			this.#hideIfOpened();

			return;
		}

		const symbolBeforeMentionSymbol = textBeforeCursor.slice(mentionSymbolIndex - 1, mentionSymbolIndex);
		if (mentionSymbolIndex > 0 && !this.#hasWhitespace(symbolBeforeMentionSymbol))
		{
			this.#hideIfOpened();

			return;
		}

		const query = textBeforeCursor.slice(mentionSymbolIndex);
		if (!this.#isUnfinishedMention(query))
		{
			this.#hideIfOpened();

			return;
		}

		this.#mentionSymbol = textBeforeCursor.slice(mentionSymbolIndex, mentionSymbolIndex + 1);
		this.#mentionPopupOpened = true;
		this.emit(MentionDetectorEvents.showMentionPopup, {
			mentionQuery: query.slice(1),
		});
	}

	getMentionSymbol(): string
	{
		return this.#mentionSymbol;
	}

	clearMentionSymbol(): void
	{
		this.#mentionSymbol = '';
	}

	destroy(): void
	{
		this.#pendingChecks.forEach((checkId: number) => clearTimeout(checkId));
		this.#pendingChecks.clear();
	}

	#onClosedMentionKeyDown(event: KeyboardEvent)
	{
		if (!this.#isOpenMentionCombination(event))
		{
			return;
		}

		this.#scheduleCheck((): void => {
			if (!this.#checkMentionSymbol())
			{
				return;
			}

			this.#mentionPopupOpened = true;
			this.emit(MentionDetectorEvents.showMentionPopup, {
				mentionQuery: '',
			});
		}, WAIT_FOR_NEXT_SYMBOL_TIME);
	}

	#onOpenedMentionKeyDown(event: KeyboardEvent)
	{
		if (this.#isNavigateCombination(event))
		{
			event.preventDefault();

			return;
		}

		if (this.#isInsertMentionCombination(event))
		{
			event.preventDefault();
			this.#sendInsertMentionEvent(event);

			return;
		}

		this.#scheduleCheck((): void => {
			if (!this.#isValidQuery(this.#getQuery()))
			{
				this.#sendHidePopupEvent();

				return;
			}

			this.emit(MentionDetectorEvents.showMentionPopup, {
				mentionQuery: this.#getQueryWithoutMentionSymbol(),
			});
		}, WAIT_FOR_LAST_SYMBOL_TIME);
	}

	#scheduleCheck(check: () => void, delay: number): void
	{
		const checkId = setTimeout(() => {
			this.#pendingChecks.delete(checkId);
			check();
		}, delay);

		this.#pendingChecks.add(checkId);
	}

	#checkMentionSymbol(): boolean
	{
		const cursorPosition = this.#textarea.selectionEnd;
		this.#mentionSymbol = this.#textarea.value.slice(cursorPosition - 1, cursorPosition);
		if (!MentionSymbols.has(this.#mentionSymbol))
		{
			return false;
		}

		const symbolBeforeMentionSymbol = this.#textarea.value.slice(cursorPosition - 2, cursorPosition - 1);

		return symbolBeforeMentionSymbol.length === 0 || this.#hasWhitespace(symbolBeforeMentionSymbol);
	}

	// a text taken over from another field carries no open search:
	// only a mention the caret still stands in counts as unfinished
	#isUnfinishedMention(query: string): boolean
	{
		return this.#isValidQuery(query) && !(/\s/).test(query);
	}

	#isValidQuery(query: string): boolean
	{
		if (query.length === 0)
		{
			return false;
		}

		const firstQuerySymbol = query.slice(1, 2);
		if (firstQuerySymbol.length === 0)
		{
			return true;
		}

		if (!this.#isValidFirstSymbol(firstQuerySymbol))
		{
			return false;
		}

		return !this.#hasWhitespace(firstQuerySymbol);
	}

	#isInsertMentionCombination(event: KeyboardEvent): boolean
	{
		return event.key === 'Enter';
	}

	#isOpenMentionCombination(event: KeyboardEvent): boolean
	{
		return event.key === '+' || event.key === '@';
	}

	#hideIfOpened(): void
	{
		if (!this.#mentionPopupOpened)
		{
			return;
		}

		this.#sendHidePopupEvent();
	}

	#sendHidePopupEvent()
	{
		this.#mentionPopupOpened = false;
		this.#mentionSymbol = '';

		this.emit(MentionDetectorEvents.hideMentionPopup);
	}

	#sendInsertMentionEvent(event)
	{
		event.preventDefault();
		this.#emitter.emit(EventType.mention.selectItem);
		this.#sendHidePopupEvent();
	}

	#getTextBeforeCursor(): string
	{
		return this.#textarea.value.slice(0, Math.max(0, this.#textarea.selectionEnd));
	}

	#getLastMentionSymbolIndex(text: string): number
	{
		let lastIndex = -1;
		MentionSymbols.forEach((mentionSymbol: string) => {
			lastIndex = Math.max(lastIndex, text.lastIndexOf(mentionSymbol));
		});

		return lastIndex;
	}

	#getMentionSymbolIndex(): number
	{
		const textBeforeCursor = this.#getTextBeforeCursor();

		return textBeforeCursor.lastIndexOf(this.#mentionSymbol);
	}

	#getQuery(): string
	{
		const textBeforeCursor = this.#getTextBeforeCursor();
		const mentionSymbolIndex = this.#getMentionSymbolIndex();
		if (mentionSymbolIndex < 0)
		{
			return '';
		}

		return textBeforeCursor.slice(mentionSymbolIndex, this.#textarea.selectionEnd);
	}

	#getQueryWithoutMentionSymbol(): string
	{
		return this.#getQuery().slice(1);
	}

	#isNavigateCombination(event: KeyboardEvent): boolean
	{
		return event.key === 'ArrowUp' || event.key === 'ArrowDown';
	}

	#isValidFirstSymbol(firstQuerySymbol: string): boolean
	{
		return !(this.#hasNumber(firstQuerySymbol)
			|| this.#hasWhitespace(firstQuerySymbol)
			|| this.#hasSpecialSymbol(firstQuerySymbol));
	}

	#hasWhitespace(text: string): boolean
	{
		return (/^\s/).test(text);
	}

	#hasNumber(text: string): boolean
	{
		return (/\d$/).test(text);
	}

	#hasSpecialSymbol(text: string): boolean
	{
		const regex = /[!"#$%&'()*+,./<>@\\^_|-]/;

		return regex.test(text);
	}
}
