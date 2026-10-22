/**
 * @module stafftrack/check-in-v3/timeline/src/address-patch
 */
jn.define('stafftrack/check-in-v3/timeline/src/address-patch', (require, exports, module) => {
	const { Type } = require('type');

	/**
	 * Applies a `check_in_address_resolved` pull payload, which is keyed by check-in id, to a list of
	 * points. Both lists the timeline is built from go through it: the markers feed the event rows, the
	 * track feeds the START / END rows, whose check-ins are technical moving points and therefore never
	 * appear among the markers.
	 *
	 * @param {Array<{ id: number, address: string }>} points
	 * @param {Record<string, string>} addressByCheckInId
	 * @return {?Array<{ id: number, address: string }>} the patched list, or null when nothing matched
	 */
	const applyResolvedAddresses = (points, addressByCheckInId) => {
		if (!Array.isArray(points) || !Type.isPlainObject(addressByCheckInId))
		{
			return null;
		}

		let changed = false;
		const patched = points.map((point) => {
			const address = addressByCheckInId[point.id];
			if (Type.isStringFilled(address))
			{
				changed = true;

				return { ...point, address };
			}

			return point;
		});

		return changed ? patched : null;
	};

	module.exports = { applyResolvedAddresses };
});
