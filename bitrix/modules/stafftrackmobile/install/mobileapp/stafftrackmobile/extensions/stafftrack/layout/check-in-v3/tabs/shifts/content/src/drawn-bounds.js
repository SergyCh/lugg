/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/drawn-bounds
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/drawn-bounds', (require, exports, module) => {
	const toLatLng = (point) => (
		Array.isArray(point)
			? [point[0], point[1]]
			: [point?.lat, point?.lng ?? point?.lon]
	);

	/**
	 * Collects the coordinates that are actually on the map, so the frame fits the drawn scene and
	 * nothing else. On the team map the line is clipped to the freshness window, so a frame built from
	 * the raw track would zoom out onto geometry that is not drawn. Markers count on their own: an
	 * employee whose every point is stale keeps no line at all, only the last-position avatar.
	 *
	 * A layer's vertices come either as [lat, lng] pairs (polyline) or as { lat, lng } objects (headings);
	 * both are read, so a layer kind added later takes part in the frame instead of silently dropping
	 * out of it. Anything that does not resolve to a finite pair is skipped.
	 *
	 * @param {Array<{ config?: { points?: Array } }>} layers layer descriptors added to the map
	 * @param {Array<{ config?: { coords?: [number, number] } }>} markers marker descriptors added to the map
	 * @returns {Array<[number, number]>} finite [lat, lng] pairs in the order they were drawn
	 */
	const collectDrawnBounds = (layers, markers) => {
		const bounds = [];
		const pushPoint = (point) => {
			const coords = toLatLng(point);
			if (Number.isFinite(coords[0]) && Number.isFinite(coords[1]))
			{
				bounds.push(coords);
			}
		};

		(Array.isArray(layers) ? layers : []).forEach((layer) => {
			if (Array.isArray(layer?.config?.points))
			{
				layer.config.points.forEach(pushPoint);
			}
		});

		(Array.isArray(markers) ? markers : []).forEach((marker) => pushPoint(marker?.config?.coords));

		return bounds;
	};

	/**
	 * Bounding box of a frame, or null when nothing in it resolves to a finite pair.
	 * @param {Array<[number, number]>} bounds
	 * @returns {{ south: number, west: number, north: number, east: number } | null}
	 */
	const boundsBox = (bounds) => (Array.isArray(bounds) ? bounds : []).reduce((box, point) => {
		const coords = toLatLng(point);
		if (!Number.isFinite(coords[0]) || !Number.isFinite(coords[1]))
		{
			return box;
		}

		return box === null
			? { south: coords[0], west: coords[1], north: coords[0], east: coords[1] }
			: {
				south: Math.min(box.south, coords[0]),
				west: Math.min(box.west, coords[1]),
				north: Math.max(box.north, coords[0]),
				east: Math.max(box.east, coords[1]),
			};
	}, null);

	/**
	 * The two corners of a frame - [[south, west], [north, east]] - or null when nothing in it resolves
	 * to a finite pair. fitBounds and extendBoundsWithPoint read nothing but the extremes, so the pair
	 * frames exactly what the full vertex list would; keeping a frame around this way costs four numbers
	 * instead of a copy of every point it was built from.
	 *
	 * @param {Array<[number, number]>} bounds
	 * @returns {Array<[number, number]> | null}
	 */
	const boundsCorners = (bounds) => {
		const box = boundsBox(bounds);

		return box === null
			? null
			: [[box.south, box.west], [box.north, box.east]];
	};

	/**
	 * Pulls a point drawn outside the collected layers and markers into an already applied frame: the
	 * live "you are here" avatar is an overlay marker added straight to the map, so collectDrawnBounds
	 * never sees it, and a route that has not moved anywhere yet is framed on its single vertex - which
	 * leaves that overlay off screen.
	 *
	 * The result carries the frame's corners instead of every vertex it was built from: fitBounds reads
	 * nothing but the extremes, so this frames exactly what the full list would. Null means there is
	 * nothing to reframe - the point is already inside the frame (an overlay standing on the route must
	 * not move the camera), the point has no usable coordinate, or there is no frame to extend at all
	 * (a point alone would frame the camera at the maximum zoom, which is nobody's intent here).
	 *
	 * @param {Array<[number, number]>} bounds frame the camera is already fit to
	 * @param {[number, number] | { lat: number, lng: number } | null} point
	 * @returns {Array<[number, number]> | null}
	 */
	const extendBoundsWithPoint = (bounds, point) => {
		const coords = toLatLng(point);
		const box = boundsBox(bounds);
		if (box === null || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1]))
		{
			return null;
		}

		const isFramed = coords[0] >= box.south
			&& coords[0] <= box.north
			&& coords[1] >= box.west
			&& coords[1] <= box.east;

		return isFramed
			? null
			: [[box.south, box.west], [box.north, box.east], coords];
	};

	module.exports = {
		collectDrawnBounds,
		boundsCorners,
		extendBoundsWithPoint,
	};
});
