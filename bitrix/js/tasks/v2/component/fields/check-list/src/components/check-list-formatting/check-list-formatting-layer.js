import { Text, Type } from 'main.core';
import { hint, type HintParams } from 'ui.vue3.directives.hint';

import { GrowingTextArea } from 'tasks.v2.component.elements.growing-text-area';
import {
	CheckListBbCode,
	ChecklistFormattingAction,
} from 'tasks.v2.lib.check-list-bb-code';

import './check-list-formatting-layer.css';

const FORMATTING_SHORTCUT_ACTION_BY_CODE = Object.freeze({
	KeyB: ChecklistFormattingAction.Bold,
	KeyI: ChecklistFormattingAction.Italic,
	KeyU: ChecklistFormattingAction.Underline,
	KeyS: ChecklistFormattingAction.Strikethrough,
});

function getTextarea(growingTextArea: ?Object): ?HTMLTextAreaElement
{
	return growingTextArea?.$el?.querySelector('textarea') ?? null;
}

// @vue/component
export const CheckListFormattingLayer = {
	name: 'CheckListFormattingLayer',
	directives: { hint },
	components: {
		GrowingTextArea,
	},
	inject: {
		checkListKeyboardRouter: { default: null },
	},
	props: {
		itemId: {
			type: [Number, String],
			default: 0,
		},
		modelValue: {
			type: String,
			default: '',
		},
		placeholder: {
			type: String,
			default: '',
		},
		fontColor: {
			type: String,
			default: 'var(--ui-color-base-0)',
		},
		linkColor: {
			type: String,
			default: 'var(--ui-color-accent-main-link)',
		},
		fontSize: {
			type: Number,
			default: 21,
		},
		fontWeight: {
			type: [Number, String],
			default: 'inherit',
		},
		lineHeight: {
			type: Number,
			default: 29,
		},
		maxLines: {
			type: Number,
			default: 3,
		},
		readonly: {
			type: Boolean,
			default: false,
		},
		keyboardInstructions: {
			type: String,
			default: '',
		},
	},
	emits: [
		'update:modelValue',
		'input',
		'focus',
		'blur',
		'emptyFocus',
		'emptyBlur',
		'enterBlur',
		'linkClick',
		'click',
		'selectionChange',
	],
	data(): Object
	{
		return {
			readonlyOverflowing: false,
			readonlyResizeObserver: null,
			keyboardInstructionsId: `tasks-check-list-item-keyboard-instructions-${Text.getRandom()}`,
			suppressEscapeKeyUp: false,
		};
	},
	computed: {
		editorDescribedby(): ?string
		{
			if (this.readonly || !Type.isStringFilled(this.keyboardInstructions))
			{
				return null;
			}

			return this.keyboardInstructionsId;
		},
		hasTitle(): boolean
		{
			return this.modelValue.trim() !== '';
		},
		isReadonlyRender(): boolean
		{
			return this.readonly && this.hasTitle;
		},
		safeDisplayHtml(): string
		{
			return CheckListBbCode.formatHtml(this.modelValue, this.linkColor);
		},
		displayStyle(): Object
		{
			return {
				maxHeight: `${this.lineHeight * this.maxLines}px`,
				lineHeight: `${this.lineHeight}px`,
				color: this.fontColor,
				fontSize: `${this.fontSize}px`,
				fontWeight: this.fontWeight,
				'-webkit-line-clamp': this.maxLines,
			};
		},
		readonlyTooltip(): ?Function
		{
			if (!this.readonlyOverflowing)
			{
				return null;
			}

			return (): HintParams => ({
				html: this.safeDisplayHtml,
				interactivity: true,
				popupOptions: {
					className: 'b24-growing-text-area-popup',
					bindElement: this.$refs.readonlyDisplay,
					offsetLeft: 40,
					maxWidth: 440,
					maxHeight: 360,
					angle: {
						offset: 40,
					},
					darkMode: false,
					targetContainer: this.$refs.readonlyDisplay.closest('.tasks-full-card-content') ?? document.body,
				},
			});
		},
	},
	mounted(): void
	{
		requestAnimationFrame(() => {
			this.updateReadonlyOverflowing();
		});

		this.observeReadonlyOverflow();
	},
	unmounted(): void
	{
		this.unobserveReadonlyOverflow();
	},
	watch: {
		isReadonlyRender(): void
		{
			this.scheduleReadonlyOverflowCheck();

			void this.$nextTick(() => {
				this.observeReadonlyOverflow();
			});
		},
		modelValue(): void
		{
			if (this.isReadonlyRender)
			{
				this.scheduleReadonlyOverflowCheck();
			}
		},
		maxLines(): void
		{
			if (this.isReadonlyRender)
			{
				this.scheduleReadonlyOverflowCheck();
			}
		},
	},
	methods: {
		updateReadonlyOverflowing(): void
		{
			if (!this.isReadonlyRender)
			{
				this.readonlyOverflowing = false;

				return;
			}

			const display = this.$refs.readonlyDisplay;
			if (!display)
			{
				this.readonlyOverflowing = false;

				return;
			}

			this.readonlyOverflowing = display.scrollHeight > this.lineHeight * this.maxLines;
		},
		scheduleReadonlyOverflowCheck(): void
		{
			void this.$nextTick(() => {
				requestAnimationFrame(() => {
					this.updateReadonlyOverflowing();
				});
			});
		},
		observeReadonlyOverflow(): void
		{
			this.unobserveReadonlyOverflow();

			const display = this.$refs.readonlyDisplay;
			if (!this.isReadonlyRender || !display)
			{
				return;
			}

			this.readonlyResizeObserver = new ResizeObserver(() => {
				this.updateReadonlyOverflowing();
			});
			this.readonlyResizeObserver.observe(display);
		},
		unobserveReadonlyOverflow(): void
		{
			this.readonlyResizeObserver?.disconnect();
			this.readonlyResizeObserver = null;
		},
		focusTextarea(): void
		{
			this.$refs.growingTextArea?.focusTextarea();
		},
		getActiveFormattingActions(): string[]
		{
			const textarea = getTextarea(this.$refs.growingTextArea);
			if (!textarea)
			{
				return [];
			}

			return CheckListBbCode.getActiveFormattingActions(
				this.modelValue,
				{
					start: textarea.selectionStart,
					end: textarea.selectionEnd,
				},
			);
		},
		getSelectedFormattingActions(): string[]
		{
			return this.getActiveFormattingActions();
		},
		getTextareaSelectionRange(): ?{ start: number, end: number }
		{
			const textarea = getTextarea(this.$refs.growingTextArea);
			if (!textarea)
			{
				return null;
			}

			return {
				start: textarea.selectionStart,
				end: textarea.selectionEnd,
			};
		},
		setTextareaSelectionRange(start: number, end: number): void
		{
			getTextarea(this.$refs.growingTextArea)?.setSelectionRange(start, end);
		},
		applyFormatting(action: string, url: string = ''): void
		{
			const textarea = getTextarea(this.$refs.growingTextArea);
			if (!textarea)
			{
				return;
			}

			const result = (
				action === ChecklistFormattingAction.Link
					? CheckListBbCode.addUrlTag(this.modelValue, textarea, url)
					: CheckListBbCode.handleDecorationTag(this.modelValue, textarea, action)
			);

			this.$emit('update:modelValue', result.source);

			void this.$nextTick(() => {
				this.restoreTextareaSelection(result.selectionStart, result.selectionEnd);
			});
		},
		restoreTextareaSelection(selectionStart: number, selectionEnd: number): void
		{
			const textarea = getTextarea(this.$refs.growingTextArea);
			if (!textarea)
			{
				return;
			}

			const restoreSelection = () => {
				getTextarea(this.$refs.growingTextArea)?.setSelectionRange(selectionStart, selectionEnd);
				this.emitSelectionChange();
			};

			if (document.activeElement === textarea)
			{
				restoreSelection();

				return;
			}

			this.focusTextarea();
			void this.$nextTick(() => {
				requestAnimationFrame(restoreSelection);
			});
		},
		handleLayerClick(event: PointerEvent): void
		{
			if (
				event.target
				&& event.target.closest
				&& event.target.closest('.tasks-check-list-formatting-layer-link')
			)
			{
				this.$emit('linkClick', event);

				return;
			}

			this.$emit('click', event);
			this.emitSelectionChange();
		},
		handleFocus(event: FocusEvent): void
		{
			this.$emit('focus', event);
			this.emitSelectionChange();
		},
		handleInput(value: string): void
		{
			this.$emit('input', value);
			this.emitSelectionChange();
		},
		handleUpdateModelValue(value: string): void
		{
			this.$emit('update:modelValue', value);
			this.emitSelectionChange();
		},
		handleKeyDown(event: KeyboardEvent): void
		{
			if (event.key === 'Tab' && this.routeKeyboardEvent('routeTab', event))
			{
				return;
			}

			const action = this.getFormattingShortcutAction(event);
			if (!action)
			{
				return;
			}

			event.preventDefault();
			event.stopPropagation();

			this.applyFormatting(action);
		},
		handleTextareaEscapeCapture(event: KeyboardEvent): void
		{
			if (event.target !== getTextarea(this.$refs.growingTextArea))
			{
				return;
			}

			if (event.isComposing)
			{
				event.stopPropagation();

				return;
			}

			if (this.routeKeyboardEvent('routeEscape', event))
			{
				this.suppressEscapeKeyUp = true;
			}
		},
		handleEscapeKeyUp(event: KeyboardEvent): void
		{
			if (!this.suppressEscapeKeyUp)
			{
				return;
			}

			this.suppressEscapeKeyUp = false;
			event.preventDefault();
			event.stopPropagation();
		},
		routeKeyboardEvent(method: 'routeTab' | 'routeEscape', event: KeyboardEvent): boolean
		{
			const route = this.checkListKeyboardRouter?.[method];
			const handled = Type.isFunction(route)
				&& route.call(this.checkListKeyboardRouter, this.itemId, event) === true
			;
			if (handled)
			{
				event.preventDefault();
				event.stopPropagation();
			}

			return handled;
		},
		getFormattingShortcutAction(event: KeyboardEvent): ?string
		{
			if (event.target !== getTextarea(this.$refs.growingTextArea))
			{
				return null;
			}

			const isModifierPressed = event.ctrlKey || event.metaKey;
			if (!isModifierPressed || event.altKey || event.shiftKey)
			{
				return null;
			}

			return FORMATTING_SHORTCUT_ACTION_BY_CODE[event.code] ?? null;
		},
		emitSelectionChange(): void
		{
			void this.$nextTick(() => {
				this.$emit('selectionChange', this.getActiveFormattingActions());
			});
		},
	},
	template: `
		<div
			class="tasks-check-list-formatting-layer"
			:class="{ '--readonly': isReadonlyRender }"
			data-testid="tasks-check-list-formatting-layer"
			@click="handleLayerClick"
			@keydown.esc.capture="handleTextareaEscapeCapture"
			@keydown="handleKeyDown"
			@keyup.esc="handleEscapeKeyUp"
			@keyup="emitSelectionChange"
			@mouseup="emitSelectionChange"
		>
			<span v-if="editorDescribedby" :id="editorDescribedby" hidden>
				{{ keyboardInstructions }}
			</span>
			<div
				v-if="isReadonlyRender"
				ref="readonlyDisplay"
				v-hint="readonlyTooltip"
				class="tasks-check-list-formatting-layer-display print-display-block"
				data-testid="tasks-check-list-formatting-layer-display"
				:style="displayStyle"
				v-html="safeDisplayHtml"
			></div>
			<GrowingTextArea
				v-else
				ref="growingTextArea"
				:modelValue="modelValue"
				:placeholder
				:readonly
				:ariaDescribedby="editorDescribedby"
				:fontColor
				:linkColor
				:fontSize
				:fontWeight
				:lineHeight
				:maxLines
				@update:modelValue="handleUpdateModelValue"
				@input="handleInput"
				@focus="handleFocus"
				@blur="$emit('blur', $event)"
				@emptyBlur="$emit('emptyBlur')"
				@emptyFocus="$emit('emptyFocus')"
				@enterBlur="$emit('enterBlur', $event)"
				@linkClick="$emit('linkClick', $event)"
			/>
		</div>
	`,
};
