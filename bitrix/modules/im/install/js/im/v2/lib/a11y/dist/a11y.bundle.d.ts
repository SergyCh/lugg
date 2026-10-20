/* eslint-disable */
declare namespace BX.Messenger.v2.Lib {
	/**
	 * Creates a FocusZone preconfigured for a vertical list (roving tabindex):
	 * Up/Down arrows plus Home/End, focus stops at the list bounds (no wrapping).
	 *
	 * Callers from a different ARIA context (e.g. a menu) may override any option.
	 * Lifecycle is the caller's responsibility via `zone.activate()` / `zone.deactivate()`.
	 */
	function createListFocusZone(container: HTMLElement, options?: Partial<BX.UI.Accessibility.FocusZoneOptions>): BX.UI.Accessibility.FocusZone;

	/**
	 * True while a popup/menu is shown. Such surfaces own focus (usually via a focus trap and restore
	 * it themselves on close), so list components must not pull focus away. Gate programmatic focus
	 * moves with this - it mirrors the popup ownership check EscManager already relies on.
	 */
	function isFocusOwnedByPopup(): boolean;
}
