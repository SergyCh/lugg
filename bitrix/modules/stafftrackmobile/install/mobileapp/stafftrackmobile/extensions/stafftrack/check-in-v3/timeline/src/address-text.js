/**
 * @module stafftrack/check-in-v3/timeline/src/address-text
 */
jn.define('stafftrack/check-in-v3/timeline/src/address-text', (require, exports, module) => {
	const { Type } = require('type');

	// Semantic outcomes of a timeline row's address line. The UI maps each to concrete content (a real
	// address, one of the two readings of a row without one, or a loading skeleton); this stays pure so it
	// is testable without Loc or the layout engine.
	//
	// The two readings of an empty line are not one state: a row whose address is late may still be named,
	// and a row nothing is keyed by never will. Printed alike, they leave the user waiting for something
	// that is not coming - or turning away from something that is.
	const AddressTextKind = Object.freeze({
		ADDRESS: 'address',
		NOT_LOADED: 'notLoaded',
		NO_ADDRESS: 'noAddress',
		LOADING: 'loading',
	});

	// Whether an address can still reach this row at all. Every address of the timeline is delivered by the
	// pull, and that pull is keyed by the check-in a row stands on: a row standing on none - the live row,
	// or an end built from a track point that carries no id - will never be named by it, however long it is
	// left waiting.
	const canStillBeNamed = (point) => Number.isFinite(point?.checkInId) && point.checkInId > 0;

	/**
	 * Resolves how a row's address line should read. The skeleton belongs to a row something is still on
	 * its way to, and to no other: every row of the timeline is asked about once and answered for under a
	 * bounded wait (buildTimelineRows - the address pull for the rows standing on a check-in, its own
	 * resolver for the live one, which stands on none), so `awaitingAddress` is the whole question of
	 * whether to hold it. Read off any narrower rule - only the ends of the route, only a synthetic one -
	 * a row the geocoder could not name keeps a skeleton nothing is ever going to replace: an answer
	 * naming no place sends no push at all, so nothing arrives to take it off. An address is never
	 * borrowed from a neighbouring row - every address a row shows is its own.
	 *
	 * Once the wait is over the row still has two things it can be saying, and they are told apart by the
	 * check-in the row stands on: with one, an address is late and may yet arrive; with none, there is
	 * nothing that could ever deliver it.
	 *
	 * @param {{
	 *   address?: string,
	 *   checkInId?: ?number,
	 *   awaitingAddress?: boolean,
	 * }} point timeline row descriptor
	 * @returns {{ type: string, text?: string }}
	 */
	const resolveAddressText = (point) => {
		const address = point?.address;
		if (Type.isStringFilled(address))
		{
			return { type: AddressTextKind.ADDRESS, text: address };
		}

		if (point?.awaitingAddress === true)
		{
			return { type: AddressTextKind.LOADING };
		}

		return { type: canStillBeNamed(point) ? AddressTextKind.NOT_LOADED : AddressTextKind.NO_ADDRESS };
	};

	module.exports = { resolveAddressText, AddressTextKind };
});
