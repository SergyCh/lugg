/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/cluster-focus
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/cluster-focus', (require, exports, module) => {
	// The map's own maximum zoom, and the ceiling the cluster frame is fit to. A cap is needed because the
	// members of a cluster stand within metres of each other - the engine only reports a tap on a cluster
	// that would not split even at the maximum zoom - so their bounding box is all but degenerate and the
	// zoom that "fits" it is unbounded. Pinning it here frames the group at a defined level instead of
	// leaving it to whatever ceiling the map instance happens to carry.
	const CLUSTER_FOCUS_MAX_ZOOM = 18;

	const isFinitePair = (coords) => Array.isArray(coords)
		&& Number.isFinite(coords[0])
		&& Number.isFinite(coords[1]);

	const toFiniteNumber = (value) => (Number.isFinite(value) ? value : 0);

	/**
	 * Midpoint of the box the points span - the centre a bounds fit would settle on. Deliberately not the
	 * mean of the points: from three members on, the two differ, and the one that matches the framing is
	 * the box midpoint.
	 *
	 * @param {Array<[number, number]>} points at least one finite [lat, lng] pair
	 * @returns {[number, number]}
	 */
	const boxCentre = (points) => {
		let south = points[0][0];
		let north = points[0][0];
		let west = points[0][1];
		let east = points[0][1];

		points.forEach(([lat, lng]) => {
			south = Math.min(south, lat);
			north = Math.max(north, lat);
			west = Math.min(west, lng);
			east = Math.max(east, lng);
		});

		return [(south + north) / 2, (west + east) / 2];
	};

	/**
	 * Camera arguments that bring the members of a tapped cluster into the map area left visible above
	 * the employee list sheet, or null when there is nothing to move the camera to.
	 *
	 * The frame carries a SINGLE point - the centre of the members - rather than the members themselves,
	 * because the engine's two paths do not treat `offset` alike. Fed several points, it goes through
	 * `cameraForBounds`, which already resolves the offset into the centre it computes, and then hands
	 * that shifted centre AND the untouched offset on to `easeTo`: the shift lands twice and carries the
	 * group off the top edge. Fed one point, it eases straight to it and applies the shift exactly once.
	 *
	 * Framing the spread is no loss here: the engine reports a cluster tap only for a cluster that would
	 * not split even at the maximum zoom, so its members are near coincident and the fit runs into
	 * CLUSTER_FOCUS_MAX_ZOOM either way.
	 *
	 * The upward shift goes through `offset` - a one-off pixel shift - and NOT through `padding`: easeTo
	 * writes its padding into the map's persistent camera state, where it then stacks onto every later fit.
	 *
	 * @param {Array<[number, number]>} coords member points, as the markers on the map stand
	 * @param {{ sheetHeight?: number, bottomChrome?: number }} [sheet] sheet height, and the bottom map
	 *   chrome (tab bar + safe area) the sheet covers on top of the map viewport
	 * @returns {{
	 *   bounds: [[number, number]],
	 *   options: { animate: boolean, maxZoom: number, offset: [number, number] },
	 * } | null}
	 */
	const buildClusterFocus = (coords, { sheetHeight = 0, bottomChrome = 0 } = {}) => {
		const points = (Array.isArray(coords) ? coords : []).filter((point) => isFinitePair(point));
		if (points.length === 0)
		{
			return null;
		}

		// Half of the map height the sheet actually covers: shifting the frame up by that much leaves it
		// centred in what stays visible.
		const coveredHeight = Math.max(0, toFiniteNumber(sheetHeight) - toFiniteNumber(bottomChrome));
		const shiftUp = Math.round(coveredHeight / 2);

		return {
			bounds: [boxCentre(points)],
			options: {
				animate: true,
				maxZoom: CLUSTER_FOCUS_MAX_ZOOM,
				offset: shiftUp > 0 ? [0, -shiftUp] : [0, 0],
			},
		};
	};

	module.exports = { buildClusterFocus, CLUSTER_FOCUS_MAX_ZOOM };
});
