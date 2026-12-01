import { Browser, Loc } from 'main.core';

import { type RouteEnvironment } from './route-services';

export function readRouteEnvironment(): RouteEnvironment
{
	return {
		languageId: Loc.getMessage('LANGUAGE_ID') ?? '',
		isAppleDevice: Browser.isMac() || Browser.isIPad() || Browser.isIPhone(),
	};
}
