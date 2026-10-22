/**
 * @module stafftrack/check-in-v3/timeline/src/address-text
 */
jn.define('stafftrack/check-in-v3/timeline/src/address-text', (require, exports, module) => {
	const { Type } = require('type');
	const { RoutePointKind } = require('stafftrack/check-in-v3/significant-events');

	// Semantic outcomes of a timeline row's address line. The UI maps each to concrete content
	// (real address, a static endpoint label or a loading skeleton); this stays pure so it is
	// testable without Loc or the layout engine.
	const AddressTextKind = Object.freeze({
		ADDRESS: 'address',
		ENDPOINT: 'endpoint',
		LOADING: 'loading',
	});

	const isEndpointKind = (kind) => kind === RoutePointKind.START || kind === RoutePointKind.END;

	/**
	 * Resolves how a row's address line should read. The static endpoint label is the last resort: a
	 * synthetic START / END gets it only when nothing is going to deliver an address for that row, so a
	 * skeleton would spin forever. Everything else keeps the skeleton until the address arrives by pull -
	 * a middle event, a real check-in merged into START / END (isSynthetic false) and a synthetic endpoint
	 * whose own technical check-in is still being resolved (awaitingAddress). That wait is bounded
	 * upstream: buildRoutePoints clears awaitingAddress once the caller stops waiting for the address, so
	 * the endpoint lands back on the static label. An address is never borrowed from a neighbouring row -
	 * every address a row shows is its own.
	 *
	 * @param {{
	 *   kind?: string,
	 *   address?: string,
	 *   isSynthetic?: boolean,
	 *   awaitingAddress?: boolean,
	 * }} point timeline row descriptor
	 * @returns {{ type: string, text?: string, endpoint?: string }}
	 */
	const resolveAddressText = (point) => {
		const address = point?.address;
		if (Type.isStringFilled(address))
		{
			return { type: AddressTextKind.ADDRESS, text: address };
		}

		if (isEndpointKind(point?.kind) && point?.isSynthetic === true && point?.awaitingAddress !== true)
		{
			return { type: AddressTextKind.ENDPOINT, endpoint: point.kind };
		}

		return { type: AddressTextKind.LOADING };
	};

	module.exports = { resolveAddressText, AddressTextKind };
});
