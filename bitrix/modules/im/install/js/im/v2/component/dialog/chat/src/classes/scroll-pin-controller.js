import { Event } from 'main.core';
import { EventEmitter, type BaseEvent } from 'main.core.events';
import { type Store } from 'ui.vue3.vuex';

import { Core } from 'im.v2.application.core';
import { EventType } from 'im.v2.const';
import { type ImModelMessage } from 'im.v2.model';

import { ScrollManager } from './scroll-manager';

type PinQuestionEvent = BaseEvent<{ dialogId: string, messageId: number | string }>;
type StoreMutation = {
	type: string,
	payload: { id: number | string, fields?: { id?: number | string }, messages?: ImModelMessage[] },
};
type Anchor = { chatId: number, messageId: number | string };
type PendingAnchor = { dialogId: string, messageId: number | string, expiresAt: number };
type ControllerParams = {
	dialogId: string,
	store: Store,
	getContainer: () => ?HTMLElement,
	getScrollManager: () => ScrollManager,
	onSpacerHeightChange?: (height: number, animate?: boolean) => void,
};

const ScrollPinConfig = {
	topOffset: 12, // gap above the pinned question at the top of the feed (per mockup)
	pendingAnchorTtl: 15000, // start-screen pending anchor lifetime, ms
	retryRepinTtl: 4000, // ms to wait for the pull-recreated question before giving up the pin (copilot retry)
};

// Keys that move the scroll viewport: any of them means the user drives the scroll (ALG-02).
const NAVIGATION_KEYS = new Set([
	'ArrowUp',
	'ArrowDown',
	'PageUp',
	'PageDown',
	'Home',
	'End',
	' ',
	'Spacebar',
]);

export const ScrollPinRegion = {
	aboveAnchor: 'aboveAnchor',
	belowAnchor: 'belowAnchor',
	container: 'container',
};

// Vue patches the DOM asynchronously, so pin() may run before the anchor element exists (I-4).
const PIN_ANCHOR_MAX_RETRIES = 30;

// lets the static listener know whether a mounted feed already owns the target dialog
const activeControllers: Map<string, ScrollPinController> = new Map();
let pendingAnchor: PendingAnchor | null = null;

// start-screen send: no feed is mounted yet, so the anchor waits for a freshly-mounted controller
const handlePinQuestionAtModuleLevel = (event: PinQuestionEvent): void => {
	const { dialogId, messageId } = event.getData();
	if (activeControllers.has(dialogId))
	{
		return;
	}

	pendingAnchor = {
		dialogId,
		messageId,
		expiresAt: Date.now() + ScrollPinConfig.pendingAnchorTtl,
	};
};

// a stale im.v2.const must not crash the whole module at import time
if (EventType.dialog?.pinQuestion)
{
	EventEmitter.subscribe(EventType.dialog.pinQuestion, handlePinQuestionAtModuleLevel);
}

export function consumePendingAnchor(dialogId: string): ?{ messageId: number | string }
{
	if (!pendingAnchor || pendingAnchor.dialogId !== dialogId)
	{
		return null;
	}

	const expired = Date.now() > pendingAnchor.expiresAt;
	const result = expired ? null : { messageId: pendingAnchor.messageId };
	pendingAnchor = null;

	return result;
}

/**
 * The anchor is a logical message reference — never a DOM node — so it survives
 * temporaryId -> server id swaps and message-list DOM re-creation.
 */
export class ScrollPinController
{
	#dialogId: string;
	#store: Store;
	#getContainer: () => ?HTMLElement;
	#getScrollManager: () => ScrollManager;
	#onSpacerHeightChange: (height: number, animate: boolean) => void;

	#anchor: Anchor | null = null;
	#active: boolean = false;
	#spacerHeight: number = 0;
	#anchorTop: number = 0;

	#resizeObserver: ResizeObserver | null = null;
	#storeUnsubscribe: (() => void) | null = null;

	// ALG-02: input handlers arm it, the scroll handler tells a gesture from the pin's own movement
	#manualIntent: boolean = false;
	#manualIntentFrameId: number | null = null;
	#inputListenersBound: boolean = false;

	// I-4: pin() may run before Vue paints the anchor; these drive the bounded retry.
	#pinRetryFrameId: number | null = null;
	#pinRetriesLeft: number = 0;

	// lands the real target one frame after the spacer is armed at 0, so CSS has a state to leave
	#riseFrameId: number | null = null;

	// ERR-007: the streaming answer grows scrollHeight, which no ResizeObserver watches - the anchor
	// observer sees the question, the container observer sees clientHeight. Store mutations drive this.
	#recalcFrameId: number | null = null;

	// copilot retry deletes the anchor question and pushes a new one without a pinQuestion event, so
	// the spacer is held while the recreated own question is awaited instead of dropping to the bottom
	#pendingRepin: { chatId: number, expiresAt: number } | null = null;
	#pendingRepinTimerId: number | null = null;

	// while set, the spacer carries the `--rising` modifier and CSS owns its height; recalcs are
	// suppressed so a mount reflow or a streaming answer cannot retarget it mid-transition
	#spacerRising: boolean = false;

	// captured at rise start: recomputing in the deferred frame reads mid-mount geometry and overshoots
	#riseTarget: number = 0;

	constructor(params: ControllerParams)
	{
		this.#dialogId = params.dialogId;
		this.#store = params.store;
		this.#getContainer = params.getContainer;
		this.#getScrollManager = params.getScrollManager;
		this.#onSpacerHeightChange = params.onSpacerHeightChange ?? (() => {});
	}

	attach(): void
	{
		// a double mount must not leave the previous controller with live listeners and a spacer
		const existing = activeControllers.get(this.#dialogId);
		if (existing && existing !== this)
		{
			existing.destroy();
		}
		activeControllers.set(this.#dialogId, this);
		EventEmitter.subscribe(EventType.dialog.pinQuestion, this.#handlePinQuestion);
		this.#storeUnsubscribe = this.#store.subscribe(this.#handleStoreMutation);
		this.#bindInputListeners();
	}

	destroy(): void
	{
		EventEmitter.unsubscribe(EventType.dialog.pinQuestion, this.#handlePinQuestion);
		this.#storeUnsubscribe?.();
		this.#storeUnsubscribe = null;
		this.#unbindInputListeners();
		this.#cancelManualIntentFrame();
		this.#cancelPinRetry();
		this.#cancelRiseFrame();
		this.#cancelRecalcFrame();
		this.#pendingRepin = null;
		this.#clearPendingRepinTimer();
		this.#spacerRising = false;
		this.#disconnectResizeObserver();
		activeControllers.delete(this.#dialogId);
		this.#anchor = null;
		this.#active = false;
		this.#setSpacerHeight(0);
	}

	isActive(): boolean
	{
		return this.#active;
	}

	getAnchor(): Anchor | null
	{
		return this.#anchor;
	}

	getSpacerHeight(): number
	{
		return this.#spacerHeight;
	}

	pin(messageId: number | string, { animate = true }: { animate?: boolean } = {}): void
	{
		const dialog = this.#store.getters['chats/get'](this.#dialogId, true);
		// a rapid second send supersedes the previous pin without an intermediate jump (AC-014/015)
		this.#getScrollManager().cancelAnimatedScroll();
		this.#cancelRiseFrame();
		this.#spacerRising = false;
		this.#cancelPinRetry();
		this.#anchor = { chatId: dialog.chatId, messageId };
		this.#active = true;
		this.#pinRetriesLeft = PIN_ANCHOR_MAX_RETRIES;

		this.#applyPin(animate);
	}

	// On a normal send the anchor is not painted on the first pass, so the frame is retried until it
	// appears or the budget runs out - otherwise the pin stays active but inert (I-4).
	#applyPin(animate: boolean): void
	{
		if (!this.#active || !this.#anchor)
		{
			return;
		}

		const anchorEl = this.#resolveAnchorElement();
		if (!anchorEl)
		{
			if (this.#pinRetriesLeft > 0)
			{
				this.#pinRetriesLeft--;
				this.#pinRetryFrameId = requestAnimationFrame(() => {
					this.#pinRetryFrameId = null;
					this.#applyPin(animate);
				});

				return;
			}

			// anchor never rendered within the retry budget: release so the pin never stays active-but-inert (I-4)
			this.release({ compensate: false });

			return;
		}

		if (this.#tryAnimateSpacerRise(anchorEl, animate))
		{
			this.#observeAnchor();

			return;
		}

		this.recalcSpacerHeight();
		this.#observeAnchor();
		this.#fixAnchorToTop(animate);
	}

	// First send in a fresh chat: the question already sits at the bottom, so an animated scroll has no
	// range to move (ALG-01) and the rise has to come from the spacer growing instead. Any other case
	// keeps the scroll-driven path.
	#tryAnimateSpacerRise(anchor: HTMLElement, animate: boolean): boolean
	{
		if (!animate || this.#spacerHeight !== 0)
		{
			return false;
		}

		const container = this.#getContainer();
		if (!container)
		{
			return false;
		}

		const spacerTarget = this.#computeSpacerHeight(container, anchor);
		const contentHeightWithoutSpacer = container.scrollHeight - this.#spacerHeight;
		const fitsViewport = contentHeightWithoutSpacer <= container.clientHeight + ScrollPinConfig.topOffset;
		// flex-end stretches short content, so geometry alone cannot tell an empty chat from an old one
		if (spacerTarget <= 0 || !fitsViewport || !this.#isAnchorFirstMessage())
		{
			return false;
		}

		this.#anchorTop = anchor.offsetTop;

		// IMP-01: reduced motion means no transition and therefore no transitionend, so #spacerRising
		// would stay set and suppress every later recalc
		if (this.#getScrollManager().prefersReducedMotion())
		{
			this.#setSpacerHeight(spacerTarget);

			return true;
		}

		this.#spacerRising = true;
		this.#riseTarget = spacerTarget;
		// the browser needs a committed 0-height state to transition from, or the rise snaps
		this.#setSpacerHeight(0, true);
		this.#scheduleRiseTarget();

		return true;
	}

	// getByChatId returns the collection oldest-first; at pin time the anchor may still carry its
	// send-time temporaryId, and a missing one counts as NOT-first so the safe scroll path runs
	#isAnchorFirstMessage(): boolean
	{
		if (!this.#anchor)
		{
			return false;
		}

		const messages: ImModelMessage[] = this.#store.getters['messages/getByChatId'](this.#anchor.chatId);
		const anchorId = String(this.#anchor.messageId);
		const anchorIndex = messages.findIndex((message: ImModelMessage) => {
			return String(message.id) === anchorId || String(message.temporaryId) === anchorId;
		});

		return anchorIndex === 0;
	}

	#scheduleRiseTarget(): void
	{
		this.#cancelRiseFrame();
		this.#riseFrameId = requestAnimationFrame(() => {
			this.#riseFrameId = null;
			if (!this.#active || !this.#spacerRising)
			{
				return;
			}

			const container = this.#getContainer();
			const spacer = container?.querySelector('.bx-im-dialog-chat__scroll-pin-spacer');
			if (spacer)
			{
				// force layout so the height:0 + --rising state is committed before the height changes
				void spacer.offsetHeight;
			}

			// the captured target, not a fresh recalc: mid-mount geometry would overshoot
			this.#setSpacerHeight(this.#riseTarget, true);
		});
	}

	#cancelRiseFrame(): void
	{
		if (this.#riseFrameId !== null)
		{
			cancelAnimationFrame(this.#riseFrameId);
			this.#riseFrameId = null;
		}
	}

	// Coalesce answer-stream recalcs to one per frame and run after Vue has painted the mutation.
	#scheduleRecalc(): void
	{
		if (this.#recalcFrameId !== null)
		{
			return;
		}

		this.#recalcFrameId = requestAnimationFrame(() => {
			this.#recalcFrameId = null;
			this.recalcSpacerHeight();
		});
	}

	#cancelRecalcFrame(): void
	{
		if (this.#recalcFrameId !== null)
		{
			cancelAnimationFrame(this.#recalcFrameId);
			this.#recalcFrameId = null;
		}
	}

	#cancelPinRetry(): void
	{
		if (this.#pinRetryFrameId !== null)
		{
			cancelAnimationFrame(this.#pinRetryFrameId);
			this.#pinRetryFrameId = null;
		}
	}

	// First send from the draft empty state (AC-005/006): the feed is only now mounting,
	// so the pin lands instantly. The stashed id is the send-time temporaryId; by mount it
	// may already be swapped for the server id, hence the resolve.
	pinFromStart(messageId: number | string): void
	{
		this.pin(this.#resolveSentMessageId(messageId), { animate: false });
	}

	// also disposes a spacer left frozen by a manual cancel (down-button, AC-008)
	release({ compensate = true }: { compensate?: boolean } = {}): void
	{
		if (!this.#active && this.#spacerHeight === 0)
		{
			return;
		}

		this.#active = false;
		this.#anchor = null;
		this.#cancelPinRetry();
		this.#cancelRiseFrame();
		this.#pendingRepin = null;
		this.#clearPendingRepinTimer();
		this.#spacerRising = false;
		this.#disconnectResizeObserver();
		if (compensate)
		{
			this.#compensateOnRelease();
		}
		this.#setSpacerHeight(0);
	}

	// Soft cancel for a manual scroll or a message navigation (AC-008/AC-012/AC-013): unlike release,
	// the spacer stays, so the content bottom holds until the next send.
	freeze(): void
	{
		if (!this.#active)
		{
			return;
		}

		this.#getScrollManager().cancelAnimatedScroll();
		this.#cancelPinRetry();
		this.#cancelRiseFrame();
		this.#spacerRising = false;
		this.#active = false;
		this.#anchor = null;
		this.#disconnectResizeObserver();
	}

	// the anchor was deleted by a copilot retry: hold the spacer and wait for the recreated question,
	// falling back to a compensated release when none arrives within the TTL
	#beginPendingRepin(): void
	{
		const chatId = this.#anchor?.chatId;
		if (chatId == null)
		{
			this.release({ compensate: true });

			return;
		}

		this.#active = false;
		this.#anchor = null;
		this.#cancelPinRetry();
		this.#cancelRiseFrame();
		this.#spacerRising = false;
		this.#disconnectResizeObserver();

		this.#pendingRepin = { chatId, expiresAt: Date.now() + ScrollPinConfig.retryRepinTtl };
		this.#clearPendingRepinTimer();
		this.#pendingRepinTimerId = setTimeout(() => {
			this.#pendingRepinTimerId = null;
			this.#expirePendingRepin();
		}, ScrollPinConfig.retryRepinTtl);
	}

	// the recreated question is the first stored message of the pending chat authored by the current
	// user; the transient id-0 placeholder and the bot answer are skipped by the filter below
	#tryConsumePendingRepin(payload: { messages?: ImModelMessage[] }): void
	{
		const pending = this.#pendingRepin;
		if (!pending)
		{
			return;
		}

		if (Date.now() > pending.expiresAt)
		{
			this.#expirePendingRepin();

			return;
		}

		const messages: ImModelMessage[] = Array.isArray(payload?.messages) ? payload.messages : [];
		const currentUserId = Core.getUserId();
		const ownQuestion = messages.find((message: ImModelMessage) => {
			return Number(message.chatId) === pending.chatId
				&& Number(message.authorId) === currentUserId
				&& String(message.id) !== '0';
		});
		if (!ownQuestion)
		{
			return;
		}

		this.#clearPendingRepinTimer();
		this.#pendingRepin = null;
		// the recreated question sits where the old one was, so pin instantly — an animated re-scroll
		// would read as a jump.
		this.pin(ownQuestion.id, { animate: false });
	}

	#expirePendingRepin(): void
	{
		if (!this.#pendingRepin)
		{
			return;
		}

		this.#pendingRepin = null;
		this.#clearPendingRepinTimer();
		// no recreated question arrived: fall back to the original anchor-delete behaviour.
		this.release({ compensate: true });
	}

	#clearPendingRepinTimer(): void
	{
		if (this.#pendingRepinTimerId !== null)
		{
			clearTimeout(this.#pendingRepinTimerId);
			this.#pendingRepinTimerId = null;
		}
	}

	// ALG-01: spacerHeight = max(0, containerHeight - topOffset - anchorHeight - contentBelowAnchorHeight)
	recalcSpacerHeight(): void
	{
		if (!this.#active || this.#spacerRising)
		{
			// during the rise the height is owned by the captured target + CSS transition; a recalc here
			// (mount ResizeObserver, streaming answer) would retarget and jitter. onSpacerRiseEnd settles.
			return;
		}

		const container = this.#getContainer();
		const anchor = this.#resolveAnchorElement();
		if (!container || !anchor)
		{
			return;
		}

		this.#setSpacerHeight(this.#computeSpacerHeight(container, anchor));
	}

	#computeSpacerHeight(container: HTMLElement, anchor: HTMLElement): number
	{
		const contentHeightWithoutSpacer = container.scrollHeight - this.#spacerHeight;
		const contentBelowAnchor = contentHeightWithoutSpacer - (anchor.offsetTop + anchor.clientHeight);

		return Math.max(
			0,
			container.clientHeight - ScrollPinConfig.topOffset - anchor.clientHeight - contentBelowAnchor,
		);
	}

	// ALG-01 onHeightChange(region)
	onHeightChange(region: string): void
	{
		// during the rise the captured target and CSS own the height, so reflows are ignored
		if (!this.#active || this.#spacerRising)
		{
			return;
		}

		if (region === ScrollPinRegion.belowAnchor)
		{
			// ERR-007: only the spacer changes, scrollTop is untouched
			this.recalcSpacerHeight();

			return;
		}

		if (region === ScrollPinRegion.aboveAnchor)
		{
			// media in history, resize above the anchor (ERR-004): keep the anchor visually fixed
			const anchor = this.#resolveAnchorElement();
			const container = this.#getContainer();
			if (!anchor || !container)
			{
				return;
			}

			const anchorTopNew = anchor.offsetTop;
			const delta = anchorTopNew - this.#anchorTop;
			// route through ScrollManager so the resulting scroll event is marked programmatic and not
			// misread as a user "scrolled up" gesture (which would cancel the pin / trigger pagination)
			this.#getScrollManager().adjustScrollBy(delta);
			this.#anchorTop = anchorTopNew;

			return;
		}

		if (region === ScrollPinRegion.container)
		{
			// the container shrinks from the bottom, so the anchor stays pinned without a re-scroll -
			// the one that used to run here jittered the feed on every autosize step (ERR-008)
			this.recalcSpacerHeight();
		}
	}

	#handlePinQuestion = (event: PinQuestionEvent): void => {
		const { dialogId, messageId } = event.getData();
		if (dialogId !== this.#dialogId)
		{
			return;
		}

		this.pin(messageId);
	};

	#handleStoreMutation = (mutation: StoreMutation): void => {
		if (this.#pendingRepin && mutation.type === 'messages/store')
		{
			this.#tryConsumePendingRepin(mutation.payload);
		}

		if (!this.#anchor)
		{
			return;
		}

		if (typeof mutation.type === 'string' && mutation.type.startsWith('messages/'))
		{
			// ERR-007: the streaming answer resizes neither the anchor nor the container, so no observer
			// fires and the spacer has to follow the mutations instead
			this.#scheduleRecalc();
		}

		if (mutation.type === 'messages/updateWithId')
		{
			const { id, fields } = mutation.payload;
			// rebind only when the swap targets our anchor AND the new server id stays in the
			// anchor's chat (SEC-NIT-01: the logical anchor is chat + message, not message alone)
			if (this.#isAnchorId(id) && fields?.id != null && this.#belongsToAnchorChat(fields.id))
			{
				// temporaryId -> server id: keep the logical anchor, rebind the observer
				this.#anchor = { ...this.#anchor, messageId: fields.id };
				this.#observeAnchor();
			}

			return;
		}

		if (
			mutation.type === 'messages/delete'
			&& this.#isAnchorId(mutation.payload.id)
			&& this.#belongsToAnchorChat(mutation.payload.id)
		)
		{
			// the pair recreated by a copilot retry arrives by pull and emits no pinQuestion
			this.#beginPendingRepin();
		}
	};

	#isAnchorId(id: number | string): boolean
	{
		return this.#anchor !== null && String(id) === String(this.#anchor.messageId);
	}

	// SEC-NIT-01: the anchor is chat + message, so a mutated message is checked against the anchor's
	// chat. A deleted one can no longer be checked, and a globally unique id rules out a collision.
	#belongsToAnchorChat(messageId: number | string): boolean
	{
		if (this.#anchor === null)
		{
			return false;
		}

		const message: ?ImModelMessage = this.#store.getters['messages/getById'](messageId);
		if (!message)
		{
			return true;
		}

		return Number(message.chatId) === Number(this.#anchor.chatId);
	}

	#resolveAnchorElement(): ?HTMLElement
	{
		if (!this.#anchor)
		{
			return null;
		}

		return this.#getScrollManager().getDomElementById(this.#anchor.messageId);
	}

	#fixAnchorToTop(animate: boolean = true): void
	{
		const anchor = this.#resolveAnchorElement();
		if (!anchor)
		{
			return;
		}

		this.#anchorTop = anchor.offsetTop;
		// let the reactive spacer height reach the DOM before scrolling the anchor to the top
		requestAnimationFrame(() => {
			if (!this.#active || !this.#anchor)
			{
				return;
			}

			const params = {
				position: ScrollManager.scrollPosition.messageTop,
				topOffset: ScrollPinConfig.topOffset,
			};
			if (animate)
			{
				void this.#getScrollManager().animatedScrollToMessage(this.#anchor.messageId, params);

				return;
			}

			this.#getScrollManager().scrollToMessage(this.#anchor.messageId, params);
		});
	}

	// The stashed id was the send-time temporaryId; the message model keeps `temporaryId`
	// through the server-id swap, so a swapped anchor is found by it.
	#resolveSentMessageId(messageId: number | string): number | string
	{
		if (this.#store.getters['messages/getById'](messageId))
		{
			return messageId;
		}

		const dialog = this.#store.getters['chats/get'](this.#dialogId, true);
		const messages: ImModelMessage[] = this.#store.getters['messages/getByChatId'](dialog.chatId);
		const swapped = messages.find((message) => String(message.temporaryId) === String(messageId));

		return swapped ? swapped.id : messageId;
	}

	#observeAnchor(): void
	{
		if (typeof ResizeObserver === 'undefined')
		{
			return;
		}

		const anchor = this.#resolveAnchorElement();
		if (!anchor)
		{
			return;
		}

		this.#disconnectResizeObserver();
		this.#resizeObserver = new ResizeObserver(this.#handleAnchorResize);
		this.#resizeObserver.observe(anchor);
	}

	#handleAnchorResize = (): void => {
		this.recalcSpacerHeight();
	};

	#disconnectResizeObserver(): void
	{
		this.#resizeObserver?.disconnect();
		this.#resizeObserver = null;
	}

	#bindInputListeners(): void
	{
		const container = this.#getContainer();
		if (!container || this.#inputListenersBound)
		{
			return;
		}

		Event.bind(container, 'scroll', this.#handleContainerScroll);
		Event.bind(container, 'wheel', this.#handleManualGesture);
		Event.bind(container, 'touchmove', this.#handleManualGesture);
		Event.bind(container, 'keydown', this.#handleKeydown);
		Event.bind(container, 'mousedown', this.#handleMouseDown);
		Event.bind(document, 'mouseup', this.#handleMouseUp);
		this.#inputListenersBound = true;
	}

	#unbindInputListeners(): void
	{
		if (!this.#inputListenersBound)
		{
			return;
		}

		// mouseup is bound on document, not the container, so it must be released even when the
		// container is already gone on destroy — otherwise the listener (and this controller) leaks.
		const container = this.#getContainer();
		if (container)
		{
			Event.unbind(container, 'scroll', this.#handleContainerScroll);
			Event.unbind(container, 'wheel', this.#handleManualGesture);
			Event.unbind(container, 'touchmove', this.#handleManualGesture);
			Event.unbind(container, 'keydown', this.#handleKeydown);
			Event.unbind(container, 'mousedown', this.#handleMouseDown);
		}
		Event.unbind(document, 'mouseup', this.#handleMouseUp);
		this.#inputListenersBound = false;
	}

	#handleManualGesture = (): void => {
		this.#armManualIntent();
	};

	#handleKeydown = (event: KeyboardEvent): void => {
		if (NAVIGATION_KEYS.has(event.key))
		{
			this.#armManualIntent();
		}
	};

	#handleMouseDown = (event: MouseEvent): void => {
		const container = this.#getContainer();
		if (!container)
		{
			return;
		}

		// the scrollbar zone starts to the right of the content box; event.offsetX is relative to the
		// child under the cursor, so the container's own box is measured instead
		const offsetX = event.clientX - container.getBoundingClientRect().left;
		if (offsetX > container.clientWidth)
		{
			this.#manualIntent = true;
		}
	};

	#handleMouseUp = (): void => {
		this.#cancelManualIntentFrame();
		this.#manualIntent = false;
	};

	// one frame is long enough for the scroll event the gesture triggers
	#armManualIntent(): void
	{
		this.#manualIntent = true;
		this.#cancelManualIntentFrame();
		this.#manualIntentFrameId = requestAnimationFrame(() => {
			this.#manualIntentFrameId = null;
			this.#manualIntent = false;
		});
	}

	#cancelManualIntentFrame(): void
	{
		if (this.#manualIntentFrameId !== null)
		{
			cancelAnimationFrame(this.#manualIntentFrameId);
			this.#manualIntentFrameId = null;
		}
	}

	// ALG-02: a user gesture cancels the pin for the current answer, an intent-less shift is a reflow
	// the spacer absorbs. While the pin is active the scroll manager defers to this verdict entirely.
	#handleContainerScroll = (): void => {
		if (!this.#active)
		{
			// a frozen spacer still holds the content bottom, and the manager cannot classify a gesture
			// that lands inside an animation of its own
			if (this.#manualIntent)
			{
				this.#getScrollManager().markUserScroll();
			}

			return;
		}

		if (this.#getScrollManager().isProgrammaticScroll())
		{
			// the user fights the pin's own animation: kill it and treat as manual
			if (this.#manualIntent)
			{
				this.#getScrollManager().markUserScroll();
				this.freeze();
			}

			return;
		}

		if (this.#manualIntent)
		{
			this.#getScrollManager().markUserScroll();
			this.freeze(); // AC-012

			return;
		}

		this.recalcSpacerHeight();
	};

	#compensateOnRelease(): void
	{
		const container = this.#getContainer();
		if (!container)
		{
			return;
		}

		const maxScroll = container.scrollHeight - this.#spacerHeight - container.clientHeight;
		if (container.scrollTop > maxScroll)
		{
			// programmatic absolute scroll so the clamp is not misread as a user gesture
			this.#getScrollManager().forceScrollTo(Math.max(0, maxScroll));
		}
	}

	#setSpacerHeight(height: number, animate: boolean = false): void
	{
		this.#spacerHeight = height;
		this.#onSpacerHeightChange(height, animate);
	}

	// the answer may have reflowed during the rise, so the settled geometry is recomputed once here
	onSpacerRiseEnd(): void
	{
		this.#spacerRising = false;
		this.recalcSpacerHeight();
	}
}
