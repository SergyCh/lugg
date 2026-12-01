/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/route-destination
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/route-destination', (require, exports, module) => {
	const { Type } = require('type');

	const DECIMAL_NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

	/**
	 * @param {?{ value?: string, latitude?: number|string, longitude?: number|string }} address
	 * @return {?{ address: ?string, coords: ?{ lat: number, lng: number } }}
	 */
	function getRouteDestination(address)
	{
		const text = Type.isStringFilled(address?.value) ? address.value : null;
		const coords = getCoords(address);

		if (!text && !coords)
		{
			return null;
		}

		return { address: text, coords };
	}

	function getCoords(address)
	{
		const lat = toCoordinate(address?.latitude);
		const lng = toCoordinate(address?.longitude);

		if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0))
		{
			return null;
		}

		return { lat, lng };
	}

	function toCoordinate(value)
	{
		if (typeof value === 'number')
		{
			return value;
		}

		if (typeof value === 'string' && DECIMAL_NUMBER_PATTERN.test(value.trim()))
		{
			return Number(value.trim());
		}

		return Number.NaN;
	}

	module.exports = { getRouteDestination };
});
