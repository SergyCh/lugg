/**
 * @module stafftrack/check-in-v3/geo-distance
 */
jn.define('stafftrack/check-in-v3/geo-distance', (require, exports, module) => {
	const EARTH_RADIUS_M = 6_371_000;

	const toRad = (deg) => (deg * Math.PI) / 180;

	/**
	 * A difference of longitudes brought into (-180, 180]. Taken as it comes, a pair straddling the
	 * antimeridian (179.99 and -179.99) differs by -359.98 degrees - twenty meters read as half a planet.
	 *
	 * @param {number} deltaDeg
	 * @returns {number} degrees
	 */
	const shorterLonDelta = (deltaDeg) => {
		const wrapped = deltaDeg % 360;

		if (wrapped > 180)
		{
			return wrapped - 360;
		}

		return wrapped <= -180 ? wrapped + 360 : wrapped;
	};

	/**
	 * The one metre of the domain, over bare numbers: the stage of trajectory simplification walks its
	 * whole buffer on every fix, so a pair of temporaries per call would be hundreds of throwaway objects
	 * a second. `Math.min(1, ...)` keeps `Math.asin` in its domain, so antipodal inputs cannot give NaN.
	 *
	 * @param {number} latA
	 * @param {number} lonA
	 * @param {number} latB
	 * @param {number} lonB
	 * @returns {number} great-circle distance in meters
	 */
	const haversineMeters = (latA, lonA, latB, lonB) => {
		const dLat = toRad(latB - latA);
		const dLng = toRad(lonB - lonA);
		const h = (Math.sin(dLat / 2) ** 2)
			+ (Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * (Math.sin(dLng / 2) ** 2));

		return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
	};

	/**
	 * Haversine distance in meters between two [lat, lng] points. The single source of the
	 * point-to-point metre for the stafftrackmobile check-in map modules.
	 *
	 * @param {[number, number]} a first point as [lat, lng]
	 * @param {[number, number]} b second point as [lat, lng]
	 * @returns {number} great-circle distance in meters
	 */
	function distanceMeters(a, b)
	{
		return haversineMeters(a[0], a[1], b[0], b[1]);
	}

	/**
	 * The same metre for the point objects the tracker carries ({ lat, lon, ... }) instead of the
	 * [lat, lng] tuples the map passes.
	 *
	 * @param {{ lat: number, lon: number }} a first point
	 * @param {{ lat: number, lon: number }} b second point
	 * @returns {number} great-circle distance in meters
	 */
	function pointDistanceMeters(a, b)
	{
		return haversineMeters(a.lat, a.lon, b.lat, b.lon);
	}

	/**
	 * Distance from `q` to the nearest point of the segment `a -> b` (0 when `a` and `b` coincide). The
	 * projection runs in a local equirectangular frame anchored at `a`, with both offsets taken the
	 * shorter way round so the frame survives the antimeridian; the metre itself comes from the haversine.
	 *
	 * @param {{ lat: number, lon: number }} a segment start
	 * @param {{ lat: number, lon: number }} b segment end
	 * @param {{ lat: number, lon: number }} q the point being measured
	 * @returns {number} distance to the nearest point of the segment in meters
	 */
	function crossTrackDistanceMeters(a, b, q)
	{
		const cosAnchorLat = Math.cos(toRad(a.lat));
		const segmentLonDelta = shorterLonDelta(b.lon - a.lon);
		const abx = toRad(segmentLonDelta) * cosAnchorLat;
		const aby = toRad(b.lat - a.lat);
		const abSquared = (abx * abx) + (aby * aby);
		const qx = toRad(shorterLonDelta(q.lon - a.lon)) * cosAnchorLat;
		const qy = toRad(q.lat - a.lat);
		const fraction = abSquared === 0
			? 0
			: Math.max(0, Math.min(1, ((qx * abx) + (qy * aby)) / abSquared));

		return haversineMeters(
			a.lat + (fraction * (b.lat - a.lat)),
			a.lon + (fraction * segmentLonDelta),
			q.lat,
			q.lon,
		);
	}

	/**
	 * Initial bearing of the great circle `a -> b`, clockwise from the north; coincident points give 0.
	 * The initial one and not an average: a rule comparing two adjacent chords has to take both the same
	 * way. The longitude delta needs no wrapping - it enters through its sine and cosine alone.
	 *
	 * The single source of the bearing for the check-in modules, as distanceMeters is of the metre: the
	 * trajectory simplifier asks it how far a vertex turns, and the map's heading candidates ask it which
	 * way the arrow beside the drawn line points. Two copies of the formula would be two chances to
	 * disagree about north, and half a degree of disagreement is a visibly crooked glyph.
	 *
	 * @param {{ lat: number, lon: number }} a start
	 * @param {{ lat: number, lon: number }} b end
	 * @returns {number} degrees in [0, 360)
	 */
	function initialBearingDegrees(a, b)
	{
		const lonDelta = toRad(b.lon - a.lon);
		const latA = toRad(a.lat);
		const latB = toRad(b.lat);
		const y = Math.sin(lonDelta) * Math.cos(latB);
		const x = (Math.cos(latA) * Math.sin(latB)) - (Math.sin(latA) * Math.cos(latB) * Math.cos(lonDelta));

		return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
	}

	module.exports = {
		distanceMeters,
		pointDistanceMeters,
		crossTrackDistanceMeters,
		initialBearingDegrees,
	};
});
