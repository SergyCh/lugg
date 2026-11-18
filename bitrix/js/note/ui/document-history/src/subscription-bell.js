import { BIcon, Outline, Solid } from 'ui.icon-set.api.vue';
import 'ui.icon-set.solid';
import { Type } from 'main.core';
import { EventEmitter } from 'main.core.events';
import {
	SubscriptionApi,
	SUBSCRIPTION_MODE_SUBTREE,
	SUBSCRIPTION_MODE_MUTED,
	SUBSCRIPTION_SCOPE_DOCUMENT,
} from './subscription-api';
import { extractErrorMessage } from './error-message';
import { showErrorToast } from './show-error-toast';
import { positionPopoverUnderTrigger, keepPopoverAnchored } from './popover-position';

// [P6.T4] Subscription bell: "#bellLine" control in the activity line + a scope
// popover (self / subtree / off) per mockup-activity-line.html's #popSub. State is
// self-contained (loaded from SubscriptionController.getState on mount) — same shape
// as ViewsWidgetComponent, no prop-drilled `subscribed` boolean from the host app.
//
// [#10 rework] `role="menu"` with `menuitemradio`/`menuitem` rows and roving tabindex —
// same pattern as note.ui.avatar-stack's co-authors menu (onParticipantsMenuKeydown):
// Arrow Up/Down move the roving focus, Home/End jump to the ends, Enter/Space activate the
// focused row, Esc closes and returns focus to the bell, Tab closes and lets focus continue
// naturally (the popover sits right after the trigger in the DOM, so default Tab already
// lands on whatever follows the bell — no explicit refocus needed here, unlike the filter
// popover's funnel→close jump). Each row stays a native `<label>` + `radio`/`button` control
// (`tabindex="-1"` on the native input) so a mouse click still toggles it natively — the menu
// semantics only change how *keyboard* users traverse the popover.
//
// [#9] Selecting a mode still closes the popover (mirrors the mockup's showPop/closePop flow —
// see mockup lines 719-726) — that's a deliberate exception to "row click doesn't close" (#4 in
// the filter popover): here the click IS the completed action, not just a toggle.

// Module-level counter for a unique popover id + radio group name per instance
// (mirrors ViewsWidgetComponent / NoteAvatarStack).
let instanceCounter = 0;

export const SubscriptionBellComponent = {
	name: 'NoteDocumentHistorySubscriptionBell',
	components: {
		BIcon,
	},
	props: {
		documentId: {
			type: Number,
			required: true,
		},
		// Not required by the document-scope set()/getState() contract (the server
		// resolves the document's own collection when it's omitted) — accepted so the
		// caller can pass it through explicitly when it already has it at hand.
		collectionId: {
			type: Number,
			default: 0,
		},
		// Bell state bundled with the document bootstrap (see DocumentSubscriptionStateResolver):
		// `{ subscribed, mode, muted, inherited, inheritedSource }`. When present the bell adopts it
		// on mount instead of issuing its own getState request; absent → it falls back to getState.
		// Shape matches getState's `document` block, so both paths reuse applyState().
		initialState: {
			type: Object,
			default: null,
		},
		messages: {
			type: Object,
			required: true,
		},
	},
	data()
	{
		return {
			subscribed: false,
			mode: null,
			// [inherited] Covered by an ancestor subtree / collection subscription (no direct row) —
			// the bell reads as active and the popover explains the source instead of offering a
			// redundant scope choice. `muted` is the per-document negative override of that coverage.
			inherited: false,
			inheritedSource: null,
			// Title of the covering source (nearest subtree-subscribed ancestor, or the collection) —
			// names it in the info line ("within the «…» section") so the coverage isn't a vague "parent".
			inheritedTitle: '',
			muted: false,
			isLoading: false,
			isSaving: false,
			isOpen: false,
			// [#10] Roving-tabindex cursor within the open popover's menu rows.
			activeIndex: 0,
		};
	},
	computed: {
		Outline: (): typeof Outline => Outline,
		Solid: (): typeof Solid => Solid,
		// Four mutually exclusive popover layouts (see template):
		//   'direct'    — a direct self/subtree subscription on this document (scope chooser + off)
		//   'inherited' — covered by an ancestor subtree / collection, no direct row (info + "mute")
		//   'muted'     — this document is muted despite inherited coverage (info + "resume")
		//   'none'      — no subscription and no coverage (scope chooser to subscribe)
		popoverState(): string
		{
			if (this.muted)
			{
				return 'muted';
			}

			if (this.subscribed)
			{
				return 'direct';
			}

			return this.inherited ? 'inherited' : 'none';
		},
		// The bell is filled whenever the user effectively gets this document's notifications —
		// direct OR inherited — and not muted.
		effectiveOn(): boolean
		{
			return (this.subscribed || this.inherited) && !this.muted;
		},
		inheritedInfoText(): string
		{
			const isCollection = this.inheritedSource === 'collection';
			const named = isCollection
				? this.messages.subscriptionInheritedCollection
				: this.messages.subscriptionInheritedSubtree;
			const generic = isCollection
				? this.messages.subscriptionInheritedCollectionGeneric
				: this.messages.subscriptionInheritedSubtreeGeneric;

			// Fall back to the source-less phrasing when the title is unknown (e.g. covering entity gone).
			if (!Type.isStringFilled(this.inheritedTitle) || !Type.isStringFilled(named))
			{
				return generic || named || '';
			}

			return named.replace('#TITLE#', this.inheritedTitle);
		},
		bellTitle(): string
		{
			switch (this.popoverState)
			{
				case 'muted':
					return this.messages.activityMuted;
				case 'direct':
					return this.mode === SUBSCRIPTION_MODE_SUBTREE
						? this.messages.activitySubscribedSubtree
						: this.messages.activitySubscribedSelf;
				case 'inherited':
					return this.inheritedSource === 'collection'
						? this.messages.activitySubscribedInheritedCollection
						: this.messages.activitySubscribedInheritedSubtree;
				default:
					return this.messages.activitySubscribe;
			}
		},
		radioGroupName(): string
		{
			return `note-subscription-bell-scope-${this.instanceId}`;
		},
		// [#10] Actionable menu rows in DOM order — drives roving-tabindex indices and Enter/Space
		// activation. Differs per popoverState: the inherited/muted layouts expose a single action.
		menuOptionKeys(): Array<string>
		{
			switch (this.popoverState)
			{
				case 'direct':
					return ['self', 'subtree', 'off'];
				case 'inherited':
					return ['mute'];
				case 'muted':
					return ['resume'];
				default:
					return ['self', 'subtree'];
			}
		},
	},
	created()
	{
		this.outsideClickHandler = null;

		instanceCounter += 1;
		this.instanceId = instanceCounter;
		this.bellPopoverId = `note-subscription-bell-popover-${this.instanceId}`;
		this.bellTitleId = `note-subscription-bell-title-${this.instanceId}`;
	},
	mounted()
	{
		// Adopt the bootstrap snapshot when the caller supplied it (see initialState prop) — no
		// getState round-trip on document open. Fall back to a fetch only when it's absent.
		if (Type.isPlainObject(this.initialState))
		{
			this.applyState(this.initialState);

			return;
		}

		void this.loadState();
	},
	beforeUnmount()
	{
		this.detachOutsideClick();
		this.detachPopoverAnchor();
	},
	watch: {
		// The editor remounts per document, so this rarely fires — but re-adopt the fresh bootstrap
		// snapshot (or refetch) defensively if the caller ever reuses the instance across documents.
		documentId(): void
		{
			if (Type.isPlainObject(this.initialState))
			{
				this.applyState(this.initialState);

				return;
			}

			void this.loadState();
		},
	},
	methods: {
		// Broadcasts a subscription add/remove on this document over the general event bus.
		emitSubscriptionChanged(): void
		{
			EventEmitter.emit('Note:subscriptionChanged');
		},
		// Shared by the bootstrap-adopt and getState paths — both carry the same `document` shape.
		applyState(state: ?Object): void
		{
			this.subscribed = Boolean(state?.subscribed);
			this.mode = this.subscribed ? String(state?.mode || '') : null;
			this.inherited = Boolean(state?.inherited);
			this.inheritedSource = this.inherited ? String(state?.inheritedSource || '') : null;
			this.inheritedTitle = this.inherited ? String(state?.inheritedTitle || '') : '';
			this.muted = Boolean(state?.muted);
		},
		async loadState(): Promise<void>
		{
			const documentId = Number(this.documentId);
			if (!(documentId > 0))
			{
				return;
			}

			this.isLoading = true;
			try
			{
				const response = await SubscriptionApi.getState({
					documentId,
					collectionId: Number(this.collectionId) || null,
				});
				this.applyState(response?.data?.document ?? null);
			}
			catch
			{
				// Leave the bell in its default "not subscribed" state rather than showing
				// a misleading toggle — same reasoning as ViewsWidgetComponent.loadSnapshot().
			}
			finally
			{
				this.isLoading = false;
			}
		},
		toggleOpen(): void
		{
			if (this.isOpen)
			{
				this.closePopover();

				return;
			}

			this.isOpen = true;
			this.attachOutsideClick();

			// [#10] Roving focus starts on the checked option (or the first row when
			// unsubscribed) — mirrors the previous "focus the checked radio" behaviour, now
			// expressed as a menu row index. [#5] Position centered under the trigger.
			const startIndex = this.popoverState === 'direct' && this.mode === SUBSCRIPTION_MODE_SUBTREE ? 1 : 0;
			this.activeIndex = startIndex;
			this.$nextTick(() => {
				positionPopoverUnderTrigger(this.$refs.bellTrigger, this.$refs.bellPopover);
				this.focusMenuItem(startIndex);
				this.popoverAnchorDispose = keepPopoverAnchored(
					this.$refs.bellTrigger,
					this.$refs.bellPopover,
					() => this.closePopover(),
				);
			});
		},
		// [#10] Menu rows in DOM order — mirrors note.ui.avatar-stack's menuItemElements().
		menuItemElements(): Array<HTMLElement>
		{
			const popover = this.$refs.bellPopover;

			return popover instanceof HTMLElement
				? [...popover.querySelectorAll('[role^="menuitem"]')]
				: [];
		},
		focusMenuItem(index: number): void
		{
			const items = this.menuItemElements();
			if (items.length === 0)
			{
				return;
			}

			const clamped = Math.max(0, Math.min(items.length - 1, index));
			this.activeIndex = clamped;
			items[clamped]?.focus();
		},
		activateMenuItem(key: string): void
		{
			if (key === 'off')
			{
				void this.unsubscribe();

				return;
			}

			if (key === 'mute')
			{
				void this.mute();

				return;
			}

			if (key === 'resume')
			{
				void this.resume();

				return;
			}

			void this.selectMode(key);
		},
		// [#10] Roving-tabindex menu keydown — same key set as note.ui.avatar-stack's
		// onParticipantsMenuKeydown, adapted to this popover's own row activation.
		onMenuKeydown(event: KeyboardEvent): void
		{
			const lastIndex = this.menuOptionKeys.length - 1;

			switch (event.key)
			{
				case 'ArrowDown':
					event.preventDefault();
					this.focusMenuItem(this.activeIndex + 1);
					break;
				case 'ArrowUp':
					event.preventDefault();
					this.focusMenuItem(this.activeIndex - 1);
					break;
				case 'Home':
					event.preventDefault();
					this.focusMenuItem(0);
					break;
				case 'End':
					event.preventDefault();
					this.focusMenuItem(lastIndex);
					break;
				case 'Enter':
				case ' ':
					event.preventDefault();
					this.activateMenuItem(this.menuOptionKeys[this.activeIndex]);
					break;
				case 'Escape':
					event.preventDefault();
					this.closePopover(true);
					break;
				case 'Tab':
					// Popover sits right after the trigger in the DOM — let focus leave naturally.
					this.closePopover();
					break;
				default:
					break;
			}
		},
		closePopover(refocusTrigger: boolean = false): void
		{
			this.isOpen = false;
			this.detachOutsideClick();
			this.detachPopoverAnchor();

			if (refocusTrigger)
			{
				this.$nextTick(() => this.$refs.bellTrigger?.focus?.());
			}
		},
		handleFocusOut(event: FocusEvent): void
		{
			const root = this.$refs.root;
			const nextFocus = event.relatedTarget;

			// [iOS] Close via focusout ONLY when focus moved to a real element (keyboard Tab). A
			// null/non-element relatedTarget is a tap-induced blur — iOS Safari doesn't focus <button>s
			// on tap, so closing here would race the trigger's own click and reopen the popover
			// ("second tap doesn't close"). Tap-outside/trigger re-tap are owned by the outside-click
			// listener and the toggle handler.
			if (!(nextFocus instanceof HTMLElement))
			{
				return;
			}

			if (root instanceof HTMLElement && !root.contains(nextFocus))
			{
				this.closePopover();
			}
		},
		attachOutsideClick(): void
		{
			if (this.outsideClickHandler)
			{
				return;
			}

			this.outsideClickHandler = (event) => {
				if (this.$refs.root && !this.$refs.root.contains(event.target))
				{
					this.closePopover();
				}
			};

			// Deferred so the opening click itself doesn't immediately close the popover.
			setTimeout(() => {
				document.addEventListener('click', this.outsideClickHandler, true);
			}, 0);
		},
		detachPopoverAnchor(): void
		{
			if (typeof this.popoverAnchorDispose === 'function')
			{
				this.popoverAnchorDispose();
				this.popoverAnchorDispose = null;
			}
		},
		detachOutsideClick(): void
		{
			if (this.outsideClickHandler)
			{
				document.removeEventListener('click', this.outsideClickHandler, true);
				this.outsideClickHandler = null;
			}
		},
		async selectMode(mode: string): Promise<void>
		{
			if (this.isSaving)
			{
				return;
			}

			if (this.subscribed && this.mode === mode)
			{
				this.closePopover(true);

				return;
			}

			// Optimistic: flip colour + close the popover this frame, reconcile against the server
			// afterwards. set() is idempotent, so the only reason to touch state again is a failure —
			// then roll back to the captured previous state and surface a toast.
			const previous = { subscribed: this.subscribed, mode: this.mode };
			this.subscribed = true;
			this.mode = mode;
			this.closePopover(true);

			this.isSaving = true;
			try
			{
				await SubscriptionApi.set({ scope: SUBSCRIPTION_SCOPE_DOCUMENT, entityId: this.documentId, mode });
				// Reconcile: a direct subscription may sit atop inherited coverage — reload the true
				// effective state rather than trusting the optimistic flip.
				await this.loadState();
				this.emitSubscriptionChanged();
			}
			catch (error)
			{
				this.subscribed = previous.subscribed;
				this.mode = previous.mode;
				showErrorToast(extractErrorMessage(error, this.messages.subscriptionSetError));
			}
			finally
			{
				this.isSaving = false;
			}
		},
		async unsubscribe(): Promise<void>
		{
			if (this.isSaving)
			{
				return;
			}

			// Optimistic (see selectMode) — remove() is idempotent, so mirror the same flow.
			const previous = { subscribed: this.subscribed, mode: this.mode };
			this.subscribed = false;
			this.mode = null;
			this.closePopover(true);

			this.isSaving = true;
			try
			{
				await SubscriptionApi.remove({ scope: SUBSCRIPTION_SCOPE_DOCUMENT, entityId: this.documentId });
				// Removing the direct row can leave inherited coverage in place (ancestor subtree /
				// collection) — reload so the bell settles to the real effective state.
				await this.loadState();
				this.emitSubscriptionChanged();
			}
			catch (error)
			{
				this.subscribed = previous.subscribed;
				this.mode = previous.mode;
				showErrorToast(extractErrorMessage(error, this.messages.subscriptionRemoveError));
			}
			finally
			{
				this.isSaving = false;
			}
		},
		// [inherited] Suppress this document's notifications despite an ancestor subtree / collection
		// subscription — writes a MODE_MUTED row (negative override). remove() later lifts it (resume).
		async mute(): Promise<void>
		{
			if (this.isSaving)
			{
				return;
			}

			const previousMuted = this.muted;
			this.muted = true; // optimistic: bell off this frame
			this.closePopover(true);

			this.isSaving = true;
			try
			{
				await SubscriptionApi.set({ scope: SUBSCRIPTION_SCOPE_DOCUMENT, entityId: this.documentId, mode: SUBSCRIPTION_MODE_MUTED });
				await this.loadState();
				this.emitSubscriptionChanged();
			}
			catch (error)
			{
				this.muted = previousMuted;
				showErrorToast(extractErrorMessage(error, this.messages.subscriptionSetError));
			}
			finally
			{
				this.isSaving = false;
			}
		},
		// [inherited] Lift the mute (delete the MODE_MUTED row) — coverage falls back to the ancestor
		// subtree / collection subscription that was there before.
		async resume(): Promise<void>
		{
			if (this.isSaving)
			{
				return;
			}

			const previousMuted = this.muted;
			this.muted = false; // optimistic: back to inherited coverage
			this.closePopover(true);

			this.isSaving = true;
			try
			{
				await SubscriptionApi.remove({ scope: SUBSCRIPTION_SCOPE_DOCUMENT, entityId: this.documentId });
				await this.loadState();
				this.emitSubscriptionChanged();
			}
			catch (error)
			{
				this.muted = previousMuted;
				showErrorToast(extractErrorMessage(error, this.messages.subscriptionRemoveError));
			}
			finally
			{
				this.isSaving = false;
			}
		},
	},
	// language=Vue
	template: `
		<div ref="root" class="note-subscription-bell">
			<button
				ref="bellTrigger"
				type="button"
				class="note-activity-line__control --interactive"
				:class="{ '--on': effectiveOn }"
				:title="bellTitle"
				:aria-label="bellTitle"
				:aria-expanded="isOpen ? 'true' : 'false'"
				:aria-controls="bellPopoverId"
				@click="toggleOpen"
			>
				<BIcon :name="muted ? Outline.NOTIFICATION_OFF : (effectiveOn ? Solid.NOTIFICATION : Outline.NOTIFICATION)" class="note-activity-line__control-icon" aria-hidden="true" />
			</button>
			<div
				v-if="isOpen"
				:id="bellPopoverId"
				ref="bellPopover"
				class="note-subscription-bell__popover"
				role="menu"
				:aria-labelledby="bellTitleId"
				@keydown="onMenuKeydown"
				@focusout="handleFocusOut"
			>
				<template v-if="popoverState === 'direct' || popoverState === 'none'">
					<div :id="bellTitleId" class="note-subscription-bell__popover-title">{{ messages.subscriptionTitle }}</div>
					<label
						class="note-subscription-bell__option"
						role="menuitemradio"
						:aria-checked="subscribed && mode === 'self' ? 'true' : 'false'"
						:tabindex="activeIndex === 0 ? 0 : -1"
					>
						<input
							type="radio"
							tabindex="-1"
							:name="radioGroupName"
							value="self"
							:checked="subscribed && mode === 'self'"
							:disabled="isSaving"
							@change="selectMode('self')"
						/>
						<span class="note-subscription-bell__option-text">
							<span class="note-subscription-bell__option-title">{{ messages.subscriptionScopeSelf }}</span>
							<span class="note-subscription-bell__option-desc">{{ messages.subscriptionScopeSelfDesc }}</span>
						</span>
					</label>
					<label
						class="note-subscription-bell__option"
						role="menuitemradio"
						:aria-checked="subscribed && mode === 'subtree' ? 'true' : 'false'"
						:tabindex="activeIndex === 1 ? 0 : -1"
					>
						<input
							type="radio"
							tabindex="-1"
							:name="radioGroupName"
							value="subtree"
							:checked="subscribed && mode === 'subtree'"
							:disabled="isSaving"
							@change="selectMode('subtree')"
						/>
						<span class="note-subscription-bell__option-text">
							<span class="note-subscription-bell__option-title">{{ messages.subscriptionScopeSubtree }}</span>
							<span class="note-subscription-bell__option-desc">{{ messages.subscriptionScopeSubtreeDesc }}</span>
						</span>
					</label>
					<template v-if="popoverState === 'direct'">
						<div class="note-subscription-bell__sep"></div>
						<button
							type="button"
							class="note-subscription-bell__off"
							role="menuitem"
							:tabindex="activeIndex === 2 ? 0 : -1"
							:disabled="isSaving"
							@click="unsubscribe"
						>
							<span class="note-subscription-bell__off-icon-col">
								<BIcon :name="Outline.NOTIFICATION_OFF" class="note-subscription-bell__off-icon" aria-hidden="true" />
							</span>
							{{ messages.subscriptionOff }}
						</button>
					</template>
				</template>
				<template v-else-if="popoverState === 'inherited'">
					<div :id="bellTitleId" class="note-subscription-bell__info">{{ inheritedInfoText }}</div>
					<div class="note-subscription-bell__sep"></div>
					<button
						type="button"
						class="note-subscription-bell__off"
						role="menuitem"
						:tabindex="activeIndex === 0 ? 0 : -1"
						:disabled="isSaving"
						@click="mute"
					>
						<span class="note-subscription-bell__off-icon-col">
							<BIcon :name="Outline.NOTIFICATION_OFF" class="note-subscription-bell__off-icon" aria-hidden="true" />
						</span>
						{{ messages.subscriptionMute }}
					</button>
				</template>
				<template v-else-if="popoverState === 'muted'">
					<div :id="bellTitleId" class="note-subscription-bell__info">{{ messages.subscriptionMutedInfo }}</div>
					<div class="note-subscription-bell__sep"></div>
					<button
						type="button"
						class="note-subscription-bell__off"
						role="menuitem"
						:tabindex="activeIndex === 0 ? 0 : -1"
						:disabled="isSaving"
						@click="resume"
					>
						<span class="note-subscription-bell__off-icon-col">
							<BIcon :name="Outline.NOTIFICATION" class="note-subscription-bell__off-icon" aria-hidden="true" />
						</span>
						{{ messages.subscriptionResume }}
					</button>
				</template>
			</div>
		</div>
	`,
};
