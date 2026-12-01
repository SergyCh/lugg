/* eslint-disable */
this.BX = this.BX || {};
this.BX.Note = this.BX.Note || {};
(function (exports, main_core, main_popup, note_ui_themeContext, ui_iconSet_api_vue, ui_vue3) {
	'use strict';

	const POPUP_CLASS = 'note-action-menu';
	class ActionMenuService {
		#menu = null;
		#openKey = '';
		#onClose = null;
		#bindElement = null;
		#popupClass;
		#additionalClassName;
		constructor(options = {}) {
			this.#popupClass = main_core.Type.isStringFilled(options?.popupClass) ? options.popupClass : POPUP_CLASS;
			this.#additionalClassName = main_core.Type.isStringFilled(options?.additionalClassName) ? options.additionalClassName : '';
		}
		destroy() {
			this.#openKey = '';
			this.#releaseBindElement();
			if (this.#menu) {
				this.#menu.destroy();
				this.#menu = null;
			}
			this.#notifyClose();
		}
		isOpen() {
			return this.#menu !== null;
		}
		open(items, bindElement, options = {}) {
			if (!Array.isArray(items) || items.length === 0 || !bindElement) {
				return;
			}
			const key = main_core.Type.isStringFilled(options?.key) ? String(options.key) : '';
			if (key !== '' && this.#openKey === key) {
				this.destroy();
				return;
			}
			this.destroy();
			this.#openKey = key;
			this.#onClose = main_core.Type.isFunction(options?.onClose) ? options.onClose : null;

			// The element the menu hangs on is a menu button: it says so, and it says whether the menu is
			// open right now.
			this.#bindElement = bindElement;
			main_core.Dom.attr(bindElement, {
				'aria-haspopup': 'menu',
				'aria-expanded': 'true'
			});
			const popupClass = main_core.Type.isStringFilled(options?.popupClass) ? options.popupClass : this.#popupClass;
			const additionalClassName = main_core.Type.isStringFilled(options?.additionalClassName) ? options.additionalClassName : this.#additionalClassName;
			const menuId = `${popupClass}-${main_core.Text.getRandom()}`;
			const menuItems = items.map((item, index) => this.#isSeparator(item) ? {
				delimiter: true
			} : this.#prepareItem(item, popupClass, `${menuId}-${index}`));
			const targetContainer = options?.targetContainer ?? document.body;
			const className = additionalClassName === '' ? popupClass : `${popupClass} ${additionalClassName}`;
			this.#menu = main_popup.MenuManager.create(menuId, bindElement, menuItems, {
				autoHide: true,
				closeByEsc: true,
				cacheable: false,
				offsetTop: main_core.Type.isNumber(options?.offsetTop) ? options.offsetTop : 9,
				className,
				targetContainer,
				designSystemContext: note_ui_themeContext.NoteThemeContext.getDesignSystemContext(),
				events: {
					onPopupClose: () => {
						this.#openKey = '';
						this.#menu = null;
						this.#releaseBindElement();
						this.#notifyClose();
					}
				}
			});
			this.#menu?.show();
			this.#applyToggleAttributes(items, menuId);
		}
		#releaseBindElement() {
			if (this.#bindElement) {
				main_core.Dom.attr(this.#bindElement, 'aria-expanded', 'false');
				this.#bindElement = null;
			}
		}

		// Every way out of the menu reports once: `onPopupClose` covers Esc and a click outside, while
		// `destroy()` covers an item taken and the opener pressed again - popup destruction is silent.
		#notifyClose() {
			const onClose = this.#onClose;
			this.#onClose = null;
			onClose?.();
		}

		// A section break, not an item: main.popup renders it as an aria-hidden, non-focusable
		// <span class="popup-window-delimiter"> and skips every item attribute for it.
		#isSeparator(item) {
			return item?.separator === true;
		}

		// main.popup stamps role="menuitem" on every item after our own attrs are applied, so a
		// toggle item gets its checkbox semantics here, once the layout exists.
		// Separators keep their slot in the index so the ids stay aligned with the source list.
		#applyToggleAttributes(items, menuId) {
			items.forEach((item, index) => {
				if (!main_core.Type.isBoolean(item?.isSelected)) {
					return;
				}
				const container = this.#menu?.getMenuItem(`${menuId}-${index}`)?.getLayout()?.item;
				if (!container) {
					return;
				}
				container.setAttribute('role', 'menuitemcheckbox');
				container.setAttribute('aria-checked', item.isSelected ? 'true' : 'false');
			});
		}
		#prepareItem(item, popupClass, id) {
			const text = String(item?.text ?? '');
			const iconModifier = String(item?.iconModifier ?? '');
			const iconColor = main_core.Type.isStringFilled(item?.iconColor) ? String(item.iconColor) : '';
			const iconElement = item?.iconElement instanceof HTMLElement ? item.iconElement : null;
			const danger = Boolean(item?.danger);
			const onClick = main_core.Type.isFunction(item?.onClick) ? item.onClick : () => {};
			const testId = main_core.Type.isStringFilled(item?.testId) ? String(item.testId) : '';
			const title = main_core.Type.isStringFilled(item?.title) ? String(item.title) : '';
			// The very presence of the flag turns the item into a toggle; its value is the state.
			const isSelected = main_core.Type.isBoolean(item?.isSelected) ? item.isSelected : null;
			const baseClass = `${popupClass}-item`;
			const className = danger ? `${baseClass} ${baseClass}--danger` : baseClass;
			return {
				id,
				title,
				html: this.#renderItem(text, iconModifier, iconColor, iconElement, popupClass, testId, isSelected),
				className,
				onclick: () => {
					this.destroy();
					onClick();
				}
			};
		}
		#renderItem(text, iconModifier, iconColor, iconElement, popupClass, testId, isSelected) {
			const safeText = String(text || '');
			const iconNode = isSelected === null ? iconElement ?? this.#renderIconSetIcon(iconModifier, iconColor, popupClass) : this.#renderCheck(isSelected, popupClass);
			// Identity for tests: an item is otherwise reachable only by its icon modifier
			// or its localised label, both of which drift.
			const row = main_core.Tag.render`
			<span class="${popupClass}-row">
				<span class="${popupClass}-text">${safeText}</span>
				${iconNode}
			</span>
		`;
			if (testId !== '') {
				row.dataset.testid = testId;
			}
			return row;
		}

		// An unchecked toggle keeps the slot: the label must not shift when the state flips.
		#renderCheck(isSelected, popupClass) {
			const checkClass = `${popupClass}-check`;
			if (!isSelected) {
				return main_core.Tag.render`<span class="${checkClass}" aria-hidden="true"></span>`;
			}
			return main_core.Tag.render`
			<span class="${checkClass}" aria-hidden="true">
				<span class="ui-icon-set --check-l"></span>
			</span>
		`;
		}
		#renderIconSetIcon(iconModifier, iconColor, popupClass) {
			const iconClass = iconModifier ? `ui-icon-set --${iconModifier} ${popupClass}-icon` : '';
			const iconStyle = iconColor ? `--ui-icon-set__icon-color: ${iconColor};` : '';
			return main_core.Tag.render`<span class="${iconClass}" style="${iconStyle}"></span>`;
		}
	}

	const ActionMenuButton = {
		name: 'NoteActionMenuButton',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			items: {
				type: Array,
				default: null
			},
			getItems: {
				type: Function,
				default: null
			},
			menuKey: {
				type: [String, Number],
				default: ''
			},
			popupClass: {
				type: String,
				default: 'note-action-menu'
			},
			size: {
				type: Number,
				default: 24
			},
			iconName: {
				type: String,
				default: ''
			},
			ariaLabel: {
				type: String,
				default: ''
			}
		},
		emits: ['open', 'close'],
		data() {
			return {
				expanded: false
			};
		},
		computed: {
			triggerIcon() {
				return main_core.Type.isStringFilled(this.iconName) ? this.iconName : ui_iconSet_api_vue.Outline.MORE_L;
			},
			triggerLabel() {
				if (main_core.Type.isStringFilled(this.ariaLabel)) {
					return this.ariaLabel;
				}
				return main_core.Loc.getMessage('NOTE_ACTION_MENU_TRIGGER_LABEL') || '';
			}
		},
		created() {
			this.service = ui_vue3.markRaw(new ActionMenuService({
				popupClass: this.popupClass
			}));
		},
		beforeUnmount() {
			this.service?.destroy?.();
			this.service = null;
		},
		methods: {
			onClick(event) {
				event?.stopPropagation?.();
				const target = event?.currentTarget;
				if (!(target instanceof HTMLElement)) {
					return;
				}
				const items = main_core.Type.isFunction(this.getItems) ? this.getItems() : this.items;
				if (!Array.isArray(items) || items.length === 0) {
					return;
				}
				this.service?.open(items, target, {
					key: String(this.menuKey || ''),
					popupClass: this.popupClass,
					onClose: () => {
						this.expanded = false;
					}
				});

				// The same press can just as well have closed an open menu, so the flag is taken
				// from the menu that is there now, not from the intent of the click.
				this.expanded = this.service?.isOpen() === true;
				this.$emit('open');
			}
		},
		// language=Vue
		template: `
		<button
			type="button"
			class="note-action-menu-trigger"
			:aria-label="triggerLabel"
			aria-haspopup="menu"
			:aria-expanded="expanded ? 'true' : 'false'"
			@click="onClick"
		>
			<BIcon :name="triggerIcon" :size="size" />
		</button>
	`
	};

	exports.ActionMenuButton = ActionMenuButton;
	exports.ActionMenuService = ActionMenuService;

})(this.BX.Note.Ui = this.BX.Note.Ui || {}, BX, BX.Main, BX.Note.Ui, BX.UI.IconSet, BX.Vue3);
//# sourceMappingURL=action-menu.bundle.js.map
