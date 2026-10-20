/**
 * @module stafftrack/check-in-v3/geo-distance
 */
jn.define('stafftrack/check-in-v3/geo-distance', (require, exports, module) => {
	const EARTH_RADIUS_M = 6_371_000;

	const toRad = (deg) => (deg * Math.PI) / 180;

	/**
	 * Haversine distance in meters between two [lat, lng] points. The single source of the
	 * point-to-point metre for the stafftrackmobile check-in map modules. `Math.min(1, ...)` clamps
	 * the argument of `Math.asin` into its domain so a floating-point overshoot near antipodal inputs
	 * cannot produce NaN.
	 *
	 * @param {[number, number]} a first point as [lat, lng]
	 * @param {[number, number]} b second point as [lat, lng]
	 * @returns {number} great-circle distance in meters
	 */
	function distanceMeters(a, b)
	{
		const dLat = toRad(b[0] - a[0]);
		const dLng = toRad(b[1] - a[1]);
		const lat1 = toRad(a[0]);
		const lat2 = toRad(b[0]);
		const h = (Math.sin(dLat / 2) ** 2)
			+ (Math.cos(lat1) * Math.cos(lat2) * (Math.sin(dLng / 2) ** 2));

		return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
	}

	module.exports = {
		distanceMeters,
	};
});
