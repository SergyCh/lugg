import { Loc, Tag } from 'main.core';
import { EventEmitter } from 'main.core.events';
import { type Slider, type SliderEvent } from 'main.sidepanel';
import { AirButtonStyle, Button, ButtonSize } from 'ui.buttons';
import { Layout } from 'ui.sidepanel.layout';
import { Dialog } from 'ui.system.dialog';
import { BitrixVue } from 'ui.vue3';
import { createPinia } from 'ui.vue3.pinia';
import { locMixin } from 'ui.vue3.mixins.loc-mixin';

import { FormMode, FormModes } from '../const/form-mode';
import { startStaffEdit } from '../feature/edit-staff/edit-staff';
import { startOfficeEdit } from '../feature/save-office/save-office';
import { useOfficeFormStore } from '../model/office-form/office-form';
import { useOfficeStaffStore, type OfficeStaffStore } from '../model/office-staff/office-staff';

import { App } from './app';
import { type OfficeFormOptions } from './types';

type OfficeFormStore = ReturnType<typeof useOfficeFormStore>;

const SLIDER_CLOSE_EVENT = 'SidePanel.Slider:onClose';

export class OfficeForm
{
	static async renderToSlider(slider: Slider, options: OfficeFormOptions): Promise<HTMLElement>
	{
		const contentContainer = Tag.render`<div></div>`;
		const footerContainer = Tag.render`<div></div>`;

		const pinia = createPinia();
		const store = useOfficeFormStore(pinia);
		const staffStore = useOfficeStaffStore(pinia);
		if (options.mode === FormMode.Edit)
		{
			// The office comes from the offices page frame, which may go away while the form is open
			const office = JSON.parse(JSON.stringify(options.office));
			startOfficeEdit(store, office);
			startStaffEdit(staffStore, office);
		}
		else
		{
			store.init(options.initialValues);
		}

		const app = BitrixVue.createApp(App, { options, slider, footerContainer });
		app.mixin(locMixin);
		app.use(pinia);
		app.mount(contentContainer);

		const handleClose = OfficeForm.#createCloseGuard(slider, store, staffStore);
		EventEmitter.subscribe(slider, SLIDER_CLOSE_EVENT, handleClose, { compatMode: true });

		EventEmitter.subscribeOnce(slider, 'SidePanel.Slider:onDestroy', () => {
			EventEmitter.unsubscribe(slider, SLIDER_CLOSE_EVENT, handleClose);
			app.unmount();
		});

		const title = Loc.getMessage(FormModes[options.mode].titleKey) ?? '';
		// The slider names its dialog by its own title, not by the one the layout draws
		slider.setTitle(title);

		return Layout.createContent({
			title,
			design: {
				section: false,
				alignButtonsLeft: true,
			},
			content: () => contentContainer,
			buttons: () => [footerContainer],
		} as unknown as Parameters<typeof Layout.createContent>[0]);
	}

	// Edge, Escape and the cancel button all ask the slider to close; unsaved changes stop them for a confirmation.
	// While the office is being saved they are refused: the page learns about the office only from an open slider
	static #createCloseGuard(
		slider: Slider,
		store: OfficeFormStore,
		staffStore: OfficeStaffStore,
	): (event: SliderEvent) => void
	{
		let isCloseConfirmed = false;
		let dialog: Dialog | null = null;

		const confirmClose = (): void => {
			isCloseConfirmed = true;
			dialog?.hide();
			slider.close();
		};

		return (event: SliderEvent): void => {
			if (store.isSaved)
			{
				return;
			}

			if (store.isSaving)
			{
				event.denyAction();

				return;
			}

			if (isCloseConfirmed || !(store.hasUnsavedChanges || staffStore.hasUnsavedChanges))
			{
				return;
			}

			event.denyAction();
			if (dialog !== null)
			{
				return;
			}

			dialog = new Dialog({
				title: Loc.getMessage('STAFFTRACK_OFFICE_FORM_CLOSE_CONFIRM_TITLE') ?? '',
				content: Tag.render`<div data-testid="stafftrack-office-form-close-dialog">${Loc.getMessage('STAFFTRACK_OFFICE_FORM_CLOSE_CONFIRM_TEXT') ?? ''}</div>`,
				leftButtons: [
					OfficeForm.#createDialogButton({
						textKey: 'STAFFTRACK_OFFICE_FORM_CLOSE_CONFIRM_BUTTON',
						style: AirButtonStyle.FILLED,
						testId: 'stafftrack-office-form-close-confirm',
						onclick: confirmClose,
					}),
					OfficeForm.#createDialogButton({
						textKey: 'STAFFTRACK_OFFICE_FORM_CANCEL_BUTTON',
						style: AirButtonStyle.PLAIN,
						testId: 'stafftrack-office-form-close-cancel',
						onclick: () => dialog?.hide(),
					}),
				],
				hasOverlay: true,
			});
			dialog.subscribe('onHide', () => {
				dialog = null;
			});
			dialog.show();
		};
	}

	static #createDialogButton(options: { textKey: string, style: string, testId: string, onclick: () => void }): Button
	{
		return new Button({
			text: Loc.getMessage(options.textKey) ?? '',
			size: ButtonSize.LARGE,
			style: options.style,
			useAirDesign: true,
			dataset: { testid: options.testId },
			// @ts-expect-error ui.buttons types the handler as returning a value; this one answers nothing
			onclick: options.onclick,
		});
	}
}
