import { Type } from 'main.core';
import { BIcon } from 'ui.icon-set.api.vue';
import { ImageAlignLeftIcon, ImageAlignCenterIcon, ImageAlignRightIcon } from '../ui/icons';

// Shared resize handles + align/replace overlay pill, used by both image and video node views.
export const MediaResizeControls = {
	components: {
		ImageAlignLeftIcon,
		ImageAlignCenterIcon,
		ImageAlignRightIcon,
		BIcon,
	},
	props: {
		showHandles: { type: Boolean, default: false },
		showOverlay: { type: Boolean, default: false },
		overlayStyle: { type: Object, default: () => ({}) },
		align: { type: String, default: 'center' },
		alignTitles: { type: Object, default: () => ({}) },
		resizeValue: { type: Number, default: 100 },
		resizeMin: { type: Number, default: 10 },
		resizeMax: { type: Number, default: 100 },
		resizeStep: { type: Number, default: 5 },
		resizeTitles: { type: Object, default: () => ({}) },
		pointerResizing: { type: Boolean, default: false },
		onStartResize: { type: Function, default: null },
		onResize: { type: Function, default: null },
		onSyncResize: { type: Function, default: null },
		onSetAlign: { type: Function, default: null },
		// null = no replace button (video); function = show replace button (image)
		onReplace: { type: Function, default: null },
		replaceTitle: { type: String, default: '' },
		// null = no source-edit button (image, uploaded video); function = show it (video by link)
		onEditSource: { type: Function, default: null },
		editSourceTitle: { type: String, default: '' },
	},
	computed: {
		resizeValueText(): string
		{
			return `${this.resizeValue}%`;
		},
		// One divider before the block-specific actions, no matter how many of them a node has.
		hasNodeActions(): boolean
		{
			return Boolean(this.onReplace) || Boolean(this.onEditSource);
		},
	},
	methods: {
		clampResizeValue(value: number): number
		{
			return Math.min(Math.max(value, this.resizeMin), this.resizeMax);
		},
		commitResizeValue(value: number): void
		{
			if (!Number.isFinite(value) || !Type.isFunction(this.onResize))
			{
				return;
			}

			const normalized = this.clampResizeValue(value);
			if (normalized !== this.resizeValue)
			{
				this.onResize(normalized);
			}
		},
		handleResizeInput(event: Event): void
		{
			if (this.pointerResizing || !(event.currentTarget instanceof HTMLInputElement))
			{
				return;
			}

			this.commitResizeValue(Number(event.currentTarget.value));
		},
		handleResizeFocus(): void
		{
			if (Type.isFunction(this.onSyncResize))
			{
				this.onSyncResize();
			}
		},
		handleResizeKeydown(event: KeyboardEvent): void
		{
			const changes = {
				ArrowLeft: -this.resizeStep,
				ArrowDown: -this.resizeStep,
				ArrowRight: this.resizeStep,
				ArrowUp: this.resizeStep,
			};
			let value = null;

			const change = changes[event.key];
			if (Number.isFinite(change))
			{
				value = this.resizeValue + change;
			}
			else if (event.key === 'Home')
			{
				value = this.resizeMin;
			}
			else if (event.key === 'End')
			{
				value = this.resizeMax;
			}

			if (value === null)
			{
				return;
			}

			event.preventDefault();
			event.stopPropagation();
			this.commitResizeValue(value);
		},
	},
	// language=Vue
	template: `
		<span
			v-if="showHandles"
			class="note-editor-media-resize-handle note-editor-media-resize-handle--left"
			contenteditable="false"
			@pointerdown="onStartResize('left', $event)"
		>
			<input
				type="range"
				class="note-editor-media-resize-input"
				:min="resizeMin"
				:max="resizeMax"
				:step="resizeStep"
				:value="resizeValue"
				:aria-label="resizeTitles.left"
				:aria-valuetext="resizeValueText"
				@focus="handleResizeFocus"
				@input="handleResizeInput"
				@keydown="handleResizeKeydown"
				data-testid="note-editor-media-resize-left"
			/>
		</span>
		<span
			v-if="showHandles"
			class="note-editor-media-resize-handle note-editor-media-resize-handle--right"
			contenteditable="false"
			@pointerdown="onStartResize('right', $event)"
		>
			<input
				type="range"
				class="note-editor-media-resize-input"
				:min="resizeMin"
				:max="resizeMax"
				:step="resizeStep"
				:value="resizeValue"
				:aria-label="resizeTitles.right"
				:aria-valuetext="resizeValueText"
				@focus="handleResizeFocus"
				@input="handleResizeInput"
				@keydown="handleResizeKeydown"
				data-testid="note-editor-media-resize-right"
			/>
		</span>
		<div
			v-if="showOverlay"
			class="note-editor-media-overlay"
			:style="overlayStyle"
			contenteditable="false"
			@mousedown.prevent
		>
			<button
				type="button"
				class="note-editor-media-overlay-btn"
				:class="{ 'note-editor-media-overlay-btn--active': align === 'left' }"
				:title="alignTitles.left"
				:aria-label="alignTitles.left"
				:aria-pressed="align === 'left'"
				@click="onSetAlign('left')"
				data-testid="note-editor-media-align-left"
			>
				<ImageAlignLeftIcon aria-hidden="true"/>
			</button>
			<button
				type="button"
				class="note-editor-media-overlay-btn"
				:class="{ 'note-editor-media-overlay-btn--active': align === 'center' }"
				:title="alignTitles.center"
				:aria-label="alignTitles.center"
				:aria-pressed="align === 'center'"
				@click="onSetAlign('center')"
				data-testid="note-editor-media-align-center"
			>
				<ImageAlignCenterIcon aria-hidden="true"/>
			</button>
			<button
				type="button"
				class="note-editor-media-overlay-btn"
				:class="{ 'note-editor-media-overlay-btn--active': align === 'right' }"
				:title="alignTitles.right"
				:aria-label="alignTitles.right"
				:aria-pressed="align === 'right'"
				@click="onSetAlign('right')"
				data-testid="note-editor-media-align-right"
			>
				<ImageAlignRightIcon aria-hidden="true"/>
			</button>
			<span v-if="hasNodeActions" class="note-editor-media-overlay-divider" aria-hidden="true"></span>
			<button
				v-if="onReplace"
				type="button"
				class="note-editor-media-overlay-btn"
				:title="replaceTitle"
				:aria-label="replaceTitle"
				@click="onReplace()"
				data-testid="note-editor-media-replace"
			>
				<BIcon name="o-change-order" :size="24" aria-hidden="true"/>
			</button>
			<button
				v-if="onEditSource"
				type="button"
				class="note-editor-media-overlay-btn"
				:title="editSourceTitle"
				:aria-label="editSourceTitle"
				data-testid="note-editor-media-source-open"
				@click="onEditSource()"
			>
				<BIcon name="o-link-update" :size="24" aria-hidden="true"/>
			</button>
		</div>
	`,
};
