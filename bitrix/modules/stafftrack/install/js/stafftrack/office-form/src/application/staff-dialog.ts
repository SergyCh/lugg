import { Loc, Tag } from 'main.core';
import { EventEmitter } from 'main.core.events';
import { type Slider } from 'main.sidepanel';
import { AirButtonStyle, Button, ButtonSize } from 'ui.buttons';
import { Dialog } from 'ui.system.dialog';
import { BitrixVue } from 'ui.vue3';
import { type Pinia } from 'ui.vue3.pinia';
import { locMixin } from 'ui.vue3.mixins.loc-mixin';

import { StaffMembers } from '../component/staff-members/staff-members';

export type StaffDialogOptions = {
	pinia: Pinia,
	slider: Slider,
};

type StaffMembersInstance = {
	flushSelection(): void,
	focus(): void,
};

// The same width as the window of the movers: the staff loads after the window opens
const DIALOG_WIDTH = 500;

const SLIDER_CLOSE_START_EVENT = 'SidePanel.Slider:onCloseStart';

// The changes stay in the form whichever way the window closes: they go to the server only with the office
export function openStaffDialog({ pinia, slider }: StaffDialogOptions): Promise<void>
{
	const content = Tag.render`<div></div>`;

	const app = BitrixVue.createApp(StaffMembers);
	app.mixin(locMixin);
	app.use(pinia);
	const members = app.mount(content) as unknown as StaffMembersInstance;

	let dialog: Dialog | null = null;
	const hide = (): void => {
		dialog?.hide();
	};

	const doneButton = new Button({
		text: Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_DONE') ?? '',
		size: ButtonSize.LARGE,
		style: AirButtonStyle.FILLED,
		useAirDesign: true,
		dataset: { testid: 'stafftrack-office-form-staff-done' },
		// @ts-expect-error ui.buttons types the handler as returning a value; this one answers nothing
		onclick: () => dialog?.hide(),
	});

	return new Promise((resolve) => {
		dialog = new Dialog({
			title: Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_EDIT_TITLE') ?? '',
			content,
			leftButtons: [doneButton],
			hasOverlay: true,
			// @ts-expect-error ui.system.dialog reads the width but leaves it out of its option types
			width: DIALOG_WIDTH,
		});
		dialog.subscribeOnce('onAfterShow', () => {
			members.focus();
		});
		// The selector reports its tags only after its closing animation, and the form goes on at once
		dialog.subscribeOnce('onHide', () => {
			EventEmitter.unsubscribe(slider, SLIDER_CLOSE_START_EVENT, hide);
			members.flushSelection();
			resolve();
		});
		dialog.subscribeOnce('onAfterHide', () => {
			app.unmount();
		});
		// The window goes away with the form: a closing slider leaves nothing over the page
		EventEmitter.subscribe(slider, SLIDER_CLOSE_START_EVENT, hide);
		dialog.show();
	});
}
