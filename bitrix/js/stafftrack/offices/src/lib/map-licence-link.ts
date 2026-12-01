import { Dom, Event, Page } from 'main.core';

import './map-licence-link.css';

export const OSM_LICENCE_URL = 'https://www.openstreetmap.org/copyright';

const OSM_ORIGIN = 'https://www.openstreetmap.org';
const CREDIT_SELECTOR = '.maplibregl-ctrl-attrib-inner';
const LINK_CLASS = 'stafftrack-offices-map-licence';

export class MapLicenceLink
{
	static attach(mapContainer: HTMLElement): void
	{
		const credit = mapContainer.querySelector(CREDIT_SELECTOR);
		if (!(credit instanceof HTMLElement) || Dom.hasClass(credit, LINK_CLASS))
		{
			return;
		}

		Dom.addClass(credit, LINK_CLASS);
		Dom.attr(credit, { role: 'link', tabindex: '0' });
		Event.bind(credit, 'click', MapLicenceLink.#open);
		Event.bind(credit, 'keydown', (event: KeyboardEvent) => {
			if (event.key === 'Enter' && !event.repeat)
			{
				MapLicenceLink.#open();
			}
		});
	}

	static #open(): void
	{
		Page.redirect(OSM_LICENCE_URL, { newTab: true, allowedOrigins: [OSM_ORIGIN] });
	}
}
