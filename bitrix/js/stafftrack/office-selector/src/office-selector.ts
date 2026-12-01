import { Loc, Tag, Text } from 'main.core';
import { Dialog, type DialogOptions, type EntityOptions, type Item } from 'ui.entity-selector';
import { Center as NotificationCenter } from 'ui.notification';

import { checkOfficeSelectorAccess } from './access';

import { type OfficeSelectorItem, type OfficeSelectorOpenOptions } from './types';

export const OFFICE_ENTITY_ID = 'stafftrack-office';
const DIALOG_CONTEXT = 'stafftrack-office-selector';

type Selection = {
	choice: Promise<OfficeSelectorItem[] | null>,
	offices: Promise<OfficeSelectorItem[]> | null,
};

export class OfficeSelector
{
	#selection: Selection | null = null;
	#cancel: (() => void) | null = null;

	open(options: OfficeSelectorOpenOptions = {}): Promise<OfficeSelectorItem[]>
	{
		const selection = this.#select(options);
		selection.offices ??= selection.choice.then((offices) => offices ?? []);

		return selection.offices;
	}

	// Null tells that the user had no list to choose from: it did not load, or close() came first
	choose(options: OfficeSelectorOpenOptions = {}): Promise<OfficeSelectorItem[] | null>
	{
		return this.#select(options).choice;
	}

	close(): void
	{
		this.#cancel?.();
	}

	protected createDialog(options: DialogOptions): Dialog
	{
		return new Dialog(options);
	}

	#select(options: OfficeSelectorOpenOptions): Selection
	{
		if (this.#selection === null)
		{
			this.#selection = { choice: this.#openAfterAccessCheck(options), offices: null };
		}

		return this.#selection;
	}

	async #openAfterAccessCheck(options: OfficeSelectorOpenOptions): Promise<OfficeSelectorItem[] | null>
	{
		let isClosed = false;
		this.#cancel = () => {
			isClosed = true;
		};

		try
		{
			await checkOfficeSelectorAccess();
		}
		catch (error)
		{
			this.#release();

			if (isClosed)
			{
				return null;
			}

			NotificationCenter.notify({ content: Loc.getMessage('STAFFTRACK_OFFICE_SELECTOR_ACCESS_ERROR') ?? '' });

			throw error;
		}

		if (isClosed)
		{
			this.#release();

			return null;
		}

		const excludedIds = this.#normalizeExcludedIds(options.excludedIds ?? []);

		return new Promise((resolve) => {
			const dialog = this.createDialog(this.#buildDialogOptions(options, excludedIds));
			this.#cancel = () => {
				isClosed = true;
				dialog.hide();
			};
			dialog.subscribe('onHide', () => {
				const offices = this.#collectSelectedOffices(dialog, options.multiple ?? false, excludedIds);
				// The list marks the preselected offices only once it has loaded
				const isChosen = !isClosed && (dialog.isLoaded() || offices.length > 0);
				dialog.destroy();
				this.#release();
				resolve(isChosen ? offices : null);
			});
			dialog.show();
		});
	}

	#release(): void
	{
		this.#selection = null;
		this.#cancel = null;
	}

	#collectSelectedOffices(dialog: Dialog, multiple: boolean, excludedIds: number[]): OfficeSelectorItem[]
	{
		const offices = dialog.getSelectedItems()
			.filter((item: Item) => item.getEntityId() === OFFICE_ENTITY_ID)
			.map((item: Item) => ({ id: Number(item.getId()), title: item.getTitle() }))
			.filter((office: OfficeSelectorItem) => !excludedIds.includes(office.id))
		;

		return multiple ? offices : offices.slice(0, 1);
	}

	#normalizeExcludedIds(excludedIds: number[]): number[]
	{
		return excludedIds.filter((id: number) => Number.isInteger(id) && id > 0);
	}

	#buildEntityOptions(excludedIds: number[]): EntityOptions
	{
		const entityOptions: EntityOptions = {
			id: OFFICE_ENTITY_ID,
			dynamicLoad: true,
			dynamicSearch: true,
			dynamicSearchMatchMode: 'all',
		};

		if (excludedIds.length > 0)
		{
			entityOptions.options = { excludedIds };
		}

		return entityOptions;
	}

	#buildDialogOptions(
		{ multiple = false, selectedIds = [], targetNode }: OfficeSelectorOpenOptions,
		excludedIds: number[],
	): DialogOptions
	{
		const emptyTitle = Loc.getMessage('STAFFTRACK_OFFICE_SELECTOR_EMPTY');
		const dialogOptions: Partial<DialogOptions> = {
			targetNode,
			context: DIALOG_CONTEXT,
			entities: [this.#buildEntityOptions(excludedIds)],
			multiple,
			preselectedItems: selectedIds.map((id) => [OFFICE_ENTITY_ID, id]),
			hideOnSelect: !multiple,
			enableSearch: true,
			header: Tag.render`<span>${Text.encode(Loc.getMessage('STAFFTRACK_OFFICE_SELECTOR_TITLE') ?? '')}</span>`,
			recentTabOptions: { id: 'recents', stub: true, stubOptions: { title: emptyTitle } },
			searchTabOptions: { id: 'search', stubOptions: { title: emptyTitle } },
		};

		return dialogOptions as DialogOptions;
	}
}
