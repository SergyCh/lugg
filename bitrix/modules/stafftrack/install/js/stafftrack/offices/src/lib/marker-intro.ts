import { Dom } from 'main.core';

import { isMotionReduced } from './office-cluster-cycle';

export const MARKER_HOLD_CLASS = 'stafftrack-offices-map--markers-held';
export const MARKER_INTRO_CLASS = 'stafftrack-offices-map--markers-intro';
export const MARKER_ARRIVING_CLASS = 'stafftrack-offices-marker--arriving';
export const MARKER_INTRO_LANDING_MS = 700;
export const MARKER_HOLD_FALLBACK_MS = 5000;

const INTRO_MARKER_SELECTOR = '.ci-office-marker, .stafftrack-offices-cluster-marker';
const ARRIVE_X_PROPERTY = '--stafftrack-offices-arrive-x';
const ARRIVE_Y_PROPERTY = '--stafftrack-offices-arrive-y';

export type MarkerHold = {
	reveal: () => void,
	dispose: () => void,
};

type FlightVector = {
	element: HTMLElement,
	x: number,
	y: number,
};

function centreOf(rect: DOMRect): { x: number, y: number }
{
	return { x: rect.left + (rect.width / 2), y: rect.top + (rect.height / 2) };
}

function clearVectors(elements: HTMLElement[]): void
{
	elements.forEach((element) => {
		Dom.removeClass(element, MARKER_ARRIVING_CLASS);
		Dom.style(element, ARRIVE_X_PROPERTY, null);
		Dom.style(element, ARRIVE_Y_PROPERTY, null);
	});
}

export function startMarkerHold({ container }: { container: HTMLElement }): MarkerHold
{
	let isRevealed = false;
	let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
	let landingTimer: ReturnType<typeof setTimeout> | null = null;
	let flown: HTMLElement[] = [];

	const stopFallback = (): void => {
		if (fallbackTimer !== null)
		{
			clearTimeout(fallbackTimer);
			fallbackTimer = null;
		}
	};

	const land = (): void => {
		landingTimer = null;
		Dom.removeClass(container, MARKER_INTRO_CLASS);
		clearVectors(flown);
		flown = [];
	};

	const reveal = (): void => {
		if (isRevealed)
		{
			return;
		}

		isRevealed = true;
		stopFallback();

		if (isMotionReduced())
		{
			Dom.removeClass(container, MARKER_HOLD_CLASS);

			return;
		}

		const map = centreOf(container.getBoundingClientRect());
		const vectors: FlightVector[] = [...container.querySelectorAll<HTMLElement>(INTRO_MARKER_SELECTOR)]
			.map((element) => {
				const marker = centreOf(element.getBoundingClientRect());

				return { element, x: map.x - marker.x, y: map.y - marker.y };
			})
		;

		vectors.forEach(({ element, x, y }) => {
			Dom.style(element, ARRIVE_X_PROPERTY, `${Math.round(x)}px`);
			Dom.style(element, ARRIVE_Y_PROPERTY, `${Math.round(y)}px`);
			Dom.addClass(element, MARKER_ARRIVING_CLASS);
		});
		flown = vectors.map(({ element }) => element);

		Dom.removeClass(container, MARKER_HOLD_CLASS);
		Dom.addClass(container, MARKER_INTRO_CLASS);
		landingTimer = setTimeout(land, MARKER_INTRO_LANDING_MS);
	};

	fallbackTimer = setTimeout(reveal, MARKER_HOLD_FALLBACK_MS);

	Dom.addClass(container, MARKER_HOLD_CLASS);

	return {
		reveal,
		dispose: (): void => {
			isRevealed = true;
			stopFallback();
			if (landingTimer !== null)
			{
				clearTimeout(landingTimer);
			}

			Dom.removeClass(container, MARKER_HOLD_CLASS);
			land();
		},
	};
}
