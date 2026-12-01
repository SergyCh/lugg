export type CardBounds = {
	left: number,
	top: number,
	right: number,
	bottom: number,
};

export type CardPosition = {
	left: number,
	top: number,
};

export type CardSize = {
	width: number,
	height: number,
};

export type CardInsets = {
	top: number,
	right: number,
	bottom: number,
	left: number,
};

export function clampCardPosition(position: CardPosition, size: CardSize, bounds: CardBounds): CardPosition
{
	return {
		left: clamp(position.left, bounds.left, bounds.right - size.width),
		top: clamp(position.top, bounds.top, bounds.bottom - size.height),
	};
}

export function getCardClipInsets(position: CardPosition, size: CardSize, bounds: CardBounds): CardInsets
{
	return {
		top: bounds.top - position.top,
		right: position.left + size.width - bounds.right,
		bottom: position.top + size.height - bounds.bottom,
		left: bounds.left - position.left,
	};
}

function clamp(value: number, min: number, max: number): number
{
	return Math.max(min, Math.min(value, max));
}
