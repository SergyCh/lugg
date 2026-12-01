/**
 * @module stafftrack/check-in-v3/timeline/src/row-type
 */
jn.define('stafftrack/check-in-v3/timeline/src/row-type', (require, exports, module) => {
	const { resolveAddressText } = require('stafftrack/check-in-v3/timeline/src/address-text');

	// A row carrying no gap label. Told apart from the states a label can be in, so that a label
	// appearing or disappearing moves the type.
	const NO_GAP = 'no-gap';

	/**
	 * Which lines about the stay the card carries: the chip with the span, and the caption with what the
	 * day has records for. Kept in the type because the native list measures a row once per type, and a
	 * card that gains a line after a reload is a card grown past the height it was measured at - which is
	 * a card cut off at the bottom. Only presence is in here: each of the two lines stays one line
	 * whatever number it ends up printing, so a number that merely counts higher moves nothing.
	 *
	 * @param {{ durationLabel: ?string, observedDurationLabel: ?string, isDurationUnobserved: boolean }} row
	 * @returns {string}
	 */
	const durationShape = (row) => {
		if (!row?.durationLabel)
		{
			return 'no-duration';
		}

		if (row.observedDurationLabel)
		{
			return 'observed-part';
		}

		return row.isDurationUnobserved === true ? 'unobserved' : 'duration';
	};

	/**
	 * Row type for the native list: one per row, one per the state that row's address and its stop chip
	 * are in, and one per the state of each gap label the row carries - the one standing above it, and
	 * the tail of the ribbon standing below the last row.
	 *
	 * The list measures a row once, under its type. A label takes vertical space of its own, so a row
	 * that gained or lost one has to be measured again - and a row whose label merely says another
	 * duration must not be, or the growing tail of a live day would rebuild its row every minute. The
	 * state of the label is therefore in the type and its text is not.
	 *
	 * The tail counts on exactly those terms: it hangs below the marker, in room the row reserves under
	 * itself, so a tail appearing changes the height of the row as much as a label appearing above it.
	 *
	 * @param {{ id: (string|number), gapState?: ?string, gapAfterState?: ?string }} row timeline row descriptor
	 * @returns {string}
	 */
	const buildRowType = (row) => {
		const gapState = row?.gapState ?? NO_GAP;
		const gapAfterState = row?.gapAfterState ?? NO_GAP;

		return `checkin-row-${row?.id}-${resolveAddressText(row).type}-${durationShape(row)}-${gapState}-${gapAfterState}`;
	};

	module.exports = { buildRowType };
});
