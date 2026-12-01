import { Event, Loc } from 'main.core';
import { type BaseEvent } from 'main.core.events';
import { type PositionEvent } from 'main.popup';
import { AirButtonStyle, Button, ButtonSize, type ButtonOptions } from 'ui.buttons';
import { Menu, type MenuItemOptions, type MenuOptions } from 'ui.system.menu';

import { readRouteEnvironment } from '../../lib/route/route-environment';
import {
	getRouteServices,
	type RouteDestination,
	type RouteEnvironment,
	type RouteService,
	type RouteServiceId,
} from '../../lib/route/route-services';

const ROUTE_BUTTON_TEST_ID = 'stafftrack-offices-detail-route';
const ROUTE_MENU_CLASS = 'stafftrack-offices-route-menu';

type MenuSide = 'below' | 'above';

const ROUTE_SERVICE_PHRASES: Record<RouteServiceId, string> = {
	yandex: 'STAFFTRACK_OFFICES_DETAIL_ROUTE_YANDEX',
	google: 'STAFFTRACK_OFFICES_DETAIL_ROUTE_GOOGLE',
	apple: 'STAFFTRACK_OFFICES_DETAIL_ROUTE_APPLE',
};

export type OfficeRouteButtonOptions = {
	destination: RouteDestination,
	onMenuToggle: (isShown: boolean) => void,
	getMenuContainer?: () => HTMLElement | null,
	readEnvironment?: () => RouteEnvironment,
	openUrl?: (url: string) => void,
};

function openInNewTab(url: string): void
{
	window.open(url, '_blank', 'noopener');
}

export class OfficeRouteButton
{
	#options: OfficeRouteButtonOptions;
	#readEnvironment: () => RouteEnvironment;
	#openUrl: (url: string) => void;
	#button: Button | null = null;
	#menu: Menu | null = null;
	#menuSide: MenuSide | null = null;

	constructor(options: OfficeRouteButtonOptions)
	{
		this.#options = options;
		this.#readEnvironment = options.readEnvironment ?? readRouteEnvironment;
		this.#openUrl = options.openUrl ?? openInNewTab;
	}

	render(): HTMLElement
	{
		if (this.#button === null)
		{
			const buttonOptions: Partial<ButtonOptions> = {
				useAirDesign: true,
				text: Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ROUTE') ?? '',
				style: AirButtonStyle.FILLED,
				size: ButtonSize.SMALL,
				wide: true,
				dataset: { testid: ROUTE_BUTTON_TEST_ID },
			};

			this.#button = new Button(buttonOptions as ButtonOptions);
			Event.bind(this.#button.getContainer(), 'click', this.#handleClick);
		}

		return this.#button.render();
	}

	adjustMenuPosition(): void
	{
		if (this.#menu?.getPopup()?.isShown())
		{
			this.#menu.adjustPositionTree();
		}
	}

	destroy(): void
	{
		this.#dropMenu();

		if (this.#button !== null)
		{
			Event.unbind(this.#button.getContainer(), 'click', this.#handleClick);
			this.#button = null;
		}
	}

	#handleClick = (event: MouseEvent): void => {
		if (this.#menu?.getPopup()?.isShown())
		{
			this.#menu.close();

			return;
		}

		const services = getRouteServices(this.#readEnvironment(), this.#options.destination);
		if (services.length === 1)
		{
			this.#openUrl(services[0].url);

			return;
		}

		this.#showMenu(event.currentTarget as HTMLElement, services);
	};

	#showMenu(bindElement: HTMLElement, services: RouteService[]): void
	{
		this.#dropMenu();

		const container = this.#options.getMenuContainer?.() ?? null;
		const menuOptions: Partial<MenuOptions> = {
			bindElement,
			targetContainer: container ?? undefined,
			className: ROUTE_MENU_CLASS,
			items: services.map((service) => this.#createItem(service)) as MenuItemOptions[],
			closeOnItemClick: true,
			autoHideHandler: (event: MouseEvent): boolean => {
				const target = event.target as Node;

				return !bindElement.contains(target) && !menu.getPopup()?.getPopupContainer()?.contains(target);
			},
			events: {
				onShow: (): void => this.#options.onMenuToggle(true),
				onClose: (): void => this.#options.onMenuToggle(false),
				onBeforeAdjustPosition: (event: BaseEvent): void => {
					this.#placeMenu(event as PositionEvent, bindElement, container);
				},
			},
		};
		const menu = new Menu(menuOptions as MenuOptions);

		this.#menu = menu;
		menu.show(bindElement);
	}

	#placeMenu(event: PositionEvent, bindElement: HTMLElement, container: HTMLElement | null): void
	{
		const popupContainer = this.#menu?.getPopup()?.getPopupContainer();

		if (container === null || !popupContainer)
		{
			return;
		}

		const origin = container.getBoundingClientRect();
		const button = bindElement.getBoundingClientRect();
		const height = popupContainer.offsetHeight;

		if (this.#menuSide === null)
		{
			const fitsBelow = button.bottom + height <= origin.bottom;
			const fitsAbove = button.top - height >= origin.top;

			this.#menuSide = !fitsBelow && fitsAbove ? 'above' : 'below';
		}

		event.left = button.left - origin.left;
		event.top = this.#menuSide === 'below'
			? button.bottom - origin.top
			: button.top - origin.top - height
		;
	}

	#createItem(service: RouteService): Partial<MenuItemOptions>
	{
		return {
			id: service.id,
			title: Loc.getMessage(ROUTE_SERVICE_PHRASES[service.id]) ?? '',
			dataset: { testid: `${ROUTE_BUTTON_TEST_ID}-${service.id}` },
			onClick: (): void => this.#openUrl(service.url),
		};
	}

	#dropMenu(): void
	{
		this.#menu?.destroy();
		this.#menu = null;
		this.#menuSide = null;
	}
}
