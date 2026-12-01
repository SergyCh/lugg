/* eslint-disable */
this.BX = this.BX || {};
this.BX.Note = this.BX.Note || {};
(function (exports, main_core, main_core_events) {
	'use strict';

	// The second and only other copy of the names of the bridge: the first lives in the shell, in
	// `note/install/mobileapp/note/extensions/note/kb/src/const.js`. A third copy anywhere would let the
	// two halves drift apart without a word.
	const NoteBridgeEvent = Object.freeze({
		// page -> shell
		PAGE_READY: 'note:page:ready',
		NAVIGATION_STATE: 'note:navigation:state',
		LINK_OPEN: 'note:link:open',
		FILE_OPEN: 'note:file:open',
		FILE_PICK: 'note:file:pick',
		FILE_TEXT_PICK: 'note:file:text:pick',
		FILE_UPLOAD_CANCEL: 'note:file:upload:cancel',
		// shell -> page
		NAVIGATION_BACK: 'note:navigation:back',
		THEME: 'note:theme',
		FILE_PICKED: 'note:file:picked',
		FILE_TEXT_PICKED: 'note:file:text:picked',
		FILE_UPLOAD_PROGRESS: 'note:file:upload:progress',
		FILE_UPLOAD_DONE: 'note:file:upload:done',
		FILE_UPLOAD_FAILED: 'note:file:upload:failed'
	});

	const NOTE_MOBILE_BRIDGE_EVENT = 'BX.Note.MobileBridgeContext:changed';
	let declared = false;

	// The page learns it lives inside the native shell only when the shell announces its bridge, and that
	// happens after the first frame. So the answer is a subscription, not a value read once at start.
	const NoteMobileBridgeContext = {
		set(value) {
			const next = value === true;
			if (next === declared) {
				return;
			}
			declared = next;
			main_core_events.EventEmitter.emit(NOTE_MOBILE_BRIDGE_EVENT, {
				declared: next
			});
		},
		get() {
			return declared;
		},
		subscribe(handler) {
			main_core_events.EventEmitter.subscribe(NOTE_MOBILE_BRIDGE_EVENT, handler);
			return () => main_core_events.EventEmitter.unsubscribe(NOTE_MOBILE_BRIDGE_EVENT, handler);
		}
	};

	const SCHEME_SEPARATOR = '://';
	const ALLOWED_SCHEMES = Object.freeze(['http', 'https']);
	const DEFAULT_PORTS = Object.freeze({
		http: '80',
		https: '443'
	});
	const AUTHORITY_END = Object.freeze(['/', '?', '#']);
	function hasControlCharacter(value) {
		for (let index = 0; index < value.length; index++) {
			const code = value.codePointAt(index);
			if (code < 0x20 || code === 0x7F) {
				return true;
			}
		}
		return false;
	}
	function hasNonAsciiCharacter(value) {
		for (let index = 0; index < value.length; index++) {
			if (value.codePointAt(index) > 0x7F) {
				return true;
			}
		}
		return false;
	}
	function readAuthority(probe, schemeSeparatorAt) {
		const rest = probe.slice(schemeSeparatorAt + SCHEME_SEPARATOR.length);
		const ends = AUTHORITY_END.map(character => rest.indexOf(character)).filter(position => position >= 0);
		return ends.length > 0 ? rest.slice(0, Math.min(...ends)) : rest;
	}
	function splitAuthority(authority) {
		// Everything before the last '@' is who is knocking, not where: a host read together with it
		// would let 'https://portal@evil.example/' pass for the portal.
		const hostAndPort = authority.slice(authority.lastIndexOf('@') + 1).toLowerCase();
		// An IPv6 literal carries colons of its own, so a port is only what stands after the brackets.
		const portAt = hostAndPort.lastIndexOf(':');
		const hasPort = portAt > hostAndPort.lastIndexOf(']');
		const port = hasPort ? hostAndPort.slice(portAt + 1) : '';
		return hasPort && /^\d*$/.test(port) ? {
			host: hostAndPort.slice(0, portAt),
			port
		} : {
			host: hostAndPort,
			port: ''
		};
	}
	function readPortalAuthority() {
		const location = globalThis.window?.location ?? null;
		return {
			host: (location?.hostname ?? '').toLowerCase(),
			port: location?.port ?? '',
			scheme: (location?.protocol ?? '').replace(':', '').toLowerCase()
		};
	}

	/**
	 * An address without a port stands on the default port of its own scheme, so `http://portal/` and an
	 * `https` portal are two different places. Where the scheme of the portal is unknown the comparison
	 * stays as loose as it was.
	 */
	function samePlace(scheme, port, portal) {
		if (portal.scheme === '') {
			return port === '' || port === portal.port;
		}
		const own = port === '' ? DEFAULT_PORTS[scheme] ?? '' : port;
		const theirs = portal.port === '' ? DEFAULT_PORTS[portal.scheme] ?? '' : portal.port;
		return own === theirs;
	}

	/**
	 * The rule is built before the address is parsed: a parser is the source of the ways around it.
	 *
	 * @param raw address as it came from the document or from the shell.
	 * @param options.allowAbsoluteExternal true only for link opening — the registry of the app decides
	 *        what to do with an outside address, and a link of a document must stay openable.
	 */
	function isPortalUrl(raw, {
		allowAbsoluteExternal = false
	} = {}) {
		if (!main_core.Type.isStringFilled(raw) || hasControlCharacter(raw)) {
			return false;
		}
		const probe = raw.trimStart().replaceAll('\\', '/');
		if (probe.startsWith('//')) {
			return false;
		}
		if (probe.startsWith('/')) {
			return true;
		}
		const schemeSeparatorAt = probe.indexOf(SCHEME_SEPARATOR);
		if (schemeSeparatorAt < 0) {
			return false;
		}
		const scheme = probe.slice(0, schemeSeparatorAt).toLowerCase();
		if (!ALLOWED_SCHEMES.includes(scheme)) {
			return false;
		}
		const {
			host,
			port
		} = splitAuthority(readAuthority(probe, schemeSeparatorAt));
		if (hasNonAsciiCharacter(host)) {
			return false;
		}
		const portal = readPortalAuthority();
		if (host === portal.host && samePlace(scheme, port, portal)) {
			return true;
		}
		return allowAbsoluteExternal;
	}

	const BRIDGE_READY_EVENT = 'BXNativeBridgeReady';

	// What the page is allowed to say. The names the shell sends are deliberately out: an event of the
	// app sent from the web is not part of the contract.
	const OUTGOING_EVENTS = Object.freeze([NoteBridgeEvent.PAGE_READY, NoteBridgeEvent.NAVIGATION_STATE, NoteBridgeEvent.LINK_OPEN, NoteBridgeEvent.FILE_OPEN, NoteBridgeEvent.FILE_PICK, NoteBridgeEvent.FILE_TEXT_PICK, NoteBridgeEvent.FILE_UPLOAD_CANCEL]);

	// The page must not trust the shell, and the shell must not trust the page either: an address leaves
	// this page only through the same rule that lets one in.
	const OUTGOING_URL_RULE = Object.freeze({
		[NoteBridgeEvent.PAGE_READY]: {
			allowAbsoluteExternal: false
		},
		[NoteBridgeEvent.FILE_OPEN]: {
			allowAbsoluteExternal: false
		},
		[NoteBridgeEvent.LINK_OPEN]: {
			allowAbsoluteExternal: true
		}
	});

	// A reader is free to press the file button twice, and the picker of the app answers late and out of
	// order: a notification under a label this page never asked for belongs to somebody else's press.
	const REQUESTED_PICK_LIMIT = 16;
	const handlersByEvent = new Map();
	const requestedPickIds = [];
	let attachedBridge = null;
	// One announcement per load of the page is the one the shell is told about. The bridge is announced
	// more than once, and a repeat of `note:page:ready` in the middle of the life of the page would
	// reset the state of the navigation of the shell: the next press of back would close the screen
	// instead of stepping through the history.
	let pageReadySent = false;
	let pageReadyAsked = false;
	function getNativeBridge() {
		const bridge = globalThis.window?.BXNativeBridge;
		return main_core.Type.isFunction(bridge?.sendEvent) ? bridge : null;
	}
	function readEventName(event) {
		const name = event.eventType || event.type || event.name;
		return main_core.Type.isStringFilled(name) ? name : '';
	}
	function readEventData(event) {
		if (main_core.Type.isPlainObject(event.data)) {
			return event.data;
		}
		if (main_core.Type.isPlainObject(event.params)) {
			return event.params;
		}
		return {};
	}
	function rememberPick(pickId) {
		if (!main_core.Type.isStringFilled(pickId)) {
			return;
		}
		requestedPickIds.push(pickId);
		if (requestedPickIds.length > REQUESTED_PICK_LIMIT) {
			requestedPickIds.shift();
		}
	}

	// Both answers of the picker carry the label the page asked with; every other event of the shell is
	// addressed to the page as a whole and has nothing to be told apart by.
	const LABELLED_NOTIFICATIONS = Object.freeze([NoteBridgeEvent.FILE_PICKED, NoteBridgeEvent.FILE_TEXT_PICKED]);
	function isOwnNotification(name, data) {
		return !LABELLED_NOTIFICATIONS.includes(name) || requestedPickIds.includes(data.pickId);
	}
	function dispatchIncoming(event) {
		const incoming = main_core.Type.isPlainObject(event) ? event : {};
		const name = readEventName(incoming);
		const handlers = handlersByEvent.get(name);
		if (!handlers || handlers.size === 0) {
			return;
		}
		const data = readEventData(incoming);
		if (!isOwnNotification(name, data)) {
			return;
		}
		handlers.forEach(handler => handler(data));
	}

	// The bridge is announced asynchronously and more than once, every time as a new object. Subscribing
	// once at load costs the connection on the second announcement - the single most expensive defect
	// this bridge has.
	function attachToBridge() {
		const bridge = getNativeBridge();
		if (!bridge || bridge === attachedBridge) {
			return;
		}
		attachedBridge = bridge;
		if (main_core.Type.isFunction(bridge.onReceiveEvent)) {
			bridge.onReceiveEvent(dispatchIncoming);
		}
		NoteMobileBridgeContext.set(true);
		announcePageReady();
	}

	// The shell answers the announcement with the state of the navigation reset and the theme sent
	// again, so it waits for both halves: the page has asked for it, and the bridge is there to carry
	// it. Whichever comes second sets it off, and the flag keeps it to one announcement per load.
	function announcePageReady() {
		if (pageReadySent || !pageReadyAsked) {
			return;
		}
		pageReadySent = NoteMobileBridge.send(NoteBridgeEvent.PAGE_READY, {
			url: String(globalThis.window?.location?.href ?? '')
		});
	}
	const NoteMobileBridge = {
		isAvailable() {
			return getNativeBridge() !== null;
		},
		/**
		 * Say the page is loaded and listening. Called by the page once it has subscribed to everything
		 * it cares about: the answer of the shell arrives through those very subscriptions. Said once per
		 * load of the page however many times it is called - and a later announcement of the bridge is
		 * not an occasion to say it again.
		 */
		announceReady() {
			pageReadyAsked = true;
			announcePageReady();
		},
		/**
		 * @param name one of NoteBridgeEvent, of those the page is allowed to send.
		 * @param data payload of the contract for that name.
		 * @returns whether the event reached the shell.
		 */
		send(name, data = {}) {
			if (!OUTGOING_EVENTS.includes(name)) {
				return false;
			}
			const payload = main_core.Type.isPlainObject(data) ? data : {};
			const urlRule = OUTGOING_URL_RULE[name];
			if (urlRule && !isPortalUrl(payload.url, urlRule)) {
				console.error(`[note] mobile bridge: blocked ${name} with a disallowed address`);
				return false;
			}
			const bridge = getNativeBridge();
			if (!bridge) {
				return false;
			}
			try {
				bridge.sendEvent(name, payload);
				if (name === NoteBridgeEvent.FILE_PICK || name === NoteBridgeEvent.FILE_TEXT_PICK) {
					rememberPick(payload.pickId);
				}
				return true;
			} catch (error) {
				console.error(error);
				return false;
			}
		},
		/**
		 * @param name one of NoteBridgeEvent, of those the shell sends.
		 * @param handler receives the payload of the event.
		 * @returns unsubscribe function.
		 */
		subscribe(name, handler) {
			if (!main_core.Type.isStringFilled(name) || !main_core.Type.isFunction(handler)) {
				return () => {};
			}
			const handlers = handlersByEvent.get(name) ?? new Set();
			handlers.add(handler);
			handlersByEvent.set(name, handlers);
			return () => {
				handlersByEvent.get(name)?.delete(handler);
			};
		}
	};
	if (globalThis.document) {
		main_core.Event.bind(document, BRIDGE_READY_EVENT, attachToBridge);
		attachToBridge();
	}

	exports.NoteBridgeEvent = NoteBridgeEvent;
	exports.NoteMobileBridge = NoteMobileBridge;
	exports.NoteMobileBridgeContext = NoteMobileBridgeContext;
	exports.isPortalUrl = isPortalUrl;

})(this.BX.Note.Ui = this.BX.Note.Ui || {}, BX, BX.Event);
//# sourceMappingURL=mobile-bridge.bundle.js.map
