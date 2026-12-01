import { Dom, Type } from 'main.core';

const DEFERRED_PHOTO_SELECTOR = 'img[data-src]';
const SHOWCASING_CLASS = 'map-cluster-icon--showcasing';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const OFFICE_SHOWCASE_HOLD_MS = 2000;
export const OFFICE_SHOWCASE_TURN_MS = 850;
export const OFFICE_SHOWCASE_RETURN_MS = 600;
export const OFFICE_SHOWCASE_REST_MS = 4000;

const FEATURE_INSET_PX = 4;
const SLIDE_PX = 90;
const PARKED_SCALE = 0.6;

type MemberBox = {
	centerX: number,
	centerY: number,
	size: number,
};

function lengthOf(element: HTMLElement, property: string): number
{
	const parsed = parseFloat(String(Dom.style(element, property)));

	return Number.isFinite(parsed) ? parsed : 0;
}

function boxOf(member: HTMLElement): MemberBox
{
	const size = lengthOf(member, 'width');

	return {
		centerX: lengthOf(member, 'left') + (size / 2),
		centerY: lengthOf(member, 'top') + (size / 2),
		size,
	};
}

export function isMotionReduced(): boolean
{
	return Type.isFunction(window.matchMedia) && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function fetchDeferredPhotos(member: HTMLElement | undefined): void
{
	member?.querySelectorAll<HTMLImageElement>(DEFERRED_PHOTO_SELECTOR).forEach((image) => {
		const source = image.dataset.src;
		image.removeAttribute('data-src');
		if (source)
		{
			Dom.attr(image, 'src', source);
		}
	});
}

export class ClusterCycle
{
	readonly icon: HTMLElement;
	visible: boolean = false;
	running: boolean = false;
	#members: HTMLElement[];
	#boxes: MemberBox[];
	#disc: number;
	#startDelay: number;
	#onHalt: (cycle: ClusterCycle) => void;
	#timer: ReturnType<typeof setTimeout> | null = null;

	constructor(
		icon: HTMLElement,
		members: HTMLElement[],
		startDelay: number,
		onHalt: (cycle: ClusterCycle) => void,
	)
	{
		this.icon = icon;
		this.#members = members;
		this.#boxes = members.map((member) => boxOf(member));
		this.#disc = lengthOf(icon, 'width');
		this.#startDelay = startDelay;
		this.#onHalt = onHalt;
	}

	start(): void
	{
		this.running = true;
		this.#schedule(this.#startDelay, () => this.#hold());
	}

	stop(): void
	{
		if (this.#timer !== null)
		{
			clearTimeout(this.#timer);
			this.#timer = null;
		}

		if (this.running)
		{
			this.#toRest();
			Dom.removeClass(this.icon, SHOWCASING_CLASS);
		}

		this.running = false;
	}

	#canRun(): boolean
	{
		return this.running && this.visible && this.icon.isConnected && !isMotionReduced();
	}

	#schedule(delay: number, step: () => void): void
	{
		this.#timer = setTimeout(() => {
			this.#timer = null;

			if (!this.#canRun())
			{
				this.stop();
				this.#onHalt(this);

				return;
			}

			step();
		}, delay);
	}

	#hold(): void
	{
		this.#toRest();
		Dom.removeClass(this.icon, SHOWCASING_CLASS);
		fetchDeferredPhotos(this.#members[0]);
		this.#schedule(OFFICE_SHOWCASE_HOLD_MS, () => this.#turn(0));
	}

	#turn(index: number): void
	{
		fetchDeferredPhotos(this.#members[index]);
		fetchDeferredPhotos(this.#members[index + 1]);

		if (index === 0)
		{
			Dom.addClass(this.icon, SHOWCASING_CLASS);
			this.#members.slice(1).forEach((member) => this.#park(member, 1));
		}
		else
		{
			this.#park(this.#members[index - 1], -1);
		}

		this.#feature(index);

		const next = index + 1;
		this.#schedule(OFFICE_SHOWCASE_TURN_MS, () => {
			if (next < this.#members.length)
			{
				this.#turn(next);
			}
			else
			{
				this.#return();
			}
		});
	}

	#return(): void
	{
		this.#toRest();
		this.#schedule(OFFICE_SHOWCASE_RETURN_MS, () => {
			Dom.removeClass(this.icon, SHOWCASING_CLASS);
			this.#schedule(OFFICE_SHOWCASE_REST_MS, () => this.#hold());
		});
	}

	#feature(index: number): void
	{
		const box = this.#boxes[index];
		const half = this.#disc / 2;
		const scale = box.size > 0 ? (this.#disc - (FEATURE_INSET_PX * 2)) / box.size : 1;

		Dom.style(this.#members[index], {
			transform: `translate(${half - box.centerX}px, ${half - box.centerY}px) scale(${scale})`,
			opacity: '1',
		});
	}

	#park(member: HTMLElement, side: number): void
	{
		Dom.style(member, {
			transform: `translate(${side * SLIDE_PX}px, 0px) scale(${PARKED_SCALE})`,
			opacity: '0',
		});
	}

	#toRest(): void
	{
		this.#members.forEach((member) => {
			Dom.style(member, 'transform', null);
			Dom.style(member, 'opacity', null);
		});
	}
}
