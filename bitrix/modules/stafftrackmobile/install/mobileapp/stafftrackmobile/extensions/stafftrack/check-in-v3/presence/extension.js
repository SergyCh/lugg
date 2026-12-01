/**
 * @module stafftrack/check-in-v3/presence
 */
jn.define('stafftrack/check-in-v3/presence', (require, exports, module) => {
	const { PresenceStore } = require('stafftrack/check-in-v3/presence/src/presence-store');
	const { CollapsedCard } = require('stafftrack/check-in-v3/presence/src/collapsed-card');
	const { PresenceWidget } = require('stafftrack/check-in-v3/presence/src/presence-widget');
	const { PresenceAha } = require('stafftrack/check-in-v3/presence/src/presence-aha');
	const { openPresenceSheet } = require('stafftrack/check-in-v3/presence/src/presence-sheet');

	// The facade of the widget "who is working now": everything the screen of the shifts is allowed to
	// reach for. The screen itself needs the two first names and nothing else - the store it owns and the
	// widget it draws; the popup of the onboarding is hung on the card by the card itself, and stands here
	// for whoever has to reason about it from outside.
	module.exports = {
		PresenceStore,
		PresenceWidget,
		CollapsedCard,
		PresenceAha,
		openPresenceSheet,
	};
});
