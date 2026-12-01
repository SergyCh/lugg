export type RouteServiceId = 'yandex' | 'google' | 'apple';

export type RouteService = {
	id: RouteServiceId,
	url: string,
};

export type RouteEnvironment = {
	languageId: string,
	isAppleDevice: boolean,
};

export type RouteDestination = {
	latitude: number,
	longitude: number,
};

const CIS_LANGUAGES: ReadonlySet<string> = new Set(['ru', 'kz', 'by']);

const ROUTE_URL_BUILDERS: Record<RouteServiceId, (latitude: string, longitude: string) => string> = {
	yandex: (latitude, longitude) => `https://yandex.ru/maps/?rtext=~${latitude},${longitude}&rtt=auto`,
	google: (latitude, longitude) => `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`,
	apple: (latitude, longitude) => `https://maps.apple.com/?daddr=${latitude},${longitude}`,
};

function getRouteServiceIds(environment: RouteEnvironment): RouteServiceId[]
{
	if (CIS_LANGUAGES.has(environment.languageId.trim().toLowerCase()))
	{
		return ['yandex', 'google'];
	}

	return environment.isAppleDevice ? ['google', 'apple'] : ['google'];
}

export function getRouteServices(environment: RouteEnvironment, destination: RouteDestination): RouteService[]
{
	const latitude = String(destination.latitude);
	const longitude = String(destination.longitude);

	return getRouteServiceIds(environment).map((id) => ({
		id,
		url: ROUTE_URL_BUILDERS[id](latitude, longitude),
	}));
}
