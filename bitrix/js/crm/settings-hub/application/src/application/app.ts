import { Loc, Type } from 'main.core';
import { Center } from 'ui.notification';
import { BitrixVue } from 'ui.vue3';

import { CrmSettingsHubRoot } from '../component/root/root';
import { hydrateSettingsPresentation } from '../infrastructure/service/settings/mappers';
import { SettingsService } from '../infrastructure/service/settings/settings-service';

export class App
{
	static #application: ReturnType<typeof BitrixVue.createApp> | null = null;

	static start(container: HTMLElement, bootstrap: unknown): void
	{
		if (!Type.isElementNode(container))
		{
			throw new TypeError('App.start expects an existing DOM element');
		}

		const settingsState = hydrateSettingsPresentation(bootstrap);
		const settingsService = new SettingsService();
		this.stop();
		this.#application = BitrixVue.createApp(CrmSettingsHubRoot, {
			settingsState,
			settingsService,
			onUpdateError: (): void => {
				Center.notify({
					content: Loc.getMessage('CRM_SETTINGS_HUB_SAVE_ERROR') ?? '',
					autoHideDelay: 5000,
				});
			},
		});

		try
		{
			this.#application.mount(container);
		}
		catch (error)
		{
			this.stop();

			throw error;
		}
	}

	static stop(): void
	{
		try
		{
			this.#application?.unmount();
		}
		finally
		{
			this.#application = null;
		}
	}
}
