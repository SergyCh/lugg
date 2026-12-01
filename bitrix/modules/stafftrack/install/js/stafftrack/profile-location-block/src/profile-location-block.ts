import { ajax, Dom, Event, Loc, Tag, Text, Uri } from 'main.core';
import { SidePanel } from 'main.sidepanel';
import { Line } from 'ui.system.skeleton';

import 'ui.design-tokens';
import 'ui.design-tokens.air';

import { SnapshotPin } from 'stafftrack.snapshot-pin';
import { formatTimeInZone, zoneOffsetOfCheckIn } from 'stafftrack.zone-time';

import './profile-location-block.css';

const GET_BLOCK_ACTION = 'stafftrack.EmployeeLocation.getBlock';
const ROUTE_MODE = 'route';
const OPEN_KEYS = new Set(['Enter', ' ', 'Spacebar']);
const FOCUS_OFFICE_PARAM = 'office_id';

export type LocationBlock = {
	mode: string,
	officeId: number | null,
	officeTitle: string | null,
	address: string | null,
	time: number | null,
	dateCreate: string | null,
	timezoneOffset: number | null,
	snapshotUrl: string | null,
	isRouteAvailable: boolean,
	mapUrl: string,
	avatarUrl?: string | null,
};

export type ProfileLocationBlockOptions = {
	employeeId: number,
};

export class ProfileLocationBlock
{
	#container: HTMLElement;
	#employeeId: number;

	constructor(container: HTMLElement, options: ProfileLocationBlockOptions)
	{
		this.#container = container;
		this.#employeeId = options.employeeId;
	}

	async render(): Promise<boolean>
	{
		const skeleton = this.#renderBlockSkeleton();
		Dom.append(skeleton, this.#container);

		let block: LocationBlock | null = null;
		try
		{
			block = await this.#requestBlock();
		}
		catch (error)
		{
			Dom.remove(skeleton);

			throw error;
		}

		if (block === null)
		{
			Dom.remove(skeleton);

			return false;
		}

		Dom.replace(skeleton, this.#renderBlock(block));

		return true;
	}

	#renderBlockSkeleton(): HTMLElement
	{
		return Tag.render`
			<div
				class="stafftrack-profile-location-block__skeleton"
				data-role="stafftrack-profile-location-skeleton"
			>
				${this.#renderSkeletonLine('stafftrack-profile-location-block__skeleton-title')}
				${this.#renderSkeletonLine('stafftrack-profile-location-block__skeleton-snapshot')}
			</div>
		`;
	}

	#renderSkeletonLine(className: string): HTMLElement
	{
		const line: HTMLElement = Line();
		Dom.addClass(line, className);

		return line;
	}

	async #requestBlock(): Promise<LocationBlock | null>
	{
		const response = await ajax.runAction(GET_BLOCK_ACTION, { data: { employeeId: this.#employeeId } });

		return response?.data?.block ?? null;
	}

	#renderBlock(block: LocationBlock): HTMLElement
	{
		const element = Tag.render`
			<div
				class="stafftrack-profile-location-block --ui-context-content-light"
				data-testid="stafftrack-profile-location-block"
				data-mode="${Text.encode(block.mode)}"
				role="button"
				tabindex="0"
			>
				<div
					class="stafftrack-profile-location-block__title"
					data-role="stafftrack-profile-location-title"
				>${this.#getTitle(block)}</div>
				${this.#renderSnapshot(block)}
				${this.#renderName(block)}
				${this.#renderAddress(block)}
				${this.#renderTime(block)}
			</div>
		`;

		this.#bindOpenMap(element, this.#getMapUrl(block));

		return element;
	}

	#renderSnapshot(block: LocationBlock): HTMLElement
	{
		if (block.snapshotUrl === null)
		{
			return this.#renderSnapshotPlaceholder();
		}

		const skeleton = this.#renderSkeletonLine('stafftrack-profile-location-block__snapshot-skeleton');
		skeleton.dataset.role = 'stafftrack-profile-location-snapshot-skeleton';

		const snapshot = Tag.render<HTMLImageElement>`
			<img
				class="stafftrack-profile-location-block__snapshot"
				alt=""
				data-role="stafftrack-profile-location-snapshot"
				hidden
			>
		`;

		const frame: HTMLElement = Tag.render`
			<div
				class="stafftrack-profile-location-block__snapshot-frame"
				data-role="stafftrack-profile-location-snapshot-frame"
			>${skeleton}${snapshot}</div>
		`;

		Event.bind(snapshot, 'load', () => {
			Dom.remove(skeleton);
			snapshot.hidden = false;
			Dom.append(this.#renderPin(block), frame);
		});
		Event.bind(snapshot, 'error', () => {
			Dom.replace(frame, this.#renderSnapshotPlaceholder());
		});
		snapshot.src = block.snapshotUrl;

		return frame;
	}

	#renderSnapshotPlaceholder(): HTMLElement
	{
		return Tag.render`
			<div
				class="stafftrack-profile-location-block__snapshot stafftrack-profile-location-block__snapshot--empty"
				data-role="stafftrack-profile-location-snapshot-placeholder"
			></div>
		`;
	}

	#renderPin(block: LocationBlock): HTMLElement
	{
		if (block.mode === ROUTE_MODE)
		{
			return SnapshotPin.renderEmployee(block.avatarUrl ?? null);
		}

		return SnapshotPin.renderOffice();
	}

	#renderName(block: LocationBlock): HTMLElement | string
	{
		if (block.officeTitle === null || block.officeTitle === '')
		{
			return '';
		}

		return Tag.render`
			<div
				class="stafftrack-profile-location-block__name"
				data-role="stafftrack-profile-location-name"
			>${Text.encode(block.officeTitle)}</div>
		`;
	}

	#renderAddress(block: LocationBlock): HTMLElement | string
	{
		if (block.address === null || block.address === '')
		{
			return '';
		}

		return Tag.render`
			<div
				class="stafftrack-profile-location-block__address"
				data-role="stafftrack-profile-location-address"
			>${Text.encode(block.address)}</div>
		`;
	}

	#renderTime(block: LocationBlock): HTMLElement | string
	{
		const timeLabel = this.#getTimeLabel(block);
		if (timeLabel === null)
		{
			return '';
		}

		return Tag.render`
			<div
				class="stafftrack-profile-location-block__time"
				data-role="stafftrack-profile-location-time"
			>${timeLabel}</div>
		`;
	}

	#getTitle(block: LocationBlock): string
	{
		const phrase = block.mode === ROUTE_MODE
			? 'STAFFTRACK_PROFILE_LOCATION_BLOCK_TITLE_ROUTE'
			: 'STAFFTRACK_PROFILE_LOCATION_BLOCK_TITLE_OFFICE'
		;

		return Loc.getMessage(phrase) ?? '';
	}

	#getTimeLabel(block: LocationBlock): string | null
	{
		if (block.time === null || block.time <= 0)
		{
			return null;
		}

		const zoneOffset = zoneOffsetOfCheckIn(block) ?? block.timezoneOffset;

		return formatTimeInZone(block.time, zoneOffset) || null;
	}

	#getMapUrl(block: LocationBlock): string
	{
		if (block.mapUrl === '' || block.officeId === null || block.officeId <= 0)
		{
			return block.mapUrl;
		}

		return Uri.addParam(block.mapUrl, { [FOCUS_OFFICE_PARAM]: block.officeId });
	}

	#bindOpenMap(element: HTMLElement, mapUrl: string): void
	{
		if (mapUrl === '')
		{
			return;
		}

		const openMap = (): void => {
			SidePanel.Instance.open(mapUrl, { cacheable: false });
		};

		Event.bind(element, 'click', openMap);
		Event.bind(element, 'keydown', (event: KeyboardEvent) => {
			if (!OPEN_KEYS.has(event.key))
			{
				return;
			}

			event.preventDefault();
			openMap();
		});
	}
}
