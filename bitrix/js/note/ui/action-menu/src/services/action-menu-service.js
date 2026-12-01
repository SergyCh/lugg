import { Dom, Tag, Text, Type } from 'main.core';
import { MenuManager } from 'main.popup';
import { NoteThemeContext } from 'note.ui.theme-context';

const POPUP_CLASS = 'note-action-menu';

export class ActionMenuService
{
	#menu: Object | null = null;
	#openKey: string = '';
	#onClose: Function | null = null;
	#bindElement: HTMLElement | null = null;
	#popupClass: string;
	#additionalClassName: string;

	constructor(options: Object = {})
	{
		this.#popupClass = Type.isStringFilled(options?.popupClass) ? options.popupClass : POPUP_CLASS;
		this.#additionalClassName = Type.isStringFilled(options?.additionalClassName)
			? options.additionalClassName
			: ''
		;
	}

	destroy(): void
	{
		this.#openKey = '';
		this.#releaseBindElement();

		if (this.#menu)
		{
			this.#menu.destroy();
			this.#menu = null;
		}

		this.#notifyClose();
	}

	isOpen(): boolean
	{
		return this.#menu !== null;
	}

	open(items: Array<Object>, bindElement: HTMLElement, options: Object = {}): void
	{
		if (!Array.isArray(items) || items.length === 0 || !bindElement)
		{
			return;
		}

		const key = Type.isStringFilled(options?.key) ? String(options.key) : '';

		if (key !== '' && this.#openKey === key)
		{
			this.destroy();

			return;
		}

		this.destroy();
		this.#openKey = key;
		this.#onClose = Type.isFunction(options?.onClose) ? options.onClose : null;

		// The element the menu hangs on is a menu button: it says so, and it says whether the menu is
		// open right now.
		this.#bindElement = bindElement;
		Dom.attr(bindElement, { 'aria-haspopup': 'menu', 'aria-expanded': 'true' });

		const popupClass = Type.isStringFilled(options?.popupClass) ? options.popupClass : this.#popupClass;
		const additionalClassName = Type.isStringFilled(options?.additionalClassName)
			? options.additionalClassName
			: this.#additionalClassName
		;
		const menuId = `${popupClass}-${Text.getRandom()}`;
		const menuItems = items.map((item, index) => (
			this.#isSeparator(item)
				? { delimiter: true }
				: this.#prepareItem(item, popupClass, `${menuId}-${index}`)
		));
		const targetContainer = options?.targetContainer ?? document.body;
		const className = additionalClassName === '' ? popupClass : `${popupClass} ${additionalClassName}`;

		this.#menu = MenuManager.create(
			menuId,
			bindElement,
			menuItems,
			{
				autoHide: true,
				closeByEsc: true,
				cacheable: false,
				offsetTop: Type.isNumber(options?.offsetTop) ? options.offsetTop : 9,
				className,
				targetContainer,
				designSystemContext: NoteThemeContext.getDesignSystemContext(),
				events: {
					onPopupClose: () => {
						this.#openKey = '';
						this.#menu = null;
						this.#releaseBindElement();
						this.#notifyClose();
					},
				},
			},
		);

		this.#menu?.show();
		this.#applyToggleAttributes(items, menuId);
	}

	#releaseBindElement(): void
	{
		if (this.#bindElement)
		{
			Dom.attr(this.#bindElement, 'aria-expanded', 'false');
			this.#bindElement = null;
		}
	}

	// Every way out of the menu reports once: `onPopupClose` covers Esc and a click outside, while
	// `destroy()` covers an item taken and the opener pressed again - popup destruction is silent.
	#notifyClose(): void
	{
		const onClose = this.#onClose;
		this.#onClose = null;
		onClose?.();
	}

	// A section break, not an item: main.popup renders it as an aria-hidden, non-focusable
	// <span class="popup-window-delimiter"> and skips every item attribute for it.
	#isSeparator(item: Object): boolean
	{
		return item?.separator === true;
	}

	// main.popup stamps role="menuitem" on every item after our own attrs are applied, so a
	// toggle item gets its checkbox semantics here, once the layout exists.
	// Separators keep their slot in the index so the ids stay aligned with the source list.
	#applyToggleAttributes(items: Array<Object>, menuId: string): void
	{
		items.forEach((item, index) => {
			if (!Type.isBoolean(item?.isSelected))
			{
				return;
			}

			const container = this.#menu?.getMenuItem(`${menuId}-${index}`)?.getLayout()?.item;
			if (!container)
			{
				return;
			}

			container.setAttribute('role', 'menuitemcheckbox');
			container.setAttribute('aria-checked', item.isSelected ? 'true' : 'false');
		});
	}

	#prepareItem(item: Object, popupClass: string, id: string): Object
	{
		const text = String(item?.text ?? '');
		const iconModifier = String(item?.iconModifier ?? '');
		const iconColor = Type.isStringFilled(item?.iconColor) ? String(item.iconColor) : '';
		const iconElement = item?.iconElement instanceof HTMLElement ? item.iconElement : null;
		const danger = Boolean(item?.danger);
		const onClick = Type.isFunction(item?.onClick) ? item.onClick : () => {};
		const testId = Type.isStringFilled(item?.testId) ? String(item.testId) : '';
		const title = Type.isStringFilled(item?.title) ? String(item.title) : '';
		// The very presence of the flag turns the item into a toggle; its value is the state.
		const isSelected = Type.isBoolean(item?.isSelected) ? item.isSelected : null;

		const baseClass = `${popupClass}-item`;
		const className = danger
			? `${baseClass} ${baseClass}--danger`
			: baseClass
		;

		return {
			id,
			title,
			html: this.#renderItem(text, iconModifier, iconColor, iconElement, popupClass, testId, isSelected),
			className,
			onclick: () => {
				this.destroy();
				onClick();
			},
		};
	}

	#renderItem(
		text: string,
		iconModifier: string,
		iconColor: string,
		iconElement: HTMLElement | null,
		popupClass: string,
		testId: string,
		isSelected: boolean | null,
	): HTMLElement
	{
		const safeText = String(text || '');
		const iconNode = isSelected === null
			? (iconElement ?? this.#renderIconSetIcon(iconModifier, iconColor, popupClass))
			: this.#renderCheck(isSelected, popupClass)
		;
		// Identity for tests: an item is otherwise reachable only by its icon modifier
		// or its localised label, both of which drift.
		const row = Tag.render`
			<span class="${popupClass}-row">
				<span class="${popupClass}-text">${safeText}</span>
				${iconNode}
			</span>
		`;

		if (testId !== '')
		{
			row.dataset.testid = testId;
		}

		return row;
	}

	// An unchecked toggle keeps the slot: the label must not shift when the state flips.
	#renderCheck(isSelected: boolean, popupClass: string): HTMLElement
	{
		const checkClass = `${popupClass}-check`;

		if (!isSelected)
		{
			return Tag.render`<span class="${checkClass}" aria-hidden="true"></span>`;
		}

		return Tag.render`
			<span class="${checkClass}" aria-hidden="true">
				<span class="ui-icon-set --check-l"></span>
			</span>
		`;
	}

	#renderIconSetIcon(iconModifier: string, iconColor: string, popupClass: string): HTMLElement
	{
		const iconClass = iconModifier ? `ui-icon-set --${iconModifier} ${popupClass}-icon` : '';
		const iconStyle = iconColor ? `--ui-icon-set__icon-color: ${iconColor};` : '';

		return Tag.render`<span class="${iconClass}" style="${iconStyle}"></span>`;
	}
}
