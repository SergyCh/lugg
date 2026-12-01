/* eslint-disable */
this.BX = this.BX || {};
this.BX.Note = this.BX.Note || {};
(function (exports, ui_designTokens_air, ui_iconSet_main, main_core, main_core_events, ui_vue3, note_sidebar, note_recyclebin, note_client, note_ui_themeContext, note_ui_mobileBridge, note_analytics, note_ui_notify, ui_notification, ui_buttons, ui_system_dialog, ui_vue3_router, ui_iconSet_api_vue, ui_a11y, note_ui_assets, note_ui_loader, note_ui_railGeometry, ui_vue3_components_button, note_workspace, note_editor, note_search, note_shared, note_archive, ui_system_input, pull_client) {
	'use strict';

	const SIDEBAR_DRAWER_LAYER = 'sidebar-drawer';

	// Movement that hides the header, and movement that brings it back. The two are deliberately
	// asymmetric: a flick on a touch screen ends in a momentum tail that reverses by a few dozen
	// pixels, and with an equal threshold in both directions every such tail flipped the header back.
	const HEADER_COLLAPSE_DELTA = 24;
	// Within this distance from the top the header always stands - the reader is at the head of the page.
	const HEADER_TOP_GUARD = 48;
	// Hiding the header buys screen space; on a page with almost nothing to scroll it buys nothing and
	// the whole travel fits inside a single rubber-band stretch.
	const HEADER_MIN_SCROLLABLE = 240;
	const NoteLayout = {
		name: 'NoteLayout',
		components: {
			RouterView: ui_vue3_router.RouterView,
			BIcon: ui_iconSet_api_vue.BIcon,
			Loader: note_ui_loader.Loader,
			SidebarRootComponent: note_sidebar.SidebarRootComponent
		},
		props: {
			state: {
				type: Object,
				required: true
			},
			actions: {
				type: Object,
				required: true
			},
			store: {
				type: Object,
				required: true
			},
			messages: {
				type: Object,
				required: true
			},
			routeDocumentContext: {
				type: Object,
				required: true
			},
			documentActions: {
				type: Object,
				required: true
			},
			themeActions: {
				type: Object,
				default: null
			},
			documentWidthActions: {
				type: Object,
				default: null
			}
		},
		inject: {
			// DTO-01, provided by the app shell. Defaults keep the header renderable in isolation.
			aiChatEnabled: {
				default: false
			},
			aiChatName: {
				default: ''
			},
			// ALG-02, provided by the app shell. Null outside it, and then the drawer reports to nobody.
			navigationState: {
				from: 'noteNavigationState',
				default: null
			}
		},
		provide() {
			return {
				noteRouteDocumentContext: this.routeDocumentContext,
				noteDocumentActions: this.documentActions,
				noteSidebarActions: this.actions,
				noteSidebarState: this.state,
				noteSidebarStore: this.store,
				// Personal "documents at full width" preference: state plus toggle, injected by whichever
				// menu owns the switch instead of threaded as a prop through the levels in between.
				noteDocumentWidthActions: this.documentWidthActions
			};
		},
		data() {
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
				onRailOccupancyChanged: null
			};
		},
		watch: {
			$route() {
				this.mobileSidebarOpen = false;
				this.headerCompact = false;
				this.scrollAnchorY = window.scrollY || document.documentElement.scrollTop || 0;
			},
			mobileSidebarOpen(isOpen) {
				this.applyScrollLock(isOpen && this.state.isMobile);
				// The single path in and out of the registry: the drawer is also dropped by the `$route`
				// watcher above, and reporting from the toggle instead would leave that way out unseen.
				if (isOpen) {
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
				handler(isMobile) {
					if (isMobile) {
						this.attachScrollTracker();
					} else {
						this.detachScrollTracker();
						this.applyScrollLock(false);
						this.headerCompact = false;
					}
				}
			}
		},
		mounted() {
			this.measureBrandMinWidth();
			// Re-measure after web fonts load: glyph metrics can change.
			if (document.fonts && typeof document.fonts.ready?.then === 'function') {
				document.fonts.ready.then(() => this.scheduleBrandMeasure()).catch(() => {});
			}
			// Catch zoom (browsers fire window resize on zoom).
			this.onWindowResize = () => {
				this.scheduleBrandMeasure();
				this.scheduleViewportMeasure();
			};
			window.addEventListener('resize', this.onWindowResize);
			if (this.state.isMobile) {
				this.attachScrollTracker();
			}

			// Once per page load, matching the BI dashboard. The header is never remounted on route
			// changes, so mounted() firing once is the whole guard — nothing is persisted.
			this.playAiChatIntroGlow();
			this.onAiChatToggleRequested = event => this.handleAiChatToggleRequested(event);
			this.onRailOccupancyChanged = event => this.handleRailOccupancyChanged(event);
			main_core_events.EventEmitter.subscribe(note_sidebar.NoteEvent.AI_CHAT_TOGGLE_REQUESTED, this.onAiChatToggleRequested);
			main_core_events.EventEmitter.subscribe(note_sidebar.NoteEvent.RAIL_OCCUPANCY_CHANGED, this.onRailOccupancyChanged);
		},
		beforeUnmount() {
			if (this.onWindowResize) {
				window.removeEventListener('resize', this.onWindowResize);
				this.onWindowResize = null;
			}
			this.detachScrollTracker();
			this.detachMobileSidebarKeyTracker();
			this.applyScrollLock(false);
			if (this.brandMeasureRaf !== 0) {
				cancelAnimationFrame(this.brandMeasureRaf);
				this.brandMeasureRaf = 0;
			}
			if (this.viewportMeasureRaf !== 0) {
				cancelAnimationFrame(this.viewportMeasureRaf);
				this.viewportMeasureRaf = 0;
			}
			if (this.onAiChatToggleRequested) {
				main_core_events.EventEmitter.unsubscribe(note_sidebar.NoteEvent.AI_CHAT_TOGGLE_REQUESTED, this.onAiChatToggleRequested);
				this.onAiChatToggleRequested = null;
			}
			if (this.onRailOccupancyChanged) {
				main_core_events.EventEmitter.unsubscribe(note_sidebar.NoteEvent.RAIL_OCCUPANCY_CHANGED, this.onRailOccupancyChanged);
				this.onRailOccupancyChanged = null;
			}
		},
		computed: {
			// Closed, the mobile drawer only leaves the screen: it keeps its tab stops and its place in
			// the accessibility tree unless it is told to step aside.
			mobileSidebarHidden() {
				return this.state.isMobile && !this.mobileSidebarOpen;
			},
			// The open drawer lies over the working area, so what it covers cannot be reached by a finger
			// - and must not be reachable by a key either, or the focus would stand on a control hidden
			// behind the panel. The header stays out of this: it keeps its place above the drawer.
			mobileSidebarCovers() {
				return this.state.isMobile && this.mobileSidebarOpen;
			},
			// WCAG 2.4.1. Every page of the module puts the knowledge base panel between the top of the
			// document and the text, so the first stop of the walk is a way past it.
			skipLinkLabel() {
				return String(main_core.Loc.getMessage('NOTE_APP_PUBLIC_SKIP_TO_CONTENT') ?? '');
			},
			// The short version of the logo is the first letter of the wordmark with the 24 and the clock -
			// "Б24" here, "B24" wherever the wordmark is written in Latin. Taken from the wordmark itself, so
			// the letter follows the language rather than being spelled out a second time.
			brandShortLetter() {
				return main_core.Type.isStringFilled(this.messages.brandName) ? this.messages.brandName.slice(0, 1) : '';
			},
			aiChatVisible() {
				// No panel on mobile, so a button there would lead nowhere.
				return this.aiChatEnabled === true && this.state.isMobile !== true;
			},
			aiChatLabel() {
				return String(main_core.Loc.getMessage('NOTE_APP_AI_CHAT_OPEN') ?? '').replace('#COPILOT_NAME#', String(this.aiChatName ?? ''));
			},
			aiChatOpen() {
				return this.state.aiChatOpen === true;
			},
			// Placeholder indicator: open, but the wrapper has not landed yet. It belongs to the shell
			// because the first frame of opening happens before the panel extension even exists.
			aiChatPending() {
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
			railWidth() {
				if (this.aiChatRailOwner !== note_sidebar.NoteRailOwner.AI_CHAT) {
					return null;
				}
				return this.railGeometry.mode === 'inline' ? `${this.railGeometry.width}px` : '0px';
			},
			/**
			 * The rail width is being dragged right now. Published next to the width itself,
			 * because a neighbour that animates towards `--note-rail-width` — the right thing while the
			 * panel slides open — visibly lags behind the pointer during a gesture.
			 */
			railResizing() {
				return this.aiChatRailOwner === note_sidebar.NoteRailOwner.AI_CHAT && this.aiChatGeometry?.dragging === true;
			},
			/**
			 * Effective geometry of the rail: the panel's answer when there is one, the shell's
			 * own otherwise. Same function and same inputs on both sides, so the handover from the
			 * placeholder to the panel does not change the width.
			 */
			railGeometry() {
				return this.aiChatGeometry ?? note_ui_railGeometry.resolveRailGeometry({
					viewportWidth: this.viewportWidth,
					sidebarWidth: this.state.sidebarEffectiveWidth
				});
			},
			// The width the placeholder reserves — the clamped one, so the panel takes over exactly the
			// same number and the handover is invisible.
			aiChatPendingStyle() {
				return {
					'--note-ai-chat-width': `${this.railGeometry.width}px`
				};
			}
		},
		methods: {
			handleBrandClick() {
				window.open('/', '_blank', 'noopener');
			},
			// The button never touches the panel state itself: a single public entry point
			// keeps every consumer (button, hotkey, rail neighbour) on the same path.
			requestAiChatToggle() {
				main_core_events.EventEmitter.emit(note_sidebar.NoteEvent.AI_CHAT_TOGGLE_REQUESTED, new main_core_events.BaseEvent({
					data: {}
				}));
			},
			playAiChatIntroGlow() {
				const wrapper = this.$refs.aiChatAvatar;
				if (!this.aiChatVisible || !wrapper) {
					return;
				}
				const glow = main_core.Dom.create('img', {
					attrs: {
						className: 'aiassistant-marta__glow-svg',
						src: note_ui_assets.AssetUrl.aiChatGlow,
						alt: '',
						role: 'presentation',
						'aria-hidden': 'true'
					}
				});

				// Removed on animationend rather than left in the DOM: the layer is decorative and its
				// 9s animation is `forwards`, so it would otherwise sit above the icon forever.
				glow.addEventListener('animationend', () => main_core.Dom.remove(glow), {
					once: true
				});
				main_core.Dom.prepend(glow, wrapper);
			},
			// EVENT-01 listener. The shell owns isOpen, the indicator and the rail signal;
			// idempotent in both directions, because "close the closed" really does arrive — the panel
			// itself asks to close through this same public entry point.
			async handleAiChatToggleRequested(event) {
				const desired = event?.getData()?.desired ?? null;
				const wantsClose = desired === 'close' || desired === null && this.aiChatOpen;
				if (wantsClose) {
					if (this.aiChatOpen) {
						this.collapseAiChat(true);
					}
					return;
				}

				// aiChatVisible, not aiChatEnabled: on mobile the panel must not rise at all, and the rail
				// there is a full-screen overlay owned by the timeline.
				if (this.aiChatOpen || !this.aiChatVisible) {
					return;
				}
				this.emitRailOccupancy(note_sidebar.NoteRailOwner.AI_CHAT);
				this.actions.setAiChatOpen(true);
				try {
					if (this.aiChatPanelComponent === null) {
						const exports = await main_core.Runtime.loadExtension('note.ai-chat');
						// markRaw: a component definition is a plain options object, and letting Vue make it
						// reactive would proxy it and track its keys on every `<component :is>` render.
						const component = exports?.NoteAiChatPanelComponent ?? null;
						this.aiChatPanelComponent = component ? ui_vue3.markRaw(component) : null;
						if (!this.aiChatPanelComponent) {
							throw new Error('note.app: note.ai-chat exposes no panel component');
						}
						await this.$nextTick();
					}

					// The panel swallows its own failures — it notifies and asks to close itself.
					await this.$refs.aiChatPanel?.ensureMounted();
				} catch (error) {
					this.notifyAiChatFailure();
					this.collapseAiChat(true);
					console.error('note.app: ai chat panel extension failed to load', error);
				}
			},
			collapseAiChat(announce) {
				this.actions.setAiChatOpen(false);
				// The owner check matters: a rail neighbour may already have taken over, and announcing
				// a free rail here would overwrite the occupancy that is actually current.
				if (announce && this.aiChatRailOwner === note_sidebar.NoteRailOwner.AI_CHAT) {
					this.emitRailOccupancy(null);
				}
			},
			handleRailOccupancyChanged(event) {
				const owner = event?.getData()?.owner ?? null;
				this.aiChatRailOwner = owner;
				if (owner !== null && owner !== note_sidebar.NoteRailOwner.AI_CHAT && this.aiChatOpen) {
					// Someone else took the rail — yield silently: they have already announced
					// themselves, so a second announcement from us would clobber it.
					this.collapseAiChat(false);
				}
			},
			emitRailOccupancy(owner) {
				main_core_events.EventEmitter.emit(note_sidebar.NoteEvent.RAIL_OCCUPANCY_CHANGED, new main_core_events.BaseEvent({
					data: {
						owner
					}
				}));
			},
			notifyAiChatFailure() {
				const content = String(main_core.Loc.getMessage('NOTE_APP_AI_CHAT_MOUNT_ERROR') ?? '').replace('#COPILOT_NAME#', String(this.aiChatName ?? '')).trim();
				if (!content) {
					return;
				}
				note_ui_notify.notifyError({
					content,
					position: 'top-right',
					autoHideDelay: 4000
				});
			},
			toggleMobileSidebar() {
				this.mobileSidebarOpen = !this.mobileSidebarOpen;
			},
			// A11Y (WCAG 2.4.3): the drawer slides off screen but stays in the DOM, so a focus left
			// inside it would keep answering keys nobody can see. It goes back to the button that
			// opened the drawer - and only from inside, a focus moved elsewhere stays where it is.
			returnFocusFromMobileSidebar() {
				const burger = this.$refs.mobileBurger;
				const sidebar = this.$el?.querySelector?.('.sidebar');
				const active = ui_a11y.FocusNavigator.getActiveElement(this.$el);
				if (!burger || !sidebar || !active || !sidebar.contains(active)) {
					return;
				}
				ui_a11y.FocusNavigator.restoreFocus(burger, {
					preventScroll: true
				});
			},
			closeMobileSidebar() {
				this.mobileSidebarOpen = false;
			},
			attachMobileSidebarKeyTracker() {
				if (this.onMobileSidebarKeydown) {
					return;
				}
				this.onMobileSidebarKeydown = this.handleMobileSidebarKeydown.bind(this);
				main_core.Event.bind(document, 'keydown', this.onMobileSidebarKeydown);
			},
			detachMobileSidebarKeyTracker() {
				if (this.onMobileSidebarKeydown) {
					main_core.Event.unbind(document, 'keydown', this.onMobileSidebarKeydown);
					this.onMobileSidebarKeydown = null;
				}
			},
			handleMobileSidebarKeydown(event) {
				// A layer closer to the keystroke (an editor, a popup) that has already answered the
				// Escape keeps it: the panel is the outermost layer and closes last.
				if (event.key !== 'Escape' || event.defaultPrevented) {
					return;
				}
				event.preventDefault();
				this.closeMobileSidebar();
			},
			// Moving the focus by hand keeps the router hash untouched: a href jump would be a navigation.
			skipToContent() {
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
			applyScrollLock(locked) {
				const root = document.documentElement;
				if (locked === root.classList.contains('note-mobile-scroll-locked')) {
					return;
				}
				if (locked) {
					this.lockedScrollY = window.scrollY || root.scrollTop || 0;
					document.body.style.top = `-${this.lockedScrollY}px`;
					root.classList.add('note-mobile-scroll-locked');
					return;
				}
				root.classList.remove('note-mobile-scroll-locked');
				document.body.style.top = '';
				window.scrollTo(0, this.lockedScrollY);
			},
			scheduleBrandMeasure() {
				if (this.brandMeasureRaf !== 0) {
					return;
				}
				this.brandMeasureRaf = requestAnimationFrame(() => {
					this.brandMeasureRaf = 0;
					this.measureBrandMinWidth();
				});
			},
			// Coalesced like the brand measurement next to it: a resize arrives as a burst, and reading
			// clientWidth per event would put several layout reads and reactive writes in one frame.
			scheduleViewportMeasure() {
				if (this.viewportMeasureRaf !== 0) {
					return;
				}
				this.viewportMeasureRaf = requestAnimationFrame(() => {
					this.viewportMeasureRaf = 0;
					this.viewportWidth = document.documentElement.clientWidth;
				});
			},
			attachScrollTracker() {
				if (this.onWindowScroll) {
					return;
				}
				this.scrollAnchorY = window.scrollY || document.documentElement.scrollTop || 0;
				this.onWindowScroll = this.handleWindowScroll.bind(this);
				window.addEventListener('scroll', this.onWindowScroll, {
					passive: true
				});
			},
			detachScrollTracker() {
				if (this.onWindowScroll) {
					window.removeEventListener('scroll', this.onWindowScroll);
					this.onWindowScroll = null;
				}
				if (this.scrollRaf !== 0) {
					cancelAnimationFrame(this.scrollRaf);
					this.scrollRaf = 0;
				}
			},
			handleWindowScroll() {
				if (this.scrollRaf !== 0) {
					return;
				}
				this.scrollRaf = requestAnimationFrame(() => {
					this.scrollRaf = 0;
					const next = this.resolveHeaderCompact({
						scrollY: window.scrollY || document.documentElement.scrollTop || 0,
						maxScroll: document.documentElement.scrollHeight - window.innerHeight,
						anchorY: this.scrollAnchorY,
						compact: this.headerCompact
					});
					this.scrollAnchorY = next.anchorY;
					if (this.headerCompact !== next.compact) {
						this.headerCompact = next.compact;
					}
				});
			},
			resolveHeaderCompact(input) {
				// A stretched rubber band reports a position outside the document, and the snap back from
				// there reads as a scroll in the opposite direction - which is how merely reaching the end of
				// the page used to bring the header back.
				const maxScroll = Math.max(input.maxScroll, 0);
				const y = Math.min(Math.max(input.scrollY, 0), maxScroll);
				if (maxScroll < HEADER_MIN_SCROLLABLE || y <= HEADER_TOP_GUARD) {
					return {
						compact: false,
						anchorY: y
					};
				}
				const delta = y - input.anchorY;
				if (!input.compact && delta >= HEADER_COLLAPSE_DELTA) {
					return {
						compact: true,
						anchorY: y
					};
				}
				if (input.compact && delta <= -72) {
					return {
						compact: false,
						anchorY: y
					};
				}

				// While the reader holds a direction the anchor travels with them, so the thresholds measure
				// the last turn rather than the distance from wherever the last flip happened.
				const holdsDirection = delta > 0 && input.compact || delta < 0 && !input.compact;
				return {
					compact: input.compact,
					anchorY: holdsDirection ? y : input.anchorY
				};
			},
			measureBrandMinWidth() {
				const brand = this.$refs.brand;
				if (!brand || !main_core.Type.isFunction(this.actions.setSidebarMinWidth)) {
					return;
				}
				const previousWidth = brand.style.width;
				try {
					brand.style.width = 'max-content';
					const intrinsicWidth = Math.ceil(brand.getBoundingClientRect().width);
					// Account for the -1px divider compensation in CSS.
					this.actions.setSidebarMinWidth(intrinsicWidth + 1);
					// Collapsed brand shrinks to exactly the logo width (px, so it animates).
					this.brandWidth = intrinsicWidth;
				} finally {
					brand.style.width = previousWidth;
				}
			}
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
	`
	};

	const HomePage = {
		name: 'HomePage',
		components: {
			NoteWorkspaceEmptyStateComponent: note_workspace.NoteWorkspaceEmptyStateComponent,
			UiButton: ui_vue3_components_button.Button
		},
		inject: {
			sidebarActions: {
				from: 'noteSidebarActions',
				default: null
			},
			sidebarState: {
				from: 'noteSidebarState',
				default: null
			}
		},
		setup() {
			return {
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize
			};
		},
		computed: {
			showEmptyState() {
				const collections = this.sidebarState?.collections;
				return Array.isArray(collections) && collections.length === 0 && this.sidebarState.collectionsLoading === false && this.sidebarState.collectionsHasNextPage === false;
			},
			canEditCollections() {
				return Boolean(this.sidebarState?.permissions?.canEditCollections);
			},
			emptyStateText() {
				return main_core.Loc.getMessage('NOTE_APP_EMPTY_COLLECTIONS_MSGVER_1') || '';
			},
			createCollectionText() {
				return main_core.Loc.getMessage('NOTE_SIDEBAR_PROMPT_COLLECTION_NAME') || '';
			},
			sharedWithMeText() {
				return main_core.Loc.getMessage('NOTE_SIDEBAR_SHARED_WITH_ME') || '';
			},
			sharedButtonStyle() {
				return this.canEditCollections ? ui_vue3_components_button.AirButtonStyle.PLAIN_ACCENT : ui_vue3_components_button.AirButtonStyle.FILLED;
			}
		},
		methods: {
			onCreateCollection() {
				if (!this.canEditCollections) {
					return;
				}
				void this.sidebarActions?.createCollection?.();
			},
			onOpenShared() {
				this.sidebarActions?.navigateToShared?.();
			}
		},
		template: `
		<div class="content-body">
			<NoteWorkspaceEmptyStateComponent v-if="showEmptyState" :text="emptyStateText">
				<div
					v-if="canEditCollections"
					data-testid="note-home-empty-create-collection"
				>
					<UiButton
						:text="createCollectionText"
						:size="ButtonSize.LARGE"
						:style="AirButtonStyle.FILLED"
						@click="onCreateCollection"
					/>
				</div>
				<div data-testid="note-home-empty-open-shared">
					<UiButton
						:text="sharedWithMeText"
						:size="ButtonSize.LARGE"
						:style="sharedButtonStyle"
						@click="onOpenShared"
					/>
				</div>
			</NoteWorkspaceEmptyStateComponent>
		</div>
	`
	};

	const ROUTE_NAME_HOME = 'home';
	const ROUTE_NAME_SEARCH = 'search';
	const ROUTE_NAME_SHARED = 'shared';
	const ROUTE_NAME_ARCHIVE = 'archive';
	const ROUTE_NAME_RECYCLE_BIN = 'recyclebin';
	const ROUTE_NAME_DOCUMENT = 'document';
	const ROUTE_NAME_WORKSPACE = 'workspace';

	function showDocumentUnavailableNotification()
	{
		const content = main_core.Loc.getMessage('NOTE_SIDEBAR_ERROR_DOCUMENT_NOT_FOUND') || '';
		if (content !== '')
		{
			BX.UI.Notification.Center.notify({ content, position: 'top-right' });
		}
	}

	const DocumentPage = {
		name: 'DocumentPage',
		components: {
			NoteDocumentPageComponent: note_editor.NoteDocumentPageComponent
		},
		inject: {
			noteRouteDocumentContext: {
				default: null
			},
			noteDocumentActions: {
				default: null
			}
		},
		props: {
			documentId: {
				type: Number,
				required: true
			}
		},
		computed: {
			routeDocumentContext() {
				return this.noteRouteDocumentContext ?? {
					status: 'idle',
					docId: 0,
					document: null,
					ancestors: [],
					errorMessage: ''
				};
			},
			children() {
				return this.routeDocumentContext?.children ?? [];
			},
			childrenLoading() {
				return Boolean(this.routeDocumentContext?.childrenLoading);
			},
			childrenHasMore() {
				return Boolean(this.routeDocumentContext?.childrenHasMore);
			},
			loadMoreChildren() {
				return this.routeDocumentContext?.loadMoreChildren ?? (() => {});
			},
			loadChildren() {
				return this.routeDocumentContext?.loadChildren ?? (() => {});
			},
			documentActions() {
				return this.noteDocumentActions ?? {};
			}
		},
		watch: {
			'routeDocumentContext.status': {
				immediate: true,
				handler(status) {
					if (status === 'not_found' || status === 'error') {
						this.onUnavailable();
					}
				}
			}
		},
		methods: {
			onUnavailable() {
				showDocumentUnavailableNotification();
				this.$router.replace({
					name: ROUTE_NAME_HOME
				});
			}
		},
		template: `
		<NoteDocumentPageComponent
			:document-id="documentId"
			:route-document-context="routeDocumentContext"
			:children="children"
			:children-loading="childrenLoading"
			:children-has-more="childrenHasMore"
			:load-children="loadChildren"
			:load-more-children="loadMoreChildren"
			:document-actions="documentActions"
		/>
	`
	};

	const SearchPage = {
		name: 'SearchPage',
		components: {
			NoteSearchPageComponent: note_search.NoteSearchPageComponent
		},
		props: {
			query: {
				type: String,
				default: ''
			}
		},
		methods: {
			onOpen(payload) {
				const documentId = Number(payload?.documentId);
				if (!Number.isFinite(documentId) || documentId <= 0) {
					return;
				}

				// Opening a document from the full search-results page.
				note_analytics.NoteAnalytics.documentViewed('search_page');
				this.$router.push({
					name: ROUTE_NAME_DOCUMENT,
					params: {
						id: documentId
					}
				});
			},
			onUpdateQuery(query) {
				this.$router.replace({
					name: ROUTE_NAME_SEARCH,
					query: {
						q: query || undefined
					}
				});
			}
		},
		template: `
		<NoteSearchPageComponent
			:query="query"
			@open="onOpen"
			@update-query="onUpdateQuery"
		/>
	`
	};

	const SharedPage = {
		name: 'SharedPage',
		components: {
			NoteSharedPageComponent: note_shared.NoteSharedPageComponent
		},
		methods: {
			onOpen(payload) {
				const documentId = Number(payload?.documentId);
				if (!Number.isFinite(documentId) || documentId <= 0) {
					return;
				}
				note_analytics.NoteAnalytics.documentViewed('docs_list');
				this.$router.push({
					name: ROUTE_NAME_DOCUMENT,
					params: {
						id: documentId
					}
				});
			}
		},
		template: `
		<NoteSharedPageComponent @open="onOpen" />
	`
	};

	const ArchivePage = {
		name: 'ArchivePage',
		components: {
			NoteArchivePageComponent: note_archive.NoteArchivePageComponent
		},
		methods: {
			onOpen(payload) {
				const documentId = Number(payload?.documentId);
				if (!Number.isFinite(documentId) || documentId <= 0) {
					return;
				}
				note_analytics.NoteAnalytics.documentViewed('docs_list');
				this.$router.push({
					name: ROUTE_NAME_DOCUMENT,
					params: {
						id: documentId
					}
				});
			}
		},
		template: `
		<NoteArchivePageComponent @open="onOpen" />
	`
	};

	const RecycleBinPage = {
		name: 'RecycleBinPage',
		components: {
			NoteRecycleBinPageComponent: note_recyclebin.NoteRecycleBinPageComponent
		},
		methods: {
			onOpen(payload) {
				const documentId = Number(payload?.documentId);
				if (!Number.isFinite(documentId) || documentId <= 0) {
					return;
				}
				note_analytics.NoteAnalytics.documentViewed('docs_list');
				this.$router.push({
					name: ROUTE_NAME_DOCUMENT,
					params: {
						id: documentId
					}
				});
			},
			onRestoreOrphan(payload) {
			}
		},
		template: `
		<NoteRecycleBinPageComponent
			@open="onOpen"
			@restore-orphan="onRestoreOrphan"
		/>
	`
	};

	// The single source of the public-circuit flag for the whole application: it is read from the mount
	// options once (`isPublicMode`) and handed down through provide/inject under PUBLIC_MODE_INJECT_KEY.
	// Nothing else derives the flag - the combat circuit gets no such option at all, so every consumer
	// sees the `false` default and behaves exactly as before.
	//
	// What the flag is allowed to hide is a closed list, fourteen places: the search input, "Archive"
	// and "Recycle bin" (both the panel rows and their mobile duplicates in the footer), the fallback
	// "Shared with me" row, the copying of a link into the portal (the document header, its mobile menu
	// item, the knowledge base header), the declaration of the /search/, /shared/, /archive/ and
	// /recyclebin/ routes, the favorites block of the panel, every favorite toggle (the knowledge base
	// header, a tree row, a knowledge base row of the panel, the activity line of a document), the
	// "My documents" tab, the bulk actions bar with the selection of cards, the presence of the editor
	// (the collaboration status and the stack of participants), the content of the history chip except
	// the date of the last change, the views eye and the subscription bell.
	//
	// Everything else a visitor must not see is driven by the permissions dictionary, which arrives
	// all-false. The dictionary holds rights on collections, so a place of the portal, an address, an
	// undeclared route, a personal list or setting of an account and plain data belong to the list
	// above; anything the dictionary does cover stays out of it, or the two circuits would diverge
	// over an answer that is already `false`.
	//
	// Two things the flag does outside the composition of the screen: it refuses the outgoing writes of
	// the editor in the single point of DocumentService.#runWrite() and leaves AwarenessManager unbuilt.
	const PUBLIC_MODE_INJECT_KEY = 'isPublicMode';

	// The base of the addresses the shell writes into `href` of its rows. Handed down the same way and
	// for the same reason as the flag: a row of the public circuit must not carry an address inside the
	// portal, and the base is the only part of such an address that differs between the circuits.
	// Components read it with the combat base as the default, so a mount without the provide - and every
	// component test - keeps the addresses it has always built.
	const ROUTER_BASE_INJECT_KEY = 'noteRouterBase';

	// The base the combat circuit has always used. Stays the default so a mount without the option keeps
	// working unchanged. The public base is never spelled out beside it: it comes from the server with
	// the mount payload (ExternalAccessProvider::publicBasePath()).
	const DEFAULT_ROUTER_BASE = '/note/';

	// The token of the link is not read here. The router base IS the address of the link - on a box
	// portal `/{site dir}/pub/note/{token}/` - and note.client reads the token out of that base once,
	// in setPublicScope(). A second reader of the same address is how the base and the token came to
	// disagree about a portal living in a directory of its own.

	function isPublicMode(options) {
		return options?.isPublicMode === true;
	}

	// The router base is a mount parameter now: `/note/` for the combat circuit, `/pub/note/{token}/` for
	// the public one. Both leading and trailing slash are forced - createWebHistory treats the base as a
	// plain prefix, and a missing trailing slash makes every route path glue onto the token.
	function resolveRouterBase(rawBase) {
		if (!main_core.Type.isString(rawBase) || rawBase.trim() === '') {
			return DEFAULT_ROUTER_BASE;
		}
		const trimmed = rawBase.trim();
		const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
		return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
	}

	const WorkspacePage = {
		name: 'WorkspacePage',
		components: {
			NoteWorkspacePageComponent: note_workspace.NoteWorkspacePageComponent
		},
		inject: {
			// Home is the way out of an unusable base - and in the public circuit home IS that base: the
			// route redirects to it, because a visitor has no list of bases to go back to. So the way out
			// leads back in, and a base that keeps answering "not found" would bounce between the two
			// forever. The visitor gets the notification and stays where he is.
			isPublicMode: {
				from: PUBLIC_MODE_INJECT_KEY,
				default: false
			}
		},
		props: {
			collectionId: {
				type: Number,
				required: true
			}
		},
		methods: {
			onOpen(payload) {
				const documentId = Number(payload?.documentId);
				if (!Number.isFinite(documentId) || documentId <= 0) {
					return;
				}
				this.$router.push({
					name: ROUTE_NAME_DOCUMENT,
					params: {
						id: documentId
					}
				});
			},
			onArchived() {
				if (this.isPublicMode) {
					return;
				}
				this.$router.replace({
					name: ROUTE_NAME_HOME
				});
			},
			// The base is gone for good, so the page it had is gone with it.
			onHardDeleted() {
				this.$router.replace({
					name: ROUTE_NAME_HOME
				});
			},
			onNotFound() {
				const message = main_core.Loc.getMessage('NOTE_WORKSPACE_NOT_FOUND') || '';
				if (message !== '') {
					note_ui_notify.notifyError({
						content: message,
						position: 'top-right'
					});
				}
				if (this.isPublicMode) {
					return;
				}
				this.$router.replace({
					name: ROUTE_NAME_HOME
				});
			}
		},
		template: `
		<NoteWorkspacePageComponent
			:collection-id="collectionId"
			@open="onOpen"
			@archived="onArchived"
			@hard-deleted="onHardDeleted"
			@not-found="onNotFound"
		/>
	`
	};

	// Hidden in the public circuit, see the list in public-mode.js. The four screens a visitor has no
	// data for: declared, they would mount and ask for actions closed to them, showing an error instead
	// of a screen. Undeclared, their addresses fall to the catch-all at the end of the list and lead
	// home.
	const PUBLIC_EXCLUDED_ROUTE_NAMES = new Set([ROUTE_NAME_SEARCH, ROUTE_NAME_SHARED, ROUTE_NAME_ARCHIVE, ROUTE_NAME_RECYCLE_BIN]);
	const routes = [{
		path: '/',
		name: ROUTE_NAME_HOME,
		component: HomePage
	}, {
		path: '/search/',
		name: ROUTE_NAME_SEARCH,
		component: SearchPage,
		props: route => ({
			query: String(route.query.q ?? '')
		})
	}, {
		path: '/shared/',
		name: ROUTE_NAME_SHARED,
		component: SharedPage
	}, {
		path: '/archive/',
		name: ROUTE_NAME_ARCHIVE,
		component: ArchivePage
	}, {
		path: '/recyclebin/',
		name: ROUTE_NAME_RECYCLE_BIN,
		component: RecycleBinPage
	}, {
		path: '/document/:id(\\d+)/',
		name: ROUTE_NAME_DOCUMENT,
		component: DocumentPage,
		props: route => ({
			documentId: Number(route.params.id)
		})
	}, {
		path: '/document/:id(\\d+)',
		redirect: to => ({
			name: ROUTE_NAME_DOCUMENT,
			params: {
				id: to.params.id
			},
			hash: to.hash,
			query: to.query
		})
	}, {
		path: '/workspace/:id(\\d+)/',
		name: ROUTE_NAME_WORKSPACE,
		component: WorkspacePage,
		props: route => ({
			collectionId: Number(route.params.id)
		})
	}, {
		path: '/workspace/:id(\\d+)',
		redirect: to => ({
			name: ROUTE_NAME_WORKSPACE,
			params: {
				id: to.params.id
			},
			hash: to.hash,
			query: to.query
		})
	}, {
		path: '/:pathMatch(.*)*',
		redirect: {
			name: ROUTE_NAME_HOME
		}
	}];

	// The route set is not forked: the public circuit gets the same list minus four declarations, so the
	// paths inside the base stay the same in both circuits.
	//
	// The one screen that cannot survive the move is the home page: it lists the knowledge bases of an
	// account, and a visitor has neither an account nor a second base. Left as it is, `/pub/note/{token}/`
	// - the very address the moderator copies out of the popup - opens an empty content area. So in the
	// public circuit the home route is not a page but a redirect to the one base the link opens, and
	// every other way home (the root of the breadcrumb, the catch-all below) lands there with it.
	function createRoutes(publicMode = false, publicCollectionId = 0) {
		if (!publicMode) {
			return routes;
		}
		const publicRoutes = routes.filter(route => !PUBLIC_EXCLUDED_ROUTE_NAMES.has(route.name));
		if (!(publicCollectionId > 0)) {
			return publicRoutes;
		}
		return publicRoutes.map(route => route.name === ROUTE_NAME_HOME ? {
			path: route.path,
			name: route.name,
			redirect: {
				name: ROUTE_NAME_WORKSPACE,
				params: {
					id: String(publicCollectionId)
				}
			}
		} : route);
	}

	// The base is a mount parameter, not a constant: the public circuit runs the same application under
	// /pub/note/{token}/, and holding the token in the base is what keeps it in the address of every
	// internal screen - a reload, a step back through history and a saved bookmark all carry the access
	// with them, with no separate store of state.
	function createNoteRouter({
		base = DEFAULT_ROUTER_BASE,
		publicMode = false,
		publicCollectionId = 0
	} = {}) {
		return ui_vue3_router.createRouter({
			history: ui_vue3_router.createWebHistory(resolveRouterBase(base)),
			routes: createRoutes(publicMode, Number(publicCollectionId) || 0),
			scrollBehavior(to, from, savedPosition) {
				if (savedPosition) {
					return savedPosition;
				}

				// Hash scrolling is owned by the document page: the target heading may
				// not exist yet (async load) and can live inside a collapsed section
				// that has to be expanded first. See feature.scrollToAnchor().
				if (to.hash) {
					return false;
				}
				if (!from || to.path !== from.path) {
					// The app's scrollable surface is <main class="content">, not the
					// window — Vue Router's { top: 0 } only resets window scroll, which
					// leaves a previously-scrolled .content stuck on the new page.
					const content = document.querySelector('main.content');
					if (content instanceof HTMLElement) {
						content.scrollTop = 0;
					}
					return {
						top: 0
					};
				}
				return false;
			}
		});
	}

	// Where the public circuit keeps what the combat circuit keeps in CUserOptions: the theme and the
	// state of the side panel. A visitor has no portal account to store anything against, and the actions
	// that write CUserOptions require an authorized session, so in the public circuit that path is not
	// called at all - employee settings are never touched by a visitor under any condition.
	//
	// Every read and write is guarded the way PatchPersistence guards its own storage access: a browser
	// with storage switched off (private mode, quota spent, third-party restrictions) must give the
	// defaults, not break the shell.
	const THEME_STORAGE_KEY = 'note.public.theme';
	const SIDEBAR_STORAGE_KEY = 'note.public.sidebar';
	const DOCUMENT_WIDTH_STORAGE_KEY = 'note.public.documentWidth';
	function readJson(key) {
		try {
			const raw = localStorage.getItem(key);
			if (!main_core.Type.isStringFilled(raw)) {
				return null;
			}
			const parsed = JSON.parse(raw);
			return main_core.Type.isPlainObject(parsed) ? parsed : null;
		} catch {
			// Storage unavailable or the value is not ours anymore - fall back to defaults.
			return null;
		}
	}
	function writeJson(key, value) {
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch {
			// Silent degrade: the preference stays in this tab's memory and is lost on reload.
		}
	}
	const LocalPreferences = {
		loadTheme() {
			try {
				const value = localStorage.getItem(THEME_STORAGE_KEY);
				return value === 'dark' || value === 'light' ? value : null;
			} catch {
				return null;
			}
		},
		saveTheme(theme) {
			try {
				localStorage.setItem(THEME_STORAGE_KEY, theme === 'dark' ? 'dark' : 'light');
			} catch {
				// Silent degrade, same as above.
			}
		},
		// A missing value is not "narrow": it is "never chosen", and the caller answers it with the
		// default of the circuit.
		loadDocumentFullWidth() {
			try {
				const value = localStorage.getItem(DOCUMENT_WIDTH_STORAGE_KEY);
				return value === 'Y' || value === 'N' ? value === 'Y' : null;
			} catch {
				return null;
			}
		},
		saveDocumentFullWidth(fullWidth) {
			try {
				localStorage.setItem(DOCUMENT_WIDTH_STORAGE_KEY, fullWidth ? 'Y' : 'N');
			} catch {
				// Silent degrade, same as above.
			}
		},
		// The whole record is written on every save and read back as a whole: the shape mirrors the value
		// of the `note`/`sidebar` user option, so the panel gets its state from one place in both circuits.
		// Keys the record does not carry stay absent - the sidebar answers a missing key with an open block,
		// so turning it into `false` here would silently close the blocks.
		loadSidebarState() {
			const stored = readJson(SIDEBAR_STORAGE_KEY);
			if (stored === null) {
				return null;
			}
			const width = Number(stored.width);
			if (!Number.isFinite(width)) {
				return null;
			}
			const state = {
				width: Math.trunc(width),
				collapsed: stored.collapsed === 'Y'
			};
			if (stored.favoritesOpen === 'Y' || stored.favoritesOpen === 'N') {
				state.favoritesOpen = stored.favoritesOpen;
			}
			if (stored.collectionsOpen === 'Y' || stored.collectionsOpen === 'N') {
				state.collectionsOpen = stored.collectionsOpen;
			}
			return state;
		},
		saveSidebarState({
			width,
			collapsed,
			favoritesOpen,
			collectionsOpen
		}) {
			writeJson(SIDEBAR_STORAGE_KEY, {
				width: Number(width) || 0,
				collapsed: collapsed ? 'Y' : 'N',
				favoritesOpen: favoritesOpen ? 'Y' : 'N',
				collectionsOpen: collectionsOpen ? 'Y' : 'N'
			});
		}
	};

	const ThemeApi = {
		async save(theme) {
			const normalized = theme === 'dark' ? 'dark' : 'light';
			try {
				await main_core.ajax.runAction('main.userOption.saveOptions', {
					json: {
						newValues: [{
							c: 'note',
							n: 'theme',
							v: normalized
						}]
					}
				});
			} catch (error) {
				// Persistence failure must not break the toggle UX.
				// eslint-disable-next-line no-console
				console.warn('note.app: failed to save theme', error);
			}
		}
	};

	// Where a visitor's choice goes instead of the portal settings. The public circuit never calls
	// main.userOption.saveOptions: the action needs an authorized session, and the settings it writes
	// belong to employees.
	const PublicThemeApi = {
		async save(theme) {
			LocalPreferences.saveTheme(theme);
		}
	};

	// One place decides which store the theme goes to; the toggle itself knows nothing about circuits.
	function createThemeApi(publicMode = false) {
		return publicMode ? PublicThemeApi : ThemeApi;
	}

	// The end of the public circuit: the link no longer gives access, and there is nothing left
	// to read behind the window. All three ways out of a `Dialog` are closed explicitly - each of them
	// permits closing by default (ui/install/js/ui/system/dialog/src/dialog.js:70,79,80), so a missed
	// option would silently leave the visitor in front of a dead interface.
	//
	// The wording is deliberately the same for every case: a disabled link, an expired one, a re-issued
	// one, an unknown token and a switched-off feature flag are indistinguishable from the outside,
	// so a visitor cannot tell "there never was such a link" from "the link was closed".
	const DIALOG_WIDTH$1 = 420;

	// The window stands over an empty shell and not over the article the visitor was reading: a revoke
	// arrives while the page is full, and a translucent overlay leaves the text readable underneath.
	// The mark is set on the root of the page, so a visitor who has read nothing
	// yet sees exactly the same thing as one who was interrupted mid-article.
	const CONTENT_HIDDEN_CLASS = 'note-public-access-denied-mode';
	let activeDialog = null;
	function showAccessDeniedDialog() {
		if (activeDialog) {
			return;
		}
		const content = main_core.Tag.render`
		<div class="note-public-access-denied" data-testid="note-public-access-denied">
			${main_core.Loc.getMessage('NOTE_APP_PUBLIC_ACCESS_DENIED_TEXT') || ''}
		</div>
	`;
		const dialog = new ui_system_dialog.Dialog({
			title: main_core.Loc.getMessage('NOTE_APP_PUBLIC_ACCESS_DENIED_TITLE') || '',
			content,
			hasOverlay: true,
			overlay: true,
			width: DIALOG_WIDTH$1,
			hasCloseButton: false,
			closeByClickOutside: false,
			closeByEsc: false
		});
		note_ui_themeContext.NoteThemeContext.themeDialog(dialog, content);
		activeDialog = dialog;
		document.body?.classList.add(CONTENT_HIDDEN_CLASS);
		dialog.show();

		// `ui.system.dialog` draws the title but leaves the window itself unnamed.
		const container = content.closest('.popup-window');
		if (container) {
			main_core.Dom.attr(container, 'aria-label', main_core.Loc.getMessage('NOTE_APP_PUBLIC_ACCESS_DENIED_TITLE') || '');
		}
	}

	// Only the mount lifecycle uses this: the window itself is never taken off the screen by a visitor.
	function destroyAccessDeniedDialog() {
		if (!activeDialog) {
			return;
		}
		activeDialog.hide();
		activeDialog = null;
		document.body?.classList.remove(CONTENT_HIDDEN_CLASS);
	}

	// The three refusal codes of the public layer. Their source of truth is the server dictionary of
	// the public controllers; the frontend keeps them in this one place, and both the interception
	// below and the password window read them from here.
	const PASSWORD_REQUIRED_CODE = 'NOTE_EXTERNAL_ACCESS_PASSWORD_REQUIRED';
	const ACCESS_DENIED_CODE = 'NOTE_EXTERNAL_ACCESS_DENIED';
	const NOT_FOUND_CODE = 'NOTE_EXTERNAL_ACCESS_NOT_FOUND';

	// The confirming request of the password window answers with the very same codes, and it is
	// the window that reads its answer (the miss counter, the captcha verdict). Letting it through the
	// interception would make the window raise itself over its own refusal.
	const CONFIRM_ACTION = 'note.external.PasswordController.confirm';

	// The cheapest read of the circuit, used to ask the link what it thinks of this visitor now. The
	// answer of interest is the refusal, not the card: "the password is required" and "the link is gone"
	// are two different fates, and the filter of the public namespace is what tells them apart. Written
	// beside the codes it is asked about, so a rename of the action cannot leave the question behind.
	const ACCESS_PROBE_ACTION = 'note.external.CollectionController.get';

	/**
	 * The one place where a refusal of the public layer turns into a screen. The client publishes
	 * the refusal and repeats the interrupted request; which of the three codes means what is
	 * decided here, and every request of the circuit passes through this single point instead of
	 * repeating the check at each call site.
	 *
	 * The three codes are not three flavours of the same thing:
	 * - password required - the session has no confirmation (or has just lost it). The window goes over
	 *   whatever is on the screen, what was already read stays where it is, and the interrupted request
	 *   repeats itself once the password is right.
	 * - access denied - the link gives nothing any more. Uncloseable window, nothing repeats.
	 * - not found - NOT a loss of access. The shell and the tree stay on the screen, the visitor only
	 *   gets told this particular document is not there.
	 * - the tree is too large - NOT a loss of access either, and not a failure of the page: the knowledge
	 *   base is simply too big to draw the contents panel for. Everything else - the article, the list of
	 *   articles, the files - keeps working, so the visitor is told about the panel and nothing else.
	 */
	class PublicRefusalRouter {
		#requestPassword;
		#notifyNotFound;
		#notifyTreeTooLarge;
		// One confirmation for all the requests a single refusal wave interrupts: several failing at once
		// must raise one window, not one window each, and all of them wait for the same answer.
		#pendingConfirmation = null;
		constructor({
			requestPassword,
			notifyNotFound,
			notifyTreeTooLarge
		}) {
			this.#requestPassword = main_core.Type.isFunction(requestPassword) ? requestPassword : () => Promise.resolve(false);
			this.#notifyNotFound = main_core.Type.isFunction(notifyNotFound) ? notifyNotFound : () => {};
			this.#notifyTreeTooLarge = main_core.Type.isFunction(notifyTreeTooLarge) ? notifyTreeTooLarge : () => {};
		}
		handle(error, action) {
			if (action === CONFIRM_ACTION) {
				return note_client.REFUSAL_REJECT;
			}
			const codes = Array.isArray(error?.codes) ? error.codes : [];

			// Checked before the password: a revoked link answers "denied" and asking for a password over
			// it would send the visitor to type into a window that can no longer let him in.
			if (codes.includes(ACCESS_DENIED_CODE)) {
				showAccessDeniedDialog();
				return note_client.REFUSAL_REJECT;
			}
			if (codes.includes(NOT_FOUND_CODE)) {
				this.#notifyNotFound();
				return note_client.REFUSAL_REJECT;
			}
			if (codes.includes(note_client.EXTERNAL_ACCESS_TREE_TOO_LARGE_CODE)) {
				this.#notifyTreeTooLarge();
				return note_client.REFUSAL_REJECT;
			}
			if (!codes.includes(PASSWORD_REQUIRED_CODE)) {
				// Anything else - a network failure, a server error - is not ours: the caller reports it
				// the way it always did.
				return note_client.REFUSAL_REJECT;
			}
			return this.#confirmOnce();
		}
		#confirmOnce() {
			if (this.#pendingConfirmation) {
				return this.#pendingConfirmation;
			}
			const pending = Promise.resolve().then(() => this.#requestPassword()).then(isConfirmed => isConfirmed === true ? note_client.REFUSAL_RETRY : note_client.REFUSAL_REJECT).catch(() => note_client.REFUSAL_REJECT);
			this.#pendingConfirmation = pending;
			// Released only after the wave has settled, so a later refusal raises the window again
			// instead of reusing an answer that is already spent.
			void pending.then(() => {
				if (this.#pendingConfirmation === pending) {
					this.#pendingConfirmation = null;
				}
				return null;
			});
			return pending;
		}
	}

	// The application is mounted always: the panel is a half-empty skeleton with no real data (the mount
	// payload carries no names and no titles until the password is confirmed), the content area is empty, and
	// this window stands over it. That is an invariant and not a matter of looks - with the data in place the
	// window would be standing over an already unfolded table of contents.
	//
	// The window is also re-opened over what has already been read when the confirmation is lost: an
	// anonymous session breaking off is a normal event, not a failure. The theme and the panel state
	// survive it because they live in the browser and not on the portal.

	const CAPTCHA_IMAGE_URL = '/bitrix/tools/captcha.php?captcha_sid=';
	const DIALOG_WIDTH = 420;
	const PASSWORD_ERROR_ID = 'note-public-password-error';

	// The answer to a miss reports the captcha for the NEXT attempt, not for the one just
	// refused, so the field appears exactly when it becomes needed and the client asks nothing extra.
	// The threshold and the lifetime of the counter are known to the server alone; the client only reads
	// the verdict out of the refusal.
	function readCaptchaVerdict(error) {
		const sources = [];
		const errors = error?.response?.errors;
		if (Array.isArray(errors)) {
			errors.forEach(item => {
				if (main_core.Type.isPlainObject(item)) {
					sources.push(item, item.customData);
				}
			});
		}
		sources.push(error?.response?.data);
		const carrier = sources.find(source => main_core.Type.isPlainObject(source) && 'captchaRequired' in source);
		if (!carrier) {
			return {
				required: false,
				code: ''
			};
		}
		return {
			required: carrier.captchaRequired === true,
			code: main_core.Type.isStringFilled(carrier.captchaCode) ? carrier.captchaCode : ''
		};
	}

	// The error node of `ui.system.input` carries neither a test id nor an id of its own. The test id
	// keeps the outside check on the message the visitor really sees - the one inside the field - and
	// the id is what lets the field point at that message; `role="alert"` makes it spoken as it appears.
	function prepareFieldError(field, id) {
		const errorNode = field.querySelector('.ui-system-input-label.--error');
		if (errorNode) {
			main_core.Dom.attr(errorNode, {
				id,
				'data-testid': id,
				role: 'alert'
			});
		}
	}
	class PasswordDialog {
		#onConfirmed;
		#onDenied;
		#dialog = null;
		#nodes = null;
		#passwordInput = null;
		#captchaInput = null;
		#submit = null;
		#captchaCode = '';
		#isSending = false;
		#passwordNode = null;
		constructor({
			onConfirmed,
			onDenied
		}) {
			this.#onConfirmed = main_core.Type.isFunction(onConfirmed) ? onConfirmed : () => {};

			// The end of the road: the link died while the visitor was typing. Told outwards so the
			// requests waiting for a confirmation stop waiting instead of hanging behind a dead window.
			this.#onDenied = main_core.Type.isFunction(onDenied) ? onDenied : () => {};
		}
		isOpen() {
			return this.#dialog !== null;
		}
		open() {
			if (this.#dialog) {
				return;
			}
			const nodes = this.#render();
			this.#submit = new ui_buttons.Button({
				text: main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_SUBMIT') || '',
				size: ui_buttons.ButtonSize.LARGE,
				style: ui_buttons.AirButtonStyle.FILLED,
				useAirDesign: true,
				dataset: {
					testid: 'note-public-password-submit'
				},
				onclick: () => {
					void this.#confirm();
				}
			});

			// Every way out of the window is closed, exactly as in the access-denied one and for the same
			// reason: behind it there is nothing to use. At the mount the shell is an empty skeleton, and
			// when the window comes back mid-reading the confirmation is already gone - the pages still on
			// the screen load nothing and every click ends in a refusal. A dismissible window turned that
			// into an interface that looks alive and answers nothing. The browser itself is untouched: the
			// address bar, the back button and the tab stay in the visitor's hands.
			this.#dialog = new ui_system_dialog.Dialog({
				title: main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_TITLE') || '',
				content: nodes.root,
				hasOverlay: true,
				overlay: true,
				width: DIALOG_WIDTH,
				hasCloseButton: false,
				closeByEsc: false,
				closeByClickOutside: false,
				centerButtons: [this.#submit]
			});
			this.#nodes = nodes;
			// The theme class lands on the whole `.popup-window`, so the fields inside it follow the
			// context along with the rest of the window.
			note_ui_themeContext.NoteThemeContext.themeDialog(this.#dialog, nodes.root);
			this.#dialog.show();

			// `ui.system.dialog` shows the title but leaves the window itself unnamed; the name is put on
			// the container the same way the sharing popup does it.
			const container = nodes.root.closest('.popup-window');
			if (container) {
				main_core.Dom.attr(container, 'aria-label', main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_TITLE') || '');
			}
			setTimeout(() => {
				this.#passwordInput?.focus();
			}, 0);
		}
		close() {
			if (!this.#dialog) {
				return;
			}
			this.#dialog.hide();
			this.#dialog = null;
			this.#passwordInput?.destroy();
			this.#captchaInput?.destroy();
			this.#passwordInput = null;
			this.#captchaInput = null;
			this.#submit = null;
			this.#nodes = null;
			this.#passwordNode = null;
			this.#captchaCode = '';
			this.#isSending = false;
		}
		#render() {
			// The eye is wanted here, unlike in the sharing popup: the visitor types the password by hand
			// from whatever he was given and has to be able to check himself.
			this.#passwordInput = new ui_system_input.PasswordInput({
				placeholder: main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_PLACEHOLDER') || '',
				ariaLabel: main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_PLACEHOLDER') || '',
				size: ui_system_input.InputSize.Lg,
				design: ui_system_input.InputDesign.Grey,
				dataTestId: 'note-public-password-input',
				onInput: () => {
					this.#clearErrors();
				}
			});
			this.#captchaInput = new ui_system_input.Input({
				placeholder: main_core.Loc.getMessage('NOTE_APP_PUBLIC_CAPTCHA_PLACEHOLDER') || '',
				ariaLabel: main_core.Loc.getMessage('NOTE_APP_PUBLIC_CAPTCHA_PLACEHOLDER') || '',
				size: ui_system_input.InputSize.Lg,
				design: ui_system_input.InputDesign.Grey,
				stretched: true,
				dataTestId: 'note-public-captcha-input',
				onInput: () => {
					this.#clearErrors();
				}
			});
			const passwordField = main_core.Tag.render`
			<div class="note-public-password-field">${this.#passwordInput.render()}</div>
		`;
			prepareFieldError(passwordField, PASSWORD_ERROR_ID);

			// The field of `ui.system.input` takes neither an autofill hint nor a validity state through
			// its options, so both are put on the control itself.
			this.#passwordNode = passwordField.querySelector('.ui-system-input-value');
			if (this.#passwordNode) {
				main_core.Dom.attr(this.#passwordNode, {
					autocomplete: 'current-password',
					'aria-describedby': PASSWORD_ERROR_ID
				});
			}
			const captchaImage = main_core.Tag.render`
			<img class="note-public-captcha-image" alt="${main_core.Loc.getMessage('NOTE_APP_PUBLIC_CAPTCHA_IMAGE_ALT') || ''}" />
		`;
			const captchaBlock = main_core.Tag.render`
			<div class="note-public-password-captcha" data-testid="note-public-password-captcha">
				${captchaImage}
				${this.#captchaInput.render()}
			</div>
		`;
			// The line under the window is left for what the field cannot carry: a failure to check the
			// password at all, not a wrong password.
			const notice = main_core.Tag.render`
			<div class="note-public-password-notice" role="alert" data-testid="note-public-password-notice"></div>
		`;
			const root = main_core.Tag.render`
			<div class="note-public-password-dialog" data-testid="note-public-password-dialog">
				<div class="note-public-password-hint" data-testid="note-public-password-hint">
					${main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_HINT') || ''}
				</div>
				${passwordField}
				${captchaBlock}
				${notice}
			</div>
		`;
			main_core.Dom.style(captchaBlock, 'display', 'none');
			main_core.Dom.style(notice, 'display', 'none');
			main_core.Event.bind(root, 'keydown', event => {
				// Only from the fields themselves: the eye and the other buttons answer Enter with a click
				// of their own.
				if (event.key === 'Enter' && event.target?.tagName === 'INPUT') {
					void this.#confirm();
				}
			});
			return {
				root,
				passwordField,
				captchaBlock,
				captchaImage,
				notice
			};
		}
		async #confirm() {
			if (!this.#nodes || this.#isSending) {
				return;
			}
			const password = String(this.#passwordInput?.getValue() || '');
			if (password === '') {
				this.#showFieldError(main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_EMPTY') || '');
				return;
			}

			// The password goes nowhere but into this action: it is not written into the state, not put
			// into the browser storage and not repeated in any other request. The token of the link is
			// not passed here either - the client adds the scope to every public action itself.
			const data = {
				password
			};
			if (this.#captchaCode !== '') {
				data.captchaCode = this.#captchaCode;
				data.captchaWord = String(this.#captchaInput?.getValue() || '');
			}
			this.#setSending(true);
			try {
				await note_client.getNoteClient().run(CONFIRM_ACTION, data);
			} catch (error) {
				this.#setSending(false);
				this.#handleRefusal(error);
				return;
			}
			this.#setSending(false);

			// The window only reports the success outwards: filling the shell is owned by the application
			// root, and the window loads no data of its own.
			this.close();
			this.#onConfirmed();
		}
		#handleRefusal(error) {
			const codes = Array.isArray(error?.codes) ? error.codes : [];
			if (codes.includes(ACCESS_DENIED_CODE)) {
				this.close();
				showAccessDeniedDialog();
				this.#onDenied();
				return;
			}
			if (!codes.includes(PASSWORD_REQUIRED_CODE)) {
				// Not a verdict on what was typed: the check itself did not happen, so the message stands
				// beside the form and not under the field.
				this.#showNotice(main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_FAILED') || '');
				return;
			}
			this.#showNotice('');
			this.#showFieldError(main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_WRONG') || '');
			this.#applyCaptchaVerdict(readCaptchaVerdict(error));
		}
		#applyCaptchaVerdict({
			required,
			code
		}) {
			if (!this.#nodes) {
				return;
			}
			if (!required) {
				this.#hideCaptcha();
				return;
			}
			if (code === '') {
				// The check is demanded but its picture was not issued, so there is nothing to type. The
				// visitor is told the check did not happen instead of being blamed for the password.
				this.#hideCaptcha();
				this.#showFieldError('');
				this.#showNotice(main_core.Loc.getMessage('NOTE_APP_PUBLIC_PASSWORD_FAILED') || '');
				return;
			}
			const wasHidden = this.#captchaCode === '';
			this.#captchaCode = code;
			this.#captchaInput?.setValue('');
			this.#nodes.captchaImage.setAttribute('src', CAPTCHA_IMAGE_URL + encodeURIComponent(code));
			main_core.Dom.style(this.#nodes.captchaBlock, 'display', '');

			// The block appears in answer to a refusal, far from the focus, so its arrival is spoken.
			if (wasHidden) {
				ui_a11y.LiveAnnouncer.announce(main_core.Loc.getMessage('NOTE_APP_PUBLIC_CAPTCHA_APPEARED') || '');
			}
		}
		#hideCaptcha() {
			this.#captchaCode = '';
			this.#captchaInput?.setValue('');
			main_core.Dom.style(this.#nodes.captchaBlock, 'display', 'none');
		}

		// The button carries the whole state of the request: while it waits, it neither reacts nor looks
		// ready to be pressed again.
		#setSending(isSending) {
			this.#isSending = isSending;
			this.#submit?.setWaiting(isSending);
		}
		#showFieldError(text) {
			this.#passwordInput?.setError(text);
			if (this.#passwordNode) {
				main_core.Dom.attr(this.#passwordNode, 'aria-invalid', text === '' ? null : 'true');
			}
		}
		#showNotice(text) {
			if (!this.#nodes) {
				return;
			}
			this.#nodes.notice.textContent = text;
			main_core.Dom.style(this.#nodes.notice, 'display', text === '' ? 'none' : '');
		}
		#clearErrors() {
			this.#showFieldError('');
			this.#showNotice('');
		}
	}

	// The knowledge base is too large for the contents panel, and that is all the visitor is told: the
	// article he came for is on the screen, and the tab of all articles pages through the same base.
	function showTreeTooLargeNotification()
	{
		const content = main_core.Loc.getMessage('NOTE_APP_PUBLIC_TREE_TOO_LARGE') || '';
		if (content !== '')
		{
			BX.UI.Notification.Center.notify({ content, position: 'top-right' });
		}
	}

	// Work that does not exist in the combat circuit: there the subscription is raised by the
	// `pull` prolog of the portal page, and for a zero user it is not raised at all. So the public page
	// raises its own client, with the channel configuration the server put into the mount data
	// (`pullConfig`).
	//
	// The configuration is passed into `start()` as a plain object on purpose: the client then keeps it
	// as is and asks the server for nothing (`pull.config.get` is a method for an authorized caller and
	// would be refused). The same reason forbids `extendWatch` here - no tags are ever queued.
	const MODULE_ID = 'note';

	// The only message the public circuit listens to. The link record id travels in the payload as a service
	// field and is NOT compared: the client is not given that id (the mount payload does not hand it over), and
	// the subscription runs over the channel tag the server built from the same id - a command addressed
	// elsewhere does not arrive here. The command of one's own channel is a sufficient condition.
	const PUBLIC_REVOKE_COMMAND = 'externalAccessRevoked';
	function isUsableConfig(config) {
		return main_core.Type.isPlainObject(config) && main_core.Type.isPlainObject(config.server) && main_core.Type.isPlainObject(config.channels) && Object.keys(config.channels).length > 0;
	}
	class PublicPullSubscription {
		#config = null;
		#onRevoked;
		#client = null;
		#unsubscribe = null;
		constructor({
			pullConfig,
			onRevoked
		}) {
			this.#config = isUsableConfig(pullConfig) ? pullConfig : null;
			this.#onRevoked = main_core.Type.isFunction(onRevoked) ? onRevoked : () => {};
		}

		// Without a configuration there is simply no live channel: the `pull` module can be switched off
		// on the portal, and then the visitor reads the base without live updates instead of seeing an
		// error. The revoke still closes the access on the server side at his next request.
		hasChannel() {
			return this.#config !== null;
		}
		start() {
			if (this.#client || !this.#config) {
				return;
			}
			const config = this.#config;
			this.#client = new pull_client.PullClient({
				serverEnabled: true,
				// An anonymous reader: there is no account behind the page, so there is no storage of
				// the pull client either (it is keyed by the user) and no session to restore.
				userId: 0,
				skipStorageInit: true,
				skipCheckRevision: true,
				// Must match the configuration handed over, otherwise the client considers it stale and
				// goes to the server for a fresh one.
				configTimestamp: Number(config.server.config_timestamp) || 0
			});
			this.#unsubscribe = this.#client.subscribe({
				type: pull_client.PullClient.SubscriptionType.Server,
				moduleId: MODULE_ID,
				callback: data => {
					if (data?.command === PUBLIC_REVOKE_COMMAND) {
						this.#onRevoked();
					}
				}
			});

			// A shallow copy: `start()` deletes the service key from the object it is given.
			const startResult = this.#client.start({
				...config,
				skipReconnectToLastSession: true
			});
			if (main_core.Type.isObject(startResult) && main_core.Type.isFunction(startResult.catch)) {
				// A push server that did not answer is not the visitor's business and not an error of
				// the page: he keeps reading, only without live updates.
				startResult.catch(() => {});
			}
		}
		stop() {
			if (main_core.Type.isFunction(this.#unsubscribe)) {
				this.#unsubscribe();
			}
			this.#unsubscribe = null;
			if (this.#client) {
				this.#client.stop(pull_client.PullClient.CloseReasons.MANUAL, 'public circuit unmounted');
				this.#client = null;
			}
		}
	}

	const DocumentWidthApi = {
		async save(fullWidth) {
			try {
				await main_core.ajax.runAction('main.userOption.saveOptions', {
					json: {
						newValues: [{
							c: 'note',
							n: 'document_full_width',
							v: fullWidth ? 'Y' : 'N'
						}]
					}
				});
			} catch (error) {
				// Persistence failure must not break the toggle UX.
				// eslint-disable-next-line no-console
				console.warn('note.app: failed to save document width', error);
			}
		}
	};

	// Where a visitor's choice goes instead of the portal settings. The public circuit never calls
	// main.userOption.saveOptions: the action needs an authorized session, and the settings it writes
	// belong to employees.
	const PublicDocumentWidthApi = {
		async save(fullWidth) {
			LocalPreferences.saveDocumentFullWidth(fullWidth);
		}
	};

	// One place decides which store the width goes to; the toggle itself knows nothing about circuits.
	function createDocumentWidthApi(publicMode = false) {
		return publicMode ? PublicDocumentWidthApi : DocumentWidthApi;
	}

	/**
	 * ALG-02. Navigation state of the page as the native shell sees it: depth of history since the app
	 * was mounted, the registry of layers that take a back press instead of the history, and the
	 * acknowledgement of a press by its number.
	 *
	 * Nothing is imported here on purpose: resolving a back press is the one piece of this feature that
	 * has to be readable — and testable — on its own.
	 */
	class NoteNavigationState {
		// Own counter, not `history.state.position`: that one is absolute and the mobile entry point
		// zeroes it by rewriting the address before the app starts.
		#depth = 0;
		#layers = [];
		#lastAckedPressId = 0;
		// The `afterEach` of the router fires on every navigation, our own step back included. Without
		// this flag that step would decrement the depth and immediately add it back, the depth would
		// never reach zero, and a back press on the first page would never close the screen.
		#pendingBack = false;
		#emit;
		#goBack;

		/**
		 * @param emit receives the payload of `note:navigation:state`.
		 * @param goBack steps one entry back in the history of the page.
		 */
		constructor({
			emit,
			goBack
		} = {}) {
			this.#emit = emit ?? (() => {});
			this.#goBack = goBack ?? (() => {});
		}

		/**
		 * A layer that occupies the screen or blocks the content under it: the drawer of the sidebar and
		 * the panel of the version history, and nothing else.
		 *
		 * @param id identity of the layer, so a repeated open does not stack it twice.
		 * @param close what the back press calls to take this layer off.
		 */
		openLayer(id, close) {
			if (!id || !close || this.#indexOfLayer(id) !== -1) {
				return;
			}
			this.#layers.push({
				id,
				close
			});
			this.#publish(null);
		}
		closeLayer(id) {
			const index = this.#indexOfLayer(id);
			if (index === -1) {
				return;
			}
			this.#layers.splice(index, 1);
			this.#publish(null);
		}

		/**
		 * `note:navigation:back` of EVENT-02: one press is one action.
		 */
		handleBackPress(pressId) {
			const id = Number(pressId);
			if (!Number.isFinite(id) || id <= this.#lastAckedPressId) {
				return;
			}
			this.#lastAckedPressId = id;
			if (this.#layers.length > 0) {
				this.#closeTopLayer();
				this.#publish(id);
				return;
			}
			if (this.#depth > 0) {
				this.#depth -= 1;
				this.#pendingBack = true;
				// The state is published by the route handler this call leads to.
				this.#goBack();
				return;
			}

			// Nothing to do here: the shell closes its own screen.
			this.#publish(id);
		}

		/**
		 * @param replaced the navigation replaced the current entry, so it is no step.
		 * @param failure the navigation did not happen.
		 */
		handleRouteChange({
			replaced,
			failure
		} = {}) {
			if (this.#pendingBack) {
				this.#pendingBack = false;
				if (failure) {
					// The step did not happen, put it back.
					this.#depth += 1;
				}
				this.#publish(this.#lastAckedPressId);
				return;
			}
			if (failure) {
				return;
			}

			// A replace is no step: the anchors of the headings, the way home when the access is revoked,
			// the redirect of the welcome page.
			if (replaced === true) {
				return;
			}
			this.#depth += 1;
			this.#publish(null);
		}
		#indexOfLayer(id) {
			return this.#layers.findIndex(layer => layer.id === id);
		}

		// The layer leaves the registry before it is told to close: closing it takes the same path back
		// here (the watcher of the component), and a layer still in the stack would be taken off twice.
		#closeTopLayer() {
			const layer = this.#layers.pop();
			if (!layer) {
				return;
			}
			layer.close();
		}

		// EVENT-01, `note:navigation:state`: these three fields and nothing else.
		#publish(ackId) {
			this.#emit({
				hasLayer: this.#layers.length > 0,
				canGoBack: this.#depth > 0,
				ackId
			});
		}
	}

	// The public read action. The knowledge base is not a parameter of it: the scope of the link
	// is one base, and the document outside that scope answers "not found" like anything else.
	const PUBLIC_ACTION_DOCUMENT = 'note.external.DocumentController.get';
	class RouteDocumentResolver {
		#inFlightById = new Map();

		// The application builds the resolver itself, so the client comes from the module point.
		#client = note_client.getNoteClient();
		#publicMode = false;

		// The base the link leads to. The public answer carries no knowledge base of its own,
		// and the only one it can be is this one.
		#publicCollectionId = 0;
		constructor({
			publicMode = false,
			collectionId = 0
		} = {}) {
			this.#publicMode = publicMode === true;
			this.#publicCollectionId = this.#toPositiveInt(collectionId) ?? 0;
		}
		async resolve(docId, {
			fullContext = false
		} = {}) {
			const normalizedDocId = this.#toPositiveInt(docId);
			if (normalizedDocId === null) {
				return this.#emptyResult('not_found');
			}
			try {
				// A visitor has no full opening context and needs none: views, the last change with its
				// author, subscriptions and favorites are exactly what the public answer does not carry,
				// and the breadcrumbs the client builds from the tree itself.
				if (fullContext && !this.#publicMode) {
					return await this.#resolveWithOpenContext(normalizedDocId);
				}
				const document = await this.#getDocument(normalizedDocId);
				if (!document) {
					return this.#emptyResult('not_found');
				}
				return {
					status: 'ready',
					document,
					ancestors: document.ancestors,
					openContext: null,
					errorMessage: ''
				};
			} catch (error) {
				const message = main_core.Type.isStringFilled(error?.message) ? error.message : '';
				return {
					...this.#emptyResult('error'),
					errorMessage: message
				};
			}
		}
		async #resolveWithOpenContext(docId) {
			const context = await this.#client.run('note.infrastructure.DocumentController.getOpenContext', {
				id: docId
			});
			if (!main_core.Type.isPlainObject(context)) {
				return this.#emptyResult('not_found');
			}

			// The open context answers with the document, and how much lies inside it is part of that
			// answer - the level itself is read later, on demand. The fields are taken from the document
			// the context carries; a context that names them beside it is honoured too, and a field
			// missing from both leaves the document as it came.
			const rawDocument = main_core.Type.isPlainObject(context.document) ? context.document : {};
			const document = this.#normalizeDocument({
				...rawDocument,
				childCount: Number(rawDocument.childCount ?? context.childCount) || 0,
				hasChildren: (rawDocument.hasChildren ?? context.hasChildren) === true,
				trashedAt: rawDocument.trashedAt ?? context.trashedAt ?? null,
				trashExpiresAt: rawDocument.trashExpiresAt ?? context.trashExpiresAt ?? null
			});
			if (!document) {
				return this.#emptyResult('not_found');
			}
			return {
				status: 'ready',
				document,
				ancestors: document.ancestors,
				openContext: context,
				errorMessage: ''
			};
		}
		#emptyResult(status) {
			return {
				status,
				document: null,
				ancestors: [],
				openContext: null,
				errorMessage: ''
			};
		}
		async #getDocument(docId) {
			if (this.#inFlightById.has(docId)) {
				return this.#inFlightById.get(docId);
			}
			let request = null;
			request = (async () => {
				try {
					if (this.#publicMode) {
						return this.#normalizePublicDocument(await this.#client.run(PUBLIC_ACTION_DOCUMENT, {
							documentId: docId
						}));
					}
					const document = await this.#client.run('note.infrastructure.DocumentController.get', {
						id: docId
					});
					return this.#normalizeDocument(document ?? null);
				} finally {
					if (this.#inFlightById.get(docId) === request) {
						this.#inFlightById.delete(docId);
					}
				}
			})();
			this.#inFlightById.set(docId, request);
			return request;
		}

		// The white list of the public answer is narrower than the combat one on purpose, so the fields
		// the page reads are substituted rather than guessed from their absence: the base is the base of
		// the link, the rights are false (the dictionary of a visitor is all-false), and the
		// breadcrumbs stay empty - the client builds them from the tree.
		#normalizePublicDocument(row) {
			if (!main_core.Type.isPlainObject(row)) {
				return null;
			}
			return this.#normalizeDocument({
				...row,
				collectionId: this.#publicCollectionId,
				canEdit: false,
				canEditCollection: false,
				ancestors: []
			});
		}
		#normalizeDocument(row) {
			if (!main_core.Type.isPlainObject(row)) {
				return null;
			}
			const id = this.#toPositiveInt(row.id);
			if (id === null) {
				return null;
			}
			const sharedAccess = Boolean(row.sharedAccess);
			const isTrashed = Boolean(row.isTrashed);
			const collectionId = this.#toPositiveInt(row.collectionId);
			if (collectionId === null && !sharedAccess && !isTrashed) {
				return null;
			}
			const markdown = main_core.Type.isArray(row.markdown) || main_core.Type.isPlainObject(row.markdown) || main_core.Type.isString(row.markdown) ? row.markdown : null;
			return {
				...row,
				id,
				collectionId: collectionId ?? 0,
				// Container id of a shared document: keys its branch in the accessible-tree namespace.
				// Reported apart from collectionId, which stays absent so the breadcrumb container is
				// rendered as plain text.
				sharedCollectionId: this.#toPositiveInt(row.sharedCollectionId) ?? 0,
				collectionTitle: String(row.collectionTitle ?? ''),
				ancestors: this.#normalizeAncestors(row.ancestors),
				canEdit: Boolean(row.canEdit),
				canEditCollection: Boolean(row.canEditCollection),
				sharedAccess,
				parentId: this.#toNullableInt(row.parentId),
				title: String(row.title ?? ''),
				markdown,
				position: this.#toInt(row.position) ?? 0,
				isArchived: Boolean(row.isArchived),
				archivedAt: typeof row.archivedAt === 'string' && row.archivedAt !== '' ? row.archivedAt : null,
				isTrashed,
				trashedAt: typeof row.trashedAt === 'string' && row.trashedAt !== '' ? row.trashedAt : null,
				isOrphan: Boolean(row.isOrphan),
				canRestore: Boolean(row.canRestore),
				views: this.#normalizeViews(row.views),
				lastChange: this.#normalizeLastChange(row.lastChange),
				subscription: this.#normalizeSubscription(row.subscription),
				// The files map rides along as the server built it; an answer without it resolves every file.
				files: main_core.Type.isPlainObject(row.files) ? row.files : null
			};
		}

		// Bell state bundled with the bootstrap payload (see DocumentSubscriptionStateResolver) — the
		// subscription bell adopts this instead of its own getState request on mount.
		#normalizeSubscription(value) {
			if (!main_core.Type.isPlainObject(value)) {
				return null;
			}
			return {
				subscribed: Boolean(value.subscribed),
				mode: typeof value.mode === 'string' ? value.mode : null,
				muted: Boolean(value.muted),
				inherited: Boolean(value.inherited),
				inheritedSource: typeof value.inheritedSource === 'string' ? value.inheritedSource : null,
				inheritedTitle: typeof value.inheritedTitle === 'string' ? value.inheritedTitle : ''
			};
		}

		// [#2] `{ authors: [{id,name,avatar}], time: <ISO 8601 string> } | null` — feeds
		// note.ui.document-history's ActivityLineComponent chip (see note.editor's `lastChange`
		// state/prop). Missing authors or an unparsable time both collapse to null: the chip's own
		// `hasChipInfo` check treats a partial snapshot the same as "nothing to show yet".
		#normalizeLastChange(value) {
			if (!main_core.Type.isPlainObject(value)) {
				return null;
			}
			const rawAuthors = Array.isArray(value.authors) ? value.authors : [];
			const authors = [];
			for (const author of rawAuthors) {
				if (!main_core.Type.isPlainObject(author)) {
					continue;
				}
				const id = this.#toPositiveInt(author.id);
				if (id === null) {
					continue;
				}
				authors.push({
					id,
					name: String(author.name ?? ''),
					avatar: author.avatar || null,
					// Server identity color (matches the caret / timeline) — keep it so the bootstrap chip
					// avatar isn't the palette fallback.
					color: author.color || null
				});
			}
			const time = typeof value.time === 'string' ? value.time : '';
			if (authors.length === 0 || time === '') {
				return null;
			}
			return {
				authors,
				time
			};
		}
		#normalizeViews(value) {
			if (!main_core.Type.isPlainObject(value)) {
				return null;
			}
			const viewers = Array.isArray(value.viewers) ? value.viewers : [];
			const normalizedViewers = [];
			for (const viewer of viewers) {
				if (!main_core.Type.isPlainObject(viewer)) {
					continue;
				}
				const userId = this.#toPositiveInt(viewer.userId);
				if (userId === null) {
					continue;
				}
				normalizedViewers.push({
					userId,
					name: String(viewer.name ?? ''),
					avatar: viewer.avatar || null,
					// Server identity color (matches the caret / avatar stack) — keep it so bootstrap
					// viewers aren't palette-colored while live/paginated rows use the real color.
					color: viewer.color || null,
					viewedAt: typeof viewer.viewedAt === 'string' ? viewer.viewedAt : ''
				});
			}
			return {
				uniqueCount: Number.isInteger(value.uniqueCount) ? value.uniqueCount : normalizedViewers.length,
				viewers: normalizedViewers
			};
		}
		#normalizeAncestors(value) {
			if (!Array.isArray(value)) {
				return [];
			}
			const result = [];
			for (const item of value) {
				if (!main_core.Type.isPlainObject(item)) {
					continue;
				}
				const id = this.#toPositiveInt(item.id);
				if (id === null) {
					continue;
				}
				result.push({
					id,
					title: String(item.title ?? '')
				});
			}
			return result;
		}
		#toInt(value) {
			const parsed = Number(value);
			if (!Number.isFinite(parsed)) {
				return null;
			}
			return Math.trunc(parsed);
		}
		#toPositiveInt(value) {
			const normalized = this.#toInt(value);
			return normalized !== null && normalized > 0 ? normalized : null;
		}
		#toNullableInt(value) {
			if (value === null || value === undefined || value === '') {
				return null;
			}
			return this.#toInt(value);
		}
	}

	const NAVIGATION_TIMEOUT_MS = 15000;

	function normalizeHash(hash)
	{
		const value = main_core.Type.isString(hash) ? hash.trim() : '';
		if (value === '' || value === '#')
		{
			return '';
		}

		return value.startsWith('#') ? value : `#${value}`;
	}

	class DocumentLinkNavigation
	{
		#resolver;
		#chooseFullContext;
		#push;
		#notifyUnavailable;
		#reportViewed;
		#isNavigationFailure;
		#timeoutMs;
		#latestAttemptId = 0;
		#activeAttempt = null;
		#prepared = null;

		constructor(options)
		{
			this.#resolver = options.resolver;
			this.#chooseFullContext = options.chooseFullContext;
			this.#push = options.push;
			this.#notifyUnavailable = options.notifyUnavailable;
			this.#reportViewed = options.reportViewed;
			this.#isNavigationFailure = options.isNavigationFailure ?? ui_vue3_router.isNavigationFailure;
			this.#timeoutMs = main_core.Type.isNumber(options.timeoutMs) && Number.isFinite(options.timeoutMs)
				? Math.max(0, Number(options.timeoutMs))
				: NAVIGATION_TIMEOUT_MS
			;
		}

		async openInternalDocument(target)
		{
			const documentId = Number(target?.id);
			if (!Number.isInteger(documentId) || documentId <= 0)
			{
				return 'rejected';
			}

			const hash = normalizeHash(target?.hash);
			const attempt = this.#beginAttempt(documentId, hash);
			const outcome = await this.#resolve(attempt);

			if (outcome.status === 'cancelled')
			{
				return 'stale';
			}

			if (outcome.status === 'timeout')
			{
				this.#notifyUnavailable();

				return 'rejected';
			}

			if (attempt.id !== this.#latestAttemptId)
			{
				return 'stale';
			}

			if (outcome.status === 'error' || outcome.result.status !== 'ready')
			{
				this.#notifyUnavailable();
				this.#cancelAttemptIfCurrent(attempt.id);

				return 'rejected';
			}

			if (!this.#activeAttempt || this.#activeAttempt.id !== attempt.id)
			{
				return 'stale';
			}

			this.#activeAttempt.phase = 'navigating';
			this.#prepared = {
				attemptId: attempt.id,
				documentId,
				hash,
				result: outcome.result,
			};

			let navigationResult = null;
			try
			{
				navigationResult = await this.#push({
					name: 'document',
					params: { id: documentId },
					...(hash === '' ? {} : { hash }),
				});
			}
			catch
			{
				this.#cancelAttemptIfCurrent(attempt.id);

				return 'rejected';
			}

			if (this.#isNavigationFailure(navigationResult))
			{
				this.#cancelAttemptIfCurrent(attempt.id);

				return 'rejected';
			}

			if (attempt.id !== this.#latestAttemptId)
			{
				return 'stale';
			}

			this.#reportViewed();
			this.#clearAttempt(attempt.id);

			return 'opened';
		}

		onRouteAfterEach(to, failure = null)
		{
			const attempt = this.#activeAttempt;
			if (
				!failure
				&& attempt?.phase === 'navigating'
				&& Number(to?.params?.id) === attempt.documentId
				&& normalizeHash(to?.hash) === attempt.hash
			)
			{
				return { kind: 'own_navigation', attemptId: attempt.id };
			}

			this.cancelActiveAttempt();

			return { kind: 'foreign_or_failed_navigation', attemptId: null };
		}

		finalizeRouteSync(attemptId)
		{
			if (attemptId !== null && this.#prepared?.attemptId === attemptId)
			{
				this.#prepared = null;
			}
		}

		consumePrepared(documentId, hash)
		{
			const prepared = this.#prepared;
			if (
				!prepared
				|| prepared.attemptId !== this.#latestAttemptId
				|| prepared.documentId !== Number(documentId)
				|| prepared.hash !== normalizeHash(hash)
			)
			{
				return null;
			}

			this.#prepared = null;

			return prepared.result;
		}

		cancelActiveAttempt()
		{
			this.#latestAttemptId += 1;
			this.#settleActiveAttempt({ status: 'cancelled' });
			this.#activeAttempt = null;
			this.#prepared = null;
		}

		#beginAttempt(documentId, hash)
		{
			this.cancelActiveAttempt();
			const attempt = {
				id: ++this.#latestAttemptId,
				documentId,
				hash,
				phase: 'resolving',
				timer: null,
				settle: null,
			};
			this.#activeAttempt = attempt;

			return attempt;
		}

		#resolve(attempt)
		{
			return new Promise((resolve) => {
				const activeAttempt = this.#activeAttempt;
				if (!activeAttempt || activeAttempt.id !== attempt.id)
				{
					resolve({ status: 'cancelled' });

					return;
				}

				activeAttempt.settle = resolve;
				activeAttempt.timer = setTimeout(() => {
					if (this.#activeAttempt?.id !== attempt.id)
					{
						return;
					}

					this.#settleActiveAttempt({ status: 'timeout' });
					this.#latestAttemptId += 1;
					this.#activeAttempt = null;
					this.#prepared = null;
				}, this.#timeoutMs);

				void this.#resolver
					.resolve(attempt.documentId, {
						fullContext: Boolean(this.#chooseFullContext(attempt.documentId)),
					})
					.then(
						(result) => this.#settleAttempt(attempt.id, { status: 'resolved', result }),
						() => this.#settleAttempt(attempt.id, { status: 'error' }),
					)
				;
			});
		}

		#settleAttempt(attemptId, outcome)
		{
			if (this.#activeAttempt?.id === attemptId)
			{
				this.#settleActiveAttempt(outcome);
			}
		}

		#settleActiveAttempt(outcome)
		{
			const attempt = this.#activeAttempt;
			if (!attempt)
			{
				return;
			}

			if (attempt.timer !== null)
			{
				clearTimeout(attempt.timer);
				attempt.timer = null;
			}

			const settle = attempt.settle;
			attempt.settle = null;
			settle?.(outcome);
		}

		#cancelAttemptIfCurrent(attemptId)
		{
			if (this.#activeAttempt?.id === attemptId)
			{
				this.cancelActiveAttempt();
			}
		}

		#clearAttempt(attemptId)
		{
			if (this.#activeAttempt?.id === attemptId)
			{
				this.#settleActiveAttempt({ status: 'cancelled' });
				this.#activeAttempt = null;
			}

			if (this.#prepared?.attemptId === attemptId)
			{
				this.#prepared = null;
			}
		}
	}

	async function redirectTariffBlockedRoute(router)
	{
		if (router.currentRoute.value.name === ROUTE_NAME_HOME)
		{
			return;
		}

		await router.replace({ name: ROUTE_NAME_HOME });
	}

	// The width below which the layout turns mobile. One constant for the whole application: the same
	// number decides the panel state and the note-mobile class, and the two must never disagree.
	const MOBILE_LAYOUT_MAX_WIDTH = 640;
	class NoteApp {
		#app = null;
		#router = null;
		#options = {};
		#sidebarFeature = null;
		#routeDocumentResolver = null;
		#documentLinkNavigation = null;
		#routeDocumentContext = null;
		#removeRouteAfterEach = null;
		#navigationState = null;
		#removeNavigationAfterEach = null;
		#unsubscribeNavigationBack = null;
		#unsubscribeTheme = null;
		#routeSyncId = 0;
		// The address the last sync started from. The route can move while a sync is awaiting, and
		// during the boot there is no afterEach yet to report that move.
		#lastSyncedRouteKey = '';
		#initialCollections = null;
		#hasInitialCollectionsHydration = false;
		#initialSidebarContext = null;
		#hasInitialSidebarHydration = false;
		#isInitialRouteContextConsumed = false;
		#basePageTitle = '';
		#handleDocRenamed = null;
		#handleCollectionRenamed = null;
		#handleChildrenChanged = null;
		#childrenWatchStop = null;
		#documentActions = null;
		#dialogService = new note_sidebar.DialogService();
		#lastKnownCollectionId = 0;
		#lastKnownCollectionTitle = '';
		#previousRouteName = '';
		#themeState = null;
		#themeActions = null;
		#themeRoot = null;
		#documentWidthApi = null;
		#documentWidthState = null;
		#documentWidthActions = null;
		#documentWidthRoot = null;
		#tariffBlocked = false;
		// Read once from the mount options and never recomputed. The combat circuit has no such
		// option, so it stays false there.
		#isPublicMode = false;
		// Exists only in the public circuit - the combat one gets its subscription from the pull
		// prolog of the portal page.
		#publicPull = null;
		// Exists only while the public link asks for a password. One instance for the whole
		// circuit - the window raised on mount and the one raised by a refusal are the same window.
		#passwordDialog = null;
		// The resolvers of the requests the client interrupted and is holding until the password
		// is confirmed.
		#passwordWaiters = [];
		#refusalRouter = null;
		#themeApi = null;
		#mobileLayoutQuery = null;
		#handleMobileLayoutChange = null;
		mount(target, options) {
			if (!main_core.Type.isStringFilled(target)) {
				throw new Error('Target selector is required');
			}
			this.destroy();
			this.#options = main_core.Type.isPlainObject(options) ? options : {};
			this.#tariffBlocked = Boolean(this.#options.tariffBlocked);
			this.#isPublicMode = isPublicMode(this.#options);
			// Before anything can make a request: the features created below and the bootstrap that
			// follows the mount must already be covered by the interception and by the scope of the link.
			this.#installPublicScope();
			this.#installPublicRefusalRouter();
			this.#themeApi = createThemeApi(this.#isPublicMode);
			this.#documentWidthApi = createDocumentWidthApi(this.#isPublicMode);
			this.#basePageTitle = this.#resolveCurrentPageTitle();
			this.#initialCollections = this.#extractInitialCollections(this.#options.initialCollections);
			this.#initialSidebarContext = this.#extractInitialSidebarContext(this.#options.initialSidebarContext);
			const sidebarOptions = this.#resolveSidebarOptions();
			const isMobileLayout = this.#isMobileLayout(this.#watchMobileLayout());
			this.#themeState = ui_vue3.reactive({
				theme: this.#resolveInitialTheme()
			});
			this.#themeActions = {
				state: this.#themeState,
				toggle: () => this.#toggleTheme(),
				set: theme => this.#setTheme(theme)
			};
			this.#documentWidthState = ui_vue3.reactive({
				fullWidth: this.#resolveInitialDocumentFullWidth()
			});
			this.#documentWidthActions = {
				state: this.#documentWidthState,
				toggle: () => this.#toggleDocumentWidth()
			};
			this.#router = createNoteRouter({
				base: this.#options.routerBase,
				publicMode: this.#isPublicMode,
				publicCollectionId: this.#publicCollectionId()
			});
			this.#checkRouterBase();
			this.#startNavigationTracking();
			this.#startShellTracking();
			this.#routeDocumentResolver = new RouteDocumentResolver({
				publicMode: this.#isPublicMode,
				collectionId: this.#publicCollectionId()
			});
			this.#documentLinkNavigation = new DocumentLinkNavigation({
				resolver: this.#routeDocumentResolver,
				chooseFullContext: documentId => !this.#isDocumentLoadedInSidebar(documentId),
				push: route => this.#router.push(route),
				notifyUnavailable: () => showDocumentUnavailableNotification(),
				reportViewed: () => note_analytics.NoteAnalytics.documentViewed('document')
			});
			this.#routeDocumentContext = ui_vue3.reactive(this.#createRouteDocumentContext());
			this.#sidebarFeature = note_sidebar.createSidebarFeature({
				router: this.#router,
				emitAction: (name, payload) => this.#emitAction(name, payload),
				getRouteDocumentContext: () => this.#routeDocumentContext,
				reloadRouteDocumentContext: async () => {
					await this.#syncRouteState(false, true);
				},
				routeNames: {
					home: ROUTE_NAME_HOME,
					document: ROUTE_NAME_DOCUMENT,
					search: ROUTE_NAME_SEARCH,
					shared: ROUTE_NAME_SHARED,
					archive: ROUTE_NAME_ARCHIVE,
					recyclebin: ROUTE_NAME_RECYCLE_BIN,
					workspace: ROUTE_NAME_WORKSPACE
				},
				sidebarOptions,
				// First page of the favorites block, server-rendered with the collections. Handed to
				// the feature rather than hydrated afterwards: the feature reads the first page itself the
				// moment it is created, and a payload arriving later would come after that request.
				initialFavorites: this.#extractInitialFavorites(this.#options.initialFavorites),
				// DTO-02, the same server pass the first page comes from: whether the user follows anything
				// at all. Without it the section hides with the favorites empty and the notifications mode
				// is out of reach.
				hasSubscriptions: Boolean(this.#options.hasSubscriptions),
				isMobile: isMobileLayout,
				notificationsEnabled: Boolean(this.#options.notificationsEnabled),
				// The visitor's panel state has nowhere to go on the portal: no account, no CUserOptions.
				persistSidebarState: this.#isPublicMode ? state => LocalPreferences.saveSidebarState(state) : null,
				publicMode: this.#isPublicMode
			});
			this.#documentActions = this.#createDocumentActions();

			// Live-mirror the open document's sidebar branch into the editor children-block.
			// Every create/rename/move/remove the store applies reaches the block without a
			// per-event re-sync — getChildren returns the reactive docsByParent array.
			this.#childrenWatchStop = ui_vue3.watchEffect(() => {
				const ctx = this.#routeDocumentContext;
				if (!ctx || !this.#sidebarFeature) {
					return;
				}
				const docId = Number(ctx.docId);
				const shared = ctx.document?.sharedAccess === true;
				const collectionId = this.#branchCollectionId(ctx.document);
				if (!Number.isInteger(docId) || docId <= 0 || !Number.isInteger(collectionId) || collectionId <= 0) {
					ctx.children = [];
					ctx.childrenHasMore = false;
					return;
				}

				// A shared document keeps its children in the accessible-tree namespace: the collection
				// branch is empty for this user by definition (no collection access).
				ctx.children = shared ? this.#sidebarFeature.state.getSharedChildren(collectionId, docId) : this.#sidebarFeature.state.getChildren(collectionId, docId);
				ctx.childrenHasMore = shared ? this.#sidebarFeature.state.hasNextSharedChildren(collectionId, docId) : this.#sidebarFeature.hasNextChildren(collectionId, docId);
			});
			this.#app = ui_vue3.BitrixVue.createApp(NoteLayout, {
				state: this.#sidebarFeature.state,
				actions: this.#sidebarFeature.actions,
				store: this.#sidebarFeature.store,
				messages: this.#sidebarFeature.messages,
				routeDocumentContext: this.#routeDocumentContext,
				documentActions: this.#documentActions,
				themeActions: this.#themeActions,
				documentWidthActions: this.#documentWidthActions
			});
			// Same path: the knowledge-base page reads it to decide whether the actions menu offers the
			// "External access" item at all - the only entry point of the settings window.
			this.#app.provide('externalAccessEnabled', Boolean(this.#options.externalAccessEnabled));
			// Same path again: the toolbar reads it to decide whether the file button opens a menu of
			// sources at all. With the flag off the button behaves exactly as it does today.
			this.#app.provide('diskAttachmentsEnabled', Boolean(this.#options.diskAttachmentsEnabled));
			// Same path again: the editor reads it to decide whether a video link may become a player —
			// the toolbar item, the paste handler and the source panel of a standing player.
			this.#app.provide('videoEmbedLinkEnabled', Boolean(this.#options.videoEmbedLinkEnabled));
			// Static server values, so they go the short way like the flags above instead of
			// into reactive state: the verdict and the region-aware product name for the phrases.
			this.#app.provide('aiChatEnabled', Boolean(this.#options.aiChatEnabled));
			this.#app.provide('aiChatName', String(this.#options.aiChatName ?? ''));
			// ALG-02. The registry of layers that take a back press: the drawer of the sidebar lives in
			// this app, the panel of the version history in the app of the editor, and both reach the
			// same object this way instead of through an import across extensions.
			this.#app.provide('noteNavigationState', this.#navigationState);
			// The editor's own AI verdict travels the same channel with the same normalization. Every
			// reason for a refusal (tariff, tool, region, mobile hit) is already folded into these fields
			// on the server, so nothing here recomputes them: a missing field reads as "no entry point".
			// The consumer is note.editor's NoteDocumentPageComponent: it is rendered inside this app, so it
			// injects these here and hands them to the isolated editor app as props - the same route
			// diskAttachmentsEnabled takes. Drop a provide and both AI entry points go dark with no error.
			this.#app.provide('aiEditorEnabled', Boolean(this.#options.aiEditorEnabled));
			this.#app.provide('aiEditorImageEnabled', Boolean(this.#options.aiEditorImageEnabled));
			this.#app.provide('aiEditorName', String(this.#options.aiEditorName ?? ''));
			this.#app.provide('aiEditorCategory', String(this.#options.aiEditorCategory ?? ''));
			this.#app.provide('aiEditorReadonlyCategory', String(this.#options.aiEditorReadonlyCategory ?? ''));
			// Single source of the public-circuit flag for the components of the shell: they hide
			// what the permissions dictionary cannot (it has no key for a search input or a copy-link
			// button). Same path as the flags above, and the same default of false without a provide.
			this.#app.provide(PUBLIC_MODE_INJECT_KEY, this.#isPublicMode);
			// The base of the addresses of the rows: `/note/` for the combat circuit, `/pub/note/{token}/`
			// for the public one. One source for both, so no row builds an address inside the portal from a
			// hardcoded prefix of its own.
			this.#app.provide(ROUTER_BASE_INJECT_KEY, resolveRouterBase(this.#options.routerBase));
			// @chef-ignore
			this.#app.use(this.#router);
			// Before the mount, not after: the mobile rules hide the sidebar off-screen, so a first frame
			// drawn without the class shows the panel as a desktop column and then snaps it shut.
			this.#applyMobileClass(isMobileLayout);
			this.#app.mount(target);
			this.#themeRoot = document.querySelector(target);
			this.#documentWidthRoot = document.querySelector(target);
			this.#applyThemeClass(this.#themeState.theme);
			this.#applyDocumentWidthClass(this.#documentWidthState.fullWidth);
			this.#handleDocRenamed = event => {
				const {
					id,
					title
				} = event.getData();
				if (this.#routeDocumentContext?.docId === id && this.#routeDocumentContext?.document) {
					this.#routeDocumentContext.document.title = title;
					this.#syncPageTitle();
				}
			};
			this.#handleCollectionRenamed = event => {
				const {
					id,
					name
				} = event.getData();
				if (this.#routeDocumentContext?.document && Number(this.#routeDocumentContext.document.collectionId) === id) {
					this.#routeDocumentContext.document.collectionTitle = name;
				}
				if (Number(id) > 0 && Number(id) === this.#lastKnownCollectionId) {
					this.#lastKnownCollectionTitle = String(name ?? '');
				}
			};
			this.#handleChildrenChanged = event => {
				const {
					parentId,
					collectionId
				} = event.getData();
				if (this.#routeDocumentContext && this.#sidebarFeature && Number(this.#routeDocumentContext.docId) === parentId) {
					// Display is handled reactively by the children watchEffect; we only need
					// to fetch an unloaded branch (first remote child of a leaf) so it has
					// something to mirror. ensureChildrenLoaded is a no-op once hydrated.
					void this.#sidebarFeature.ensureChildrenLoaded(Number(collectionId), parentId);
				}
			};
			main_core_events.EventEmitter.subscribe(note_sidebar.NoteEvent.DOCUMENT_RENAMED, this.#handleDocRenamed);
			main_core_events.EventEmitter.subscribe(note_sidebar.NoteEvent.COLLECTION_RENAMED, this.#handleCollectionRenamed);
			main_core_events.EventEmitter.subscribe(note_sidebar.NoteEvent.DOCUMENT_CHILDREN_CHANGED, this.#handleChildrenChanged);
			this.#startPublicPull();
			this.#requestPublicPassword();
			this.#trackWelcomeEntry();
			void this.#bootstrap();
			return this;
		}

		// The revoke has to reach a visitor who is doing nothing at all, so the channel is the only
		// way in. Started after the mount: the window it raises goes over a shell that is already on the
		// screen.
		#startPublicPull() {
			if (!this.#isPublicMode) {
				return;
			}
			this.#publicPull = new PublicPullSubscription({
				pullConfig: this.#options.pullConfig,
				onRevoked: () => {
					void this.#handlePublicRevoke();
				}
			});
			this.#publicPull.start();
		}

		// A revoke is not one event but two. Switching the link off is one; changing the password is the
		// other, and the server counts it as a revoke on purpose - a page already open would otherwise go
		// on receiving live updates under a password that no longer exists.
		//
		// The command does not say which of the two happened, and it does not need to: one read against
		// the link answers it, because the filter of the public namespace already answers "the password is
		// required" and "the link is gone" differently. The refusal travels the ordinary path of the
		// circuit, so a changed password raises the password window over the page the visitor is reading -
		// he types the new one and stays where he was - while a dead link ends in the same dead end as
		// before. Nothing is decided here beyond asking the question.
		async #handlePublicRevoke() {
			try {
				await note_client.getNoteClient().run(ACCESS_PROBE_ACTION, {});
			} catch {
				// The verdict has already been delivered by the refusal router; a probe that failed for any
				// other reason - the network, the portal - leaves the visitor reading what he has, and the
				// next request of his own asks again.
			}
		}

		// The address of the link reaches the client once, here: every public action carries the scope
		// because the client adds it by the name of the action, not because a service remembered to pass
		// it. A scope-less public call is refused before the request leaves the browser.
		//
		// What travels is the router base and not the token alone: the base is the one form of the
		// address the server built (the directory of the site included), and the client reads the token
		// out of it. Handing over the token would make the client assemble the base back - a second model
		// of the same address.
		#installPublicScope() {
			note_client.setPublicScope(this.#isPublicMode ? resolveRouterBase(this.#options.routerBase) : '');
		}

		// The single point of interception for the whole public circuit: the client publishes a
		// refusal, the router below decides which of the three codes it is, and the client repeats the
		// request once the password is confirmed. The combat circuit installs nothing, so its
		// requests keep the behaviour they always had.
		#installPublicRefusalRouter() {
			if (!this.#isPublicMode) {
				return;
			}
			this.#refusalRouter = new PublicRefusalRouter({
				requestPassword: () => this.#awaitPasswordConfirmation(),
				// "Not found" is not a loss of access: the shell and the tree stay, and the visitor gets
				// the same notification the combat circuit shows for an unreachable document.
				notifyNotFound: () => showDocumentUnavailableNotification(),
				// The contents panel is what such a base loses, and nothing else: the visitor keeps the
				// article, the list of articles and the files, so this is a notice and not a screen.
				notifyTreeTooLarge: () => showTreeTooLargeNotification()
			});
			note_client.setRefusalHandler((error, action) => this.#refusalRouter.handle(error, action));
		}

		// The window stands over the skeleton the mount has already rendered: the panel holds no
		// names and no titles until the confirmation, so there is nothing behind it to read.
		#requestPublicPassword() {
			if (!this.#isPublicMode || this.#options.passwordRequired !== true) {
				return;
			}
			this.#openPasswordDialog();
		}

		// The window is created once and re-opened: raised by the mount when the link is known to ask for
		// a password, and by a refusal when the confirmation is lost mid-session. Two instances would
		// mean two windows over one another with two captcha fields.
		#openPasswordDialog() {
			if (!this.#passwordDialog) {
				this.#passwordDialog = new PasswordDialog({
					onConfirmed: () => this.#onPasswordConfirmed(),
					onDenied: () => this.#releasePasswordWaiters(false)
				});
			}
			this.#passwordDialog.open();
		}

		// Returns to the client the verdict of the visitor: true means the interrupted request may be
		// repeated. The window itself never repeats anything.
		#awaitPasswordConfirmation() {
			if (!this.#isPublicMode) {
				return Promise.resolve(false);
			}
			return new Promise(resolve => {
				this.#passwordWaiters.push(resolve);
				this.#openPasswordDialog();
			});
		}
		#onPasswordConfirmed() {
			this.#releasePasswordWaiters(true);
			// Called in both cases on purpose. The interrupted requests bring back their own answers, but
			// they are not guaranteed to be the whole set: a wave can interrupt the tree and never reach
			// the route sync at all, and then a retry alone would leave the shell half filled. The price
			// is one repeated read of the tree at the moment of confirmation.
			void this.#fillPublicShell();
		}
		#releasePasswordWaiters(isConfirmed) {
			const waiters = this.#passwordWaiters;
			this.#passwordWaiters = [];
			waiters.forEach(resolve => resolve(isConfirmed));
		}

		// The owner of the transition "skeleton -> filled shell" is the application root, and it is
		// the only place that knows the order: first the tree, then the route. The password window merely
		// reports the success - it writes nothing into the store and loads nothing itself.
		async #fillPublicShell() {
			if (!this.#sidebarFeature) {
				return;
			}
			try {
				await this.#sidebarFeature.store.loadCollections();
			} catch {
				// the store reports load errors on its own
			}

			// Forced: the route context was already resolved once over the skeleton, and without the force
			// the content area would keep the empty document of that first pass.
			await this.#syncRouteState(true, true);
		}

		// welcome_points: one event per KB entry (mount runs once per entry, not per SPA re-render).
		// The ?source scrub is deferred to #bootstrap (post router.isReady) — see #scrubWelcomeSourceFromUrl.
		#trackWelcomeEntry() {
			note_analytics.NoteAnalytics.welcomePoint(this.#resolveWelcomeSource());
		}
		#resolveWelcomeSource() {
			const optionSource = this.#options?.welcomeSource;
			if (main_core.Type.isStringFilled(optionSource)) {
				return optionSource;
			}
			try {
				const querySource = new URLSearchParams(window.location.search).get('source');
				if (main_core.Type.isStringFilled(querySource)) {
					return querySource;
				}
			} catch {
				// ignore malformed location
			}
			return 'left_menu';
		}

		// Drop ?source= from the address bar once it has been read for analytics. It is a one-shot entry
		// marker (e.g. the wiki post-import redirect), so leaving it would litter the URL and re-fire
		// welcome_points on reload. Called after router.isReady() so vue-router has already written its
		// initial history state; replaceState only rewrites the bar and triggers no navigation.
		#scrubWelcomeSourceFromUrl() {
			try {
				const url = new URL(window.location.href);
				if (!url.searchParams.has('source')) {
					return;
				}
				url.searchParams.delete('source');
				const query = url.searchParams.toString();
				const cleaned = url.pathname + (query ? `?${query}` : '') + url.hash;
				window.history.replaceState(window.history.state, '', cleaned);
			} catch {
				// ignore malformed location
			}
		}

		// P4.T4. Diagnostics, not a repair: if the inline script of the mobile entry point did not run,
		// the navigation stops anyway — but it stops with a message instead of silently.
		#checkRouterBase() {
			const base = String(this.#router?.options?.history?.base ?? '');
			const path = String(window.location.pathname ?? '');
			if (base === '' || path === base || path.startsWith(`${base}/`)) {
				return;
			}
			console.error(`[note] the address of the page (${path}) is outside the base of the router (${base}): ` + 'the navigation of the knowledge base will not work');
		}

		// ALG-02. The depth is counted from the mount of the app, so the hook goes up here rather than
		// with the route sync of `#bootstrap()`: that one is installed only once the data has loaded.
		#startNavigationTracking() {
			this.#navigationState = new NoteNavigationState({
				emit: state => {
					// No bridge, no state: in a browser the depth is counted all the same, but nobody is
					// listening, and `send` is the single place that knows it.
					note_ui_mobileBridge.NoteMobileBridge.send(note_ui_mobileBridge.NoteBridgeEvent.NAVIGATION_STATE, state);
				},
				goBack: () => this.#router.back()
			});
			this.#removeNavigationAfterEach = this.#router.afterEach((to, from, failure) => {
				this.#navigationState?.handleRouteChange({
					// The only runtime mark of a replacing navigation: `buildState()` of the router sets
					// it in `replace()` and nowhere else.
					replaced: this.#router?.options?.history?.state?.replaced === true,
					failure
				});
			});

			// A press can only arrive through the bridge, so a page without one never reaches `router.back()`.
			this.#unsubscribeNavigationBack = note_ui_mobileBridge.NoteMobileBridge.subscribe(note_ui_mobileBridge.NoteBridgeEvent.NAVIGATION_BACK, data => this.#navigationState?.handleBackPress(data?.pressId));
		}

		// The theme of the app comes through the bridge and nowhere else: in a browser nothing is sent and
		// the subscription stays idle. The shell is told the page is ready only after that subscription
		// stands, because the answer to that word is the theme.
		#startShellTracking() {
			this.#unsubscribeTheme = note_ui_mobileBridge.NoteMobileBridge.subscribe(note_ui_mobileBridge.NoteBridgeEvent.THEME, data => this.#applyTheme(data?.theme));
			note_ui_mobileBridge.NoteMobileBridge.announceReady();
		}
		#stopThemeTracking() {
			if (main_core.Type.isFunction(this.#unsubscribeTheme)) {
				this.#unsubscribeTheme();
				this.#unsubscribeTheme = null;
			}
		}
		#stopNavigationTracking() {
			if (main_core.Type.isFunction(this.#removeNavigationAfterEach)) {
				this.#removeNavigationAfterEach();
				this.#removeNavigationAfterEach = null;
			}
			if (main_core.Type.isFunction(this.#unsubscribeNavigationBack)) {
				this.#unsubscribeNavigationBack();
				this.#unsubscribeNavigationBack = null;
			}
			this.#navigationState = null;
		}
		destroy() {
			if (this.#publicPull) {
				this.#publicPull.stop();
				this.#publicPull = null;
			}
			if (this.#passwordDialog) {
				this.#passwordDialog.close();
				this.#passwordDialog = null;
			}

			// Nothing may stay hanging on a window that is gone.
			this.#releasePasswordWaiters(false);
			if (this.#refusalRouter) {
				note_client.setRefusalHandler(null);
				this.#refusalRouter = null;
			}

			// The scope dies with the application: a token left behind would hand the next mount - the
			// combat one included - a link it was never given.
			note_client.setPublicScope('');
			destroyAccessDeniedDialog();
			this.#unwatchMobileLayout();
			this.#applyMobileClass(false);
			this.#stopThemeTracking();
			this.#stopNavigationTracking();
			this.#documentLinkNavigation?.cancelActiveAttempt();
			if (main_core.Type.isFunction(this.#childrenWatchStop)) {
				this.#childrenWatchStop();
				this.#childrenWatchStop = null;
			}
			if (this.#app) {
				this.#app.unmount();
				this.#app = null;
			}
			if (this.#sidebarFeature) {
				this.#sidebarFeature.destroy();
				this.#sidebarFeature = null;
			}
			if (main_core.Type.isFunction(this.#removeRouteAfterEach)) {
				this.#removeRouteAfterEach();
				this.#removeRouteAfterEach = null;
			}
			if (this.#handleDocRenamed) {
				main_core_events.EventEmitter.unsubscribe(note_sidebar.NoteEvent.DOCUMENT_RENAMED, this.#handleDocRenamed);
				this.#handleDocRenamed = null;
			}
			if (this.#handleCollectionRenamed) {
				main_core_events.EventEmitter.unsubscribe(note_sidebar.NoteEvent.COLLECTION_RENAMED, this.#handleCollectionRenamed);
				this.#handleCollectionRenamed = null;
			}
			if (this.#handleChildrenChanged) {
				main_core_events.EventEmitter.unsubscribe(note_sidebar.NoteEvent.DOCUMENT_CHILDREN_CHANGED, this.#handleChildrenChanged);
				this.#handleChildrenChanged = null;
			}
			this.#documentActions = null;
			this.#documentLinkNavigation = null;
			this.#routeDocumentResolver = null;
			this.#routeDocumentContext = null;
			this.#routeSyncId = 0;
			this.#lastSyncedRouteKey = '';
			this.#restoreBasePageTitle();
			this.#initialCollections = null;
			this.#hasInitialCollectionsHydration = false;
			this.#initialSidebarContext = null;
			this.#hasInitialSidebarHydration = false;
			this.#isInitialRouteContextConsumed = false;
			this.#basePageTitle = '';
			this.#lastKnownCollectionId = 0;
			this.#lastKnownCollectionTitle = '';
			this.#previousRouteName = '';
			this.#router = null;
			this.#themeState = null;
			this.#themeActions = null;
			this.#themeRoot = null;
			this.#documentWidthState = null;
			this.#documentWidthApi = null;
			this.#documentWidthActions = null;
			this.#documentWidthRoot = null;
			this.#tariffBlocked = false;
		}
		#extractTheme(theme) {
			return theme === note_ui_themeContext.NoteTheme.DARK ? note_ui_themeContext.NoteTheme.DARK : note_ui_themeContext.NoteTheme.LIGHT;
		}

		// In the public circuit the mount data carry no theme (a visitor has no portal settings), so the
		// starting value is what this browser remembers, and the default when it remembers nothing.
		#resolveInitialDocumentFullWidth() {
			if (this.#isPublicMode) {
				return LocalPreferences.loadDocumentFullWidth() ?? true;
			}
			return Boolean(this.#options.documentFullWidth);
		}
		#resolveInitialTheme() {
			if (this.#isPublicMode) {
				return this.#extractTheme(LocalPreferences.loadTheme() ?? note_ui_themeContext.NoteTheme.LIGHT);
			}
			return this.#extractTheme(this.#options.theme);
		}

		// Same for the panel: browser storage in the public circuit, mount data in the combat one. A
		// browser with storage switched off gives null here, and the sidebar falls back to its defaults.
		#resolveSidebarOptions() {
			if (this.#isPublicMode) {
				return this.#extractSidebarOptions(LocalPreferences.loadSidebarState());
			}
			return this.#extractSidebarOptions(this.#options.sidebarOptions);
		}

		/**
		 * The server flag outranks the width: a mobile entry stays mobile however wide the window is,
		 * because the native wrapping the page carries is built for that layout.
		 */
		#isMobileLayout(isNarrow) {
			return Boolean(this.#options.isMobile) || Boolean(isNarrow);
		}

		// The initial value is taken from the same query as the later ones: window.innerWidth counts the
		// scrollbar and the two measurements part ways right at the threshold.
		#watchMobileLayout() {
			if (!main_core.Type.isFunction(window.matchMedia)) {
				return false;
			}
			this.#mobileLayoutQuery = window.matchMedia(`(max-width: ${MOBILE_LAYOUT_MAX_WIDTH}px)`);
			this.#handleMobileLayoutChange = event => {
				this.#applyMobileLayout(this.#isMobileLayout(event.matches));
			};
			main_core.Event.bind(this.#mobileLayoutQuery, 'change', this.#handleMobileLayoutChange);
			return this.#mobileLayoutQuery.matches;
		}
		#unwatchMobileLayout() {
			if (this.#mobileLayoutQuery !== null && this.#handleMobileLayoutChange !== null) {
				main_core.Event.unbind(this.#mobileLayoutQuery, 'change', this.#handleMobileLayoutChange);
			}
			this.#mobileLayoutQuery = null;
			this.#handleMobileLayoutChange = null;
		}
		#applyMobileLayout(isMobile) {
			this.#sidebarFeature?.setSidebarMobile(isMobile);
			this.#applyMobileClass(isMobile);
		}
		#applyMobileClass(isMobile) {
			const root = document.documentElement;
			if (!root) {
				return;
			}
			root.classList.toggle('note-mobile', Boolean(isMobile));
		}
		#applyThemeClass(theme) {
			if (!this.#themeRoot) {
				return;
			}
			const lightClass = note_ui_themeContext.NoteThemeContext.resolveDesignSystemContext(note_ui_themeContext.NoteTheme.LIGHT);
			const darkClass = note_ui_themeContext.NoteThemeContext.resolveDesignSystemContext(note_ui_themeContext.NoteTheme.DARK);
			const targetClass = note_ui_themeContext.NoteThemeContext.resolveDesignSystemContext(theme);
			this.#themeRoot.classList.remove(lightClass, darkClass);
			this.#themeRoot.classList.add(targetClass);

			// Inside the shell the context goes on the root of the document as well, so that the page has a
			// colour of its own past the edges of the app: the elastic scroll of iOS pulls the content away
			// and shows what lies under it, and under it is the root, which the context on the container
			// never reaches - a white strip in a dark theme. On the web the root belongs to the portal and
			// is left alone.
			if (this.#options.isMobile) {
				const root = document.documentElement;
				root.classList.remove(lightClass, darkClass);
				root.classList.add(targetClass);
			}
			note_ui_themeContext.NoteThemeContext.set(theme);
		}

		/**
		 * The one path a theme reaches the page by, whoever asked for it.
		 *
		 * @returns whether the theme of the page actually changed.
		 */
		#applyTheme(theme) {
			const normalized = this.#extractTheme(theme);
			if (!this.#themeState || this.#themeState.theme === normalized) {
				return false;
			}
			this.#themeState.theme = normalized;
			this.#applyThemeClass(normalized);
			return true;
		}

		// The switch of the panel: the only place the preference of the user is written down. The theme of
		// the app goes the same way without this line, or one visit from a phone would repaint the web.
		#setTheme(theme) {
			if (this.#applyTheme(theme)) {
				void this.#themeApi?.save(this.#themeState.theme);
			}
		}
		#applyDocumentWidthClass(fullWidth) {
			this.#documentWidthRoot?.classList.toggle('note-editor-app--full-width', fullWidth);
		}
		#toggleDocumentWidth() {
			if (!this.#documentWidthState) {
				return;
			}
			const fullWidth = !this.#documentWidthState.fullWidth;
			this.#documentWidthState.fullWidth = fullWidth;
			this.#applyDocumentWidthClass(fullWidth);
			void this.#documentWidthApi?.save(fullWidth);
		}
		#toggleTheme() {
			if (!this.#themeState) {
				return;
			}
			this.#setTheme(this.#themeState.theme === note_ui_themeContext.NoteTheme.DARK ? note_ui_themeContext.NoteTheme.LIGHT : note_ui_themeContext.NoteTheme.DARK);
		}
		async #bootstrap() {
			try {
				await this.#router.isReady();

				// Tariff/tool block: the interface stays mounted behind the tariff slider
				// (template opens it and redirects away on close). Hydrate the sidebar from
				// server data (no AJAX) so it renders, but skip the welcome redirect, sidebar
				// bootstrap and route auto-select — otherwise the HOME->WORKSPACE fallback fires
				// a listByCollection bootstrap AJAX that the server tariff gate rejects, surfacing
				// an error toast on top of the slider. The slider is the only UX under a block.
				if (this.#tariffBlocked) {
					this.#hydrateFromInitialCollections();
					this.#hydrateFromInitialSidebarContext();
					await redirectTariffBlockedRoute(this.#router);
					return;
				}

				// After the router settled its initial navigation: scrubbing earlier races with
				// vue-router rewriting history state from the URL it captured at boot (?source would return).
				this.#scrubWelcomeSourceFromUrl();
				await this.#applyWelcomeRedirect();
				const hasInitialCollections = this.#hydrateFromInitialCollections();
				this.#hydrateFromInitialSidebarContext();
				await this.#sidebarFeature.bootstrap({
					skipInitialCollectionsLoad: hasInitialCollections
				});
				await this.#syncRouteState(true);
				if (!main_core.Type.isFunction(this.#removeRouteAfterEach)) {
					this.#removeRouteAfterEach = this.#router.afterEach((to, from, failure) => {
						this.#previousRouteName = String(from?.name || '');
						const navigation = this.#documentLinkNavigation?.onRouteAfterEach(to, failure) ?? null;

						// Hash-only navigation within the same document: skip resync so an anchor click
						// doesn't refetch/remount the document. The editor scrolls via its own $route.hash watcher.
						const sameRoute = to?.name === from?.name && String(to?.params?.id ?? '') === String(from?.params?.id ?? '');
						if (sameRoute && to?.hash !== from?.hash) {
							this.#documentLinkNavigation?.finalizeRouteSync(navigation?.attemptId ?? null);
							return;
						}
						void this.#syncRouteState(false).finally(() => {
							this.#documentLinkNavigation?.finalizeRouteSync(navigation?.attemptId ?? null);
						});
					});
				}

				// afterEach reports a navigation only from the moment it is installed, and everything
				// above it waits on requests. A move made in that window - a visitor clicking a card of
				// the list as it appears - would be reported to nobody, and the page it opened would
				// stay on its loader until a reload. The address is read once more here, with the guard
				// already in place, and a move is caught up on.
				if (this.#currentRouteKey() !== this.#lastSyncedRouteKey) {
					await this.#syncRouteState(false);
				}
			} catch {
				// sidebar/app keep local error handling
			}
		}
		#currentRouteKey() {
			return String(this.#router?.currentRoute?.value?.fullPath ?? '');
		}
		async #syncRouteState(withCollectionFallback = false, force = false) {
			const syncId = ++this.#routeSyncId;
			this.#lastSyncedRouteKey = this.#currentRouteKey();
			this.#applyImmediateSharedFlag();
			this.#captureLastKnownCollectionFromRoute();
			await this.#syncRouteDocumentContext(syncId, force);
			if (syncId !== this.#routeSyncId || !this.#sidebarFeature) {
				return;
			}
			await this.#sidebarFeature.syncFromRouteContext(withCollectionFallback, {
				previousRouteName: this.#previousRouteName ?? ''
			});
		}
		#applyImmediateSharedFlag() {
			if (!this.#sidebarFeature) {
				return;
			}
			const routeName = String(this.#router?.currentRoute?.value?.name || '');
			if (typeof this.#sidebarFeature.setSharedView === 'function') {
				this.#sidebarFeature.setSharedView(routeName === ROUTE_NAME_SHARED);
			}
			if (typeof this.#sidebarFeature.setArchiveView === 'function') {
				this.#sidebarFeature.setArchiveView(routeName === ROUTE_NAME_ARCHIVE);
			}
			if (typeof this.#sidebarFeature.setRecycleBinView === 'function') {
				this.#sidebarFeature.setRecycleBinView(routeName === ROUTE_NAME_RECYCLE_BIN);
			}
		}
		#captureLastKnownCollectionFromRoute() {
			if (!this.#sidebarFeature || !this.#router) {
				return;
			}
			const route = this.#router.currentRoute?.value ?? null;
			const routeName = String(route?.name || '');
			if (routeName !== ROUTE_NAME_WORKSPACE) {
				return;
			}
			const collectionId = Number(route?.params?.id);
			if (!Number.isInteger(collectionId) || collectionId <= 0) {
				return;
			}
			const collection = this.#sidebarFeature.findCollection?.(collectionId) ?? null;
			const title = collection?.name;
			this.#updateLastKnownCollection(collectionId, main_core.Type.isStringFilled(title) ? String(title) : '');
		}
		#updateLastKnownCollection(collectionId, collectionTitle) {
			const id = Number(collectionId);
			if (!Number.isInteger(id) || id <= 0) {
				return;
			}
			if (id !== this.#lastKnownCollectionId) {
				this.#lastKnownCollectionId = id;
				this.#lastKnownCollectionTitle = String(collectionTitle ?? '');
				return;
			}

			// Same collection: keep an existing non-empty title rather than overwriting it with empty
			// (e.g. when sidebar hasn't hydrated the collection name yet during a fast navigation).
			if (main_core.Type.isStringFilled(collectionTitle)) {
				this.#lastKnownCollectionTitle = String(collectionTitle);
			}
		}
		async #syncRouteDocumentContext(syncId, force = false) {
			if (!this.#router || !this.#routeDocumentResolver || !this.#routeDocumentContext) {
				return;
			}
			const routeDocId = this.#extractRouteDocumentId(this.#router.currentRoute?.value);
			if (this.#applyInitialRouteDocumentContext(routeDocId)) {
				return;
			}

			// Idempotent guard: the same document is already loaded. A hash-only anchor click (or any
			// spurious route resync where the afterEach hash guard didn't fire due to transient from/to
			// state) must not refetch and remount an already-open document. `force` lets deliberate
			// same-route reloads (restore-from-trash, sidebar reload) bypass this.
			const current = this.#routeDocumentContext;
			if (!force && routeDocId > 0 && Number(current.docId) === routeDocId && current.status === 'ready' && main_core.Type.isPlainObject(current.document)) {
				return;
			}
			if (routeDocId <= 0) {
				this.#setRouteDocumentContext({
					status: 'idle',
					docId: 0,
					document: null,
					ancestors: [],
					errorMessage: '',
					viewMode: this.#resolveViewMode()
				});
				return;
			}
			this.#setRouteDocumentContext({
				status: 'loading',
				docId: routeDocId,
				document: null,
				preview: this.#extractSidebarDocumentPreview(routeDocId),
				ancestors: [],
				openContext: null,
				errorMessage: '',
				viewMode: this.#resolveViewMode()
			});
			const routeHash = this.#router.currentRoute?.value?.hash ?? '';
			const prepared = this.#documentLinkNavigation?.consumePrepared(routeDocId, routeHash) ?? null;
			const fullContext = !this.#isDocumentLoadedInSidebar(routeDocId);
			const resolved = prepared ?? (await this.#routeDocumentResolver.resolve(routeDocId, {
				fullContext
			}));
			if (syncId !== this.#routeSyncId) {
				return;
			}

			// How much lies inside the document comes with the open context, and the cheap route does not
			// ask for it: the block of nested documents then stayed hidden until something else loaded the
			// branch - hovering the sidebar was enough to make it appear. The node is in the sidebar (that
			// is why the cheap route was taken at all) and its level size came with it.
			if (!fullContext && main_core.Type.isPlainObject(resolved.document)) {
				const sidebarDoc = this.#sidebarFeature?.findLoadedDocumentAnywhere?.(routeDocId) ?? null;
				if (sidebarDoc) {
					resolved.document.childCount = Number(sidebarDoc.childCount) || 0;
					resolved.document.hasChildren = Boolean(sidebarDoc.hasChildren);
				}
			}
			this.#setRouteDocumentContext({
				status: resolved.status,
				docId: routeDocId,
				document: resolved.document,
				ancestors: resolved.ancestors,
				openContext: resolved.openContext,
				errorMessage: resolved.errorMessage,
				viewMode: this.#resolveViewModeFromDocument(resolved.document)
			});
			if (resolved.status === 'ready' && main_core.Type.isPlainObject(resolved.document)) {
				const resolvedCollectionId = Number(resolved.document.collectionId);
				const resolvedCollectionTitle = String(resolved.document.collectionTitle ?? '');
				if (Number.isInteger(resolvedCollectionId) && resolvedCollectionId > 0) {
					this.#updateLastKnownCollection(resolvedCollectionId, resolvedCollectionTitle);
				}
				this.#armChildDocuments(routeDocId, resolved.document);
			}
		}
		#resolveViewModeFromDocument(document) {
			if (main_core.Type.isPlainObject(document)) {
				if (document.isTrashed) {
					return 'recyclebin';
				}
				if (document.isArchived) {
					return 'archive';
				}
				if (document.sharedAccess) {
					return 'shared';
				}

				// Loaded document is the source of truth: don't fall back to route hints,
				// otherwise stale previousRouteName (e.g. 'recyclebin' after Restore) keeps
				// the breadcrumb root in trash mode via header's effectiveMode hint branch.
				return 'normal';
			}
			return this.#resolveViewMode();
		}
		#isDocumentLoadedInSidebar(docId) {
			if (!this.#sidebarFeature || typeof this.#sidebarFeature.isDocumentLoaded !== 'function') {
				return false;
			}
			return Boolean(this.#sidebarFeature.isDocumentLoaded(docId));
		}
		#extractSidebarDocumentPreview(docId) {
			const sidebarDoc = this.#sidebarFeature?.findLoadedDocumentAnywhere?.(docId) ?? null;
			const sidebarAncestors = Array.isArray(this.#sidebarFeature?.getAncestorsForDocument?.(docId)) ? this.#sidebarFeature.getAncestorsForDocument(docId) : [];
			let collectionIdRaw = Number(sidebarDoc?.collectionId ?? 0) || 0;
			if (collectionIdRaw === 0) {
				// Fallback: when navigating from /workspace/X the doc may not be in the sidebar tree yet
				// (workspace uses listByCollection, not listByParent), but the sidebar still has the
				// originating collection selected — use it for the breadcrumb.
				collectionIdRaw = Number(this.#sidebarFeature?.state?.selectedCollectionId ?? 0) || 0;
			}
			if (collectionIdRaw === 0 && this.#lastKnownCollectionId > 0) {
				collectionIdRaw = this.#lastKnownCollectionId;
			}
			if (collectionIdRaw <= 0) {
				return sidebarDoc ? {
					title: String(sidebarDoc.title ?? ''),
					collectionId: 0,
					collectionTitle: '',
					isArchived: Boolean(sidebarDoc.isArchived),
					ancestors: sidebarAncestors
				} : null;
			}
			const collection = this.#sidebarFeature?.findCollection?.(collectionIdRaw) ?? null;
			let collectionTitle = String(sidebarDoc?.collectionTitle || collection?.name || '');
			if (collectionTitle === '' && collectionIdRaw === this.#lastKnownCollectionId) {
				collectionTitle = this.#lastKnownCollectionTitle;
			}
			return {
				title: String(sidebarDoc?.title ?? ''),
				collectionId: collectionIdRaw,
				collectionTitle,
				isArchived: Boolean(sidebarDoc?.isArchived),
				ancestors: sidebarAncestors
			};
		}
		#extractRouteDocumentId(route) {
			if (!route || route.name !== ROUTE_NAME_DOCUMENT) {
				return 0;
			}
			const docId = Number(route.params?.id);
			return Number.isInteger(docId) && docId > 0 ? docId : 0;
		}
		#createRouteDocumentContext() {
			return {
				status: 'idle',
				docId: 0,
				document: null,
				preview: null,
				ancestors: [],
				openContext: null,
				errorMessage: '',
				viewMode: 'normal',
				children: [],
				childrenLoading: false,
				childrenHasMore: false,
				loadChildren: () => {},
				loadMoreChildren: () => {}
			};
		}
		#resolveViewMode() {
			const routeName = String(this.#router?.currentRoute?.value?.name || '');
			if (routeName === ROUTE_NAME_ARCHIVE) {
				return 'archive';
			}
			if (routeName === ROUTE_NAME_RECYCLE_BIN) {
				return 'recyclebin';
			}
			if (routeName === ROUTE_NAME_SHARED) {
				return 'shared';
			}
			if (routeName !== ROUTE_NAME_DOCUMENT) {
				return 'normal';
			}

			// /document/N: prefer the doc's own flags from sidebar — sidebar tree is the most reliable
			// signal during loading (e.g. user came from /archive but clicked a regular collection doc
			// from the sidebar; previousRouteName='archive' must NOT poison the breadcrumb root).
			const docId = this.#extractRouteDocumentId(this.#router?.currentRoute?.value);
			const sidebarDoc = docId > 0 ? this.#sidebarFeature?.findLoadedDocumentAnywhere?.(docId) ?? null : null;
			if (sidebarDoc) {
				if (sidebarDoc.isTrashed) {
					return 'recyclebin';
				}
				if (sidebarDoc.isArchived) {
					return 'archive';
				}
				if (sidebarDoc.sharedAccess) {
					return 'shared';
				}
				return 'normal';
			}

			// Sidebar doesn't know the doc: use the source route as a hint while the backend resolves.
			if (this.#previousRouteName === ROUTE_NAME_ARCHIVE) {
				return 'archive';
			}
			if (this.#previousRouteName === ROUTE_NAME_RECYCLE_BIN) {
				return 'recyclebin';
			}
			if (this.#previousRouteName === ROUTE_NAME_SHARED) {
				return 'shared';
			}
			const existingDoc = this.#routeDocumentContext?.document;
			if (main_core.Type.isPlainObject(existingDoc)) {
				if (existingDoc.isTrashed) {
					return 'recyclebin';
				}
				if (existingDoc.isArchived) {
					return 'archive';
				}
				if (existingDoc.sharedAccess) {
					return 'shared';
				}
			}
			return 'normal';
		}
		#getBrowserDocument() {
			const documentRef = window?.document;
			return documentRef ?? null;
		}
		#setRouteDocumentContext(nextContext) {
			const context = this.#routeDocumentContext;
			if (!context) {
				return;
			}
			context.status = String(nextContext?.status || 'idle');
			context.docId = Number(nextContext?.docId || 0);
			context.document = main_core.Type.isPlainObject(nextContext?.document) ? nextContext.document : null;
			context.preview = main_core.Type.isPlainObject(nextContext?.preview) ? nextContext.preview : null;
			context.ancestors = Array.isArray(nextContext?.ancestors) ? nextContext.ancestors : [];
			context.openContext = main_core.Type.isPlainObject(nextContext?.openContext) ? nextContext.openContext : null;
			context.errorMessage = String(nextContext?.errorMessage || '');
			context.viewMode = main_core.Type.isStringFilled(nextContext?.viewMode) ? String(nextContext.viewMode) : 'normal';
			context.children = Array.isArray(nextContext?.children) ? nextContext.children : [];
			context.childrenLoading = false;
			context.childrenHasMore = false;
			context.loadChildren = () => {};
			context.loadMoreChildren = () => {};
			context.autoEdit = context.status === 'ready' ? Boolean(context.autoEdit) : false;
			this.#syncPageTitle();
		}
		#syncPageTitle() {
			const documentRef = this.#getBrowserDocument();
			if (!documentRef) {
				return;
			}
			const docTitle = this.#extractRouteDocumentTitle();
			const fallbackTitle = this.#basePageTitle;
			const nextTitle = docTitle === '' ? fallbackTitle : docTitle;
			if (documentRef.title !== nextTitle) {
				documentRef.title = nextTitle;
			}
		}
		#extractRouteDocumentTitle() {
			const context = this.#routeDocumentContext;
			if (!context || String(context.status) !== 'ready' || !main_core.Type.isPlainObject(context.document)) {
				return '';
			}
			return String(context.document.title ?? '').trim();
		}
		#restoreBasePageTitle() {
			const documentRef = this.#getBrowserDocument();
			if (!documentRef) {
				return;
			}
			if (main_core.Type.isStringFilled(this.#basePageTitle)) {
				documentRef.title = this.#basePageTitle;
			}
		}
		#resolveCurrentPageTitle() {
			const documentRef = this.#getBrowserDocument();
			if (!documentRef) {
				return '';
			}
			return String(documentRef.title ?? '');
		}
		#extractInitialSidebarContext(initialSidebarContext) {
			return main_core.Type.isPlainObject(initialSidebarContext) ? initialSidebarContext : null;
		}
		#extractSidebarOptions(sidebarOptions) {
			if (!main_core.Type.isPlainObject(sidebarOptions)) {
				return null;
			}
			const width = Number(sidebarOptions.width);
			if (!Number.isFinite(width)) {
				return null;
			}
			return {
				width: Math.trunc(width),
				collapsed: Boolean(sidebarOptions.collapsed),
				// Which blocks of the panel stand open. Passed through as they came: absent means "never set",
				// which the sidebar answers with an open block - so a missing key must not become `false` here.
				favoritesOpen: sidebarOptions.favoritesOpen,
				collectionsOpen: sidebarOptions.collectionsOpen
			};
		}
		#extractInitialCollections(initialCollections) {
			if (!main_core.Type.isPlainObject(initialCollections)) {
				return null;
			}
			if (!Array.isArray(initialCollections.items)) {
				return null;
			}
			return initialCollections;
		}

		// The knowledge base a public link leads to. Server-rendered with the shell and the only base of
		// the payload of a visitor, so the public answers, which carry no base of their own, are read
		// against it.
		#publicCollectionId() {
			if (!this.#isPublicMode) {
				return 0;
			}
			const first = this.#initialCollections?.items?.[0] ?? null;
			const id = Number(main_core.Type.isPlainObject(first) ? first.id : 0);
			return Number.isInteger(id) && id > 0 ? id : 0;
		}
		#extractInitialFavorites(initialFavorites) {
			if (!main_core.Type.isPlainObject(initialFavorites) || !Array.isArray(initialFavorites.items)) {
				return null;
			}
			return initialFavorites;
		}
		async #applyWelcomeRedirect() {
			const welcomeDocId = Number(this.#options?.initialWelcomeDocId || 0);
			if (!Number.isInteger(welcomeDocId) || welcomeDocId <= 0) {
				return;
			}
			if (this.#router.currentRoute.value.name !== ROUTE_NAME_HOME) {
				return;
			}
			await this.#router.replace({
				name: ROUTE_NAME_DOCUMENT,
				params: {
					id: String(welcomeDocId)
				}
			});
		}
		#hydrateFromInitialCollections() {
			if (!this.#sidebarFeature || !this.#initialCollections) {
				return false;
			}
			const hydrated = this.#sidebarFeature.hydrateInitialCollections(this.#initialCollections);
			this.#hasInitialCollectionsHydration = Boolean(hydrated);
			return this.#hasInitialCollectionsHydration;
		}
		#hydrateFromInitialSidebarContext() {
			if (!this.#sidebarFeature || !this.#initialSidebarContext) {
				return false;
			}
			const hydrated = this.#sidebarFeature.hydrateFromInitialContext(this.#initialSidebarContext);
			this.#hasInitialSidebarHydration = Boolean(hydrated);
			return this.#hasInitialSidebarHydration;
		}
		#applyInitialRouteDocumentContext(routeDocId) {
			if (this.#isInitialRouteContextConsumed || !this.#hasInitialSidebarHydration || !this.#initialSidebarContext || routeDocId <= 0) {
				return false;
			}
			const initialDocument = this.#normalizeInitialDocument(this.#initialSidebarContext.document);
			if (!initialDocument) {
				return false;
			}
			if (Number(initialDocument.id) !== routeDocId) {
				return false;
			}
			this.#setRouteDocumentContext({
				status: 'ready',
				docId: routeDocId,
				document: initialDocument,
				ancestors: [],
				errorMessage: '',
				viewMode: this.#resolveViewModeFromDocument(initialDocument)
			});
			this.#isInitialRouteContextConsumed = true;
			this.#armChildDocuments(routeDocId, initialDocument);
			return true;
		}
		#normalizeInitialDocument(document) {
			if (!main_core.Type.isPlainObject(document)) {
				return null;
			}
			const id = Number(document.id);
			const collectionId = Number(document.collectionId);
			if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(collectionId) || collectionId <= 0) {
				return null;
			}
			const parentId = document.parentId === null || document.parentId === undefined || document.parentId === '' ? null : Number(document.parentId);
			const markdown = main_core.Type.isArray(document.markdown) || main_core.Type.isPlainObject(document.markdown) || main_core.Type.isString(document.markdown) ? document.markdown : null;
			return {
				...document,
				id,
				collectionId,
				parentId,
				title: String(document.title ?? ''),
				collectionTitle: String(document.collectionTitle ?? ''),
				markdown,
				position: Number.isInteger(Number(document.position)) ? Number(document.position) : 0,
				isArchived: Boolean(document.isArchived),
				archivedAt: typeof document.archivedAt === 'string' && document.archivedAt !== '' ? document.archivedAt : null,
				isTrashed: Boolean(document.isTrashed),
				trashedAt: typeof document.trashedAt === 'string' && document.trashedAt !== '' ? document.trashedAt : null,
				recycleBinId: document.recycleBinId == null ? null : Number(document.recycleBinId),
				isOrphan: Boolean(document.isOrphan),
				canRestore: Boolean(document.canRestore),
				canEdit: Boolean(document.canEdit),
				canEditCollection: Boolean(document.canEditCollection)
			};
		}

		// Branch namespace key: a shared document is keyed by its container id, which the read payload
		// reports separately from collectionId (that one stays absent so the breadcrumb container is
		// not clickable).
		#branchCollectionId(document) {
			const raw = document?.sharedAccess === true ? document?.sharedCollectionId : document?.collectionId;
			return Number(raw);
		}

		// The level of the open document is read when its block is opened, not when the document is.
		// The block comes up collapsed and how much lies inside it is told by the open context, so
		// reading the level on open cost a request for a list nobody had looked at - and the answer,
		// arriving after the page was drawn, resized the column under the reader's eyes.
		#armChildDocuments(docId, document) {
			if (!this.#routeDocumentContext || Number(this.#routeDocumentContext.docId) !== docId) {
				return;
			}
			this.#routeDocumentContext.loadChildren = () => {
				void this.#loadChildDocuments(docId, document);
			};
		}
		async #loadChildDocuments(docId, document) {
			if (!this.#sidebarFeature || !document) {
				return;
			}
			const shared = document.sharedAccess === true;
			const collectionId = this.#branchCollectionId(document);
			if (!Number.isInteger(collectionId) || collectionId <= 0) {
				return;
			}

			// Shared documents are usually opened by URL, without the section ever being expanded, so
			// there is no loaded node to read hasChildren from — the fetch itself decides.
			const sidebarDoc = shared ? null : this.#sidebarFeature.findLoadedDocument(collectionId, docId);
			if (sidebarDoc && !sidebarDoc.hasChildren) {
				// Nothing to fetch; the watchEffect already reflects the empty branch.
				this.#syncChildDocumentsState(docId, collectionId);
				return;
			}
			if (this.#routeDocumentContext && Number(this.#routeDocumentContext.docId) === docId) {
				this.#routeDocumentContext.childrenLoading = true;
			}
			try {
				await (shared ? this.#sidebarFeature.ensureSharedChildrenLoaded(collectionId, docId) : this.#sidebarFeature.ensureChildrenLoaded(collectionId, docId));
			} catch {
				if (this.#routeDocumentContext && Number(this.#routeDocumentContext.docId) === docId) {
					this.#routeDocumentContext.childrenLoading = false;
				}
				return;
			}
			this.#syncChildDocumentsState(docId, collectionId);
		}
		#syncChildDocumentsState(docId, collectionId) {
			if (!this.#routeDocumentContext || Number(this.#routeDocumentContext.docId) !== docId) {
				return;
			}

			// children / childrenHasMore are kept live by the children watchEffect.
			this.#routeDocumentContext.childrenLoading = false;
			this.#routeDocumentContext.loadMoreChildren = () => {
				void this.#loadMoreChildDocuments(docId, collectionId);
			};
		}
		async #loadMoreChildDocuments(docId, collectionId) {
			if (!this.#sidebarFeature || !this.#routeDocumentContext || Number(this.#routeDocumentContext.docId) !== docId || this.#routeDocumentContext.childrenLoading) {
				return;
			}
			const shared = this.#routeDocumentContext.document?.sharedAccess === true;
			const storeChildren = shared ? this.#sidebarFeature.state.getSharedChildren(collectionId, docId) : this.#sidebarFeature.state.getChildren(collectionId, docId);
			if (storeChildren.length > this.#routeDocumentContext.children.length) {
				this.#syncChildDocumentsState(docId, collectionId);
				return;
			}
			this.#routeDocumentContext.childrenLoading = true;
			try {
				await (shared ? this.#sidebarFeature.loadMoreSharedChildren(collectionId, docId) : this.#sidebarFeature.loadMoreChildren(collectionId, docId));
			} catch {
				if (this.#routeDocumentContext && Number(this.#routeDocumentContext.docId) === docId) {
					this.#routeDocumentContext.childrenLoading = false;
				}
				return;
			}
			this.#syncChildDocumentsState(docId, collectionId);
		}
		#emitAction(name, payload) {
			const callback = this.#options?.actions?.[name];
			if (main_core.Type.isFunction(callback)) {
				callback(payload);
			}
		}
		#resolveLoadedDocument(documentId) {
			const id = Number(documentId);
			const doc = this.#routeDocumentContext?.document ?? null;
			if (!doc || Number(doc.id) !== id) {
				return null;
			}
			return doc;
		}
		#createDocumentActions() {
			return {
				openInternalDocument: (target = {}) => {
					return this.#documentLinkNavigation?.openInternalDocument(target) ?? Promise.resolve('rejected');
				},
				archive: documentId => {
					// Confirm (with the optional "with nested" checkbox) lives in the sidebar
					// archiveDocument use-case, mirroring the delete action below.
					const doc = this.#resolveLoadedDocument(documentId);
					if (doc && this.#sidebarFeature) {
						void this.#sidebarFeature.actions.archiveDocument(doc);
					}
				},
				restore: documentId => {
					const doc = this.#resolveLoadedDocument(documentId);
					if (doc && this.#sidebarFeature) {
						void this.#sidebarFeature.actions.restoreDocument(doc);
					}
				},
				delete: documentId => {
					const doc = this.#resolveLoadedDocument(documentId);
					if (doc && this.#sidebarFeature) {
						void this.#sidebarFeature.actions.deleteDocument(doc);
					}
				},
				restoreFromTrash: (documentId, hints = {}) => {
					void this.#restoreDocumentFromTrash(documentId, hints);
				},
				hardDelete: (documentId, hints = {}) => {
					void this.#hardDeleteDocument(documentId, hints);
				}
			};
		}
		async #restoreDocumentFromTrash(documentId, hints = {}) {
			const doc = this.#resolveLoadedDocument(documentId);
			// Editor passes the freshest recycleBinId/isOrphan via hints — routeDocumentContext.document
			// stays at its initial-load snapshot and is stale after a push-driven trash flip.
			const recycleBinId = Number(hints?.recycleBinId) || Number(doc?.recycleBinId) || 0;
			const isOrphan = main_core.Type.isBoolean(hints?.isOrphan) ? hints.isOrphan : Boolean(doc?.isOrphan);
			if (!doc || recycleBinId <= 0) {
				return;
			}
			const recycleBinService = new note_recyclebin.RecycleBinService();
			let targetCollectionId = null;
			if (isOrphan) {
				const result = await note_recyclebin.openOrphanRestorePopup({
					documentTitle: String(doc.title || ''),
					canCreateCollection: Boolean(this.#sidebarFeature?.state?.permissions?.canEditCollections),
					onCreateCollection: name => this.#createCollectionForRestore(recycleBinService, name)
				});
				if (!result) {
					return;
				}
				targetCollectionId = Number(result.collectionId) || null;
			}
			let restoredDocumentId = 0;
			try {
				const result = await recycleBinService.restoreDocument(recycleBinId, targetCollectionId);
				restoredDocumentId = Number(result?.documentId) || 0;
			} catch (error) {
				this.#notify(main_core.Loc.getMessage('NOTE_RECYCLEBIN_PAGE_ERROR_GENERIC') || '', 'error');
				return;
			}
			this.#notify(main_core.Loc.getMessage('NOTE_RECYCLEBIN_PAGE_RESTORE_SUCCESS') || '');
			const currentRoute = this.#router?.currentRoute?.value;
			const currentRouteName = String(currentRoute?.name || '');
			const currentDocId = Number(currentRoute?.params?.id) || 0;
			if (restoredDocumentId > 0 && currentRouteName === ROUTE_NAME_DOCUMENT) {
				if (currentDocId === restoredDocumentId) {
					// Already on the restored document's page; the route stays the same,
					// so refresh resolver state manually to flip the editor out of trashed mode.
					void this.#syncRouteState(false, true);
				} else {
					void this.#router?.push?.({
						name: ROUTE_NAME_DOCUMENT,
						params: {
							id: restoredDocumentId
						}
					});
				}
				return;
			}
			void this.#router?.push?.({
				name: ROUTE_NAME_RECYCLE_BIN
			});
		}
		async #createCollectionForRestore(recycleBinService, name) {
			try {
				return await recycleBinService.createCollection(name);
			} catch (error) {
				this.#notify(error?.message || main_core.Loc.getMessage('NOTE_RECYCLEBIN_PAGE_ERROR_GENERIC') || '', 'error');
				return null;
			}
		}
		async #hardDeleteDocument(documentId, hints = {}) {
			const doc = this.#resolveLoadedDocument(documentId);
			const recycleBinId = Number(hints?.recycleBinId) || Number(doc?.recycleBinId) || 0;
			if (!doc || recycleBinId <= 0) {
				return;
			}
			const confirmed = await this.#confirmHardDelete(String(doc.title || ''));
			if (!confirmed) {
				return;
			}
			try {
				await new note_recyclebin.RecycleBinService().hardDeleteDocument(recycleBinId);
			} catch {
				this.#notify(main_core.Loc.getMessage('NOTE_RECYCLEBIN_PAGE_ERROR_GENERIC') || '', 'error');
				return;
			}
			this.#notify(main_core.Loc.getMessage('NOTE_RECYCLEBIN_PAGE_HARD_DELETE_SUCCESS') || '');
			void this.#router?.push?.({
				name: ROUTE_NAME_RECYCLE_BIN
			});
		}
		#confirmHardDelete(title) {
			return new Promise(resolve => {
				let resolved = false;
				const finish = value => {
					if (resolved) {
						return;
					}
					resolved = true;
					resolve(value);
				};
				const message = main_core.Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_MESSAGE', {
					'#TITLE#': main_core.Text.encode(String(title || ''))
				}) || '';
				const content = main_core.Tag.render`
				<div class="note-app-hard-delete-confirm-content">
					${message}
				</div>
			`;
				const dialog = new ui_system_dialog.Dialog({
					title: main_core.Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_TITLE') || '',
					content,
					hasOverlay: true,
					overlay: true,
					width: 420,
					centerButtons: [new ui_buttons.Button({
						text: main_core.Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_CANCEL') || '',
						size: ui_buttons.ButtonSize.LARGE,
						style: ui_buttons.AirButtonStyle.FILLED,
						useAirDesign: true,
						dataset: {
							testid: 'note-dialog-cancel'
						},
						onclick: () => {
							finish(false);
							dialog.hide();
						}
					}), new ui_buttons.Button({
						text: main_core.Loc.getMessage('NOTE_APP_HARD_DELETE_CONFIRM_OK') || '',
						size: ui_buttons.ButtonSize.LARGE,
						style: ui_buttons.AirButtonStyle.PLAIN,
						useAirDesign: true,
						dataset: {
							testid: 'note-dialog-confirm'
						},
						onclick: () => {
							finish(true);
							dialog.hide();
						}
					})],
					events: {
						onHide: () => {
							finish(false);
						}
					}
				});
				note_ui_themeContext.NoteThemeContext.themeDialog(dialog, content);
				dialog.show();
			});
		}
		#notify(content, category = 'success') {
			if (!content) {
				return;
			}
			const show = category === 'error' ? note_ui_notify.notifyError : note_ui_notify.notify;
			show({
				content,
				category,
				position: 'top-right'
			});
		}
	}

	exports.NoteApp = NoteApp;

})(this.BX.Note.App = this.BX.Note.App || {}, window, window, BX, BX.Event, BX.Vue3, BX.Note.Sidebar, BX.Note, BX.Note, BX.Note.Ui, BX.Note.Ui, BX.Note, BX.Note.Ui, BX.UI.Notification, BX.UI, BX.UI.System, BX.Vue3.VueRouter, BX.UI.IconSet, BX.UI.Accessibility, BX.Note.Ui, BX.Note.Ui, BX.Note.Ui, BX.Vue3.Components, BX.Note, BX.Note.Editor, BX.Note, BX.Note, BX.Note, BX.UI.System.Input, BX);
//# sourceMappingURL=app.bundle.js.map
