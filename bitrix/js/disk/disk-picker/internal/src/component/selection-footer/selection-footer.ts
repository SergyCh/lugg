import { Loc } from 'main.core';
import { LiveAnnouncer } from 'ui.a11y';
import { Outline } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import { defineComponent } from 'ui.vue3';
import { AirButtonStyle, Button, ButtonSize } from 'ui.vue3.components.button';
import { CounterStyle } from 'ui.cnt';

import { SelectionMode } from '../../const/picker';
import { submitSelection } from '../../feature/confirm-selection/confirm-selection';
import { useSelectionStore } from '../../model/selection/selection';
import { useSessionStore } from '../../model/session/session';

import './selection-footer.css';

// Footer actions: Confirm is disabled while the set is empty and carries the only
// count of it once something is picked; the reset cross next to Confirm empties the
// whole set and appears only once there is something to reset and nothing is being
// confirmed, so an empty set keeps no control that does nothing and a confirmation in
// flight keeps none that no longer changes its outcome; Cancel closes without passing
// files. The design-system button carries the air styling, the counter and the icon;
// no custom buttons are built here. The cross glyph goes through leftIcon:
// collapsedIcon takes ButtonIcon class names only, and an icon-set name leaves the
// button with an empty mask. Its hint is the native title of the wrapper around it: the
// button component does not pass a title through to its element, and the tooltip a
// collapsed button raises from its own text is both too loud for a cross and lost in
// Firefox from the second hover on. An ancestor with a title takes that built-in tooltip
// out of the way, so the hint is shown once and by the browser alone.
export const SelectionFooter = defineComponent({
	name: 'DiskPickerSelectionFooter',
	components: {
		Button,
	},
	setup(): Object
	{
		return { AirButtonStyle, ButtonSize, CounterStyle, Outline };
	},
	computed: {
		count(): number
		{
			return useSelectionStore().count;
		},
		canConfirm(): boolean
		{
			return useSelectionStore().canConfirm;
		},
		confirming(): boolean
		{
			return useSessionStore().confirming;
		},
		confirmText(): string
		{
			return this.canConfirm ? this.loc('DISK_PICKER_CONFIRM') : this.loc('DISK_PICKER_CONFIRM_EMPTY');
		},
		// Single mode has nothing to reset: the next click replaces the one picked file.
		multipleMode(): boolean
		{
			return useSessionStore().constraints.selectionMode === SelectionMode.Multiple;
		},
	},
	methods: {
		loc(messageCode: string): string
		{
			return Loc.getMessage(messageCode) ?? '';
		},
		handleCancel(): void
		{
			useSessionStore().callbacks.requestCancel();
		},
		handleConfirm(): void
		{
			void submitSelection(useSessionStore().callbacks);
		},
		handleReset(): void
		{
			// A confirmation in flight holds its own copy of the ids and hands them to the
			// host whatever the store says afterwards, so an emptied set would not stop the
			// files from being attached.
			if (this.confirming)
			{
				return;
			}

			// The cross takes itself off the footer together with the set it empties, and
			// confirm next to it turns disabled at the same moment, so the focus is parked on
			// the footer itself: it stays in the window, Tab goes on from here, and a held
			// Enter that repeats after the cross is gone activates nothing.
			this.focusFooter();
			useSelectionStore().clear();
			// An emptied set is a state change nothing on screen reports: the counter it
			// was written in leaves with the disabled confirm button.
			LiveAnnouncer.announce(this.loc('DISK_PICKER_RESET_SELECTION_DONE'));
		},
		focusFooter(): void
		{
			(this.$refs.root as HTMLElement | null)?.focus();
		},
	},
	template: `
		<div ref="root" class="disk-picker-selection-footer" tabindex="-1">
			<Button
				:text="confirmText"
				:style="AirButtonStyle.FILLED"
				:size="ButtonSize.LARGE"
				:disabled="!canConfirm"
				:loading="confirming"
				:right-counter-value="count"
				:right-counter-color="CounterStyle.FILLED_INVERTED"
				:dataset="{ testid: 'universal-disk-picker-confirm-btn' }"
				@click="handleConfirm"
			/>
			<span
				v-if="multipleMode && canConfirm && !confirming"
				class="disk-picker-selection-footer__reset"
				:title="loc('DISK_PICKER_RESET_SELECTION')"
			>
				<Button
					:text="loc('DISK_PICKER_RESET_SELECTION')"
					:style="AirButtonStyle.PLAIN_NO_ACCENT"
					:size="ButtonSize.SMALL"
					:left-icon="Outline.CROSS_M"
					collapsed
					:dataset="{ testid: 'universal-disk-picker-reset-selection-btn' }"
					@click="handleReset"
				/>
			</span>
			<Button
				:text="loc('DISK_PICKER_CANCEL')"
				:style="AirButtonStyle.PLAIN"
				:size="ButtonSize.LARGE"
				:dataset="{ testid: 'universal-disk-picker-cancel-btn' }"
				@click="handleCancel"
			/>
		</div>
	`,
});
