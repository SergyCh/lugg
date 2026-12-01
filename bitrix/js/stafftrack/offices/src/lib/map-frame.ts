export const MAP_OVERLAY_ATTRIBUTE = 'data-map-overlay';
export const MAP_FRAME_GAP = 20;

const MIN_FREE_SPAN = 160;

export type MapFrameInsets = {
	top: number,
	right: number,
	bottom: number,
	left: number,
};

export type MapFrameMeasure = (extents?: Partial<MapFrameInsets>) => MapFrameInsets;

const NO_INSETS: Readonly<MapFrameInsets> = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

function standsAtSide(rect: DOMRect, frame: DOMRect): boolean
{
	const middleY = frame.top + (frame.height / 2);
	const middleX = frame.left + (frame.width / 2);
	const crossesMiddleY = rect.top < middleY && rect.bottom > middleY;
	const crossesMiddleX = rect.left < middleX && rect.right > middleX;

	if (crossesMiddleY !== crossesMiddleX)
	{
		return crossesMiddleY;
	}

	return rect.height >= rect.width;
}

function overlayInsets(container: HTMLElement): MapFrameInsets
{
	const frame = container.getBoundingClientRect();
	const insets = { ...NO_INSETS };

	container.querySelectorAll<HTMLElement>(`[${MAP_OVERLAY_ATTRIBUTE}]`).forEach((overlay) => {
		const rect = overlay.getBoundingClientRect();

		if (rect.width === 0 || rect.height === 0)
		{
			return;
		}

		if (standsAtSide(rect, frame))
		{
			if (rect.left + (rect.width / 2) > frame.left + (frame.width / 2))
			{
				insets.right = Math.max(insets.right, frame.right - rect.left);
			}
			else
			{
				insets.left = Math.max(insets.left, rect.right - frame.left);
			}

			return;
		}

		if (rect.top + (rect.height / 2) > frame.top + (frame.height / 2))
		{
			insets.bottom = Math.max(insets.bottom, frame.bottom - rect.top);
		}
		else
		{
			insets.top = Math.max(insets.top, rect.bottom - frame.top);
		}
	});

	return fitInto(insets, frame.width, frame.height);
}

function fitInto(insets: MapFrameInsets, width: number, height: number): MapFrameInsets
{
	const fitsAcross = width - insets.left - insets.right >= MIN_FREE_SPAN;
	const fitsDown = height - insets.top - insets.bottom >= MIN_FREE_SPAN;

	return {
		top: fitsDown ? insets.top : 0,
		right: fitsAcross ? insets.right : 0,
		bottom: fitsDown ? insets.bottom : 0,
		left: fitsAcross ? insets.left : 0,
	};
}

export function measureMapFrame(container: HTMLElement, extents: Partial<MapFrameInsets> = {}): MapFrameInsets
{
	const insets = overlayInsets(container);

	return {
		top: insets.top + MAP_FRAME_GAP + (extents.top ?? 0),
		right: insets.right + MAP_FRAME_GAP + (extents.right ?? 0),
		bottom: insets.bottom + MAP_FRAME_GAP + (extents.bottom ?? 0),
		left: insets.left + MAP_FRAME_GAP + (extents.left ?? 0),
	};
}

export function frameCenterOffset(padding: MapFrameInsets): [number, number]
{
	return [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2];
}
