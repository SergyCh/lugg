/* eslint-disable */
this.BX = this.BX || {};
this.BX.Messenger = this.BX.Messenger || {};
this.BX.Messenger.v2 = this.BX.Messenger.v2 || {};
this.BX.Messenger.v2.Component = this.BX.Messenger.v2.Component || {};
(function (exports, ui_iconSet_api_vue, im_v2_const, im_v2_lib_utils, im_v2_lib_escManager, im_v2_component_elements_loader) {
	'use strict';

	const ICON_SIZE = 24;
	// Fallback reset for the keyup guard: the matching activation keyup normally clears it within a frame,
	// but if that keyup is lost (e.g. window blur between keydown and keyup) self-heal after this delay so a
	// later Enter/Space in the field is not swallowed.
	const IGNORE_KEYUP_RESET_DELAY = 500;

	// @vue/component
	const SearchInput = {
		name: 'SearchInput',
		components: {
			Spinner: im_v2_component_elements_loader.Spinner,
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			placeholder: {
				type: String,
				default: ''
			},
			searchMode: {
				type: Boolean,
				default: true
			},
			withIcon: {
				type: Boolean,
				default: true
			},
			withLoader: {
				type: Boolean,
				default: false
			},
			isLoading: {
				type: Boolean,
				default: false
			},
			delayForFocusOnStart: {
				type: Number || null,
				default: null
			},
			activateOnEnter: {
				type: Boolean,
				default: false
			}
		},
		emits: ['queryChange', 'inputFocus', 'keyPressed', 'close', 'closeByEsc'],
		data() {
			return {
				query: '',
				hasFocus: false,
				ignoreNextKeyUp: false
			};
		},
		computed: {
			SpinnerSize: () => im_v2_component_elements_loader.SpinnerSize,
			SpinnerColor: () => im_v2_component_elements_loader.SpinnerColor,
			Outline: () => ui_iconSet_api_vue.Outline,
			ICON_SIZE: () => ICON_SIZE,
			isEmptyQuery() {
				return this.query.length === 0;
			},
			// Collapsed search acts as a focusable button (Tab -> pill, Enter/Space/click opens).
			// Gated on !hasFocus too: searchMode syncs from the parent asynchronously, so hasFocus
			// makes the button inert the instant the input focuses, keeping the close icon clickable.
			collapsedButtonMode() {
				return this.activateOnEnter && !this.searchMode && !this.hasFocus;
			}
		},
		watch: {
			searchMode(newValue) {
				if (newValue === true) {
					this.focus();
				} else {
					this.query = '';
					this.blur();
				}
			}
		},
		created() {
			this.ignoreKeyUpResetTimer = null;
			this.getEmitter().subscribe(im_v2_const.EventType.key.onBeforeEscape, this.onBeforeEscape);
		},
		beforeUnmount() {
			clearTimeout(this.ignoreKeyUpResetTimer);
			this.getEmitter().unsubscribe(im_v2_const.EventType.key.onBeforeEscape, this.onBeforeEscape);
		},
		mounted() {
			if (this.delayForFocusOnStart === 0) {
				this.focus();
			} else if (this.delayForFocusOnStart > 0) {
				setTimeout(() => {
					this.focus();
				}, this.delayForFocusOnStart);
			}
		},
		methods: {
			onBeforeEscape() {
				if (!this.hasFocus) {
					return im_v2_lib_escManager.EscEventAction.ignored;
				}
				if (this.isEmptyQuery) {
					this.closeByEsc();
				} else {
					this.onClearInput();
				}
				return im_v2_lib_escManager.EscEventAction.handled;
			},
			onInputUpdate() {
				this.$emit('queryChange', this.query);
			},
			onFocus() {
				this.focus();
				this.$emit('inputFocus');
			},
			activate() {
				// The input is display:none while collapsed; leaving button mode reveals it, then we
				// focus it once the DOM updates. onFocus then sets hasFocus and emits inputFocus.
				this.hasFocus = true;
				this.$nextTick(() => {
					this.$refs.searchInput.focus();
				});
			},
			onPillKeydown(event) {
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();
					event.stopPropagation();
					// Swallow the matching keyup so it does not reach onKeyUp -> keyPressed,
					// which would open the highlighted chat right after activation.
					this.armIgnoreNextKeyUp();
					this.activate();
				}
			},
			armIgnoreNextKeyUp() {
				this.ignoreNextKeyUp = true;
				// Self-heal if the matching keyup never arrives (e.g. the window loses focus between keydown
				// and keyup), so a later, unrelated Enter/Space in the field is not swallowed.
				clearTimeout(this.ignoreKeyUpResetTimer);
				this.ignoreKeyUpResetTimer = setTimeout(() => {
					this.ignoreNextKeyUp = false;
				}, IGNORE_KEYUP_RESET_DELAY);
			},
			clearIgnoreNextKeyUp() {
				this.ignoreNextKeyUp = false;
				clearTimeout(this.ignoreKeyUpResetTimer);
			},
			onCloseClick() {
				this.query = '';
				this.hasFocus = false;
				this.$emit('queryChange', this.query);
				this.$emit('close');
			},
			onClearInput() {
				this.query = '';
				this.focus();
				this.$emit('queryChange', this.query);
			},
			onKeyUp(event) {
				if (this.ignoreNextKeyUp) {
					this.clearIgnoreNextKeyUp();
					if (event.key === 'Enter' || event.key === ' ') {
						return;
					}
				}
				if (im_v2_lib_utils.Utils.key.isCombination(event, 'Escape')) {
					return;
				}
				this.$emit('keyPressed', event);
			},
			closeByEsc() {
				this.query = '';
				this.hasFocus = false;
				// Move focus off the input immediately so it cannot re-autofocus after Esc.
				this.$refs.searchContainer.focus();
				this.$emit('queryChange', this.query);
				this.$emit('closeByEsc');
				if (!this.activateOnEnter) {
					return;
				}

				// Pill mode: the collapsed search is a button that carries the focus ring. The parent flips
				// searchMode on closeByEsc, so the pill only exists after the re-render - land focus on it then,
				// instead of leaving focus on the ringless tabindex=-1 wrapper (reads as "focus lost" until Tab).
				this.$nextTick(() => {
					this.$refs.searchPill?.focus();
				});
			},
			focus() {
				this.hasFocus = true;
				this.$refs.searchInput.focus();
			},
			blur() {
				this.hasFocus = false;
				this.$refs.searchInput.blur();
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			}
		},
		template: `
		<div
			class="bx-im-search-input__scope bx-im-search-input__container"
			ref="searchContainer"
			tabindex="-1"
			:class="{'--has-focus': hasFocus, '--button-mode': collapsedButtonMode}"
		>
			<div
				v-if="collapsedButtonMode"
				class="bx-im-search-input__pill --focus-visible"
				data-testid="im-search-input-pill"
				ref="searchPill"
				role="button"
				tabindex="0"
				:aria-label="placeholder"
				:aria-expanded="searchMode"
				@keydown="onPillKeydown"
				@click="activate"
			>
				<div class="bx-im-search-input__search-icon">
					<BIcon :name="Outline.SEARCH" :size="ICON_SIZE" />
				</div>
				<span class="bx-im-search-input__pill-text">{{ placeholder }}</span>
			</div>
			<div v-if="!isLoading && !collapsedButtonMode" class="bx-im-search-input__search-icon">
				<BIcon :name="Outline.SEARCH" :size="ICON_SIZE" />
			</div>
			<Spinner
				v-if="withLoader && isLoading && !collapsedButtonMode"
				:size="SpinnerSize.XXS"
				:color="SpinnerColor.grey"
				class="bx-im-search-input__loader"
			/>
			<input
				@focus="onFocus"
				@input="onInputUpdate"
				@keyup="onKeyUp"
				v-model="query"
				class="bx-im-search-input__element"
				:class="{'--with-icon': withIcon}"
				:placeholder="placeholder"
				:tabindex="collapsedButtonMode ? -1 : null"
				data-testid="im-search-input-field"
				ref="searchInput"
			/>
			<div v-if="hasFocus" class="bx-im-search-input__close-icon" @click="onCloseClick"></div>
		</div>
	`
	};

	exports.SearchInput = SearchInput;

})(this.BX.Messenger.v2.Component.Elements = this.BX.Messenger.v2.Component.Elements || {}, BX.UI.IconSet, BX.Messenger.v2.Const, BX.Messenger.v2.Lib, BX.Messenger.v2.Lib, BX.Messenger.v2.Component.Elements);
//# sourceMappingURL=search-input.bundle.js.map
