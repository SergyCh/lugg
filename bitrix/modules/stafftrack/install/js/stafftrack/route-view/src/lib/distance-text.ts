import { Loc } from 'main.core';

const METERS_IN_KM = 1000;

const COMMA_DECIMAL_LANGUAGES = new Set(['ru', 'ua', 'by', 'kz', 'de', 'fr', 'it', 'pl', 'tr', 'br', 'vn', 'id']);

function applyDecimalSeparator(value: number): string
{
	return COMMA_DECIMAL_LANGUAGES.has(Loc.getMessage('LANGUAGE_ID') ?? '')
		? String(value).replace('.', ',')
		: String(value);
}

export function formatDistance(distanceMeters?: number | null): string
{
	const meters = Math.max(0, Math.round(Number.isFinite(distanceMeters) ? (distanceMeters as number) : 0));

	if (meters >= METERS_IN_KM)
	{
		const kilometers = Math.round(meters / 100) / 10;

		return Loc.getMessage('STAFFTRACK_ROUTE_VIEW_DISTANCE_KM', {
			'#VALUE#': applyDecimalSeparator(kilometers),
		}) ?? '';
	}

	return Loc.getMessage('STAFFTRACK_ROUTE_VIEW_DISTANCE_M', { '#VALUE#': String(meters) }) ?? '';
}
