import { ajax, Extension, Page, Text, Type } from 'main.core';
import { type LinkOptions, type RuleOptions } from 'main.sidepanel';

import { setLoadingState } from './loading-state';
import { openAppSlider } from './open-app-slider';

const SELF_EXTENSION = 'vibecodeconnector.sidepanel-binder';
const RESOLVE_ACTION = 'vibecodeconnector.Catalog.App.ExternalLink.resolve';
const APP_LINK_CONDITION = /^https:\/\/app-/i;

type ResolveExternalAppLinkResponse = {
	data?: {
		catalogItemId?: unknown;
	};
};

export function createAppLinkRule(): RuleOptions
{
	const pendingUrls: Set<string> = new Set();

	async function resolveAndOpenApp(url: string, anchor: HTMLElement | null): Promise<void>
	{
		pendingUrls.add(url);
		setLoadingState(anchor, true);
		let opened = false;

		try
		{
			const response = await ajax.runAction(RESOLVE_ACTION, { data: { url } }) as ResolveExternalAppLinkResponse;
			const catalogItemId = Text.toInteger(response?.data?.catalogItemId);
			if (catalogItemId > 0)
			{
				opened = await openAppSlider(catalogItemId);
			}
		}
		catch
		{
			opened = false;
		}
		finally
		{
			pendingUrls.delete(url);
			setLoadingState(anchor, false);
		}

		if (!opened)
		{
			redirectToOriginalUrl(url);
		}
	}

	return {
		condition: [APP_LINK_CONDITION],
		allowCrossDomain: true,
		validate: (link: LinkOptions): boolean => isValidAppLink(link),
		handler: (event: MouseEvent, link: LinkOptions): boolean => {
			if (event.shiftKey)
			{
				return false;
			}

			event.preventDefault();

			if (!pendingUrls.has(link.url))
			{
				resolveAndOpenApp(link.url, link?.anchor ?? null);
			}

			return true;
		},
	};
}

function isValidAppLink(link: LinkOptions): boolean
{
	if (!isOpenAppInIframeEnabled())
	{
		return false;
	}

	if (link.target !== null && link.target !== '' && link.target !== '_self')
	{
		return false;
	}

	const url = parseUrl(link.url);
	if (url === null || url.protocol !== 'https:' || url.pathname !== '/' || url.search !== '' || url.hash !== '')
	{
		return false;
	}

	return getTrustedOrigins().some((origin) => isAppHostOf(url, origin));
}

function isAppHostOf(url: URL, origin: string): boolean
{
	const trustedUrl = parseUrl(origin);
	if (trustedUrl === null || getPort(trustedUrl) !== getPort(url))
	{
		return false;
	}

	const hostSuffix = `.${trustedUrl.hostname}`;
	if (!url.hostname.endsWith(hostSuffix))
	{
		return false;
	}

	const label = url.hostname.slice(0, -hostSuffix.length);

	return label.startsWith('app-') && !label.includes('.');
}

function isOpenAppInIframeEnabled(): boolean
{
	return Extension.getSettings(SELF_EXTENSION).get('openAppInIframe', false) === true;
}

function redirectToOriginalUrl(url: string): void
{
	const origin = parseUrl(url)?.origin;
	if (Type.isStringFilled(origin))
	{
		Page.redirect(url, { allowedOrigins: [origin] });
	}
}

function getTrustedOrigins(): string[]
{
	const origins = Extension.getSettings(SELF_EXTENSION).get('trustedOrigins', []);

	return Type.isArray(origins)
		? origins.filter((origin: unknown): origin is string => Type.isStringFilled(origin))
		: [];
}

function parseUrl(url: string): URL | null
{
	try
	{
		const parsedUrl = new URL(url);
		if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:')
		{
			return null;
		}

		return parsedUrl;
	}
	catch
	{
		return null;
	}
}

function getPort(url: URL): string
{
	return url.port || (url.protocol === 'https:' ? '443' : '80');
}
