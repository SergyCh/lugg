import { Event, Type } from 'main.core';
import { NoteBridgeEvent } from './events';
import { NoteMobileBridgeContext } from './bridge-context';
import { isPortalUrl } from './url-guard';

export { NoteBridgeEvent } from './events';
export { NoteMobileBridgeContext } from './bridge-context';
export { isPortalUrl } from './url-guard';

const BRIDGE_READY_EVENT = 'BXNativeBridgeReady';

// What the page is allowed to say. The names the shell sends are deliberately out: an event of the
// app sent from the web is not part of the contract.
const OUTGOING_EVENTS = Object.freeze([
	NoteBridgeEvent.PAGE_READY,
	NoteBridgeEvent.NAVIGATION_STATE,
	NoteBridgeEvent.LINK_OPEN,
	NoteBridgeEvent.FILE_OPEN,
	NoteBridgeEvent.FILE_PICK,
	NoteBridgeEvent.FILE_TEXT_PICK,
	NoteBridgeEvent.FILE_UPLOAD_CANCEL,
]);

// The page must not trust the shell, and the shell must not trust the page either: an address leaves
// this page only through the same rule that lets one in.
const OUTGOING_URL_RULE = Object.freeze({
	[NoteBridgeEvent.PAGE_READY]: { allowAbsoluteExternal: false },
	[NoteBridgeEvent.FILE_OPEN]: { allowAbsoluteExternal: false },
	[NoteBridgeEvent.LINK_OPEN]: { allowAbsoluteExternal: true },
});

// A reader is free to press the file button twice, and the picker of the app answers late and out of
// order: a notification under a label this page never asked for belongs to somebody else's press.
const REQUESTED_PICK_LIMIT = 16;

const handlersByEvent: Map<string, Set<Function>> = new Map();
const requestedPickIds: Array<string> = [];
let attachedBridge = null;
// One announcement per load of the page is the one the shell is told about. The bridge is announced
// more than once, and a repeat of `note:page:ready` in the middle of the life of the page would
// reset the state of the navigation of the shell: the next press of back would close the screen
// instead of stepping through the history.
let pageReadySent = false;
let pageReadyAsked = false;

function getNativeBridge(): Object | null
{
	const bridge = globalThis.window?.BXNativeBridge;

	return Type.isFunction(bridge?.sendEvent) ? bridge : null;
}

function readEventName(event: Object): string
{
	const name = event.eventType || event.type || event.name;

	return Type.isStringFilled(name) ? name : '';
}

function readEventData(event: Object): Object
{
	if (Type.isPlainObject(event.data))
	{
		return event.data;
	}

	if (Type.isPlainObject(event.params))
	{
		return event.params;
	}

	return {};
}

function rememberPick(pickId: string): void
{
	if (!Type.isStringFilled(pickId))
	{
		return;
	}

	requestedPickIds.push(pickId);
	if (requestedPickIds.length > REQUESTED_PICK_LIMIT)
	{
		requestedPickIds.shift();
	}
}

// Both answers of the picker carry the label the page asked with; every other event of the shell is
// addressed to the page as a whole and has nothing to be told apart by.
const LABELLED_NOTIFICATIONS = Object.freeze([
	NoteBridgeEvent.FILE_PICKED,
	NoteBridgeEvent.FILE_TEXT_PICKED,
]);

function isOwnNotification(name: string, data: Object): boolean
{
	return !LABELLED_NOTIFICATIONS.includes(name) || requestedPickIds.includes(data.pickId);
}

function dispatchIncoming(event: Object): void
{
	const incoming = Type.isPlainObject(event) ? event : {};
	const name = readEventName(incoming);
	const handlers = handlersByEvent.get(name);
	if (!handlers || handlers.size === 0)
	{
		return;
	}

	const data = readEventData(incoming);
	if (!isOwnNotification(name, data))
	{
		return;
	}

	handlers.forEach((handler: Function) => handler(data));
}

// The bridge is announced asynchronously and more than once, every time as a new object. Subscribing
// once at load costs the connection on the second announcement - the single most expensive defect
// this bridge has.
function attachToBridge(): void
{
	const bridge = getNativeBridge();
	if (!bridge || bridge === attachedBridge)
	{
		return;
	}

	attachedBridge = bridge;
	if (Type.isFunction(bridge.onReceiveEvent))
	{
		bridge.onReceiveEvent(dispatchIncoming);
	}

	NoteMobileBridgeContext.set(true);
	announcePageReady();
}

// The shell answers the announcement with the state of the navigation reset and the theme sent
// again, so it waits for both halves: the page has asked for it, and the bridge is there to carry
// it. Whichever comes second sets it off, and the flag keeps it to one announcement per load.
function announcePageReady(): void
{
	if (pageReadySent || !pageReadyAsked)
	{
		return;
	}

	pageReadySent = NoteMobileBridge.send(NoteBridgeEvent.PAGE_READY, {
		url: String(globalThis.window?.location?.href ?? ''),
	});
}

export const NoteMobileBridge = {
	isAvailable(): boolean
	{
		return getNativeBridge() !== null;
	},

	/**
	 * Say the page is loaded and listening. Called by the page once it has subscribed to everything
	 * it cares about: the answer of the shell arrives through those very subscriptions. Said once per
	 * load of the page however many times it is called - and a later announcement of the bridge is
	 * not an occasion to say it again.
	 */
	announceReady(): void
	{
		pageReadyAsked = true;
		announcePageReady();
	},

	/**
	 * @param name one of NoteBridgeEvent, of those the page is allowed to send.
	 * @param data payload of the contract for that name.
	 * @returns whether the event reached the shell.
	 */
	send(name: string, data: Object = {}): boolean
	{
		if (!OUTGOING_EVENTS.includes(name))
		{
			return false;
		}

		const payload = Type.isPlainObject(data) ? data : {};
		const urlRule = OUTGOING_URL_RULE[name];
		if (urlRule && !isPortalUrl(payload.url, urlRule))
		{
			console.error(`[note] mobile bridge: blocked ${name} with a disallowed address`);

			return false;
		}

		const bridge = getNativeBridge();
		if (!bridge)
		{
			return false;
		}

		try
		{
			bridge.sendEvent(name, payload);
			if (name === NoteBridgeEvent.FILE_PICK || name === NoteBridgeEvent.FILE_TEXT_PICK)
			{
				rememberPick(payload.pickId);
			}

			return true;
		}
		catch (error)
		{
			console.error(error);

			return false;
		}
	},

	/**
	 * @param name one of NoteBridgeEvent, of those the shell sends.
	 * @param handler receives the payload of the event.
	 * @returns unsubscribe function.
	 */
	subscribe(name: string, handler: (data: Object) => void): () => void
	{
		if (!Type.isStringFilled(name) || !Type.isFunction(handler))
		{
			return () => {};
		}

		const handlers = handlersByEvent.get(name) ?? new Set();
		handlers.add(handler);
		handlersByEvent.set(name, handlers);

		return () => {
			handlersByEvent.get(name)?.delete(handler);
		};
	},
};

if (globalThis.document)
{
	Event.bind(document, BRIDGE_READY_EVENT, attachToBridge);
	attachToBridge();
}
