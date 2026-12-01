/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, ui_qrauthorization) {
	'use strict';

	const MODULE_ID = 'stafftrack';
	class UserStatisticsLink {
		static CHECK_IN_INTENT = 'check-in';
		static CHECK_IN_SETTINGS_INTENT = 'check-in-settings';
		constructor(props = {}) {
			this.qrAuth = new ui_qrauthorization.QrAuthorization({
				title: this.getTitle(props.intent),
				content: this.getContent(props.intent),
				intent: props.intent || UserStatisticsLink.CHECK_IN_INTENT,
				payload: this.getPayload(props.dialogId),
				showFishingWarning: true,
				showBottom: false
			});
		}
		show() {
			this.qrAuth.show();
		}

		/**
		 * The transport carries the payload for the module named inside it and does not read it, so the
		 * module name belongs here: the caller passes the chat alone.
		 */
		getPayload(dialogId) {
			if (!dialogId) {
				return null;
			}
			return {
				module: MODULE_ID,
				data: {
					dialogId
				}
			};
		}
		getTitle(intent) {
			if (intent === UserStatisticsLink.CHECK_IN_SETTINGS_INTENT) {
				return main_core.Loc.getMessage('STAFFTRACK_CHECK_IN_SETTINGS_QRCODE_TITLE');
			}
			return main_core.Loc.getMessage('STAFFTRACK_USER_STATISTICS_LINK_QRCODE_TITLE');
		}
		getContent(intent) {
			if (intent === UserStatisticsLink.CHECK_IN_SETTINGS_INTENT) {
				return main_core.Loc.getMessage('STAFFTRACK_CHECK_IN_SETTINGS_QRCODE_BODY');
			}
			return main_core.Loc.getMessage('STAFFTRACK_USER_STATISTICS_LINK_QRCODE_BODY');
		}
	}

	exports.UserStatisticsLink = UserStatisticsLink;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.UI);
//# sourceMappingURL=user-statistics-link.bundle.js.map
