import { markRaw } from 'ui.vue3';
import { RouterView } from 'ui.vue3.router';
import { Dom, Event, Loc, Runtime, Type } from 'main.core';
import { BaseEvent, EventEmitter } from 'main.core.events';
import { BIcon } from 'ui.icon-set.api.vue';
import { FocusNavigator } from 'ui.a11y';

import { NoteEvent, NoteRailOwner, SidebarRootComponent } from 'note.sidebar';
import { AssetUrl } from 'note.ui.assets';
import { Loader } from 'note.ui.loader';
import { notifyError } from 'note.ui.notify';
import { resolveRailGeometry } from 'note.ui.rail-geometry';

import type { HeaderCollapseInput, HeaderCollapseState } from '../type';

const SIDEBAR_DRAWER_LAYER = 'sidebar-drawer';

// Movement that hides the header, and movement that brings it back. The two are deliberately
// asymmetric: a flick on a touch screen ends in a momentum tail that reverses by a few dozen
// pixels, and with an equal threshold in both directions every such tail flipped the header back.
const HEADER_COLLAPSE_DELTA = 24;
const HEADER_EXPAND_DELTA = 72;
// Within this distance from the top the header always stands - the reader is at the head of the page.
const HEADER_TOP_GUARD = 48;
// Hiding the header buys screen space; on a page with almost nothing to scroll it buys nothing and
// the whole travel fits inside a single rubber-band stretch.
const HEADER_MIN_SCROLLABLE = 240;

export const NoteLayout = {
	name: 'NoteLayout',
	components: {
		RouterView,
		BIcon,
		Loader,
		SidebarRootComponent,
	},
	props: {
		state: { type: Object, required: true },
		actions: { type: Object, required: true },
		store: { type: Object, required: true },
		messages: { type: Object, required: true },
		routeDocumentContext: { type: Object, required: true },
		documentActions: { type: Object, required: true },
		themeActions: { type: Object, default: null },
		documentWidthActions: { type: Object, default: null },
	},
	inject: {
		// DTO-01, provided by the app shell. Defaults keep the header renderable in isolation.
		aiChatEnabled: { default: false },
		aiChatName: { default: '' },
		// ALG-02, provided by the app shell. Null outside it, and then the drawer reports to nobody.
		navigationState: { from: 'noteNavigationState', default: null },
	},
	provide()
	{
		return {
			noteRouteDocumentContext: this.routeDocumentContext,
			noteDocumentActions: this.documentActions,
			noteSidebarActions: this.actions,
			noteSidebarState: this.state,
			noteSidebarStore: this.store,
			// Personal "documents at full width" preference: state plus toggle, injected by whichever
			// menu owns the switch instead of threaded as a prop through the levels in between.
			noteDocumentWidthActions: this.documentWidthActions,
		};
	},
	data()
	{
		return {
			brandMeasureRaf: 0,
			viewportMeasureRaf: 0,
			brandWidth: 0,
			onWindowResize: null,
			mobileSidebarOpen: false,
			onMobileSidebarKeydown: null,
			lockedScrollY: 0,
			headerCompact: false,
			scrollAnchorY: 0,
			scrollRaf: 0,
			onWindowScroll: null,
			// Panel component, resolved after the lazy load of note.ai-chat. Null until the
			// first intent to open, which is what keeps the extension (and the whole widget stack)
			// off an untouched page.
			aiChatPanelComponent: null,
			// The wrapper is mounted — the shell drops its own placeholder indicator.
			aiChatMounted: false,
			// Last owner seen on EVENT-02, including our own emissions.
			aiChatRailOwner: null,
			// Mode and applied width as reported by the panel. Until it exists the shell
			// answers the same question itself (`railGeometry`), because the rail has to be reserved in
			// flow from the first frame of opening, long before the panel extension is loaded.
			aiChatGeometry: null,
			// Live input of that own computation. clientWidth, not innerWidth: the latter
			// counts the scrollbar and would move the overlay threshold by its width.
			viewportWidth: document.documentElement.clientWidth,
			onAiChatToggleRequested: null,
			onRailOccupancyChanged: null,
		};
	},
	watch: {
		$route()
		{
			this.mobileSidebarOpen = false;
			this.headerCompact = false;
			this.scrollAnchorY = (window.scrollY || document.documentElement.scrollTop || 0);
		},
		mobileSidebarOpen(isOpen)
		{
			this.applyScrollLock(isOpen && this.state.isMobile);
			// The single path in and out of the registry: the drawer is also dropped by the `$route`
			// watcher above, and reporting from the toggle instead would leave that way out unseen.
			if (isOpen)
			{
				this.navigationState?.openLayer(SIDEBAR_DRAWER_LAYER, () => this.closeMobileSidebar());
				this.attachMobileSidebarKeyTracker();

				return;
			}

			this.navigationState?.closeLayer(SIDEBAR_DRAWER_LAYER);
			this.detachMobileSidebarKeyTracker();
			this.returnFocusFromMobileSidebar();
		},
		'state.isMobile': {
			immediate: false,
			handler(isMobile)
			{
				if (isMobile)
				{
					this.attachScrollTracker();
				}
				else
				{
					this.detachScrollTracker();
					this.applyScrollLock(false);
					this.headerCompact = false;
				}
			},
		},
	},
	mounted()
	{
		this.measureBrandMinWidth();
		// Re-measure after web fonts load: glyph metrics can change.
		if (document.fonts && typeof document.fonts.ready?.then === 'function')
		{
			document.fonts.ready.then(() => this.scheduleBrandMeasure()).catch(() => {});
		}
		// Catch zoom (browsers fire window resize on zoom).
		this.onWindowResize = () => {
			this.scheduleBrandMeasure();
			this.scheduleViewportMeasure();
		};
		window.addEventListener('resize', this.onWindowResize);

		if (this.state.isMobile)
		{
			this.attachScrollTracker();
		}

		// Once per page load, matching the BI dashboard. The header is never remounted on route
		// changes, so mounted() firing once is the whole guard — nothing is persisted.
		this.playAiChatIntroGlow();

		this.onAiChatToggleRequested = (event) => this.handleAiChatToggleRequested(event);
		this.onRailOccupancyChanged = (event) => this.handleRailOccupancyChanged(event);
		EventEmitter.subscribe(NoteEvent.AI_CHAT_TOGGLE_REQUESTED, this.onAiChatToggleRequested);
		EventEmitter.subscribe(NoteEvent.RAIL_OCCUPANCY_CHANGED, this.onRailOccupancyChanged);
	},
	beforeUnmount()
	{
		if (this.onWindowResize)
		{
			window.removeEventListener('resize', this.onWindowResize);
			this.onWindowResize = null;
		}
		this.detachScrollTracker();
		this.detachMobileSidebarKeyTracker();
		this.applyScrollLock(false);
		if (this.brandMeasureRaf !== 0)
		{
			cancelAnimationFrame(this.brandMeasureRaf);
			this.brandMeasureRaf = 0;
		}
		if (this.viewportMeasureRaf !== 0)
		{
			cancelAnimationFrame(this.viewportMeasureRaf);
			this.viewportMeasureRaf = 0;
		}
		if (this.onAiChatToggleRequested)
		{
			EventEmitter.unsubscribe(NoteEvent.AI_CHAT_TOGGLE_REQUESTED, this.onAiChatToggleRequested);
			this.onAiChatToggleRequested = null;
		}
		if (this.onRailOccupancyChanged)
		{
			EventEmitter.unsubscribe(NoteEvent.RAIL_OCCUPANCY_CHANGED, this.onRailOccupancyChanged);
			this.onRailOccupancyChanged = null;
		}
	},
	computed: {
		// Closed, the mobile drawer only leaves the screen: it keeps its tab stops and its place in
		// the accessibility tree unless it is told to step aside.
		mobileSidebarHidden(): boolean
		{
			return this.state.isMobile && !this.mobileSidebarOpen;
		},
		// The open drawer lies over the working area, so what it covers cannot be reached by a finger
		// - and must not be reachable by a key either, or the focus would stand on a control hidden
		// behind the panel. The header stays out of this: it keeps its place above the drawer.
		mobileSidebarCovers(): boolean
		{
			return this.state.isMobile && this.mobileSidebarOpen;
		},
		// WCAG 2.4.1. Every page of the module puts the knowledge base panel between the top of the
		// document and the text, so the first stop of the walk is a way past it.
		skipLinkLabel(): string
		{
			return String(Loc.getMessage('NOTE_APP_PUBLIC_SKIP_TO_CONTENT') ?? '');
		},
		// The short version of the logo is the first letter of the wordmark with the 24 and the clock -
		// "Б24" here, "B24" wherever the wordmark is written in Latin. Taken from the wordmark itself, so
		// the letter follows the language rather than being spelled out a second time.
		brandShortLetter(): string
		{
			return Type.isStringFilled(this.messages.brandName) ? this.messages.brandName.slice(0, 1) : '';
		},
		aiChatVisible()
		{
			// No panel on mobile, so a button there would lead nowhere.
			return this.aiChatEnabled === true && this.state.isMobile !== true;
		},
		aiChatLabel()
		{
			return String(Loc.getMessage('NOTE_APP_AI_CHAT_OPEN') ?? '')
				.replace('#COPILOT_NAME#', String(this.aiChatName ?? ''));
		},
		aiChatOpen()
		{
			return this.state.aiChatOpen === true;
		},
		// Placeholder indicator: open, but the wrapper has not landed yet. It belongs to the shell
		// because the first frame of opening happens before the panel extension even exists.
		aiChatPending()
		{
			return this.aiChatOpen && !this.aiChatMounted;
		},
		/**
		 * Width the current rail resident takes up **in flow** - what a neighbour has to
		 * step around, not the panel's width as such.
		 *
		 * `null` on purpose when the rail belongs to someone else: consumers read the variable with a
		 * `340px` fallback, so leaving it unset is how a timeline or hotkeys panel is described,
		 * without this shell keeping a third copy of that number. An overlay chat is `0` — it is out
		 * of flow, and the floating button on layer 90 is under the panel on layer 140 anyway.
		 */
		railWidth()
		{
			if (this.aiChatRailOwner !== NoteRailOwner.AI_CHAT)
			{
				return null;
			}

			return this.railGeometry.mode === 'inline' ? `${this.railGeometry.width}px` : '0px';
		},
		/**
		 * The rail width is being dragged right now. Published next to the width itself,
		 * because a neighbour that animates towards `--note-rail-width` — the right thing while the
		 * panel slides open — visibly lags behind the pointer during a gesture.
		 */
		railResizing()
		{
			return this.aiChatRailOwner === NoteRailOwner.AI_CHAT && this.aiChatGeometry?.dragging === true;
		},
		/**
		 * Effective geometry of the rail: the panel's answer when there is one, the shell's
		 * own otherwise. Same function and same inputs on both sides, so the handover from the
		 * placeholder to the panel does not change the width.
		 */
		railGeometry()
		{
			return this.aiChatGeometry ?? resolveRailGeometry({
				viewportWidth: this.viewportWidth,
				sidebarWidth: this.state.sidebarEffectiveWidth,
			});
		},
		// The width the placeholder reserves — the clamped one, so the panel takes over exactly the
		// same number and the handover is invisible.
		aiChatPendingStyle()
		{
			return { '--note-ai-chat-width': `${this.railGeometry.width}px` };
		},
	},
	methods: {
		handleBrandClick()
		{
			window.open('/', '_blank', 'noopener');
		},
		// The button never touches the panel state itself: a single public entry point
		// keeps every consumer (button, hotkey, rail neighbour) on the same path.
		requestAiChatToggle()
		{
			EventEmitter.emit(NoteEvent.AI_CHAT_TOGGLE_REQUESTED, new BaseEvent({ data: {} }));
		},
		playAiChatIntroGlow()
		{
			const wrapper = this.$refs.aiChatAvatar;
			if (!this.aiChatVisible || !wrapper)
			{
				return;
			}

			const glow = Dom.create('img', {
				attrs: {
					className: 'aiassistant-marta__glow-svg',
					src: AssetUrl.aiChatGlow,
					alt: '',
					role: 'presentation',
					'aria-hidden': 'true',
				},
			});

			// Removed on animationend rather than left in the DOM: the layer is decorative and its
			// 9s animation is `forwards`, so it would otherwise sit above the icon forever.
			glow.addEventListener('animationend', () => Dom.remove(glow), { once: true });
			Dom.prepend(glow, wrapper);
		},
		// EVENT-01 listener. The shell owns isOpen, the indicator and the rail signal;
		// idempotent in both directions, because "close the closed" really does arrive — the panel
		// itself asks to close through this same public entry point.
		async handleAiChatToggleRequested(event)
		{
			const desired = event?.getData()?.desired ?? null;
			const wantsClose = desired === 'close' || (desired === null && this.aiChatOpen);

			if (wantsClose)
			{
				if (this.aiChatOpen)
				{
					this.collapseAiChat(true);
				}

				return;
			}

			// aiChatVisible, not aiChatEnabled: on mobile the panel must not rise at all, and the rail
			// there is a full-screen overlay owned by the timeline.
			if (this.aiChatOpen || !this.aiChatVisible)
			{
				return;
			}

			this.emitRailOccupancy(NoteRailOwner.AI_CHAT);
			this.actions.setAiChatOpen(true);

			try
			{
				if (this.aiChatPanelComponent === null)
				{
					const exports = await Runtime.loadExtension('note.ai-chat');
					// markRaw: a component definition is a plain options object, and letting Vue make it
					// reactive would proxy it and track its keys on every `<component :is>` render.
					const component = exports?.NoteAiChatPanelComponent ?? null;
					this.aiChatPanelComponent = component ? markRaw(component) : null;
					if (!this.aiChatPanelComponent)
					{
						throw new Error('note.app: note.ai-chat exposes no panel component');
					}
					await this.$nextTick();
				}

				// The panel swallows its own failures — it notifies and asks to close itself.
				await this.$refs.aiChatPanel?.ensureMounted();
			}
			catch (error)
			{
				this.notifyAiChatFailure();
				this.collapseAiChat(true);
				console.error('note.app: ai chat panel extension failed to load', error);
			}
		},
		collapseAiChat(announce)
		{
			this.actions.setAiChatOpen(false);
			// The owner check matters: a rail neighbour may already have taken over, and announcing
			// a free rail here would overwrite the occupancy that is actually current.
			if (announce && this.aiChatRailOwner === NoteRailOwner.AI_CHAT)
			{
				this.emitRailOccupancy(null);
			}
		},
		handleRailOccupancyChanged(event)
		{
			const owner = event?.getData()?.owner ?? null;
			this.aiChatRailOwner = owner;
			if (owner !== null && owner !== NoteRailOwner.AI_CHAT && this.aiChatOpen)
			{
				// Someone else took the rail — yield silently: they have already announced
				// themselves, so a second announcement from us would clobber it.
				this.collapseAiChat(false);
			}
		},
		emitRailOccupancy(owner)
		{
			EventEmitter.emit(NoteEvent.RAIL_OCCUPANCY_CHANGED, new BaseEvent({ data: { owner } }));
		},
		notifyAiChatFailure()
		{
			const content = String(Loc.getMessage('NOTE_APP_AI_CHAT_MOUNT_ERROR') ?? '')
				.replace('#COPILOT_NAME#', String(this.aiChatName ?? ''))
				.trim();
			if (!content)
			{
				return;
			}

			notifyError({ content, position: 'top-right', autoHideDelay: 4000 });
		},
		toggleMobileSidebar()
		{
			this.mobileSidebarOpen = !this.mobileSidebarOpen;
		},
		// A11Y (WCAG 2.4.3): the drawer slides off screen but stays in the DOM, so a focus left
		// inside it would keep answering keys nobody can see. It goes back to the button that
		// opened the drawer - and only from inside, a focus moved elsewhere stays where it is.
		returnFocusFromMobileSidebar(): void
		{
			const burger = this.$refs.mobileBurger;
			const sidebar = this.$el?.querySelector?.('.sidebar');
			const active = FocusNavigator.getActiveElement(this.$el);
			if (!burger || !sidebar || !active || !sidebar.contains(active))
			{
				return;
			}

			FocusNavigator.restoreFocus(burger, { preventScroll: true });
		},
		closeMobileSidebar()
		{
			this.mobileSidebarOpen = false;
		},
		attachMobileSidebarKeyTracker()
		{
			if (this.onMobileSidebarKeydown)
			{
				return;
			}
			this.onMobileSidebarKeydown = this.handleMobileSidebarKeydown.bind(this);
			Event.bind(document, 'keydown', this.onMobileSidebarKeydown);
		},
		detachMobileSidebarKeyTracker()
		{
			if (this.onMobileSidebarKeydown)
			{
				Event.unbind(document, 'keydown', this.onMobileSidebarKeydown);
				this.onMobileSidebarKeydown = null;
			}
		},
		handleMobileSidebarKeydown(event: KeyboardEvent)
		{
			// A layer closer to the keystroke (an editor, a popup) that has already answered the
			// Escape keeps it: the panel is the outermost layer and closes last.
			if (event.key !== 'Escape' || event.defaultPrevented)
			{
				return;
			}

			event.preventDefault();
			this.closeMobileSidebar();
		},
		// Moving the focus by hand keeps the router hash untouched: a href jump would be a navigation.
		skipToContent()
		{
			document.getElementById('note-public-content')?.focus();
		},
		// The drawer is a layer over the page, and the page has to stand still under it. Nothing in the
		// panel scrolls the document, but the window is what scrolls it here - so a drag anywhere the
		// panel does not scroll itself (the backdrop, the panel chrome, a list already at its end) was
		// handed on to the window and the document ran past behind the open panel.
		// The body is taken out of the flow at the offset it was read at, rather than the document
		// scroller simply being told not to scroll: a scroller with nothing left to scroll clamps its
		// offset to zero, so the page jumped to its top as the panel opened and stayed there after it
		// closed. Pinned at `-scrollY` it stands exactly where the reader left it, and the offset is
		// handed back to the window when the lock comes off.
		applyScrollLock(locked: boolean)
		{
			const root = document.documentElement;
			if (locked === root.classList.contains('note-mobile-scroll-locked'))
			{
				return;
			}

			if (locked)
			{
				this.lockedScrollY = window.scrollY || root.scrollTop || 0;
				document.body.style.top = `-${this.lockedScrollY}px`;
				root.classList.add('note-mobile-scroll-locked');

				return;
			}

			root.classList.remove('note-mobile-scroll-locked');
			document.body.style.top = '';
			window.scrollTo(0, this.lockedScrollY);
		},
		scheduleBrandMeasure()
		{
			if (this.brandMeasureRaf !== 0)
			{
				return;
			}
			this.brandMeasureRaf = requestAnimationFrame(() => {
				this.brandMeasureRaf = 0;
				this.measureBrandMinWidth();
			});
		},
		// Coalesced like the brand measurement next to it: a resize arrives as a burst, and reading
		// clientWidth per event would put several layout reads and reactive writes in one frame.
		scheduleViewportMeasure()
		{
			if (this.viewportMeasureRaf !== 0)
			{
				return;
			}
			this.viewportMeasureRaf = requestAnimationFrame(() => {
				this.viewportMeasureRaf = 0;
				this.viewportWidth = document.documentElement.clientWidth;
			});
		},
		attachScrollTracker()
		{
			if (this.onWindowScroll)
			{
				return;
			}
			this.scrollAnchorY = (window.scrollY || document.documentElement.scrollTop || 0);
			this.onWindowScroll = this.handleWindowScroll.bind(this);
			window.addEventListener('scroll', this.onWindowScroll, { passive: true });
		},
		detachScrollTracker()
		{
			if (this.onWindowScroll)
			{
				window.removeEventListener('scroll', this.onWindowScroll);
				this.onWindowScroll = null;
			}
			if (this.scrollRaf !== 0)
			{
				cancelAnimationFrame(this.scrollRaf);
				this.scrollRaf = 0;
			}
		},
		handleWindowScroll()
		{
			if (this.scrollRaf !== 0)
			{
				return;
			}

			this.scrollRaf = requestAnimationFrame(() => {
				this.scrollRaf = 0;

				const next = this.resolveHeaderCompact({
					scrollY: window.scrollY || document.documentElement.scrollTop || 0,
					maxScroll: document.documentElement.scrollHeight - window.innerHeight,
					anchorY: this.scrollAnchorY,
					compact: this.headerCompact,
				});

				this.scrollAnchorY = next.anchorY;
				if (this.headerCompact !== next.compact)
				{
					this.headerCompact = next.compact;
				}
			});
		},
		resolveHeaderCompact(input: HeaderCollapseInput): HeaderCollapseState
		{
			// A stretched rubber band reports a position outside the document, and the snap back from
			// there reads as a scroll in the opposite direction - which is how merely reaching the end of
			// the page used to bring the header back.
			const maxScroll = Math.max(input.maxScroll, 0);
			const y = Math.min(Math.max(input.scrollY, 0), maxScroll);

			if (maxScroll < HEADER_MIN_SCROLLABLE || y <= HEADER_TOP_GUARD)
			{
				return { compact: false, anchorY: y };
			}

			const delta = y - input.anchorY;
			if (!input.compact && delta >= HEADER_COLLAPSE_DELTA)
			{
				return { compact: true, anchorY: y };
			}

			if (input.compact && delta <= -HEADER_EXPAND_DELTA)
			{
				return { compact: false, anchorY: y };
			}

			// While the reader holds a direction the anchor travels with them, so the thresholds measure
			// the last turn rather than the distance from wherever the last flip happened.
			const holdsDirection = (delta > 0 && input.compact) || (delta < 0 && !input.compact);

			return {
				compact: input.compact,
				anchorY: holdsDirection ? y : input.anchorY,
			};
		},
		measureBrandMinWidth()
		{
			const brand = this.$refs.brand;
			if (!brand || !Type.isFunction(this.actions.setSidebarMinWidth))
			{
				return;
			}

			const previousWidth = brand.style.width;
			try
			{
				brand.style.width = 'max-content';
				const intrinsicWidth = Math.ceil(brand.getBoundingClientRect().width);
				// Account for the -1px divider compensation in CSS.
				this.actions.setSidebarMinWidth(intrinsicWidth + 1);
				// Collapsed brand shrinks to exactly the logo width (px, so it animates).
				this.brandWidth = intrinsicWidth;
			}
			finally
			{
				brand.style.width = previousWidth;
			}
		},
	},
	template: `
		<div
				class="note-page"
				data-testid="note-page-root"
				:class="{ 'is-rail-resizing': railResizing }"
				:style="{ '--note-sidebar-width': \`\${state.sidebarWidth}px\`, '--note-brand-width': brandWidth ? \`\${brandWidth}px\` : null, '--note-rail-width': railWidth }"
			>
			<a
				class="note-page-skip-link"
				href="#note-public-content"
				data-testid="note-public-skip-link"
				@click.prevent="skipToContent"
			>{{ skipLinkLabel }}</a>
			<!-- Everything the rail squeezes: the header shrinks with the working area rather than
			     running above the panel, so the chat column reads as full window height. -->
			<div class="note-page-main">
				<header
					class="note-page-header"
					:class="{ 'is-compact': state.isMobile && headerCompact }"
				>
					<button
						v-if="state.isMobile"
						ref="mobileBurger"
						type="button"
						class="note-page-mobile-burger"
						data-testid="note-page-mobile-burger"
						:title="messages.mobileMenu"
						:aria-label="messages.mobileMenu"
						:aria-expanded="mobileSidebarOpen ? 'true' : 'false'"
						@click="toggleMobileSidebar"
					>
						<BIcon name="menu" :size="22" />
					</button>
					<button
						ref="brand"
						type="button"
						class="note-page-brand"
						data-testid="note-page-brand"
						:class="{ 'is-collapsed': state.sidebarCollapsed }"
						:aria-label="\`\${messages.brandName}\${messages.brandSuffix} \${messages.knowledgeBase}\`"
						@click="handleBrandClick"
					>
						<span class="note-page-brand-logo">
							<span class="note-page-brand-logo-text">{{ messages.brandName }}</span>
							<!-- The collapsed panel is the one case that gets the short version of the logo, and the
							     short version is a logo of its own: the first letter, the 24 and the clock. The
							     wordmark alone dropped left "24" with a clock, which is no logo at all. -->
							<span class="note-page-brand-logo-short">{{ brandShortLetter }}</span>
							<span class="note-page-brand-logo-number">{{ messages.brandSuffix }}</span>
							<span class="note-page-brand-logo-clock" aria-hidden="true"></span>
						</span>
						<span class="note-page-brand-subtitle">{{ messages.knowledgeBase }}</span>
					</button>
					<!-- The drawer stands over the header too (z-index 991 against 110), so the actions
					     of the page cannot be pressed while it is open. The burger stays outside the
					     slot: it is the way back out, and the focus is standing on it. -->
					<div
						id="note-page-header-slot"
						class="note-page-header-slot"
						:inert="mobileSidebarCovers"
					></div>
					<button
						v-if="aiChatVisible"
						type="button"
						class="note-page-ai-chat-button"
						:title="aiChatLabel"
						:aria-label="aiChatLabel"
						:aria-pressed="aiChatOpen ? 'true' : 'false'"
						:aria-busy="aiChatPending ? 'true' : 'false'"
						data-testid="note-ai-chat-toggle"
						@click="requestAiChatToggle"
					>
						<span ref="aiChatAvatar" class="aiassistant-marta__avatar-wrapper --bitrixgpt" aria-hidden="true">
							<span class="aiassistant-marta__avatar"></span>
						</span>
					</button>
				</header>
				<div
					class="main-layout"
					:class="{ 'is-mobile-sidebar-open': state.isMobile && mobileSidebarOpen }"
				>
					<SidebarRootComponent
						:state="state"
						:actions="actions"
						:messages="messages"
						:theme-actions="themeActions"
						:inert="mobileSidebarHidden"
					/>
					<main
						class="content"
						data-testid="note-page-content"
						id="note-public-content"
						tabindex="-1"
						:inert="mobileSidebarCovers"
					>
						<RouterView />
					</main>
					<!-- Right rail slot: the document history timeline teleports here so it sits as a
					     true sibling of \`.content\` (like \`.sidebar\` on the left), not inside the
					     scrolling content. \`display: contents\` keeps the teleported panel itself the
					     flex child. -->
					<div
						id="note-page-history-slot"
						class="note-page-history-slot"
						:inert="mobileSidebarCovers"
					></div>
				</div>
			</div>
			<!-- Rail placeholder: visible from the very first frame of opening, i.e. before the panel
			     extension is even loaded, and dropped on the panel's \`mounted\` signal so the
			     wrapper's own loader is the only one the user sees at the end. -->
			<!-- No context class of its own: the placeholder renders inside \`.note-page\` and inherits
			     the page's, so it is light or dark together with the knowledge base. -->
			<div
				v-if="aiChatPending"
				class="note-page-ai-chat-pending"
				:class="{ 'is-overlay': railGeometry.mode === 'overlay' }"
				:style="aiChatPendingStyle"
			>
				<Loader />
			</div>
			<component
				v-if="aiChatPanelComponent"
				:is="aiChatPanelComponent"
				ref="aiChatPanel"
				:open="aiChatOpen"
				:sidebar-width="state.sidebarEffectiveWidth"
				:product-name="aiChatName"
				@mounted="aiChatMounted = true"
				@geometry="aiChatGeometry = $event"
			/>
			<!-- Decorative dimmer, not a control: as a button it was a nameless stop in the mobile
			     keyboard walk. Closing from the keyboard is Escape on the open panel. -->
			<div
				v-if="state.isMobile && mobileSidebarOpen"
				class="note-page-mobile-backdrop"
				data-testid="note-page-mobile-backdrop"
				aria-hidden="true"
				@click="closeMobileSidebar"
			></div>
		</div>
	`,
};
