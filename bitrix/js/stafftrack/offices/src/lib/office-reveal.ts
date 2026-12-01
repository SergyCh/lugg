export type RevealRect = {
	left: number,
	top: number,
	width: number,
	height: number,
};

export type RevealShift = {
	dx: number,
	dy: number,
};

export type RevealInput = {
	map: RevealRect,
	marker: RevealRect,
	popup: RevealRect | null,
	popupFollowsMarker: boolean,
	onlyWhenHidden?: boolean,
};

export const REVEAL_TOP_INSET = 72;
export const REVEAL_GAP = 16;
export const REVEAL_TOLERANCE = 8;
export const REVEAL_DURATION_MS = 350;

export function planOfficeReveal(input: RevealInput): RevealShift | null
{
	const { map, marker, onlyWhenHidden } = input;

	if (map.width <= 0 || map.height <= 0)
	{
		return null;
	}

	if (onlyWhenHidden === true && !isHidden(input))
	{
		return null;
	}

	const dx = ((map.width - marker.width) / 2) - (marker.left - map.left);
	const dy = targetTop(input) - (marker.top - map.top);

	if (Math.abs(dx) < REVEAL_TOLERANCE && Math.abs(dy) < REVEAL_TOLERANCE)
	{
		return null;
	}

	return { dx, dy };
}

function targetTop(input: RevealInput): number
{
	const { map, marker, popup, popupFollowsMarker } = input;
	const bandTop = REVEAL_TOP_INSET;
	const bandBottom = map.height - REVEAL_GAP;

	if (popup === null)
	{
		return bandTop + Math.max(0, (bandBottom - bandTop - marker.height) / 2);
	}

	if (popupFollowsMarker)
	{
		const gap = Math.max(0, popup.top - (marker.top + marker.height));
		const block = marker.height + gap + popup.height;

		return bandTop + Math.max(0, (bandBottom - bandTop - block) / 2);
	}

	const lowest = (popup.top - map.top) - REVEAL_GAP - marker.height;

	return lowest <= bandTop ? bandTop : (bandTop + lowest) / 2;
}

function isHidden(input: RevealInput): boolean
{
	const { map, marker, popup, popupFollowsMarker } = input;

	if (marker.top - map.top < REVEAL_TOP_INSET)
	{
		return true;
	}

	if (marker.left < map.left || marker.left + marker.width > map.left + map.width)
	{
		return true;
	}

	if (marker.top + marker.height > map.top + map.height - REVEAL_GAP)
	{
		return true;
	}

	if (popup === null)
	{
		return false;
	}

	if (popupFollowsMarker && popup.top + popup.height > map.top + map.height)
	{
		return true;
	}

	return overlaps(marker, popup, REVEAL_GAP - 1);
}

function overlaps(first: RevealRect, second: RevealRect, margin: number): boolean
{
	return first.left < second.left + second.width + margin
		&& first.left + first.width + margin > second.left
		&& first.top < second.top + second.height + margin
		&& first.top + first.height + margin > second.top
	;
}
