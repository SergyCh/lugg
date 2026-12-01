export type MapPalette = {
	primary: string,
	success: string,
	grey: string,
	warning: string,
	white: string,
	kant: string,
	surface: string,
	softBlue1: string,
	softBlue2: string,
	heading: string,
};

export type EngineColors = {
	checkInBlue: string,
	checkInGreen: string,
	checkInGrey: string,
	checkInAmber: string,
	checkInWhite: string,
	checkInKant: string,
	checkInGlyph: string,
	checkInSurface: string,
	checkInSoftBlue1: string,
	checkInSoftBlue2: string,
	checkInHeading: string,
};

export const MAP_PALETTE_CONTEXT_CLASS = '--ui-context-content-light';

export const LIGHT_MAP_PALETTE: Readonly<MapPalette> = Object.freeze({
	primary: '#0075ff',
	success: '#1bce7b',
	grey: '#909090',
	warning: '#faa72c',
	white: '#ffffff',
	kant: '#ffffff',
	surface: '#ffffff',
	softBlue1: '#c4e6ff',
	softBlue2: '#e6f4ff',
	heading: '#555555',
});

const PALETTE_TOKENS: Readonly<Record<keyof MapPalette, string>> = Object.freeze({
	primary: '--ui-color-accent-main-primary',
	success: '--ui-color-accent-main-success',
	grey: '--ui-color-base-3',
	warning: '--ui-color-accent-main-warning',
	white: '--ui-color-base-white-fixed',
	kant: '--ui-color-base-8',
	surface: '--ui-color-base-white-fixed',
	softBlue1: '--ui-color-accent-soft-blue-1',
	softBlue2: '--ui-color-accent-soft-blue-2',
	heading: '--ui-color-base-2',
});

const LONG_HEX = /^#[\da-f]{6}$/;
const SHORT_HEX = /^#[\da-f]{3}$/;

function normalizeHex(value: string): string | null
{
	const color = value.trim().toLowerCase();

	if (LONG_HEX.test(color))
	{
		return color;
	}

	if (SHORT_HEX.test(color))
	{
		return `#${color.slice(1).replaceAll(/./g, '$&$&')}`;
	}

	return null;
}

export function readMapPalette(probe: HTMLElement): MapPalette
{
	const style = getComputedStyle(probe);
	const entries = Object.entries(PALETTE_TOKENS).map(([key, token]) => [
		key,
		normalizeHex(style.getPropertyValue(token)) ?? LIGHT_MAP_PALETTE[key as keyof MapPalette],
	]);

	return Object.fromEntries(entries) as MapPalette;
}

export function toEngineColors(palette: MapPalette): EngineColors
{
	return {
		checkInBlue: palette.primary,
		checkInGreen: palette.success,
		checkInGrey: palette.grey,
		checkInAmber: palette.warning,
		checkInWhite: palette.white,
		checkInKant: palette.kant,
		checkInGlyph: palette.white,
		checkInSurface: palette.surface,
		checkInSoftBlue1: palette.softBlue1,
		checkInSoftBlue2: palette.softBlue2,
		checkInHeading: palette.heading,
	};
}
