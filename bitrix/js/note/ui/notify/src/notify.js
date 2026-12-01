import { Type } from 'main.core';
import { LiveAnnouncer } from 'ui.a11y';
import 'ui.notification';

export type NotifyParams = {
	content?: string | HTMLElement,
	category?: string,
	position?: string,
	autoHideDelay?: number,
	actions?: Array<Object>,
};

// The balloon of the platform carries no role and no live region, so what it says reaches the eye
// and nothing else. Every message of the module goes through here: the balloon is drawn exactly as
// before, and the same text is handed to the announcer.
export function notify(params: NotifyParams): void
{
	show(params, 'polite');
}

// A failure interrupts: the reader is waiting for the result of what they just did.
export function notifyError(params: NotifyParams): void
{
	show(params, 'assertive');
}

function show(params: NotifyParams, politeness: string): void
{
	BX.UI?.Notification?.Center?.notify(params);

	const announcement = toAnnouncement(params?.content);
	if (announcement !== '')
	{
		LiveAnnouncer.announce(announcement, politeness);
	}
}

// Messages are written as markup often enough - a title in bold, a link to the article. The reader
// needs the text of it, not the tags. An escaped message is markup too, only spelled with entities,
// and "&lt;" read out loud is no better than a tag. Parsing is inert: no request leaves the page,
// nothing runs.
export function toAnnouncement(content: string | HTMLElement | null): string
{
	if (content instanceof HTMLElement)
	{
		return content.textContent.trim();
	}

	if (!Type.isString(content))
	{
		return '';
	}

	if (!content.includes('<') && !content.includes('&'))
	{
		return content.trim();
	}

	return new DOMParser().parseFromString(content, 'text/html').body.textContent.trim();
}
