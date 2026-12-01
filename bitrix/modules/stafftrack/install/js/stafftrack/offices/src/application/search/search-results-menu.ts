import { Event, Loc, Type } from 'main.core';
import { AvatarRound } from 'ui.avatar';
import { Icon, Outline } from 'ui.icon-set.api.core';
import { Menu, type MenuItemOptions, type MenuOptions } from 'ui.system.menu';
import 'ui.icon-set.outline';

import { type SearchListItem } from '../../lib/search/search-resolver';

const ITEM_VISUAL_SIZE = 24;
const ITEM_ACTION_SELECTOR = '.ui-popup-menu-item-action';
const RESULTS_SECTION_CODE = 'stafftrack-offices-results';

function toMenuVisual(element: HTMLElement): MenuItemOptions['svg']
{
	return element as unknown as MenuItemOptions['svg'];
}

export type SearchResultsMenuOptions = {
	bindElement: HTMLElement,
	onSelect: (item: SearchListItem) => void,
};

export class SearchResultsMenu
{
	#options: SearchResultsMenuOptions;
	#menu: Menu | null = null;

	constructor(options: SearchResultsMenuOptions)
	{
		this.#options = options;

		Event.bind(options.bindElement, 'keydown', this.#handleFieldKeyDown);
	}

	show(items: SearchListItem[]): void
	{
		this.close();

		const options: Partial<MenuOptions> = {
			bindElement: this.#options.bindElement,
			sections: [{
				code: RESULTS_SECTION_CODE,
				title: Loc.getMessage('STAFFTRACK_OFFICES_SEARCH_RESULTS_TITLE') ?? '',
			}] as MenuOptions['sections'],
			items: items.map((item) => this.#createItem(item)) as MenuItemOptions[],
			closeOnItemClick: true,
			focusTrap: { initialFocus: false },
		};

		this.#menu = new Menu(options as MenuOptions);
		this.#menu.show(this.#options.bindElement);
	}

	close(): void
	{
		this.#menu?.destroy();
		this.#menu = null;
	}

	destroy(): void
	{
		this.close();
		Event.unbind(this.#options.bindElement, 'keydown', this.#handleFieldKeyDown);
	}

	#handleFieldKeyDown = (event: KeyboardEvent): void => {
		if (event.key !== 'ArrowDown' || this.#menu?.getPopup()?.isShown() !== true)
		{
			return;
		}

		const firstItem = this.#menu.getPopupContainer().querySelector<HTMLElement>(ITEM_ACTION_SELECTOR);
		if (firstItem === null)
		{
			return;
		}

		event.preventDefault();
		firstItem.focus();
	};

	#createItem(item: SearchListItem): Partial<MenuItemOptions>
	{
		const onClick = (): void => this.#options.onSelect(item);

		if (item.type === 'office')
		{
			return {
				id: `stafftrack-offices-result-office-${item.office.id}`,
				sectionCode: RESULTS_SECTION_CODE,
				title: item.office.title,
				subtitle: item.office.address.value,
				svg: toMenuVisual(new Icon({ icon: Outline.COMPANY, size: ITEM_VISUAL_SIZE }).render()),
				onClick,
			};
		}

		return {
			id: `stafftrack-offices-result-employee-${item.employee.id}`,
			sectionCode: RESULTS_SECTION_CODE,
			title: item.employee.name,
			subtitle: item.office?.title ?? Loc.getMessage('STAFFTRACK_OFFICES_SEARCH_RESULTS_NO_OFFICE') ?? '',
			svg: toMenuVisual(new AvatarRound({
				userName: item.employee.name,
				userpicPath: Type.isStringFilled(item.employee.avatar) ? item.employee.avatar : undefined,
				size: ITEM_VISUAL_SIZE,
			}).getContainer()),
			onClick,
		};
	}
}
