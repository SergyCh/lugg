import { Dom, Event, Tag, Uri } from 'main.core';
import { SidePanel } from 'main.sidepanel';
import { Line } from 'ui.system.skeleton';

import 'ui.design-tokens';
import 'ui.design-tokens.air';
import 'ui.icon-set.outline';

import { SnapshotPin } from 'stafftrack.snapshot-pin';

import { requestLastPointSnapshot, requestOfficeSnapshot } from './lib/snapshot-api';

import './style.css';

const CARD_SELECTOR = '[data-testid="stafftrack-employee-office-card"]';
const PLACEHOLDER_SELECTOR = '[data-role="stafftrack-employee-office-snapshot-placeholder"]';
const SNAPSHOT_ROLE = 'stafftrack-employee-office-snapshot';
const SNAPSHOT_SELECTOR = `[data-role="${SNAPSHOT_ROLE}"]`;
const FRAME_SELECTOR = '[data-role="stafftrack-employee-office-snapshot-frame"]';
const PIN_SELECTOR = '[data-role="stafftrack-snapshot-pin"]';
const SNAPSHOT_CLASS = 'stafftrack-employee-office-card__snapshot';
const SKELETON_CLASS = 'stafftrack-employee-office-card__snapshot-skeleton';
const ROUTE_MODE = 'route';
const OPEN_KEYS = new Set(['Enter', ' ', 'Spacebar']);
const FOCUS_OFFICE_PARAM = 'office_id';

export class ProfileOfficeCard
{
	static #requestedEmployees: Set<number> = new Set();

	static init(container: HTMLElement): void
	{
		this.#pinSnapshot(container);

		const mapUrl = this.#getMapUrl(container);

		if (mapUrl === '')
		{
			return;
		}

		const openMap = (): void => {
			SidePanel.Instance.open(mapUrl, { cacheable: false });
		};

		Event.bind(container, 'click', openMap);
		Event.bind(container, 'keydown', (event: KeyboardEvent) => {
			if (!OPEN_KEYS.has(event.key))
			{
				return;
			}

			event.preventDefault();
			openMap();
		});
	}

	static #getMapUrl(container: HTMLElement): string
	{
		const mapUrl = container.dataset.mapUrl ?? '';
		const officeId = Number(container.dataset.officeId);

		if (mapUrl === '' || !Number.isInteger(officeId) || officeId <= 0)
		{
			return mapUrl;
		}

		return Uri.addParam(mapUrl, { [FOCUS_OFFICE_PARAM]: officeId });
	}

	static requestSnapshot(employeeId: number): void
	{
		if (!Number.isInteger(employeeId) || employeeId <= 0)
		{
			return;
		}

		if (this.#requestedEmployees.has(employeeId))
		{
			return;
		}

		const card = this.#findCard(employeeId);
		if (card !== null && card.dataset.mode !== ROUTE_MODE)
		{
			return;
		}

		this.#requestedEmployees.add(employeeId);

		if (card === null)
		{
			void this.#orderOfficeSnapshot(employeeId);

			return;
		}

		void this.#drawLastPointSnapshot(card, employeeId);
	}

	static #findCard(employeeId: number): HTMLElement | null
	{
		return document.querySelector(`${CARD_SELECTOR}[data-employee-id="${employeeId}"]`);
	}

	static async #orderOfficeSnapshot(employeeId: number): Promise<void>
	{
		if (await requestOfficeSnapshot(employeeId) === null)
		{
			this.#requestedEmployees.delete(employeeId);
		}
	}

	static async #drawLastPointSnapshot(card: HTMLElement, employeeId: number): Promise<void>
	{
		const placeholder: HTMLElement | null = card.querySelector(PLACEHOLDER_SELECTOR);
		if (placeholder === null)
		{
			return;
		}

		const skeleton = this.#renderSkeleton();
		Dom.append(skeleton, placeholder);

		const snapshotUrl = await requestLastPointSnapshot(employeeId);

		Dom.remove(skeleton);

		if (snapshotUrl === null)
		{
			this.#requestedEmployees.delete(employeeId);

			return;
		}

		Dom.replace(placeholder, this.#renderSnapshot(snapshotUrl));
		this.#pinSnapshot(card);
	}

	static #pinSnapshot(card: HTMLElement): void
	{
		const snapshot: HTMLImageElement | null = card.querySelector(SNAPSHOT_SELECTOR);
		const frame: HTMLElement | null = card.querySelector(FRAME_SELECTOR);
		if (snapshot === null || frame === null)
		{
			return;
		}

		const placePin = (): void => {
			if (frame.querySelector(PIN_SELECTOR) === null)
			{
				Dom.append(this.#renderPin(card), frame);
			}
		};

		if (snapshot.complete && snapshot.naturalWidth > 0)
		{
			placePin();

			return;
		}

		Event.bind(snapshot, 'load', placePin);
	}

	static #renderPin(card: HTMLElement): HTMLElement
	{
		if (card.dataset.mode === ROUTE_MODE)
		{
			return SnapshotPin.renderPoint();
		}

		return SnapshotPin.renderOffice();
	}

	static #renderSkeleton(): HTMLElement
	{
		const skeleton: HTMLElement = Line();
		Dom.addClass(skeleton, SKELETON_CLASS);

		return skeleton;
	}

	static #renderSnapshot(snapshotUrl: string): HTMLImageElement
	{
		const snapshot = Tag.render<HTMLImageElement>`
			<img class="${SNAPSHOT_CLASS}" alt="" data-role="${SNAPSHOT_ROLE}">
		`;
		snapshot.src = snapshotUrl;

		return snapshot;
	}
}
