import { Text } from 'main.core';
import { type BaseEvent } from 'main.core.events';
import { DateTimeFormat } from 'main.date';
import { defineComponent } from 'ui.vue3';
import { createUtcDate, DatePicker, DatePickerEvent } from 'ui.date-picker';
import { BIcon, Outline } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import { BInput } from 'ui.system.input.vue';

import { describeFieldControl, getFieldControl } from '../../lib/field-control/field-control';

import './work-time-field.css';

type WorkTimeEnd = 'from' | 'to';

type FieldInput = {
	$el: HTMLElement,
	focus(): void,
};

type WorkTimeFieldSetup = {
	ENDS: ReadonlyArray<WorkTimeEnd>,
	LABEL_KEYS: Record<WorkTimeEnd, string>,
	CLEAR_KEYS: Record<WorkTimeEnd, string>,
	Outline: typeof Outline,
	pickers: Map<WorkTimeEnd, DatePicker>,
	errorId: string,
};

const MINUTES_IN_HOUR = 60;

const ENDS: ReadonlyArray<WorkTimeEnd> = ['from', 'to'];

const LABEL_KEYS: Record<WorkTimeEnd, string> = {
	from: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_FROM_LABEL',
	to: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_TO_LABEL',
};

const CLEAR_KEYS: Record<WorkTimeEnd, string> = {
	from: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_FROM_CLEAR',
	to: 'STAFFTRACK_OFFICE_FORM_WORK_TIME_TO_CLEAR',
};

const PICKER_OPENING_KEYS = new Set(['Enter', ' ', 'ArrowDown']);

function toDate(minutes: number): Date
{
	return createUtcDate(2000, 0, 1, Math.floor(minutes / MINUTES_IN_HOUR), minutes % MINUTES_IN_HOUR);
}

function toMinutes(date: Date): number
{
	return date.getUTCHours() * MINUTES_IN_HOUR + date.getUTCMinutes();
}

export const WorkTimeField = defineComponent({
	name: 'StafftrackOfficeFormWorkTimeField',
	components: {
		BIcon,
		BInput,
	},
	props: {
		from: {
			type: Number,
			default: null,
		},
		to: {
			type: Number,
			default: null,
		},
		error: {
			type: String,
			default: '',
		},
	},
	emits: ['update:from', 'update:to'],
	setup(): WorkTimeFieldSetup
	{
		return {
			ENDS,
			LABEL_KEYS,
			CLEAR_KEYS,
			Outline,
			// Pickers stay out of the reactive state: Vue proxies break their private fields
			pickers: new Map<WorkTimeEnd, DatePicker>(),
			errorId: `stafftrack-office-form-work-time-error-${Text.getRandom(8).toLowerCase()}`,
		};
	},
	mounted(): void
	{
		this.syncControls();
	},
	updated(): void
	{
		this.syncControls();
	},
	beforeUnmount(): void
	{
		this.pickers.forEach((picker: DatePicker) => picker.destroy());
	},
	methods: {
		focus(): void
		{
			this.getInput(this.from === null ? 'from' : 'to').focus();
		},
		getInput(end: WorkTimeEnd): FieldInput
		{
			return (this.$refs[end] as FieldInput[])[0];
		},
		syncControls(): void
		{
			ENDS.forEach((end: WorkTimeEnd) => {
				const control = getFieldControl(this.getInput(end).$el);
				control.setAttribute('aria-haspopup', 'dialog');
				describeFieldControl(control, this.error !== '', this.error === '' ? [] : [this.errorId]);
			});
		},
		formatTime(minutes: number | null): string
		{
			if (minutes === null)
			{
				return '';
			}

			return DateTimeFormat.format(DateTimeFormat.getFormat('SHORT_TIME_FORMAT'), toDate(minutes), null, true);
		},
		handleKeydown(event: KeyboardEvent, end: WorkTimeEnd): void
		{
			if (PICKER_OPENING_KEYS.has(event.key))
			{
				event.preventDefault();
				this.openPicker(end);
			}
		},
		clear(end: WorkTimeEnd): void
		{
			// The button disappears with the value, so the focus goes back to its field
			this.getInput(end).focus();
			this.$emit(`update:${end}`, null);
		},
		openPicker(end: WorkTimeEnd): void
		{
			const picker = this.getPicker(end);
			const minutes: number | null = this[end];

			if (minutes === null)
			{
				picker.deselectAll({ emitEvents: false });
			}
			else
			{
				picker.selectDate(toDate(minutes), { emitEvents: false });
			}

			picker.show();
		},
		getPicker(end: WorkTimeEnd): DatePicker
		{
			let picker = this.pickers.get(end);
			if (!picker)
			{
				picker = new DatePicker({
					targetNode: this.getInput(end).$el,
					type: 'time',
					selectionMode: 'single',
					events: {
						[DatePickerEvent.SELECT]: (event: BaseEvent) => {
							this.$emit(`update:${end}`, toMinutes(event.getData().date));
						},
					},
				});
				this.pickers.set(end, picker);
			}

			return picker;
		},
	},
	template: `
		<div class="stafftrack-office-form-work-time-field" data-testid="stafftrack-office-form-work-time">
			<div v-for="end in ENDS" :key="end" class="stafftrack-office-form-work-time-field__end">
				<BInput
					:ref="end"
					:modelValue="formatTime($props[end])"
					:label="loc(LABEL_KEYS[end])"
					:ariaLabel="loc(LABEL_KEYS[end])"
					:error="end === 'to' ? error : ''"
					readonly
					:data-testid="'stafftrack-office-form-work-time-' + end"
					@click="openPicker(end)"
					@keydown="handleKeydown($event, end)"
				/>
				<button
					v-if="$props[end] !== null"
					type="button"
					class="stafftrack-office-form-work-time-field__clear"
					:aria-label="loc(CLEAR_KEYS[end])"
					:data-testid="'stafftrack-office-form-work-time-' + end + '-clear'"
					@click="clear(end)"
				>
					<BIcon
						:name="Outline.CROSS_L"
						:size="20"
						color="var(--ui-color-base-3)"
						class="stafftrack-office-form-work-time-field__clear-icon"
					/>
				</button>
			</div>
			<span v-if="error" :id="errorId" hidden>{{ error }}</span>
		</div>
	`,
});
