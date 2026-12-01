import { Loc, Text } from 'main.core';
import { defineComponent, markRaw, type PropType } from 'ui.vue3';
import { BInput } from 'ui.system.input.vue';
import { TextMd, TextXs } from 'ui.system.typography.vue';
import { FocusZone, LiveAnnouncer } from 'ui.a11y';

import { type OSM } from 'location.osm';

import {
	ADDRESS_MAX_LENGTH,
	AddressLookup,
	type AddressSource,
	type Suggestion,
} from '../../feature/address-lookup/address-lookup';
import { describeFieldControl, getFieldControl } from '../../lib/field-control/field-control';
import { type MapPoint } from '../../model/office-form/types';
import { isSamePoint, MapPicker, type MapPick, type MapView } from '../map-picker/map-picker';

import './address-field.css';

export type AddressValue = {
	text: string,
	point: MapPoint | null,
};

type SourceText = {
	text: string,
	point: MapPoint,
};

type HintKind = 'none' | 'textEdited' | 'pointMoved';

type AddressFieldData = {
	lookup: AddressLookup | null,
	focusZone: FocusZone | null,
	suggestions: Suggestion[],
	activeIndex: number | null,
	// The point the current text refers to, and the last text the source gave with its point
	textPoint: MapPoint | null,
	sourceText: SourceText | null,
	isResolvePending: boolean,
	// The value the field emitted or took last: any other value replaces it from outside
	knownValue: AddressValue,
	baseText: string,
};

const HINT_KEYS: Record<Exclude<HintKind, 'none'>, string> = {
	textEdited: 'STAFFTRACK_OFFICE_FORM_ADDRESS_HINT_TEXT_EDITED',
	pointMoved: 'STAFFTRACK_OFFICE_FORM_ADDRESS_HINT_POINT_MOVED',
};

function isSameValue(first: AddressValue, second: AddressValue): boolean
{
	return first.text === second.text && isSamePoint(first.point, second.point);
}

export const AddressField = defineComponent({
	name: 'StafftrackOfficeFormAddressField',
	components: {
		BInput,
		MapPicker,
		TextMd,
		TextXs,
	},
	props: {
		modelValue: {
			type: Object as PropType<AddressValue>,
			required: true,
		},
		addressSource: {
			type: Object as PropType<AddressSource | null>,
			default: null,
		},
		mapSource: {
			type: Object as PropType<OSM | null>,
			default: null,
		},
		mapView: {
			type: Object as PropType<MapView>,
			required: true,
		},
		error: {
			type: String,
			default: '',
		},
	},
	emits: ['update:modelValue', 'update:addressEdited'],
	setup(): { listId: string, hintId: string, errorId: string }
	{
		const id = Text.getRandom(8).toLowerCase();

		return {
			listId: `stafftrack-office-form-address-list-${id}`,
			hintId: `stafftrack-office-form-address-hint-${id}`,
			errorId: `stafftrack-office-form-address-error-${id}`,
		};
	},
	data(): AddressFieldData
	{
		return {
			lookup: null,
			focusZone: null,
			suggestions: [],
			activeIndex: null,
			textPoint: this.modelValue.point,
			sourceText: null,
			isResolvePending: false,
			knownValue: this.modelValue,
			baseText: this.modelValue.text,
		};
	},
	computed: {
		isListOpen(): boolean
		{
			return this.suggestions.length > 0;
		},
		hintKind(): HintKind
		{
			const { text, point } = this.modelValue;
			if (point === null || text.trim() === '' || this.isResolvePending)
			{
				return 'none';
			}

			if (!isSamePoint(this.textPoint, point))
			{
				return 'pointMoved';
			}

			const { sourceText } = this;
			if (sourceText !== null && isSamePoint(sourceText.point, point) && text !== sourceText.text)
			{
				return 'textEdited';
			}

			return 'none';
		},
		isAddressEdited(): boolean
		{
			return this.modelValue.text.trim() !== this.baseText.trim();
		},
		hintText(): string
		{
			return this.hintKind === 'none' ? '' : Loc.getMessage(HINT_KEYS[this.hintKind]) ?? '';
		},
	},
	watch: {
		modelValue(value: AddressValue): void
		{
			if (isSameValue(value, this.knownValue))
			{
				return;
			}

			this.knownValue = value;
			this.textPoint = value.point;
			this.sourceText = null;
			this.baseText = value.text;
			this.closeList();
			this.lookup?.reset();
		},
		isAddressEdited(isEdited: boolean): void
		{
			this.$emit('update:addressEdited', isEdited);
		},
		hintText(hintText: string): void
		{
			if (hintText)
			{
				LiveAnnouncer.announce(hintText);
			}
		},
	},
	mounted(): void
	{
		if (this.addressSource)
		{
			this.lookup = markRaw(new AddressLookup(this.addressSource, {
				onSuggestions: this.handleSuggestions,
				onSourceText: this.handleSourceText,
				onResolvePendingChange: (isPending: boolean) => {
					this.isResolvePending = isPending;
				},
			}));
		}

		const control = this.getControl();
		control.setAttribute('role', 'combobox');
		control.setAttribute('aria-autocomplete', 'list');
		this.syncControlState();

		this.focusZone = markRaw(new FocusZone(this.$refs.list as HTMLElement, {
			activeDescendantControl: control,
			focusInStrategy: 'initial',
			focusOutBehavior: 'wrap',
			onActiveDescendantChanged: (option: HTMLElement | null) => {
				this.activeIndex = option ? Number(option.dataset.index) : null;
			},
		}));
		this.focusZone.activate();
	},
	updated(): void
	{
		this.syncControlState();
	},
	beforeUnmount(): void
	{
		this.lookup?.destroy();
		this.focusZone?.deactivate();
	},
	methods: {
		focus(): void
		{
			this.getControl().focus();
		},
		getControl(): HTMLInputElement
		{
			return getFieldControl(this.$el);
		},
		syncControlState(): void
		{
			const control = this.getControl();
			control.setAttribute('aria-expanded', String(this.isListOpen));
			describeFieldControl(control, this.error !== '', [
				...(this.error === '' ? [] : [this.errorId]),
				...(this.hintText ? [this.hintId] : []),
			]);
		},
		emitValue(value: AddressValue): void
		{
			this.knownValue = value;
			this.$emit('update:modelValue', value);
		},
		handleInput(event: InputEvent): void
		{
			const control = event.target as HTMLInputElement;
			if (control.value.length > ADDRESS_MAX_LENGTH)
			{
				control.value = control.value.slice(0, ADDRESS_MAX_LENGTH);
			}

			this.textPoint = this.modelValue.point;
			this.emitValue({ text: control.value, point: this.modelValue.point });
			this.lookup?.inputQuery(control.value);
		},
		handleMapPick({ latitude, longitude }: MapPick): void
		{
			const point = { latitude, longitude };

			this.baseText = this.modelValue.text;
			this.emitValue({ text: this.modelValue.text, point });
			this.lookup?.pickMapPoint(point);
		},
		handleSourceText(text: string, point: MapPoint): void
		{
			this.sourceText = { text, point };
			this.textPoint = point;
			this.baseText = text;
			this.emitValue({ text, point });
			LiveAnnouncer.announce(Loc.getMessage('STAFFTRACK_OFFICE_FORM_ADDRESS_FILLED', { '#ADDRESS#': text }) ?? '');
		},
		async handleSuggestions(suggestions: Suggestion[]): Promise<void>
		{
			// An answer that comes after the user has left the field opens nothing
			const isFocused = document.activeElement === this.getControl();
			this.suggestions = isFocused ? suggestions : [];
			if (!this.isListOpen)
			{
				return;
			}

			LiveAnnouncer.announce(Loc.getMessagePlural(
				'STAFFTRACK_OFFICE_FORM_ADDRESS_SUGGESTIONS',
				suggestions.length,
				{ '#COUNT#': String(suggestions.length) },
			) ?? '');

			await this.$nextTick();
			this.focusZone?.refreshElements();
		},
		handleKeydown(event: KeyboardEvent): void
		{
			if (!this.isListOpen)
			{
				return;
			}

			if (event.key === 'Escape')
			{
				// The list closes first, the slider only with the next Escape
				event.preventDefault();
				event.stopPropagation();
				this.closeList();
			}
			else if (event.key === 'Enter' && this.activeIndex !== null)
			{
				event.preventDefault();
				this.pickSuggestion(this.suggestions[this.activeIndex]);
			}
		},
		pickSuggestion(suggestion: Suggestion): void
		{
			this.closeList();
			this.lookup?.pickSuggestion(suggestion);
		},
		closeList(): void
		{
			this.suggestions = [];
			this.activeIndex = null;
		},
	},
	template: `
		<div
			class="stafftrack-office-form-address-field"
			data-testid="stafftrack-office-form-address-field"
			@keydown="handleKeydown"
		>
			<div class="stafftrack-office-form-address-field__control">
				<BInput
					:modelValue="modelValue.text"
					:label="loc('STAFFTRACK_OFFICE_FORM_ADDRESS_LABEL')"
					:ariaLabel="loc('STAFFTRACK_OFFICE_FORM_ADDRESS_LABEL')"
					:error="error"
					stretched
					data-testid="stafftrack-office-form-address"
					@input="handleInput"
					@blur="closeList"
				/>
				<ul
					v-show="isListOpen"
					ref="list"
					:id="listId"
					role="listbox"
					:aria-label="loc('STAFFTRACK_OFFICE_FORM_ADDRESS_SUGGESTIONS_ARIA_LABEL')"
					class="stafftrack-office-form-address-field__list"
					data-testid="stafftrack-office-form-address-suggestions"
				>
					<li
						v-for="(suggestion, index) in suggestions"
						:key="index + suggestion.text"
						role="option"
						tabindex="-1"
						:data-index="index"
						:aria-selected="index === activeIndex"
						class="stafftrack-office-form-address-field__option"
						:class="{ '--active': index === activeIndex }"
						data-testid="stafftrack-office-form-address-suggestion"
						@mousedown.prevent
						@click="pickSuggestion(suggestion)"
					>
						<TextMd>{{ suggestion.text }}</TextMd>
					</li>
				</ul>
			</div>
			<TextXs
				v-if="hintText"
				tag="div"
				:id="hintId"
				class="stafftrack-office-form-address-field__hint"
				data-testid="stafftrack-office-form-address-hint"
			>{{ hintText }}</TextXs>
			<span v-if="error" :id="errorId" hidden>{{ error }}</span>
			<MapPicker
				:source="mapSource"
				:mapView="mapView"
				:point="modelValue.point"
				@pick="handleMapPick"
			/>
		</div>
	`,
});
