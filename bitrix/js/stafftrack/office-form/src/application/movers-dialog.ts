import { Loc, Tag } from 'main.core';
import { AirButtonStyle, Button, ButtonSize } from 'ui.buttons';
import { Dialog } from 'ui.system.dialog';
import { BitrixVue } from 'ui.vue3';
import { type Pinia } from 'ui.vue3.pinia';
import { locMixin } from 'ui.vue3.mixins.loc-mixin';

import { MoversList } from '../component/movers-list/movers-list';
import { useOfficeStaffStore } from '../model/office-staff/office-staff';

export type MoversDialogOptions = {
	pinia: Pinia,
	isRefreshed: boolean,
};

const LIST_SELECTOR = '[data-testid="stafftrack-office-form-movers"]';
// The confirmation names what the form does next: creates the office or saves the edit
const ConfirmKey = Object.freeze({
	create: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CONFIRM',
	createNone: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CONFIRM_NONE',
	edit: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EDIT_CONFIRM',
	editNone: 'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_EDIT_CONFIRM_NONE',
});

// The list loads after the window opens, so its own width would move the window
const DIALOG_WIDTH = 500;

function createButton(textKey: string, style: string, testId: string, onclick: () => void): Button
{
	return new Button({
		text: Loc.getMessage(textKey) ?? '',
		size: ButtonSize.LARGE,
		style,
		useAirDesign: true,
		dataset: { testid: testId },
		// @ts-expect-error ui.buttons types the handler as returning a value; this one answers nothing
		onclick,
	});
}

// Resolves the fingerprint of the movers the employee agreed to move, or null once the window closes otherwise
export function openMoversDialog({ pinia, isRefreshed }: MoversDialogOptions): Promise<string | null>
{
	const staffStore = useOfficeStaffStore(pinia);
	const content = Tag.render`<div></div>`;
	const confirmKey = staffStore.isEdit ? ConfirmKey.edit : ConfirmKey.create;
	const confirmNoneKey = staffStore.isEdit ? ConfirmKey.editNone : ConfirmKey.createNone;

	let loadedFingerprint: string | null = null;
	let confirmedFingerprint: string | null = null;
	let dialog: Dialog | null = null;

	const confirmButton = createButton(
		confirmKey,
		AirButtonStyle.FILLED,
		'stafftrack-office-form-movers-confirm',
		() => {
			confirmedFingerprint = loadedFingerprint;
			dialog?.hide();
		},
	);
	const cancelButton = createButton(
		'STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_CANCEL',
		AirButtonStyle.PLAIN,
		'stafftrack-office-form-movers-cancel',
		() => dialog?.hide(),
	);

	// The window confirms only the list the employee sees, and the list must be the one the form will send
	const syncConfirmButton = (): void => {
		const isEveryoneExcluded = staffStore.moversCount <= 0;
		const isListCurrent = loadedFingerprint !== null && loadedFingerprint === staffStore.preview?.movesFingerprint;

		confirmButton.setText(Loc.getMessage(isEveryoneExcluded ? confirmNoneKey : confirmKey) ?? '');
		confirmButton.setDisabled(!isListCurrent);
	};
	syncConfirmButton();
	const stopSync = staffStore.$subscribe(syncConfirmButton, { flush: 'sync', detached: true });

	const app = BitrixVue.createApp(MoversList, {
		isRefreshed,
		// null while the list loads again from its first page
		onLoaded: (fingerprint: string | null): void => {
			loadedFingerprint = fingerprint;
			syncConfirmButton();
		},
	});
	app.mixin(locMixin);
	app.use(pinia);
	app.mount(content);

	return new Promise((resolve) => {
		dialog = new Dialog({
			title: Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS_TITLE') ?? '',
			content,
			leftButtons: [confirmButton, cancelButton],
			hasOverlay: true,
			// @ts-expect-error ui.system.dialog reads the width but leaves it out of its option types
			width: DIALOG_WIDTH,
		});
		dialog.subscribeOnce('onAfterShow', () => {
			content.querySelector<HTMLElement>(LIST_SELECTOR)?.focus();
		});
		// The form goes on as soon as the window starts closing
		dialog.subscribeOnce('onHide', () => {
			stopSync();
			resolve(confirmedFingerprint);
		});
		dialog.subscribeOnce('onAfterHide', () => {
			app.unmount();
		});
		dialog.show();
	});
}
