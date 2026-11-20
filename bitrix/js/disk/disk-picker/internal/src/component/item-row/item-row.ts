import { TextMd } from 'ui.system.typography.vue';
import { defineComponent, type PropType } from 'ui.vue3';

import {
	beginClick,
	openPreviewFromButton,
	openPreviewFromDblclick,
} from '../../feature/row-activation/row-activation';
import { type PickerItem } from '../../model/item/types';
import { DiskIconView } from '../disk-icon/disk-icon';
import { PreviewButton } from '../preview-button/preview-button';

import './item-row.css';

// A single output row: icon or thumbnail plus the object name. The row is a native button,
// so Enter and Space reach it as clicks without a key handler. A button takes no button
// inside it, so the preview eye is a sibling under the wrapper, sharing the row's roving
// tab index.
export const ItemRow = defineComponent({
	name: 'DiskPickerItemRow',
	components: {
		BDiskIcon: DiskIconView,
		PreviewButton,
		TextMd,
	},
	props: {
		item: {
			type: Object as PropType<PickerItem>,
			required: true,
		},
		selected: {
			type: Boolean,
			default: false,
		},
		active: {
			type: Boolean,
			default: false,
		},
		tabIndex: {
			type: Number,
			default: -1,
		},
	},
	computed: {
		disabled(): boolean
		{
			return !this.item.isFolder && !this.item.selectable;
		},
		ariaPressed(): boolean | null
		{
			return !this.item.isFolder && this.item.selectable ? this.selected : null;
		},
		rowClass(): { [key: string]: boolean }
		{
			return {
				'--selected': this.selected,
				'--active': this.active,
			};
		},
		testId(): string
		{
			return `universal-disk-picker-file-row-${this.item.objectId}`;
		},
	},
	methods: {
		handleClick(event: MouseEvent): void
		{
			beginClick(this.item, event);
		},
		// The preview starts from the row itself, so closing the viewer brings the focus
		// back to it.
		handleDblclick(event: MouseEvent): void
		{
			openPreviewFromDblclick(this.item, event.currentTarget as HTMLElement, this.windowContainer());
		},
		handlePreviewOpen(initiator: HTMLElement | null): void
		{
			openPreviewFromButton(this.item, initiator, this.windowContainer());
		},
		// The window the viewer shows itself over is the picker popup around this row; a row
		// mounted on its own (a unit test, the showcase page) has none, and the scenario
		// falls back to the page.
		windowContainer(): HTMLElement | null
		{
			return (this.$el as HTMLElement).closest<HTMLElement>('.disk-picker');
		},
	},
	template: `
		<div class="disk-picker-item-row-wrap" :class="rowClass">
			<button
				type="button"
				class="disk-picker-item-row"
				:tabindex="tabIndex"
				:aria-pressed="ariaPressed"
				:aria-disabled="disabled ? 'true' : null"
				:data-composite-id="item.objectId"
				:data-testid="testId"
				@click="handleClick"
				@dblclick="handleDblclick"
			>
				<!-- Mirrors --ui-size-3xl: DiskIcon takes a number, so the token cannot be used here. The
				     scale has no 34px step, and 32 is the nearest one below it. -->
				<BDiskIcon :type="item.iconType" :size="32" :preview-url="item.previewUrl"/>
				<TextMd class="disk-picker-item-row__name">{{ item.name }}</TextMd>
			</button>
			<!-- On a picked row the eye stands on the accent fill, where the neutral content
			     colour of the button would grey out: the token context of the dialog edge is put
			     back over it, and the button repaints itself light without a colour of ours. -->
			<PreviewButton
				:item="item"
				:tab-index="tabIndex"
				:class="{ '--ui-context-edge-dark': selected }"
				@open="handlePreviewOpen"
			/>
		</div>
	`,
});
