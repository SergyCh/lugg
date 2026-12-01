import { RoutePointKind } from './route-points';

export const DotVariant = Object.freeze({
	NUMBER: 'number',
	AUTO: 'auto',
	START: 'start',
	FINISH: 'finish',
});

export type DotRow = {
	kind?: string,
	isDayClosed?: boolean,
	isNumbered?: boolean,
	num?: number | null,
};

export function isFinishRow(row: DotRow | null | undefined): boolean
{
	return row?.kind === RoutePointKind.END && row?.isDayClosed === true;
}

export function resolveDotVariant(row: DotRow | null | undefined): string
{
	if (isFinishRow(row))
	{
		return DotVariant.FINISH;
	}

	if (row?.kind === RoutePointKind.START)
	{
		return DotVariant.START;
	}

	if (row?.isNumbered === true && Number.isFinite(row?.num))
	{
		return DotVariant.NUMBER;
	}

	return DotVariant.AUTO;
}
