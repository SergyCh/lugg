import { ajax, Extension, Page, Text, Type } from 'main.core';
import { type LinkOptions, type RuleOptions } from 'main.sidepanel';

import { setLoadingState } from './loading-state';
import { openAppSlider } from './open-app-slider';

const SELF_EXTENSION = 'vibecodeconnector.sidepanel-binder';
const RESOLVE_ACTION = 'vibecodeconnector.Catalog.App.ExternalLink.resolve';
const EXTERNAL_CATALOG_CONDITION = /^https?:\/\/[^#/?]+\/catalog\/[^#/?]+\/?(?:[#?]|$)/i;
const EXTERNAL_CATALOG_PATH = /^\/catalog\/[^/]+\/?$/;

type ResolveExternalAppLinkResponse = {
	data?: {
		catalogItemId?: unknown;
	};
};

export function createExternalCatalogRule(): RuleOptions
{
	const pendingUrls: Set<string> = new Set();

	async function resolveAndOpenCatalogApp(url: string, anchor: HTMLElement | null): Promise<void>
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
		condition: [EXTERNAL_CATALOG_CONDITION],
		allowCrossDomain: true,
		validate: (link: LinkOptions): boolean => isValidExternalCatalogLink(link),
		handler: (event: MouseEvent, link: LinkOptions): boolean => {
			if (event.shiftKey)
			{
				return false;
			}

			event.preventDefault();

			if (!pendingUrls.has(link.url))
			{
				resolveAndOpenCatalogApp(link.url, link?.anchor ?? null);
			}

			return true;
		},
	};
}

function isValidExternalCatalogLink(link: LinkOptions): boolean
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
	if (url === null || !EXTERNAL_CATALOG_PATH.test(url.pathname))
	{
		return false;
	}

	return getTrustedOrigins().includes(normalizeOrigin(url));
}

function isOpenAppInIframeEnabled(): boolean
{
	return Extension.getSettings(SELF_EXTENSION).get('openAppInIframe', false) === true;
}

function redirectToOriginalUrl(url: string): void
{
	Page.redirect(url, { allowedOrigins: getRedirectOrigins() });
}

function getTrustedOrigins(): string[]
{
	const origins = Extension.getSettings(SELF_EXTENSION).get('trustedOrigins', []);

	return Type.isArray(origins)
		? origins.filter((origin: unknown): origin is string => Type.isStringFilled(origin))
		: [];
}

function getRedirectOrigins(): string[]
{
	const origins = getTrustedOrigins()
		.map((origin) => parseUrl(origin)?.origin ?? null)
		.filter((origin): origin is string => origin !== null)
	;

	return [...new Set(origins)];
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

function normalizeOrigin(url: URL): string
{
	const port = url.port || (url.protocol === 'https:' ? '443' : '80');

	return `${url.protocol}//${url.hostname.toLowerCase()}:${port}`;
}
