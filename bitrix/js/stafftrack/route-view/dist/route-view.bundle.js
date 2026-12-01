/* eslint-disable */
this.BX = this.BX || {};
this.BX.Stafftrack = this.BX.Stafftrack || {};
(function (exports, main_core, location_checkIn, stafftrack_zoneTime) {
	'use strict';

	const COINCIDE_METERS = 60;
	const SIGNIFICANT_SILENCE_SEC = 1800;
	const STACK_RADIUS_METERS = 30;
	const GAP_THRESHOLD_SEC = 120;
	const GAP_DISTANCE_METERS = 150;

	const EARTH_RADIUS_METERS = 6_371_000;
	const toRadians$4 = degrees => degrees * Math.PI / 180;
	function distanceMeters(a, b) {
		const deltaLat = toRadians$4(b[0] - a[0]);
		const deltaLng = toRadians$4(b[1] - a[1]);
		const haversine = Math.sin(deltaLat / 2) ** 2 + Math.cos(toRadians$4(a[0])) * Math.cos(toRadians$4(b[0])) * Math.sin(deltaLng / 2) ** 2;
		return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(haversine)));
	}
	function isGapBetween(previous, next) {
		if (main_core.Type.isBoolean(next.gapBefore)) {
			return next.gapBefore;
		}
		return next.ts - previous.ts > GAP_THRESHOLD_SEC && distanceMeters(previous.coords, next.coords) > GAP_DISTANCE_METERS;
	}
	function buildRouteSegments(track) {
		if (!Array.isArray(track) || track.length < 2) {
			return [];
		}
		const segments = [];
		let current = {
			gap: false,
			points: [track[0].coords],
			times: [track[0].ts]
		};
		for (let index = 1; index < track.length; index++) {
			const previous = track[index - 1];
			const next = track[index];
			if (isGapBetween(previous, next)) {
				segments.push(current, {
					gap: true,
					points: [previous.coords, next.coords],
					times: [previous.ts, next.ts]
				});
				current = {
					gap: false,
					points: [next.coords],
					times: [next.ts]
				};
			} else {
				current.points.push(next.coords);
				current.times.push(next.ts);
			}
		}
		segments.push(current);
		return segments;
	}

	const ROUTE_LINE_WEIGHT = 6;
	const ROUTE_LINE_KANT = 2;
	const ROUTE_DASH_WEIGHT = 5;
	const ROUTE_DASH_PATTERN = [8, 6];
	const HEADING_CANDIDATE_STEP_METERS = 50;
	const HEADING_MAX_CANDIDATES = 120;
	const HEADING_SETTLE_MS = 900;
	const ROUTE_FULLY_VISIBLE_MARGIN_PX = 24;
	const ROUTE_APPEAR_DROP_MS = 140;
	const ROUTE_APPEAR_FIT_WAIT_MS = 750;
	const ROUTE_APPEAR_DROP_SETTLE_MS = 220;
	const ROUTE_APPEAR_GROW_TOTAL_MS = 1400;
	const ROUTE_APPEAR_MIN_SEGMENT_MS = 120;
	const ROUTE_GROW_ANIMATION_MS = 600;
	const LIGHT_MAP_PALETTE = Object.freeze({
		primary: '#0075ff',
		success: '#1bce7b',
		grey: '#909090',
		warning: '#faa72c',
		white: '#ffffff',
		kant: '#ffffff',
		surface: '#ffffff',
		softBlue1: '#c4e6ff',
		softBlue2: '#e6f4ff',
		heading: '#555555'
	});

	const KANT_WEIGHT = ROUTE_LINE_WEIGHT + ROUTE_LINE_KANT * 2;
	const DASH_ARRAY = ROUTE_DASH_PATTERN.join(', ');
	const strokeOf = (color, weight, dashArray) => {
		const options = {
			color,
			weight,
			opacity: 1,
			lineCap: 'round',
			lineJoin: 'round'
		};
		if (dashArray !== undefined) {
			options.dashArray = dashArray;
		}
		return options;
	};
	const gradientStrokeOf = (item, weight) => {
		const options = strokeOf(item.color, weight);
		if (item.gradientStops !== undefined) {
			options.gradientStops = item.gradientStops;
		}
		return options;
	};
	const layerOf = (id, points, options) => ({
		id,
		config: {
			type: 'polyline',
			points,
			options
		}
	});
	function buildRouteLayers(segments, paint) {
		const layers = [];
		segments.forEach((segment, index) => {
			if (segment.points.length < 2) {
				return;
			}
			const item = paint.plan[index];
			if (segment.gap) {
				layers.push(layerOf(`route-dash-bg-${index}`, segment.points, strokeOf(paint.kant, KANT_WEIGHT, DASH_ARRAY)), layerOf(`route-dash-${index}`, segment.points, strokeOf(item.color, ROUTE_DASH_WEIGHT, DASH_ARRAY)));
				return;
			}
			layers.push(layerOf(`route-bg-${index}`, segment.points, strokeOf(paint.kant, KANT_WEIGHT)), layerOf(`route-main-${index}`, segment.points, gradientStrokeOf(item, ROUTE_LINE_WEIGHT)));
		});
		return layers;
	}

	const METERS_PER_DEGREE$1 = 111_320;
	const MIN_CELL_METERS = 1;
	const MIN_LONGITUDE_SCALE$1 = 0.01;
	const toRadians$3 = degrees => degrees * Math.PI / 180;
	function createCentroidGrid(markers, radiusMeters) {
		const maxAbsLat = markers.reduce((top, marker) => Math.max(top, Math.abs(marker.coords[0])), 0);
		const lonScale = Math.max(Math.cos(toRadians$3(maxAbsLat)), MIN_LONGITUDE_SCALE$1);
		const cellLat = Math.max(radiusMeters, MIN_CELL_METERS) / METERS_PER_DEGREE$1;
		return {
			cellLat,
			cellLon: cellLat / lonScale,
			buckets: new Map()
		};
	}
	const cellKeyOf = (grid, coords) => `${Math.floor(coords[0] / grid.cellLat)}:${Math.floor(coords[1] / grid.cellLon)}`;
	function neighbourGroups(grid, coords) {
		const row = Math.floor(coords[0] / grid.cellLat);
		const col = Math.floor(coords[1] / grid.cellLon);
		const found = [];
		for (let rowShift = -1; rowShift <= 1; rowShift++) {
			for (let colShift = -1; colShift <= 1; colShift++) {
				const bucket = grid.buckets.get(`${row + rowShift}:${col + colShift}`);
				if (bucket !== undefined) {
					found.push(...bucket);
				}
			}
		}
		return found;
	}
	function nearestGroup(grid, coords, radiusMeters) {
		let earliest = null;
		neighbourGroups(grid, coords).forEach(group => {
			if (distanceMeters(group.centroid, coords) > radiusMeters) {
				return;
			}
			if (earliest === null || group.order < earliest.order) {
				earliest = group;
			}
		});
		return earliest;
	}
	function addToBucket(grid, group) {
		const bucket = grid.buckets.get(group.cell);
		if (bucket === undefined) {
			grid.buckets.set(group.cell, [group]);
			return;
		}
		bucket.push(group);
	}
	function removeFromBucket(grid, group) {
		const bucket = grid.buckets.get(group.cell) ?? [];
		const at = bucket.indexOf(group);
		if (at >= 0) {
			bucket.splice(at, 1);
		}
	}
	function stackRoutePoints(markers, radiusMeters = STACK_RADIUS_METERS) {
		const groups = [];
		const grid = createCentroidGrid(markers, radiusMeters);
		markers.forEach(marker => {
			const group = nearestGroup(grid, marker.coords, radiusMeters);
			if (group !== null) {
				group.points.push(marker);
				group.sumLat += marker.coords[0];
				group.sumLng += marker.coords[1];
				group.centroid = [group.sumLat / group.points.length, group.sumLng / group.points.length];
				const cell = cellKeyOf(grid, group.centroid);
				if (cell !== group.cell) {
					removeFromBucket(grid, group);
					group.cell = cell;
					addToBucket(grid, group);
				}
				return;
			}
			const created = {
				order: groups.length,
				points: [marker],
				sumLat: marker.coords[0],
				sumLng: marker.coords[1],
				centroid: marker.coords,
				cell: cellKeyOf(grid, marker.coords)
			};
			groups.push(created);
			addToBucket(grid, created);
		});
		return groups.map(group => {
			if (group.points.length === 1) {
				return {
					point: group.points[0]
				};
			}
			return {
				stack: {
					type: location_checkIn.MarkerType.STACK,
					count: group.points.length,
					coords: group.centroid,
					points: group.points
				}
			};
		});
	}

	const ROUTE_POINT_MARKER_PREFIX = 'route-point-';
	const ROUTE_STACK_MARKER_PREFIX = 'route-stack-';
	function getRoutePointMarkerId(pointId) {
		return `${ROUTE_POINT_MARKER_PREFIX}${pointId}`;
	}
	function getRouteStackMarkerId(topPointId) {
		return `${ROUTE_STACK_MARKER_PREFIX}${topPointId}`;
	}

	const toRadians$2 = degrees => degrees * Math.PI / 180;
	function projectionFraction(point, a, b) {
		const cos0 = Math.cos(toRadians$2(a[0]));
		const ax = toRadians$2(a[1]) * cos0;
		const ay = toRadians$2(a[0]);
		const bx = toRadians$2(b[1]) * cos0;
		const by = toRadians$2(b[0]);
		const px = toRadians$2(point[1]) * cos0;
		const py = toRadians$2(point[0]);
		const abx = bx - ax;
		const aby = by - ay;
		const ab2 = abx * abx + aby * aby;
		if (ab2 === 0) {
			return 0;
		}
		const t = ((px - ax) * abx + (py - ay) * aby) / ab2;
		return Math.max(0, Math.min(1, t));
	}
	function interpolatePoint(a, b, t) {
		return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
	}
	function projectPoint(track, point) {
		let best = null;
		let bestDistance = Infinity;
		for (let index = 0; index < track.length - 1; index++) {
			const t = projectionFraction(point, track[index], track[index + 1]);
			const coords = interpolatePoint(track[index], track[index + 1], t);
			const distance = distanceMeters(point, coords);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = {
					index,
					t,
					coords
				};
			}
		}
		return best;
	}

	const DiscKind = Object.freeze({
		MANUAL: 'manual',
		AUTO: 'auto'
	});
	const discOf = point => {
		if (point.isManual && point.num !== null) {
			return {
				kind: DiscKind.MANUAL,
				num: point.num
			};
		}
		return {
			kind: DiscKind.AUTO
		};
	};
	function buildStackDiscs(points) {
		if (points.length === 0) {
			return [];
		}
		const top = points[points.length - 1];
		const rest = points.slice(0, -1).reverse().map(point => discOf(point));
		return [discOf(top), ...rest];
	}

	const PATH_WINDOW_METERS = 25;
	const SPEED_CHORD_SEC = 60;
	const MIN_SPEED_MPS = 0.3;
	const MAX_WINDOW_SEC = 60;
	const MIN_WINDOW_POINTS = 3;
	function median(values) {
		const sorted = [...values].sort((a, b) => a - b);
		const middle = Math.floor(sorted.length / 2);
		return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
	}
	function createSpeedReader(points, times) {
		const half = SPEED_CHORD_SEC / 2;
		let from = 0;
		let to = 0;
		return index => {
			while (from < index && times[index] - times[from + 1] >= half) {
				from++;
			}
			if (to < index) {
				to = index;
			}
			while (to < points.length - 1 && times[to] - times[index] < half) {
				to++;
			}
			const span = times[to] - times[from];
			return span > 0 ? distanceMeters(points[from], points[to]) / span : 0;
		};
	}
	function smoothPath(track) {
		if (!Array.isArray(track) || track.length < MIN_WINDOW_POINTS || !track.every(point => Number.isFinite(point.ts))) {
			return Array.isArray(track) ? [...track] : [];
		}
		const points = track.map(point => point.coords);
		const times = track.map(point => point.ts);
		const speedAt = createSpeedReader(points, times);
		let windowFrom = 0;
		let windowTo = 0;
		return track.map((point, index) => {
			if (index === 0 || index === track.length - 1) {
				return point;
			}
			const speed = Math.max(MIN_SPEED_MPS, speedAt(index));
			const half = Math.min(MAX_WINDOW_SEC, PATH_WINDOW_METERS / speed) / 2;
			while (windowFrom < index && times[index] - times[windowFrom] > half) {
				windowFrom++;
			}
			while (windowFrom > 0 && times[index] - times[windowFrom - 1] <= half) {
				windowFrom--;
			}
			if (windowTo < index) {
				windowTo = index;
			}
			while (windowTo > index && times[windowTo] - times[index] > half) {
				windowTo--;
			}
			while (windowTo < points.length - 1 && times[windowTo + 1] - times[index] <= half) {
				windowTo++;
			}
			if (windowTo - windowFrom + 1 < MIN_WINDOW_POINTS) {
				return point;
			}
			const window = points.slice(windowFrom, windowTo + 1);
			return {
				...point,
				coords: [median(window.map(coords => coords[0])), median(window.map(coords => coords[1]))]
			};
		});
	}

	const pathLengthsByTrack = new WeakMap();
	function pathLengthsOf(track) {
		let lengths = pathLengthsByTrack.get(track);
		if (!lengths) {
			const cumulative = [0];
			let isOrderedByTime = Number.isFinite(track[0].ts);
			for (let i = 1; i < track.length; i++) {
				cumulative.push(cumulative[i - 1] + distanceMeters(track[i - 1].coords, track[i].coords));
				isOrderedByTime = isOrderedByTime && Number.isFinite(track[i].ts) && track[i].ts >= track[i - 1].ts;
			}
			lengths = {
				cumulative,
				total: cumulative[cumulative.length - 1],
				isOrderedByTime,
				shares: new Map()
			};
			pathLengthsByTrack.set(track, lengths);
		}
		return lengths;
	}
	function lengthCoveredBy(track, cumulative, time) {
		const last = track.length - 1;
		const timeOf = index => track[index].ts;
		if (time <= timeOf(0)) {
			return 0;
		}
		if (time >= timeOf(last)) {
			return cumulative[last];
		}
		let low = 0;
		let high = last;
		while (low < high) {
			const middle = Math.floor((low + high) / 2);
			if (timeOf(middle) >= time) {
				high = middle;
			} else {
				low = middle + 1;
			}
		}
		if (timeOf(low) === time) {
			return cumulative[low];
		}
		const legTimeGone = (time - timeOf(low - 1)) / (timeOf(low) - timeOf(low - 1));
		return cumulative[low - 1] + (cumulative[low] - cumulative[low - 1]) * legTimeGone;
	}
	function pathShareAt(track, coords, time = null) {
		if (!Array.isArray(track) || track.length < 2 || !Array.isArray(coords)) {
			return null;
		}
		const lengths = pathLengthsOf(track);
		if (!Number.isFinite(lengths.total) || lengths.total <= 0) {
			return null;
		}
		if (lengths.isOrderedByTime) {
			return Number.isFinite(time) ? lengthCoveredBy(track, lengths.cumulative, time) / lengths.total : null;
		}
		const key = `${coords[0]},${coords[1]}`;
		if (!lengths.shares.has(key)) {
			let nearest = 0;
			let nearestMeters = Number.POSITIVE_INFINITY;
			for (const [index, point] of track.entries()) {
				const meters = distanceMeters(coords, point.coords);
				if (meters < nearestMeters) {
					nearestMeters = meters;
					nearest = index;
				}
			}
			lengths.shares.set(key, lengths.cumulative[nearest] / lengths.total);
		}
		return lengths.shares.get(key);
	}
	function parseHexRgb(hex) {
		if (!main_core.Type.isString(hex)) {
			return null;
		}
		const value = hex.trim().replace(/^#/, '');
		let channels = null;
		if (value.length === 3) {
			channels = [value[0] + value[0], value[1] + value[1], value[2] + value[2]];
		} else if (value.length === 6) {
			channels = [value.slice(0, 2), value.slice(2, 4), value.slice(4, 6)];
		}
		if (!channels) {
			return null;
		}
		const rgb = channels.map(channel => parseInt(channel, 16));
		return rgb.every(component => Number.isFinite(component)) ? rgb : null;
	}
	function mixRgbColor(from, to, fraction) {
		const channel = i => Math.round(from[i] + (to[i] - from[i]) * fraction);
		return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
	}
	function mixHexColors(fromHex, toHex, fraction) {
		const fromRgb = parseHexRgb(fromHex);
		const toRgb = parseHexRgb(toHex);
		if (!fromRgb || !toRgb) {
			return null;
		}
		return mixRgbColor(fromRgb, toRgb, Math.min(1, Math.max(0, fraction)));
	}

	function polylineLength(points) {
		if (!Array.isArray(points)) {
			return 0;
		}
		let total = 0;
		for (let i = 1; i < points.length; i++) {
			total += distanceMeters(points[i - 1], points[i]);
		}
		return total;
	}
	function buildDayGradientPlan(segments, colors, isDayClosed) {
		if (!Array.isArray(segments)) {
			return [];
		}
		if (isDayClosed) {
			return segments.map(() => ({
				color: colors.closed
			}));
		}
		const fromRgb = parseHexRgb(colors.from);
		const toRgb = parseHexRgb(colors.to);
		const lengths = segments.map(segment => polylineLength(segment?.points));
		const totalLength = lengths.reduce((sum, length) => sum + length, 0);
		if (!fromRgb || !toRgb || !Number.isFinite(totalLength) || totalLength <= 0) {
			return segments.map(() => ({
				color: colors.to
			}));
		}
		const colorAt = fraction => mixRgbColor(fromRgb, toRgb, fraction);
		let covered = 0;
		return segments.map((segment, index) => {
			const startFrac = covered / totalLength;
			covered += lengths[index];
			const endFrac = covered / totalLength;
			const color = colorAt((startFrac + endFrac) / 2);
			if (segment.gap || !Array.isArray(segment.points) || segment.points.length < 2) {
				return {
					color
				};
			}
			return {
				gradientStops: [[0, colorAt(startFrac)], [1, colorAt(endFrac)]],
				color
			};
		});
	}
	function dayColorAt(track, coords, time, colors, isDayClosed) {
		if (isDayClosed) {
			return colors.closed;
		}
		const share = pathShareAt(track, coords, time);
		if (share === null) {
			return colors.to;
		}
		return mixHexColors(colors.from, colors.to, share) ?? colors.to;
	}
	function railShares(rows) {
		if (!Array.isArray(rows)) {
			return [];
		}
		return rows.slice(1).map((row, index) => {
			const below = rows[index].pathShare;
			const above = row.pathShare;
			return Number.isFinite(below) && Number.isFinite(above) ? (below + above) / 2 : null;
		});
	}

	const METERS_PER_DEGREE = 111_320;
	const MIN_CELL_DEGREES = 1e-7;
	const MIN_LONGITUDE_SCALE = 0.01;
	const TARGET_EDGES_PER_CELL = 2;
	const MAX_CELLS_PER_EDGE = 8;
	const toRadians$1 = degrees => degrees * Math.PI / 180;
	const clamp = (value, max) => Math.max(0, Math.min(max, value));
	function collectEdges(line) {
		const edges = [];
		line.forEach(segment => {
			for (let index = 0; index < segment.points.length - 1; index++) {
				edges.push({
					from: segment.points[index],
					to: segment.points[index + 1]
				});
			}
		});
		return edges;
	}
	const cellRow = (grid, lat) => clamp(Math.floor((lat - grid.minLat) / grid.cellLat), grid.rows - 1);
	const cellCol = (grid, lon) => clamp(Math.floor((lon - grid.minLon) / grid.cellLon), grid.cols - 1);
	function placeEdge(grid, edge, index) {
		const fromRow = cellRow(grid, Math.min(edge.from[0], edge.to[0]));
		const toRow = cellRow(grid, Math.max(edge.from[0], edge.to[0]));
		const fromCol = cellCol(grid, Math.min(edge.from[1], edge.to[1]));
		const toCol = cellCol(grid, Math.max(edge.from[1], edge.to[1]));
		if ((toRow - fromRow + 1) * (toCol - fromCol + 1) > MAX_CELLS_PER_EDGE) {
			grid.spread.push(index);
			return;
		}
		for (let row = fromRow; row <= toRow; row++) {
			for (let col = fromCol; col <= toCol; col++) {
				const key = row * grid.cols + col;
				const bucket = grid.cells.get(key);
				if (bucket === undefined) {
					grid.cells.set(key, [index]);
				} else {
					bucket.push(index);
				}
			}
		}
	}
	function buildGrid(edges) {
		let minLat = Infinity;
		let maxLat = -Infinity;
		let minLon = Infinity;
		let maxLon = -Infinity;
		edges.forEach(edge => {
			minLat = Math.min(minLat, edge.from[0], edge.to[0]);
			maxLat = Math.max(maxLat, edge.from[0], edge.to[0]);
			minLon = Math.min(minLon, edge.from[1], edge.to[1]);
			maxLon = Math.max(maxLon, edge.from[1], edge.to[1]);
		});
		const lonScale = Math.max(Math.cos(toRadians$1(Math.max(Math.abs(minLat), Math.abs(maxLat)))), MIN_LONGITUDE_SCALE);
		const side = Math.max(1, Math.ceil(Math.sqrt(edges.length / TARGET_EDGES_PER_CELL)));
		const cellLat = Math.max((maxLat - minLat) / side, MIN_CELL_DEGREES);
		const cellLon = Math.max((maxLon - minLon) / side, cellLat / lonScale);
		const grid = {
			minLat,
			minLon,
			cellLat,
			cellLon,
			cols: Math.max(1, Math.ceil((maxLon - minLon) / cellLon)),
			rows: Math.max(1, Math.ceil((maxLat - minLat) / cellLat)),
			lonScale,
			cells: new Map(),
			spread: []
		};
		edges.forEach((edge, index) => placeEdge(grid, edge, index));
		return grid;
	}
	function ringLowerBound(grid, ring) {
		const steps = Math.max(0, ring - 1);
		const cellSide = Math.min(grid.cellLat, grid.cellLon * grid.lonScale);
		return steps * cellSide * METERS_PER_DEGREE;
	}
	function considerEdges(edges, indexes, coords, nearest) {
		return indexes.reduce((best, index) => {
			const edge = edges[index];
			const projected = interpolatePoint(edge.from, edge.to, projectionFraction(coords, edge.from, edge.to));
			const distance = distanceMeters(coords, projected);
			const isCloser = distance < best.distance || distance === best.distance && index < best.index;
			return isCloser ? {
				distance,
				index,
				coords: projected
			} : best;
		}, nearest);
	}
	function considerRing(edges, grid, center, ring, coords, nearest) {
		const minRow = center.row - ring;
		const maxRow = center.row + ring;
		const minCol = center.col - ring;
		const maxCol = center.col + ring;
		let best = nearest;
		for (let row = Math.max(0, minRow); row <= Math.min(grid.rows - 1, maxRow); row++) {
			const step = row === minRow || row === maxRow || ring === 0 ? 1 : ring * 2;
			for (let col = minCol; col <= maxCol; col += step) {
				const bucket = col < 0 || col >= grid.cols ? undefined : grid.cells.get(row * grid.cols + col);
				if (bucket !== undefined) {
					best = considerEdges(edges, bucket, coords, best);
				}
			}
		}
		return best;
	}
	function nearestOnLine(edges, grid, coords) {
		const center = {
			col: cellCol(grid, coords[1]),
			row: cellRow(grid, coords[0])
		};
		const maxRing = grid.cols + grid.rows;
		let nearest = considerEdges(edges, grid.spread, coords, {
			distance: Infinity,
			index: -1,
			coords
		});
		for (let ring = 0; ring <= maxRing; ring++) {
			if (nearest.index >= 0 && ringLowerBound(grid, ring) > nearest.distance) {
				break;
			}
			nearest = considerRing(edges, grid, center, ring, coords, nearest);
		}
		return nearest.coords;
	}
	function createRouteAnchorIndex(line) {
		const edges = collectEdges(line);
		if (edges.length === 0) {
			return {
				anchor: coords => coords
			};
		}
		const grid = buildGrid(edges);
		return {
			anchor: coords => nearestOnLine(edges, grid, coords)
		};
	}

	const ROUTE_HEADINGS_LAYER_ID = 'route-headings';
	const STRAIGHT_TOLERANCE_DEG = 20;
	const toRadians = degrees => degrees * Math.PI / 180;
	const usablePoints = segment => Array.isArray(segment?.points) ? segment.points : [];
	function initialBearingDegrees(from, to) {
		const lngDelta = toRadians(to[1] - from[1]);
		const latFrom = toRadians(from[0]);
		const latTo = toRadians(to[0]);
		const y = Math.sin(lngDelta) * Math.cos(latTo);
		const x = Math.cos(latFrom) * Math.sin(latTo) - Math.sin(latFrom) * Math.cos(latTo) * Math.cos(lngDelta);
		return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
	}
	function angleBetween(a, b) {
		const delta = Math.abs(a - b) % 360;
		return delta > 180 ? 360 - delta : delta;
	}
	const toMercatorMeters = (groundMeters, lat) => groundMeters / Math.cos(toRadians(lat));
	function measureSegment(points) {
		const lengths = [];
		const bearings = [];
		let total = 0;
		for (let i = 1; i < points.length; i++) {
			const length = distanceMeters(points[i - 1], points[i]);
			lengths.push(length);
			bearings.push(initialBearingDegrees(points[i - 1], points[i]));
			total += length;
		}
		return {
			points,
			lengths,
			bearings,
			total
		};
	}
	function straightRunMeters(measured, edgeIndex) {
		const {
			lengths,
			bearings
		} = measured;
		const bearing = bearings[edgeIndex];
		let total = lengths[edgeIndex];
		const walk = step => {
			for (let i = edgeIndex + step; i >= 0 && i < lengths.length; i += step) {
				if (lengths[i] === 0) {
					continue;
				}
				if (!Number.isFinite(bearings[i]) || angleBetween(bearings[i], bearing) > STRAIGHT_TOLERANCE_DEG) {
					return;
				}
				total += lengths[i];
			}
		};
		walk(-1);
		walk(1);
		return total;
	}
	const positiveOr = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;
	function buildHeadingCandidates(segments, options = {}) {
		if (!Array.isArray(segments)) {
			return [];
		}
		const drawn = segments.filter(segment => usablePoints(segment).length >= 2).map(segment => measureSegment(usablePoints(segment)));
		const totalLength = drawn.reduce((sum, segment) => sum + segment.total, 0);
		if (totalLength <= 0) {
			return [];
		}
		const requested = positiveOr(options.stepMeters, HEADING_CANDIDATE_STEP_METERS);
		const cap = positiveOr(options.maxCandidates, HEADING_MAX_CANDIDATES);
		const step = Math.max(requested, totalLength / cap);
		const candidates = [];
		let sinceLast = step / 2;
		drawn.forEach(segment => {
			const {
				points,
				lengths,
				bearings
			} = segment;
			for (let i = 1; i < points.length; i++) {
				const from = points[i - 1];
				const to = points[i];
				const edge = lengths[i - 1];
				if (edge <= 0) {
					continue;
				}
				let walked = 0;
				while (sinceLast + (edge - walked) >= step) {
					walked += step - sinceLast;
					sinceLast = 0;
					const along = walked / edge;
					const bearing = bearings[i - 1];
					if (Number.isFinite(bearing)) {
						const lat = from[0] + (to[0] - from[0]) * along;
						candidates.push({
							lat,
							lng: from[1] + (to[1] - from[1]) * along,
							bearing,
							order: candidates.length,
							straightMercatorMeters: toMercatorMeters(straightRunMeters(segment, i - 1), lat)
						});
					}
				}
				sinceLast += edge - walked;
			}
		});
		return candidates;
	}
	function buildHeadingLayer(segments) {
		const points = buildHeadingCandidates(segments);
		if (points.length === 0) {
			return null;
		}
		return {
			id: ROUTE_HEADINGS_LAYER_ID,
			config: {
				type: 'headings',
				points
			}
		};
	}

	const HOUR_SEC = 3600;
	const MINUTES_IN_HOUR = 60;
	const STEP_UNDER_HOUR_MIN = 5;
	const STEP_FROM_HOUR_MIN = 10;
	function formatTimeOffset(minutes) {
		const hours = Math.floor(minutes / MINUTES_IN_HOUR);
		const restMinutes = minutes % MINUTES_IN_HOUR;
		const parts = [];
		if (hours > 0) {
			parts.push(main_core.Loc.getMessage('STAFFTRACK_ROUTE_VIEW_HOURS_SHORT', {
				'#COUNT#': String(hours)
			}) ?? '');
		}
		if (restMinutes > 0) {
			parts.push(main_core.Loc.getMessage('STAFFTRACK_ROUTE_VIEW_MINUTES_SHORT', {
				'#COUNT#': String(restMinutes)
			}) ?? '');
		}
		return parts.join(' ');
	}
	function isVisibleGap(gapSec) {
		return Number.isFinite(gapSec) && gapSec >= SIGNIFICANT_SILENCE_SEC;
	}
	function roundGapMinutes(sec) {
		const minutes = Math.floor(sec / MINUTES_IN_HOUR);
		const step = sec < HOUR_SEC ? STEP_UNDER_HOUR_MIN : STEP_FROM_HOUR_MIN;
		return Math.round(minutes / step) * step;
	}
	function spellDuration(sec) {
		if (!Number.isFinite(sec) || sec <= 0) {
			return null;
		}
		const label = formatTimeOffset(roundGapMinutes(sec));
		return label === '' ? null : label;
	}
	function formatGapDuration(gapSec, labelSec = gapSec) {
		return isVisibleGap(gapSec) ? spellDuration(labelSec) : null;
	}

	const MarkerKind = Object.freeze({
		MANUAL: 'manual',
		STAY: 'stay',
		MERGED: 'merged'
	});
	const RoutePointKind = Object.freeze({
		START: 'start',
		END: 'end',
		MANUAL: 'manual',
		MERGED: 'merged',
		AUTO: 'auto'
	});
	const hasCoords = marker => Number.isFinite(marker.lat) && Number.isFinite(marker.lon);
	const isNumberedKind = kind => kind === RoutePointKind.MANUAL || kind === RoutePointKind.MERGED;
	function countSignificantEvents(markers) {
		return main_core.Type.isArray(markers) ? markers.filter(marker => hasCoords(marker)).length : 0;
	}
	function pointKindOfMarker(kind) {
		if (kind === MarkerKind.STAY) {
			return RoutePointKind.AUTO;
		}
		if (kind === MarkerKind.MERGED) {
			return RoutePointKind.MERGED;
		}
		return RoutePointKind.MANUAL;
	}
	function trackGaps(track) {
		return track.filter(point => point.gapBefore === true && Number.isFinite(point.time)).map(point => ({
			time: point.time,
			gapSec: Number.isFinite(point.gapBeforeSec) ? point.gapBeforeSec : 0,
			pausedSec: Number.isFinite(point.pausedBeforeSec) ? point.pausedBeforeSec : 0
		})).sort((a, b) => a.time - b.time);
	}
	function firstGapAfter(gaps, time) {
		let low = 0;
		let high = gaps.length;
		while (low < high) {
			const middle = low + high >> 1;
			if (gaps[middle].time > time) {
				high = middle;
			} else {
				low = middle + 1;
			}
		}
		return low;
	}
	function longestGapIn(gaps, prevTime, curTime) {
		let hasGap = false;
		let gapSec = 0;
		let pausedSec = 0;
		for (let index = firstGapAfter(gaps, prevTime); index < gaps.length && gaps[index].time <= curTime; index++) {
			hasGap = true;
			if (gaps[index].gapSec > gapSec) {
				gapSec = gaps[index].gapSec;
				pausedSec = gaps[index].pausedSec;
			}
		}
		return {
			hasGap,
			gapSec,
			pausedSec
		};
	}
	const gapOf = row => ({
		gapBefore: row.gapBefore === true,
		gapBeforeSec: Number.isFinite(row.gapBeforeSec) ? row.gapBeforeSec : 0,
		pausedBeforeSec: Number.isFinite(row.pausedBeforeSec) ? row.pausedBeforeSec : 0
	});
	function longerGap(a, b) {
		const longer = b.gapBeforeSec > a.gapBeforeSec ? b : a;
		return {
			gapBefore: a.gapBefore === true || b.gapBefore === true,
			gapBeforeSec: longer.gapBeforeSec,
			pausedBeforeSec: longer.pausedBeforeSec
		};
	}
	function gapBehindEnd(gaps, lastEvent, endTime) {
		const from = Number.isFinite(lastEvent?.time) ? lastEvent?.time : Number.NEGATIVE_INFINITY;
		const gap = longestGapIn(gaps, from, Number.isFinite(endTime) ? endTime : Number.POSITIVE_INFINITY);
		return {
			gapBefore: gap.hasGap,
			gapBeforeSec: gap.gapSec,
			pausedBeforeSec: gap.pausedSec
		};
	}
	function dayZoneOffset(markers) {
		const dayMarkers = main_core.Type.isArray(markers) ? markers : [];
		for (const marker of dayMarkers) {
			const offset = stafftrack_zoneTime.zoneOffsetOfCheckIn(marker);
			if (offset !== null) {
				return offset;
			}
		}
		return null;
	}
	function formatWallClock(dateCreate) {
		const wallMs = Date.parse(`${String(dateCreate).replace(' ', 'T')}Z`);
		return Number.isNaN(wallMs) ? '' : stafftrack_zoneTime.formatTimeInZone(Math.round(wallMs / 1000), 0);
	}
	function eventTimeLabel(marker, dayZoneOffsetSec) {
		if (dayZoneOffsetSec === null || !Number.isFinite(marker.time)) {
			return formatWallClock(marker.dateCreate);
		}
		return stafftrack_zoneTime.formatTimeInZone(marker.time, dayZoneOffsetSec);
	}
	function markersToEvents(markers, gaps, dayZoneOffsetSec) {
		const ordered = markers.filter(marker => hasCoords(marker)).sort((a, b) => a.time - b.time);
		const events = [];
		let prevTime = Number.NEGATIVE_INFINITY;
		ordered.forEach(marker => {
			const kind = pointKindOfMarker(marker.kind);
			const gap = longestGapIn(gaps, prevTime, marker.time);
			events.push({
				id: marker.id,
				num: null,
				kind,
				coords: [marker.lat, marker.lon],
				time: Number.isFinite(marker.time) ? marker.time : null,
				timeLabel: eventTimeLabel(marker, dayZoneOffsetSec),
				durationSec: Number.isFinite(marker.duration) ? marker.duration : 0,
				observedDurationSec: Number.isFinite(marker.observedDuration) ? marker.observedDuration : null,
				address: marker.address || '',
				note: isNumberedKind(kind) ? marker.description || '' : '',
				files: main_core.Type.isArray(marker.files) ? marker.files : null,
				gapBefore: gap.hasGap,
				gapBeforeSec: gap.gapSec,
				pausedBeforeSec: gap.pausedSec
			});
			prevTime = marker.time;
		});
		return events;
	}
	function routeDistanceMeters(track = []) {
		let total = 0;
		for (let index = 1; index < track.length; index++) {
			total += distanceMeters([track[index - 1].lat, track[index - 1].lon], [track[index].lat, track[index].lon]);
		}
		return total;
	}
	function coincident(endpoint, event) {
		if (!endpoint || !event) {
			return false;
		}
		return distanceMeters(endpoint.coords, event.coords) <= COINCIDE_METERS;
	}
	function foldsIntoEndpoint(endpoint, event, betweenSec) {
		return coincident(endpoint, event) && !isVisibleGap(betweenSec);
	}
	function endpointFromTrack(point, role, dayZoneOffsetSec) {
		return {
			id: `track-${role}`,
			checkInId: Number.isFinite(point.id) && point.id > 0 ? point.id : null,
			coords: [point.lat, point.lon],
			address: main_core.Type.isString(point.address) ? point.address : '',
			time: Number.isFinite(point.time) ? point.time : null,
			timeLabel: stafftrack_zoneTime.formatTimeInZone(point.time, dayZoneOffsetSec)
		};
	}
	const awaitsOwnAddress = (endpoint, isAddressWaitExpired) => endpoint.checkInId !== null && endpoint.address === '' && !isAddressWaitExpired(endpoint.checkInId);
	function eventToRoutePoint(event) {
		return {
			id: event.id,
			checkInId: event.id,
			kind: event.kind,
			num: event.num,
			isNumbered: isNumberedKind(event.kind),
			isAutoStay: event.kind === RoutePointKind.AUTO,
			coords: event.coords,
			time: event.time,
			timeLabel: event.timeLabel || '',
			durationSec: event.durationSec,
			observedDurationSec: event.observedDurationSec,
			address: event.address || '',
			note: event.note || '',
			files: event.files,
			gapBefore: event.gapBefore === true,
			gapBeforeSec: event.gapBeforeSec,
			pausedBeforeSec: event.pausedBeforeSec,
			isFirst: false,
			isLast: false,
			isSynthetic: false,
			awaitingAddress: false
		};
	}
	function endpointToRoutePoint(kind, endpoint, extra = {}) {
		return {
			id: endpoint.id,
			checkInId: endpoint.checkInId,
			kind,
			num: null,
			isNumbered: false,
			isAutoStay: false,
			coords: endpoint.coords,
			time: endpoint.time,
			timeLabel: endpoint.timeLabel || '',
			durationSec: 0,
			observedDurationSec: null,
			address: endpoint.address || '',
			note: '',
			files: null,
			gapBefore: false,
			gapBeforeSec: 0,
			pausedBeforeSec: 0,
			isFirst: false,
			isLast: false,
			isSynthetic: true,
			awaitingAddress: false,
			...extra
		};
	}
	function mergedEndpointToRoutePoint(kind, event, extra = {}) {
		return {
			...eventToRoutePoint(event),
			kind,
			num: null,
			isNumbered: false,
			isAutoStay: false,
			isSynthetic: false,
			...extra
		};
	}
	function withDayEdges(points, timing, {
		isDayClosed,
		isToday,
		trackEndTime
	}) {
		const {
			serverNow = null,
			isDayLive = null,
			dayStartTimestamp = null,
			dayCloseTimestamp = null,
			headGapSec = 0,
			headPausedSec = 0,
			tailPausedSec = 0,
			durationsSuppressed = false
		} = timing ?? {};
		const hasDayStart = Number.isFinite(dayStartTimestamp) && dayStartTimestamp > 0;
		if (points.length === 0 || !timing || durationsSuppressed === true) {
			return points;
		}
		const edged = [...points];
		if (hasDayStart && headGapSec > 0) {
			edged[0] = {
				...edged[0],
				gapBeforeSec: headGapSec,
				pausedBeforeSec: headPausedSec
			};
		}
		const nowSec = Number.isFinite(serverNow) ? serverNow : null;
		const live = isToday === true && isDayLive !== false;
		const tailTo = isDayClosed ? dayCloseTimestamp : live ? nowSec : null;
		const tailSec = Number.isFinite(tailTo) && Number.isFinite(trackEndTime) ? tailTo - trackEndTime : 0;
		if (tailSec <= 0) {
			return edged;
		}
		const lastIndex = edged.length - 1;
		edged[lastIndex] = {
			...edged[lastIndex],
			gapAfterSec: tailSec,
			pausedAfterSec: tailPausedSec
		};
		return edged;
	}
	function buildRoutePoints(markers = [], track = [], options = {}) {
		const {
			isDayClosed = false,
			isToday = false,
			isAddressWaitExpired = () => false,
			timing = null
		} = options;
		const trackPoints = main_core.Type.isArray(track) ? track : [];
		const dayMarkers = main_core.Type.isArray(markers) ? markers : [];
		const zoneOffsetSec = dayZoneOffset(dayMarkers);
		const gaps = trackGaps(trackPoints);
		const events = markersToEvents(dayMarkers, gaps, zoneOffsetSec);
		const start = trackPoints.length > 0 ? endpointFromTrack(trackPoints[0], 'start', zoneOffsetSec) : null;
		const end = trackPoints.length > 0 ? endpointFromTrack(trackPoints[trackPoints.length - 1], 'end', zoneOffsetSec) : null;
		const lastEventIndex = events.length - 1;
		const firstEvent = events[0] ?? null;
		const lastEvent = events[lastEventIndex] ?? null;
		const sameEndpoint = trackPoints.length === 1;
		const gapPastLastEvent = gapBehindEnd(gaps, lastEvent, end?.time ?? null);
		const startMerges = foldsIntoEndpoint(start, firstEvent, firstEvent?.gapBeforeSec);
		let endMerges = !sameEndpoint && foldsIntoEndpoint(end, lastEvent, gapPastLastEvent.gapBeforeSec);
		if (startMerges && endMerges && events.length === 1) {
			endMerges = false;
		}
		let numberCounter = 0;
		const numbered = events.map((event, index) => {
			const mergesIntoStart = startMerges && index === 0;
			const mergesIntoEnd = endMerges && index === lastEventIndex && isDayClosed;
			const isNumbered = isNumberedKind(event.kind) && !mergesIntoStart && !mergesIntoEnd;
			numberCounter += isNumbered ? 1 : 0;
			return {
				...event,
				num: isNumbered ? numberCounter : null
			};
		});
		const points = [];
		if (start && !startMerges) {
			points.push(endpointToRoutePoint(RoutePointKind.START, start, {
				awaitingAddress: awaitsOwnAddress(start, isAddressWaitExpired)
			}));
		}
		numbered.forEach((event, index) => {
			if (startMerges && index === 0) {
				points.push(mergedEndpointToRoutePoint(RoutePointKind.START, event));
				return;
			}
			if (endMerges && index === lastEventIndex && end) {
				const openDayNumbering = isDayClosed ? {} : {
					num: event.num,
					isNumbered: isNumberedKind(event.kind),
					isAutoStay: event.kind === RoutePointKind.AUTO
				};
				points.push(mergedEndpointToRoutePoint(RoutePointKind.END, event, {
					...openDayNumbering,
					coords: end.coords,
					...longerGap(gapOf(event), gapPastLastEvent)
				}));
				return;
			}
			points.push(eventToRoutePoint(event));
		});
		if (end && !sameEndpoint && !endMerges) {
			points.push(endpointToRoutePoint(RoutePointKind.END, end, {
				awaitingAddress: awaitsOwnAddress(end, isAddressWaitExpired),
				...gapPastLastEvent
			}));
		}
		const framed = points.map((point, index) => ({
			...point,
			isFirst: index === 0,
			isLast: index === points.length - 1
		}));
		return withDayEdges(framed, timing, {
			isDayClosed,
			isToday,
			trackEndTime: end?.time ?? null
		});
	}

	const ROUTE_END_MARKER_ID = getRoutePointMarkerId('route-end');
	const LIGHT_DAY_COLORS = Object.freeze({
		from: LIGHT_MAP_PALETTE.success,
		to: LIGHT_MAP_PALETTE.primary,
		closed: LIGHT_MAP_PALETTE.success
	});
	const drawnLineOf = segments => segments.filter(segment => !segment.gap && segment.points.length >= 2);
	function coordsOfPoint(point, trackStart, anchors) {
		if (point.kind === RoutePointKind.START) {
			return trackStart ?? point.coords;
		}
		if (point.kind === RoutePointKind.END) {
			return point.coords;
		}
		return anchors.anchor(point.coords);
	}
	function placePoint(point, context) {
		const {
			trackStart,
			anchors,
			isDayClosed,
			employee,
			checkInCount,
			pathColorAt
		} = context;
		const coords = coordsOfPoint(point, trackStart, anchors);
		if (point.kind === RoutePointKind.START) {
			return {
				point,
				coords,
				type: location_checkIn.MarkerType.START_POINT,
				data: {}
			};
		}
		if (point.kind === RoutePointKind.END) {
			if (isDayClosed) {
				return {
					point,
					coords,
					type: location_checkIn.MarkerType.FINISH_POINT,
					data: {
						checkInCount
					}
				};
			}
			return {
				point,
				coords,
				type: location_checkIn.MarkerType.EMPLOYEE_AVATAR,
				data: {
					avatarUrl: employee?.avatar ?? '',
					name: employee?.name ?? '',
					id: employee?.id,
					isAuto: point.isNumbered !== true,
					time: point.timeLabel,
					active: true,
					checkInCount
				}
			};
		}
		const pathColor = pathColorAt(coords, point.time);
		if (point.num === null) {
			return {
				point,
				coords,
				type: location_checkIn.MarkerType.AUTO_DOT,
				data: {
					durationSec: point.durationSec,
					pathColor
				}
			};
		}
		return {
			point,
			coords,
			type: location_checkIn.MarkerType.NUM_PIN,
			data: {
				num: point.num,
				durationSec: point.durationSec,
				pathColor
			}
		};
	}
	const markerOf = placed => ({
		id: getRoutePointMarkerId(placed.point.id),
		type: placed.type,
		coords: placed.coords,
		memberIds: [getRoutePointMarkerId(placed.point.id)],
		data: placed.data
	});
	const toStackMarker = placed => ({
		id: placed.point.id,
		coords: placed.coords,
		isManual: placed.point.isNumbered
	});
	const toDisc = placed => ({
		...toStackMarker(placed),
		markerId: getRoutePointMarkerId(placed.point.id),
		num: placed.point.num,
		type: placed.type
	});
	function stackMarkerOf(members, centroid, pathColorAt) {
		const top = members[members.length - 1];
		const start = members.find(member => member.point.kind === RoutePointKind.START);
		const coords = start ? start.coords : centroid;
		return {
			id: getRouteStackMarkerId(top.point.id),
			type: location_checkIn.MarkerType.STACK,
			coords,
			memberIds: members.map(member => getRoutePointMarkerId(member.point.id)),
			data: {
				count: members.length,
				discs: buildStackDiscs(members.map(member => toDisc(member))),
				pathColor: pathColorAt(coords, top.point.time)
			}
		};
	}
	function routeEndMarkerOf(segments, track, pathColorAt) {
		const lastPoints = segments.at(-1)?.points ?? [];
		const coords = lastPoints.at(-1);
		if (coords === undefined) {
			return null;
		}
		return {
			id: ROUTE_END_MARKER_ID,
			type: location_checkIn.MarkerType.ROUTE_END,
			coords,
			memberIds: [ROUTE_END_MARKER_ID],
			data: {
				pathColor: pathColorAt(coords, track.at(-1)?.ts ?? null)
			}
		};
	}
	function buildMarkers(placed, isDayClosed, pathColorAt, routeEnd) {
		const terminal = isDayClosed ? null : placed.find(item => item.point.kind === RoutePointKind.END) ?? null;
		const stackable = placed.filter(item => item !== terminal);
		const placedById = new Map(stackable.map(item => [String(item.point.id), item]));
		const resolve = id => placedById.get(String(id));
		const markers = stackRoutePoints(stackable.map(item => toStackMarker(item))).map(group => group.stack ? stackMarkerOf(group.stack.points.map(member => resolve(member.id)), group.stack.coords, pathColorAt) : markerOf(resolve(group.point.id)));
		if (terminal !== null) {
			if (routeEnd !== null) {
				markers.push(routeEnd);
			}
			markers.push(markerOf(terminal));
		}
		return markers;
	}
	const countCheckIns = points => new Set(points.map(point => point.checkInId).filter(checkInId => checkInId !== null)).size;
	function indexCheckIns(placed, markers) {
		const markerByPointId = new Map();
		const eventCoordsById = new Map();
		const markerIdByCheckInId = new Map();
		markers.forEach(marker => {
			marker.memberIds.forEach(memberId => markerByPointId.set(memberId, marker));
		});
		placed.forEach(item => {
			const marker = markerByPointId.get(getRoutePointMarkerId(item.point.id));
			if (item.point.checkInId === null || marker === undefined) {
				return;
			}
			eventCoordsById.set(item.point.checkInId, marker.coords);
			markerIdByCheckInId.set(item.point.checkInId, marker.id);
		});
		return {
			eventCoordsById,
			markerIdByCheckInId
		};
	}
	function buildRouteAssets(points = [], track = [], options = {}) {
		const {
			isDayClosed = false,
			employee = null,
			colors = LIGHT_DAY_COLORS,
			kant = LIGHT_MAP_PALETTE.kant
		} = options;
		const segments = buildRouteSegments(smoothPath(track));
		const layers = buildRouteLayers(segments, {
			plan: buildDayGradientPlan(segments, colors, isDayClosed),
			kant
		});
		const headingLayer = buildHeadingLayer(segments);
		if (headingLayer !== null) {
			layers.push(headingLayer);
		}
		const line = drawnLineOf(segments);
		const pathColorAt = (coords, time) => dayColorAt(track, coords, time, colors, isDayClosed);
		const context = {
			trackStart: segments[0]?.points[0] ?? null,
			anchors: createRouteAnchorIndex(line),
			isDayClosed,
			employee,
			checkInCount: countCheckIns(points),
			pathColorAt
		};
		const placed = points.map(point => placePoint(point, context));
		const routeEnd = isDayClosed ? null : routeEndMarkerOf(segments, track, pathColorAt);
		const markers = buildMarkers(placed, isDayClosed, pathColorAt, routeEnd);
		return {
			layers,
			markers,
			...indexCheckIns(placed, markers)
		};
	}

	function collectRouteBounds({
		layers,
		markers
	}) {
		const bounds = [];
		layers.forEach(layer => {
			if (layer.config.type === 'polyline') {
				layer.config.points.forEach(point => bounds.push(point));
			}
		});
		markers.forEach(marker => bounds.push(marker.coords));
		return bounds;
	}

	const holdsMarker = (marker, markerId) => marker.id === markerId || marker.memberIds.includes(markerId);
	function withActiveMarker(markers, markerId) {
		return markers.map(marker => {
			if (marker.type === location_checkIn.MarkerType.EMPLOYEE_AVATAR) {
				return marker;
			}
			return {
				...marker,
				data: {
					...marker.data,
					active: markerId !== null && holdsMarker(marker, markerId)
				}
			};
		});
	}

	const METERS_IN_KM = 1000;
	const COMMA_DECIMAL_LANGUAGES = new Set(['ru', 'ua', 'by', 'kz', 'de', 'fr', 'it', 'pl', 'tr', 'br', 'vn', 'id']);
	function applyDecimalSeparator(value) {
		return COMMA_DECIMAL_LANGUAGES.has(main_core.Loc.getMessage('LANGUAGE_ID') ?? '') ? String(value).replace('.', ',') : String(value);
	}
	function formatDistance(distanceMeters) {
		const meters = Math.max(0, Math.round(Number.isFinite(distanceMeters) ? distanceMeters : 0));
		if (meters >= METERS_IN_KM) {
			const kilometers = Math.round(meters / 100) / 10;
			return main_core.Loc.getMessage('STAFFTRACK_ROUTE_VIEW_DISTANCE_KM', {
				'#VALUE#': applyDecimalSeparator(kilometers)
			}) ?? '';
		}
		return main_core.Loc.getMessage('STAFFTRACK_ROUTE_VIEW_DISTANCE_M', {
			'#VALUE#': String(meters)
		}) ?? '';
	}

	function earliestTimeSec(markers, track) {
		let earliest = null;
		for (const list of [track, markers]) {
			for (const item of list) {
				const time = item?.time;
				if (Number.isFinite(time) && (earliest === null || time < earliest)) {
					earliest = time;
				}
			}
		}
		return earliest;
	}
	function headerDayLabel(markers, track, selectedTimestampSec) {
		const dayMarkers = main_core.Type.isArray(markers) ? markers : [];
		const zoneOffsetSec = dayZoneOffset(dayMarkers);
		if (zoneOffsetSec === null) {
			return stafftrack_zoneTime.formatDateInZone(selectedTimestampSec, null);
		}
		const dayStartSec = earliestTimeSec(dayMarkers, main_core.Type.isArray(track) ? track : []);
		if (dayStartSec === null) {
			return stafftrack_zoneTime.formatDateInZone(selectedTimestampSec, null);
		}
		return stafftrack_zoneTime.formatDateInZone(dayStartSec, zoneOffsetSec);
	}

	const ADDRESS_WAIT_MS = 10000;
	const AddressState = Object.freeze({
		READY: 'ready',
		LOADING: 'loading',
		NOT_LOADED: 'notLoaded',
		UNKNOWN: 'unknown'
	});
	const canStillBeNamed = row => Number.isFinite(row?.checkInId) && row?.checkInId > 0;
	function resolveAddressText(row) {
		const address = row?.address;
		if (main_core.Type.isStringFilled(address)) {
			return {
				state: AddressState.READY,
				text: address
			};
		}
		if (row?.awaitingAddress === true) {
			return {
				state: AddressState.LOADING
			};
		}
		return {
			state: canStillBeNamed(row) ? AddressState.NOT_LOADED : AddressState.UNKNOWN
		};
	}

	const DotVariant = Object.freeze({
		NUMBER: 'number',
		AUTO: 'auto',
		START: 'start',
		FINISH: 'finish'
	});
	function isFinishRow(row) {
		return row?.kind === RoutePointKind.END && row?.isDayClosed === true;
	}
	function resolveDotVariant(row) {
		if (isFinishRow(row)) {
			return DotVariant.FINISH;
		}
		if (row?.kind === RoutePointKind.START) {
			return DotVariant.START;
		}
		if (row?.isNumbered === true && Number.isFinite(row?.num)) {
			return DotVariant.NUMBER;
		}
		return DotVariant.AUTO;
	}

	const GapState = Object.freeze({
		NO_DATA: 'no-data',
		PAUSED: 'paused'
	});
	const GAP_NOTE_ID = Object.freeze({
		[GapState.NO_DATA]: 'STAFFTRACK_ROUTE_VIEW_GAP_NO_DATA',
		[GapState.PAUSED]: 'STAFFTRACK_ROUTE_VIEW_GAP_PAUSED'
	});
	const SECONDS_IN_MINUTE = 60;
	function checkInIdOf(point) {
		if (Number.isFinite(point?.checkInId)) {
			return point.checkInId > 0 ? point.checkInId : null;
		}
		const fromId = Number(point?.id);
		return Number.isFinite(fromId) && fromId > 0 ? fromId : null;
	}
	function isAwaitingAddress(point, checkInId, isAddressWaitExpired) {
		return point.awaitingAddress === true || checkInId !== null && !main_core.Type.isStringFilled(point.address) && !isAddressWaitExpired(checkInId);
	}
	function gapLabelOf(gapSec, pausedSec) {
		const isPaused = pausedSec > 0 && pausedSec * 2 >= gapSec;
		const durationLabel = formatGapDuration(gapSec, isPaused ? pausedSec : gapSec);
		if (durationLabel === null) {
			return {
				durationLabel: null,
				state: null,
				note: null
			};
		}
		const state = isPaused ? GapState.PAUSED : GapState.NO_DATA;
		return {
			durationLabel,
			state,
			note: main_core.Loc.getMessage(GAP_NOTE_ID[state]) ?? ''
		};
	}
	function resolveDurationLabel(durationSec) {
		const durationMinutes = Math.floor(durationSec / SECONDS_IN_MINUTE);
		return durationMinutes > 0 ? formatTimeOffset(durationMinutes) : null;
	}
	function shareTrackOf(track) {
		if (!main_core.Type.isArrayFilled(track)) {
			return null;
		}
		return track.map(trackPoint => ({
			ts: trackPoint.time ?? null,
			coords: [trackPoint.lat, trackPoint.lon]
		}));
	}
	function buildTimelineRows(points = [], day = {}) {
		const {
			isDayClosed = false,
			isAddressWaitExpired = () => false,
			track
		} = day;
		const shareTrack = shareTrackOf(track);
		return (main_core.Type.isArray(points) ? points : []).map(point => {
			const checkInId = checkInIdOf(point);
			const gap = gapLabelOf(point.gapBeforeSec ?? 0, point.pausedBeforeSec ?? 0);
			const gapAfter = gapLabelOf(point.gapAfterSec ?? 0, point.pausedAfterSec ?? 0);
			return {
				kind: point.kind,
				id: String(point.id),
				checkInId,
				blockId: `ci-tl-${point.id}`,
				num: point.num,
				isNumbered: point.isNumbered === true,
				isAutoStay: point.isAutoStay === true,
				dashedRailBefore: point.gapBefore === true || gap.durationLabel !== null,
				gapDurationLabel: gap.durationLabel,
				gapState: gap.state,
				gapNote: gap.note,
				gapAfterDurationLabel: gapAfter.durationLabel,
				gapAfterState: gapAfter.state,
				gapAfterNote: gapAfter.note,
				isFirst: point.isFirst === true,
				isLast: point.isLast === true,
				timeLabel: point.timeLabel || '',
				durationLabel: resolveDurationLabel(point.durationSec ?? 0),
				address: point.address || '',
				note: point.note || '',
				files: main_core.Type.isArray(point.files) ? point.files : null,
				coords: point.coords ?? null,
				pathShare: pathShareAt(shareTrack, point.coords, point.time ?? null),
				isDayClosed,
				isSynthetic: point.isSynthetic === true,
				awaitingAddress: isAwaitingAddress(point, checkInId, isAddressWaitExpired)
			};
		});
	}
	function buildTimelineSummary(day = {}) {
		const markers = main_core.Type.isArray(day.markers) ? day.markers : [];
		const track = main_core.Type.isArray(day.track) ? day.track : [];
		const serverNow = Number.isFinite(day.timing?.serverNow) ? day.timing?.serverNow : Math.floor(Date.now() / 1000);
		const checkInsCount = countSignificantEvents(markers);
		return {
			dateLabel: headerDayLabel(markers, track, serverNow),
			checkInsLabel: main_core.Loc.getMessagePlural('STAFFTRACK_ROUTE_VIEW_EVENTS_COUNT', checkInsCount, {
				'#COUNT#': String(checkInsCount)
			}) ?? '',
			distanceLabel: formatDistance(routeDistanceMeters(track))
		};
	}

	function applyResolvedAddresses(points, addressByCheckInId) {
		let changed = false;
		const patched = points.map(point => {
			if (!Number.isInteger(point.id) || point.id <= 0) {
				return point;
			}
			const address = addressByCheckInId[point.id];
			if (!main_core.Type.isStringFilled(address)) {
				return point;
			}
			changed = true;
			return {
				...point,
				address: address
			};
		});
		return changed ? patched : points;
	}
	function patchAddresses(markers, track, addressByCheckInId) {
		if (!main_core.Type.isPlainObject(addressByCheckInId)) {
			return null;
		}
		const dayMarkers = main_core.Type.isArray(markers) ? markers : [];
		const dayTrack = main_core.Type.isArray(track) ? track : [];
		const patchedMarkers = applyResolvedAddresses(dayMarkers, addressByCheckInId);
		const patchedTrack = applyResolvedAddresses(dayTrack, addressByCheckInId);
		if (patchedMarkers === dayMarkers && patchedTrack === dayTrack) {
			return null;
		}
		return {
			markers: patchedMarkers,
			track: patchedTrack
		};
	}

	exports.formatDateInZone = stafftrack_zoneTime.formatDateInZone;
	exports.formatTimeInZone = stafftrack_zoneTime.formatTimeInZone;
	exports.zoneOffsetOfCheckIn = stafftrack_zoneTime.zoneOffsetOfCheckIn;
	exports.ADDRESS_WAIT_MS = ADDRESS_WAIT_MS;
	exports.AddressState = AddressState;
	exports.DiscKind = DiscKind;
	exports.DotVariant = DotVariant;
	exports.GapState = GapState;
	exports.HEADING_SETTLE_MS = HEADING_SETTLE_MS;
	exports.LIGHT_MAP_PALETTE = LIGHT_MAP_PALETTE;
	exports.MarkerKind = MarkerKind;
	exports.ROUTE_APPEAR_DROP_MS = ROUTE_APPEAR_DROP_MS;
	exports.ROUTE_APPEAR_DROP_SETTLE_MS = ROUTE_APPEAR_DROP_SETTLE_MS;
	exports.ROUTE_APPEAR_FIT_WAIT_MS = ROUTE_APPEAR_FIT_WAIT_MS;
	exports.ROUTE_APPEAR_GROW_TOTAL_MS = ROUTE_APPEAR_GROW_TOTAL_MS;
	exports.ROUTE_APPEAR_MIN_SEGMENT_MS = ROUTE_APPEAR_MIN_SEGMENT_MS;
	exports.ROUTE_FULLY_VISIBLE_MARGIN_PX = ROUTE_FULLY_VISIBLE_MARGIN_PX;
	exports.ROUTE_GROW_ANIMATION_MS = ROUTE_GROW_ANIMATION_MS;
	exports.ROUTE_HEADINGS_LAYER_ID = ROUTE_HEADINGS_LAYER_ID;
	exports.RoutePointKind = RoutePointKind;
	exports.STACK_RADIUS_METERS = STACK_RADIUS_METERS;
	exports.buildDayGradientPlan = buildDayGradientPlan;
	exports.buildHeadingCandidates = buildHeadingCandidates;
	exports.buildRouteAssets = buildRouteAssets;
	exports.buildRouteLayers = buildRouteLayers;
	exports.buildRoutePoints = buildRoutePoints;
	exports.buildRouteSegments = buildRouteSegments;
	exports.buildStackDiscs = buildStackDiscs;
	exports.buildTimelineRows = buildTimelineRows;
	exports.buildTimelineSummary = buildTimelineSummary;
	exports.checkInIdOf = checkInIdOf;
	exports.collectRouteBounds = collectRouteBounds;
	exports.countSignificantEvents = countSignificantEvents;
	exports.dayColorAt = dayColorAt;
	exports.dayZoneOffset = dayZoneOffset;
	exports.distanceMeters = distanceMeters;
	exports.formatDistance = formatDistance;
	exports.formatGapDuration = formatGapDuration;
	exports.formatTimeOffset = formatTimeOffset;
	exports.getRoutePointMarkerId = getRoutePointMarkerId;
	exports.getRouteStackMarkerId = getRouteStackMarkerId;
	exports.headerDayLabel = headerDayLabel;
	exports.interpolatePoint = interpolatePoint;
	exports.isFinishRow = isFinishRow;
	exports.isVisibleGap = isVisibleGap;
	exports.mixHexColors = mixHexColors;
	exports.patchAddresses = patchAddresses;
	exports.pathShareAt = pathShareAt;
	exports.projectPoint = projectPoint;
	exports.projectionFraction = projectionFraction;
	exports.railShares = railShares;
	exports.resolveAddressText = resolveAddressText;
	exports.resolveDotVariant = resolveDotVariant;
	exports.roundGapMinutes = roundGapMinutes;
	exports.routeDistanceMeters = routeDistanceMeters;
	exports.smoothPath = smoothPath;
	exports.stackRoutePoints = stackRoutePoints;
	exports.withActiveMarker = withActiveMarker;

})(this.BX.Stafftrack.RouteView = this.BX.Stafftrack.RouteView || {}, BX, BX.Location.CheckIn, BX.Stafftrack.ZoneTime);
//# sourceMappingURL=route-view.bundle.js.map
