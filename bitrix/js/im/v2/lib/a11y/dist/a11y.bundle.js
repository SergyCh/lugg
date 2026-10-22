/* eslint-disable */
this.BX = this.BX || {};
this.BX.Messenger = this.BX.Messenger || {};
this.BX.Messenger.v2 = this.BX.Messenger.v2 || {};
(function (exports, main_popup, ui_a11y) {
	'use strict';

	const VERTICAL_LIST_BIND_KEYS = ui_a11y.FocusKeys.ArrowVertical | ui_a11y.FocusKeys.HomeAndEnd;
	function createListFocusZone(container, options = {}) {
		return new ui_a11y.FocusZone(container, {
			bindKeys: VERTICAL_LIST_BIND_KEYS,
			focusOutBehavior: 'stop',
			...options
		});
	}
	function isFocusOwnedByPopup() {
		return main_popup.PopupWindowManager.isAnyPopupShown();
	}

	exports.createListFocusZone = createListFocusZone;
	exports.isFocusOwnedByPopup = isFocusOwnedByPopup;

})(this.BX.Messenger.v2.Lib = this.BX.Messenger.v2.Lib || {}, BX.Main, BX.UI.Accessibility);
//# sourceMappingURL=a11y.bundle.js.map
