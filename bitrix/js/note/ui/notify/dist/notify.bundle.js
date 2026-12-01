/* eslint-disable */
this.BX = this.BX || {};
this.BX.Note = this.BX.Note || {};
(function (exports, main_core, ui_a11y) {
	'use strict';

	// The balloon of the platform carries no role and no live region, so what it says reaches the eye
	// and nothing else. Every message of the module goes through here: the balloon is drawn exactly as
	// before, and the same text is handed to the announcer.
	function notify(params) {
		show(params, 'polite');
	}

	// A failure interrupts: the reader is waiting for the result of what they just did.
	function notifyError(params) {
		show(params, 'assertive');
	}
	function show(params, politeness) {
		BX.UI?.Notification?.Center?.notify(params);
		const announcement = toAnnouncement(params?.content);
		if (announcement !== '') {
			ui_a11y.LiveAnnouncer.announce(announcement, politeness);
		}
	}

	// Messages are written as markup often enough - a title in bold, a link to the article. The reader
	// needs the text of it, not the tags. An escaped message is markup too, only spelled with entities,
	// and "&lt;" read out loud is no better than a tag. Parsing is inert: no request leaves the page,
	// nothing runs.
	function toAnnouncement(content) {
		if (content instanceof HTMLElement) {
			return content.textContent.trim();
		}
		if (!main_core.Type.isString(content)) {
			return '';
		}
		if (!content.includes('<') && !content.includes('&')) {
			return content.trim();
		}
		return new DOMParser().parseFromString(content, 'text/html').body.textContent.trim();
	}

	exports.notify = notify;
	exports.notifyError = notifyError;
	exports.toAnnouncement = toAnnouncement;

})(this.BX.Note.Ui = this.BX.Note.Ui || {}, BX, BX.UI.Accessibility);
//# sourceMappingURL=notify.bundle.js.map
