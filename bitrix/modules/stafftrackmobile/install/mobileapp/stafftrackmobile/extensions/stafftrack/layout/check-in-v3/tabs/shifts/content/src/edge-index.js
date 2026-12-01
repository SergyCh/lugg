/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/edge-index
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/edge-index', (require, exports, module) => {
	/**
	 * The side of a cell, and with it the reach of the index: a question wider than this is not answered
	 * by the nine cells a query reads, so whoever asks must not ask further. It is deliberately wider than
	 * the widest question the coverage rule has (the joint noise band of two receivers, 40 m), and narrow
	 * enough that one cell of a line drawn in twenty-metre strokes holds a handful of edges and not a
	 * stretch of them.
	 */
	const EDGE_INDEX_REACH_METERS = 64;

	/**
	 * An edge whose box covers more cells than this is not filed in cells at all. A bridge between two
	 * check-ins spans kilometres of ground nobody drew a line along, and filing it would write it into
	 * thousands of cells to read it back out of nine. Such edges go in a list read on EVERY query - there
	 * are a handful of them on a tracked day, and a day made of nothing but them (check-ins alone, the
	 * silent tracker) has a handful of edges altogether, so reading them all costs nothing.
	 */
	const MAX_CELLS_PER_EDGE = 16;

	/**
	 * Metres of a degree of latitude. The index is a filing scheme and not a measure - what it answers is
	 * "which edges could be near", and every candidate is measured properly afterwards - so a sphere of one
	 * radius is precision enough for the side of a cell.
	 */
	const METRES_PER_DEGREE = (Math.PI * 6_371_000) / 180;

	/**
	 * How far around the globe a line may reach before its columns are given up on. Columns are measured
	 * from the line's own meridian, and the seam of that measure lies half a world away from it - out of
	 * reach of any day of walking or driving, except beside a pole, where a day CAN circle every meridian
	 * there is. A line that wide keeps its rows and files everything in one column: at that latitude the
	 * whole circle of longitude is a few kilometres across, so a column separates nothing worth separating.
	 */
	const MAX_LONGITUDE_SPAN_DEGREES = 90;

	/**
	 * The shorter way round between two meridians, in degrees, the way the metre module reads it: a line
	 * near the antimeridian is drawn on both sides of it, and its two halves are neighbours and not
	 * opposite ends of the world.
	 *
	 * @param {number} degrees
	 * @returns {number}
	 */
	const shorterLonDelta = (degrees) => {
		const wrapped = degrees % 360;

		if (wrapped > 180)
		{
			return wrapped - 360;
		}

		return wrapped <= -180 ? wrapped + 360 : wrapped;
	};

	/**
	 * The edges of a drawn line filed by the ground they cover, so a fix can be measured against the few
	 * that could be near it instead of against all of them. Answering "does anything run within twenty
	 * metres of this fix, and if not, how far off is the nearest" used to be a walk of the whole line -
	 * thousands of geodesics for one fix the line does not carry, and the way the observed path is judged
	 * that is once per fix of it.
	 *
	 * Rows are laid off from the equator - a degree of latitude is a degree of latitude anywhere - and
	 * columns from the line's OWN meridian, the first one it states. Two things follow, and both are
	 * seams the globe would otherwise put in the filing:
	 *
	 * - Longitude wraps. Measured from the meridian of Greenwich, a stroke drawn just east of the
	 *   antimeridian and a fix just west of it are eleven metres apart on the ground and half a world
	 *   apart in the columns. Measured from the line's own meridian - by the shorter way round, as the
	 *   metre module measures everything - they are neighbours, and the seam of the measure lands at the
	 *   antipode of the line, where no drawn day reaches. Beside a pole a day CAN reach it, and there the
	 *   columns are given up on altogether (MAX_LONGITUDE_SPAN_DEGREES).
	 * - A degree of longitude shrinks towards the pole, so the width of a column in METRES depends on the
	 *   latitude it is read at. It is sized off the highest latitude the line reaches, which makes every
	 *   column of it at least as wide as the reach promises - sized off the first vertex instead, a line
	 *   drawn north of it came out with columns narrower than the widths the rule judges by, and an edge
	 *   well inside them fell outside the nine cells a query reads.
	 *
	 * An edge is filed in every cell its bounding box touches - the box and not the edge, so a diagonal
	 * edge is filed in a cell or two it does not actually cross. That costs a geodesic in a query and
	 * nothing else; missing a cell it DOES cross would cost an answer.
	 *
	 * @param {Array<{ a: { lat: number, lon: number }, b: { lat: number, lon: number } }>} edges
	 * @returns {{ cells: Map<number, Map<number, number[]>>, sprawling: number[],
	 *   cellLat: number, cellLon: number }}
	 */
	const buildEdgeIndex = (edges) => {
		// One pass over the vertices that state coordinates at all, for the ground the filing is laid on:
		// the meridian the columns are measured from, the highest latitude they have to stay wide enough
		// for, and how far around the globe the line reaches from that meridian.
		let anchorLon = null;
		let poleward = 0;
		let fromMeridian = 0;
		for (let index = 0; index < edges.length; index++)
		{
			const { a, b } = edges[index];
			for (let end = 0; end < 2; end++)
			{
				const vertex = end === 0 ? a : b;
				if (!Number.isFinite(vertex.lat) || !Number.isFinite(vertex.lon))
				{
					continue;
				}

				if (anchorLon === null)
				{
					anchorLon = vertex.lon;
				}

				poleward = Math.max(poleward, Math.abs(vertex.lat));
				fromMeridian = Math.max(fromMeridian, Math.abs(shorterLonDelta(vertex.lon - anchorLon)));
			}
		}

		const cosine = Math.abs(Math.cos((poleward * Math.PI) / 180));
		const cellLat = EDGE_INDEX_REACH_METERS / METRES_PER_DEGREE;
		// A cell wide enough at the highest latitude of the line is wide enough at every lower one. At the
		// pole itself, and on a line that circles the meridians, the width is unbounded and every longitude
		// falls in the one column - which is the honest answer there and not a degenerate one.
		const cellLon = cosine <= 0 || fromMeridian > MAX_LONGITUDE_SPAN_DEGREES
			? Number.POSITIVE_INFINITY
			: cellLat / cosine;
		const meridian = anchorLon === null ? 0 : anchorLon;
		const cells = new Map();
		const sprawling = [];

		for (let index = 0; index < edges.length; index++)
		{
			const { a, b } = edges[index];
			// A vertex that is not a number has no ground to be filed under, and an edge that wraps the
			// globe has too much: both go where everything is measured anyway, which is what the line
			// without an index did with them.
			if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon)
				|| !Number.isFinite(b.lat) || !Number.isFinite(b.lon))
			{
				sprawling.push(index);
				continue;
			}

			const fromLon = shorterLonDelta(a.lon - meridian);
			const toLon = shorterLonDelta(b.lon - meridian);
			const fromRow = Math.floor(Math.min(a.lat, b.lat) / cellLat);
			const toRow = Math.floor(Math.max(a.lat, b.lat) / cellLat);
			const fromColumn = Math.floor(Math.min(fromLon, toLon) / cellLon);
			const toColumn = Math.floor(Math.max(fromLon, toLon) / cellLon);

			if (((toRow - fromRow) + 1) * ((toColumn - fromColumn) + 1) > MAX_CELLS_PER_EDGE)
			{
				sprawling.push(index);
				continue;
			}

			for (let row = fromRow; row <= toRow; row++)
			{
				let columns = cells.get(row);
				if (columns === undefined)
				{
					columns = new Map();
					cells.set(row, columns);
				}

				for (let column = fromColumn; column <= toColumn; column++)
				{
					const filed = columns.get(column);
					if (filed === undefined)
					{
						columns.set(column, [index]);
					}
					else
					{
						filed.push(index);
					}
				}
			}
		}

		return { cells, sprawling, cellLat, cellLon, meridian };
	};

	/**
	 * The lists of edges that could run within the index's reach of this point, written into the caller's
	 * array in place and counted in the return - lists and not one flat list, because the caller walks them
	 * and a fresh array per point would be an allocation per accepted fix.
	 *
	 * The cell the point falls in and its eight neighbours: an edge running within the reach of the point
	 * has a corner of its box within the reach too, and a cell is at least that wide, so the box was filed
	 * in one of the nine. An edge whose box straddles two of them is handed back twice; the caller pays a
	 * geodesic for the repeat, where keeping a set of what it has seen would cost an allocation per fix.
	 *
	 * @param {object} index
	 * @param {number} lat
	 * @param {number} lon
	 * @param {Array<number[]>} out lists are written here, in place
	 * @returns {number} how many of them
	 */
	const edgesNear = (index, lat, lon, out) => {
		let found = 0;

		if (index.sprawling.length > 0)
		{
			out[found] = index.sprawling;
			found++;
		}

		if (!Number.isFinite(lat) || !Number.isFinite(lon))
		{
			return found;
		}

		const row = Math.floor(lat / index.cellLat);
		const column = Math.floor(shorterLonDelta(lon - index.meridian) / index.cellLon);

		for (let dRow = -1; dRow <= 1; dRow++)
		{
			const columns = index.cells.get(row + dRow);
			if (columns === undefined)
			{
				continue;
			}

			for (let dColumn = -1; dColumn <= 1; dColumn++)
			{
				const filed = columns.get(column + dColumn);
				if (filed !== undefined)
				{
					out[found] = filed;
					found++;
				}
			}
		}

		return found;
	};

	module.exports = {
		buildEdgeIndex,
		edgesNear,
		EDGE_INDEX_REACH_METERS,
		MAX_CELLS_PER_EDGE,
		MAX_LONGITUDE_SPAN_DEGREES,
	};
});
