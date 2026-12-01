/**
 * @module stafftrack/check-in-v3/map-testing-tool/fixtures
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/fixtures', (require, exports, module) => {
	const { buildRouteAssets, POINT_STALE_THRESHOLD_SEC } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-assets');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { getEmployeeMarkerId } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const { pickUnusedColor } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-palette');
	const { computeFanout } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-fanout');
	const { groupFinishes, FINISH_GROUP_RADIUS_METERS } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/finish-group');
	const { MarkerKind } = require('stafftrack/check-in-v3/enums');

	// Deterministic demo data. All presets are fed through the SAME pure builders that the
	// production render path uses (buildRouteAssets -> route-segmenter/stacker/arrows/layers),
	// so the tool never diverges from the live map assembly.
	const CENTER = [55.751, 37.6184];

	const EMPLOYEE = { id: 101, name: 'Иван Петров', avatar: '' };

	const TEAM = [
		{ id: 201, name: 'Пётр Смирнов' },
		{ id: 202, name: 'Анна Кузнецова' },
		{ id: 203, name: 'Олег Попов' },
		{ id: 204, name: 'Мария Лебедева' },
		{ id: 205, name: 'Дмитрий Козлов' },
		{ id: 206, name: 'Елена Новикова' },
		{ id: 207, name: 'Сергей Морозов' },
		{ id: 208, name: 'Ольга Волкова' },
	];

	// ~55 m north steps, 120 s apart -> one solid segment. The points carry no gapBefore, so the segmenter
	// falls back to its own heuristic, and that one cuts only where BOTH bounds are passed: over 120 s AND
	// over 150 m between neighbours. Here neither is - the step sits exactly at the time bound and at a
	// third of the distance one - so the route stays whole even if the time step grows.
	const ROUTE_TRACK = [
		{ lat: 55.7510, lon: 37.6184, time: 1000 },
		{ lat: 55.7515, lon: 37.6184, time: 1120 },
		{ lat: 55.7520, lon: 37.6184, time: 1240 },
		{ lat: 55.7525, lon: 37.6184, time: 1360 },
		{ lat: 55.7530, lon: 37.6184, time: 1480 },
	];

	// Two manual check-ins on the line, each > 60 m from either endpoint so nothing merges into
	// the start/finish -> a distinct START, two NUM_PIN events and a terminal marker.
	const ROUTE_MARKERS = [
		{ id: 301, kind: MarkerKind.MANUAL, lat: 55.7516, lon: 37.6184, time: 1130, dateCreate: '2026-07-21 12:05:00', duration: 0, address: '', description: '', files: [] },
		{ id: 302, kind: MarkerKind.MANUAL, lat: 55.7524, lon: 37.6184, time: 1350, dateCreate: '2026-07-21 12:20:00', duration: 0, address: '', description: '', files: [] },
	];

	// Lost signal while moving: ~660 m jump after a 500 s interval -> a dashed bridge segment.
	const GAP_TRACK = [
		{ lat: 55.7510, lon: 37.6184, time: 1000 },
		{ lat: 55.7515, lon: 37.6184, time: 1120 },
		{ lat: 55.7575, lon: 37.6184, time: 1620 },
		{ lat: 55.7580, lon: 37.6184, time: 1740 },
	];
	// Check-in > 60 m (significant-events COINCIDE_METERS) north of GAP_TRACK[0], so START does NOT merge
	// onto it; the start icon stays on the first track vertex, not on this mid-route check-in.
	const GAP_MARKERS = [
		{ id: 401, kind: MarkerKind.MANUAL, lat: 55.7517, lon: 37.6184, time: 1110, dateCreate: '2026-07-21 12:04:00', duration: 0, address: '', description: '', files: [] },
	];

	// Two co-located manual check-ins between endpoints that sit far away -> a single STACK.
	const STACK_TRACK = [
		{ lat: 55.7500, lon: 37.6184, time: 0 },
		{ lat: 55.7510, lon: 37.6184, time: 100 },
		{ lat: 55.7520, lon: 37.6184, time: 200 },
		{ lat: 55.7530, lon: 37.6184, time: 300 },
		{ lat: 55.7600, lon: 37.6184, time: 400 },
	];
	const STACK_MARKERS = [
		{ id: 501, kind: MarkerKind.MANUAL, lat: 55.7520, lon: 37.6184, time: 200, dateCreate: '2026-07-21 12:00:00', duration: 0, address: '', description: '', files: [] },
		{ id: 502, kind: MarkerKind.MANUAL, lat: 55.7520, lon: 37.6184, time: 210, dateCreate: '2026-07-21 12:01:00', duration: 0, address: '', description: '', files: [] },
	];

	// Same shape as STACK_*, but the three check-ins are SPREAD by GPS jitter around one spot instead of
	// sitting on top of each other: c1 at 55.7550, c2 ~22 m north, c3 ~36 m north of c1. c3 is past the
	// 30 m radius of the FIRST sample yet within 30 m of the running centroid, so the fixed-anchor
	// grouping split it off into its own pin overlapping the x2 stack; the centroid grouping folds all
	// three into one x3 stack. Endpoints stay > 60 m (significant-events COINCIDE_METERS) from the
	// cluster so START / the terminal never merge onto a check-in.
	const SCATTER_TRACK = [
		{ lat: 55.7500, lon: 37.6184, time: 0 },
		{ lat: 55.7520, lon: 37.6184, time: 100 },
		{ lat: 55.7550, lon: 37.6184, time: 200 },
		{ lat: 55.7570, lon: 37.6184, time: 300 },
		{ lat: 55.7600, lon: 37.6184, time: 400 },
	];
	const SCATTER_MARKERS = [
		{ id: 601, kind: MarkerKind.MANUAL, lat: 55.75500, lon: 37.6184, time: 150, dateCreate: '2026-07-21 12:00:00', duration: 0, address: '', description: '', files: [] },
		{ id: 602, kind: MarkerKind.MANUAL, lat: 55.75520, lon: 37.6184, time: 160, dateCreate: '2026-07-21 12:01:00', duration: 0, address: '', description: '', files: [] },
		{ id: 603, kind: MarkerKind.MANUAL, lat: 55.75532, lon: 37.6184, time: 170, dateCreate: '2026-07-21 12:02:00', duration: 0, address: '', description: '', files: [] },
	];

	const METERS_PER_LAT_DEGREE = 111320;

	const scatterCoords = (index) => {
		// Tight ring (~8 m radius) so the markers collapse into one cluster at overview zoom.
		const angle = (index / TEAM.length) * 2 * Math.PI;
		const radiusMeters = 8;
		const latOffset = (radiusMeters * Math.cos(angle)) / METERS_PER_LAT_DEGREE;
		const lngOffset = (radiusMeters * Math.sin(angle))
			/ (METERS_PER_LAT_DEGREE * Math.cos((CENTER[0] * Math.PI) / 180));

		return [CENTER[0] + latOffset, CENTER[1] + lngOffset];
	};

	const employeeListMarker = (employee, coords) => ({
		id: getEmployeeMarkerId(employee.id),
		config: {
			coords,
			markerIcon: {
				type: MarkerType.EMPLOYEE_AVATAR,
				data: { id: employee.id, name: employee.name, avatarUrl: employee.avatar || null },
			},
		},
	});

	const trackBounds = (track) => track.map((point) => [point.lat, point.lon]);

	// Optional dev-seed descriptor of a preset (DTO-01). Names the backend scenarioId the seed
	// button triggers, the hard minimum subordinate count (source of the NOT_ENOUGH_SUBORDINATES
	// text) and, in `extra`, the optional target count (source of the degraded text), an append
	// mode marker and per-scenario `params` forwarded verbatim to the API. `null` = no button.
	const makeSeed = (scenarioId, minSubordinates = 0, extra = {}) => ({
		scenarioId,
		minSubordinates,
		...extra,
	});

	const routePreset = (id, title, { markers, track, opts = {}, grayscale = false, help = '', seed = null }, routeConfig) => {
		const assets = buildRouteAssets(EMPLOYEE, markers, track, { ...opts, routeConfig });

		return {
			id,
			title,
			help,
			markers: assets.checkInMarkers,
			layers: assets.routeLayers,
			clustering: null,
			grayscale,
			bounds: trackBounds(track),
			liveTailAnchor: assets.liveTailAnchor,
			seed,
		};
	};

	// Team-mode (TEAM_ROUTES) demo data.
	// Presets below reproduce the orchestrator's team map (Content.#drawTeamRoutes): several routes
	// at once, each in its own palette colour with prefixed layer ids, deck-of-cards fan-out on the
	// shared streets, freshness greying and one group-finish icon per cluster. A single fixed "now"
	// (never Date.now) keeps the freshness clock deterministic, so every preset renders identically.
	const TEAM_NOW = 2_000_000;

	const TEAM_EMPLOYEES = [
		{ id: 201, name: 'Пётр Смирнов', avatar: '' },
		{ id: 202, name: 'Анна Кузнецова', avatar: '' },
		{ id: 203, name: 'Олег Попов', avatar: '' },
	];

	const COS_CENTER_LAT = Math.cos((CENTER[0] * Math.PI) / 180);

	// Metre offsets from CENTER (north, east) -> [lat, lon]. Lets the demo geometry below be written
	// in metres, which is what the fan-out gate (shared within 25 m, run >= 40 m) reasons about.
	const offsetPoint = (northMeters, eastMeters) => [
		CENTER[0] + (northMeters / METERS_PER_LAT_DEGREE),
		CENTER[1] + (eastMeters / (METERS_PER_LAT_DEGREE * COS_CENTER_LAT)),
	];

	// Ascending-time track from [north, east] metre offsets; the last point carries endTime, so a
	// small step keeps the whole track fresh and a large one ages its head past the 1 h threshold.
	const teamTrack = (points, endTime, stepSec) => points.map(([north, east], index) => {
		const [lat, lon] = offsetPoint(north, east);

		return { lat, lon, time: endTime - ((points.length - 1 - index) * stepSec) };
	});

	const teamManualMarker = (id, north, east, time) => {
		const [lat, lon] = offsetPoint(north, east);

		return {
			id,
			kind: MarkerKind.MANUAL,
			lat,
			lon,
			time,
			dateCreate: '2026-07-21 12:00:00',
			duration: 0,
			address: '',
			description: '',
			files: [],
		};
	};

	// Generic significant marker from [north, east] metre offsets: `kind` picks MANUAL / STAY /
	// MERGED so the solo stack/merge presets below feed the SAME builders the live map uses.
	// `offsetSec` places the marker before `TEAM_NOW`; `duration` labels a stay.
	const seedMarker = (id, kind, north, east, offsetSec, duration = 0) => {
		const [lat, lon] = offsetPoint(north, east);

		return {
			id,
			kind,
			lat,
			lon,
			time: TEAM_NOW - offsetSec,
			dateCreate: '2026-07-21 12:00:00',
			duration,
			address: '',
			description: '',
			files: [],
		};
	};

	// Freshest-last z-order, same rule as the orchestrator: the most recent route is added last.
	const routeFreshness = (track) => (Array.isArray(track) ? track : []).reduce(
		(latest, point) => (Number.isFinite(point.time) && point.time > latest ? point.time : latest),
		0,
	);

	// FINISH_GROUP marker id / z-order mirror the orchestrator (which keeps them out of marker-ids).
	const FINISH_GROUP_Z_INDEX = 1000;
	const finishGroupMarkerId = (memberIds) => `finish-group-${[...memberIds].sort((a, b) => a - b).join('-')}`;

	// Assembles a whole team-mode spec exactly the way Content.#drawTeamRoutes does: palette colour
	// and lane by position, `emp-{id}-` layer prefix, deck-of-cards fan-out and freshness fade for
	// a team of two or more, freshest-last z-order, and one FINISH_GROUP icon per cluster of co-located
	// finishes. It is the clean command view (MICRO-01): lastPositionOnly keeps only the last-position
	// marker per employee (no START / transit points / stacks) and suppresses the direction arrows. Every
	// marker/layer comes from the production buildRouteAssets; no parallel assembly.
	const teamPreset = (id, title, help, members, { nowSec, seed = null }, routeConfig) => {
		const teamStaleEnabled = members.length >= 2;
		const shiftedTracks = teamStaleEnabled
			? computeFanout(members.map((member, lane) => ({ lane, track: member.track })))
			: new Map();

		const usedColors = [];
		const rendered = members.map((member, lane) => {
			const color = pickUnusedColor(usedColors);
			usedColors.push(color);

			const assets = buildRouteAssets(member.employee, member.markers, member.track, {
				isDayClosed: Boolean(member.isDayClosed),
				routeConfig,
				prefix: `emp-${member.employee.id}-`,
				color,
				stale: {
					enabled: teamStaleEnabled && member.isDayClosed !== true,
					nowSec,
					thresholdSec: POINT_STALE_THRESHOLD_SEC,
				},
				shiftedTrack: shiftedTracks.get(lane) || null,
				// Clean command view: lines + last-position marker only, no significant points or arrows.
				lastPositionOnly: true,
			});

			return {
				employee: member.employee,
				isDayClosed: Boolean(member.isDayClosed),
				assets,
				lastPointTime: routeFreshness(member.track),
			};
		});

		rendered.sort((a, b) => a.lastPointTime - b.lastPointTime);

		// Group the finish avatars that land within FINISH_GROUP_RADIUS_METERS into one icon; grouped
		// members' individual finish avatars drop out in favour of the single grouped marker. Day status is
		// not part of the criterion here (includeClosedDays) - the command view draws every terminal as an
		// employee avatar, so distance is all that separates a group from singles. Mirrors #drawTeamRoutes.
		const finishMarkerIdByEmployee = new Map();
		const finishEntries = [];
		rendered.forEach((entry) => {
			const finishMarker = entry.assets.checkInMarkers.find(
				(item) => item.config?.markerIcon?.type === MarkerType.EMPLOYEE_AVATAR,
			);
			if (!finishMarker)
			{
				return;
			}

			finishMarkerIdByEmployee.set(entry.employee.id, finishMarker.id);
			finishEntries.push({
				id: entry.employee.id,
				coords: finishMarker.config.coords,
				avatarUrl: finishMarker.config.markerIcon.data.avatarUrl,
				name: finishMarker.config.markerIcon.data.name,
				isDayClosed: entry.isDayClosed,
			});
		});

		const groupedFinishMarkerIds = new Set();
		const finishGroupMarkers = [];
		groupFinishes(finishEntries, FINISH_GROUP_RADIUS_METERS, { includeClosedDays: true }).forEach((group) => {
			if (!group.grouped)
			{
				return;
			}

			group.memberIds.forEach((employeeId) => {
				const markerId = finishMarkerIdByEmployee.get(employeeId);
				if (markerId)
				{
					groupedFinishMarkerIds.add(markerId);
				}
			});

			finishGroupMarkers.push({
				id: finishGroupMarkerId(group.memberIds),
				config: {
					coords: group.coords,
					markerIcon: { type: MarkerType.FINISH_GROUP, data: { members: group.members } },
					zIndex: FINISH_GROUP_Z_INDEX,
				},
			});
		});

		const layers = [];
		const markers = [];
		rendered.forEach((entry) => {
			layers.push(...entry.assets.routeLayers);
			const kept = groupedFinishMarkerIds.size > 0
				? entry.assets.checkInMarkers.filter((marker) => !groupedFinishMarkerIds.has(marker.id))
				: entry.assets.checkInMarkers;
			markers.push(...kept);
		});

		const bounds = members.reduce(
			(acc, member) => acc.concat(member.track.map((point) => [point.lat, point.lon])),
			[],
		);

		return {
			id,
			title,
			help,
			markers: [...markers, ...finishGroupMarkers],
			layers,
			clustering: null,
			grayscale: false,
			bounds,
			seed,
		};
	};

	// Three disjoint fresh routes, each winding: entry to the team mode, each in its own palette colour.
	const TEAM_ENTRY_MEMBERS = [
		{
			employee: TEAM_EMPLOYEES[0],
			track: teamTrack([[0, -150], [40, -125], [80, -150], [120, -125], [160, -150], [200, -125]], TEAM_NOW, 120),
			// The last check-in sits on the (120, -125) vertex, ~80 m short of the track end (200, -125):
			// beyond the 60 m END<->check-in coincide window of significant-events, so the finish avatar
			// stays at the end of the line instead of merging onto a mid-route check-in.
			markers: [teamManualMarker(2011, 80, -150, TEAM_NOW - 360), teamManualMarker(2012, 120, -125, TEAM_NOW - 180)],
		},
		{
			employee: TEAM_EMPLOYEES[1],
			track: teamTrack([[140, -60], [125, -20], [150, 20], [125, 60], [150, 100], [135, 140]], TEAM_NOW, 120),
			markers: [teamManualMarker(2021, 150, 20, TEAM_NOW - 360)],
		},
		{
			employee: TEAM_EMPLOYEES[2],
			track: teamTrack([[-20, 185], [20, 165], [60, 185], [100, 165], [140, 185], [180, 165]], TEAM_NOW, 120),
			markers: [teamManualMarker(2031, 60, 185, TEAM_NOW - 360)],
		},
	];

	// The shared corridor is deliberately WINDING (a zig-zag with sharp angles) so the
	// geometric pre-offset is exercised on curves, where self-intersection and the feather taper show.
	// Two routes run the winding corridor together (fanned out), then diverge at the top; a third crosses
	// it east-west (star). Diverging tails and the crosser stay at exact geometry.
	const TEAM_FANOUT_MEMBERS = [
		{
			employee: TEAM_EMPLOYEES[0],
			track: teamTrack([[0, 0], [35, 28], [70, -2], [105, 26], [140, -4], [175, 24], [220, -50]], TEAM_NOW, 120),
			markers: [],
		},
		{
			employee: TEAM_EMPLOYEES[1],
			track: teamTrack([[0, 12], [35, 40], [70, 10], [105, 38], [140, 8], [175, 36], [220, 90]], TEAM_NOW, 120),
			markers: [],
		},
		{
			employee: TEAM_EMPLOYEES[2],
			track: teamTrack([[100, -70], [100, -30], [100, 10], [100, 50], [100, 90]], TEAM_NOW, 120),
			markers: [],
		},
	];

	// One aged route (head older than 1 h) beside one fully fresh route, both winding: gradient + greying
	// vs solid.
	const TEAM_FRESHNESS_MEMBERS = [
		{
			employee: TEAM_EMPLOYEES[0],
			track: teamTrack([[0, -140], [40, -115], [80, -140], [120, -115], [160, -140], [200, -115]], TEAM_NOW, 1440),
			// Last (fresh) check-in on the (120, -115) vertex, ~80 m short of the track end (200, -115),
			// past the 60 m coincide window, so the finish avatar stays at the end of the aged line.
			markers: [teamManualMarker(2015, 80, -140, TEAM_NOW - 5000), teamManualMarker(2016, 120, -115, TEAM_NOW - 1000)],
		},
		{
			employee: TEAM_EMPLOYEES[1],
			track: teamTrack([[0, 120], [40, 145], [80, 120], [120, 145], [160, 120]], TEAM_NOW, 120),
			markers: [teamManualMarker(2025, 80, 120, TEAM_NOW - 200)],
		},
	];

	// Three winding routes converging within 30 m of one another from different bearings (so they group
	// without sharing a near-parallel run) -> a single group-finish icon. The third one has already closed
	// its day: in the command view its terminal is the same avatar as everyone else's, so it groups by the
	// same distance rule instead of standing apart under the finish-group icon.
	const TEAM_FINISH_GROUP_MEMBERS = [
		{
			employee: TEAM_EMPLOYEES[0],
			track: teamTrack([[0, 0], [50, 25], [100, 0], [160, 15], [200, 0]], TEAM_NOW, 120),
			markers: [],
		},
		{
			employee: TEAM_EMPLOYEES[1],
			track: teamTrack([[200, -200], [175, -150], [210, -100], [180, -50], [200, 12]], TEAM_NOW, 120),
			markers: [],
		},
		{
			employee: TEAM_EMPLOYEES[2],
			track: teamTrack([[360, 120], [320, 95], [285, 60], [245, 25], [200, -10]], TEAM_NOW, 120),
			markers: [],
			isDayClosed: true,
		},
	];

	// --- Extra scenario presets (P2 dev-seed). Solo route/stack cases fed through routePreset and
	// team cases through teamPreset, same production builders as the 14 above. ---

	// Two co-located check-ins land on the day's finish. Reused by the open-day (live tail on the
	// stack) and closed-day (a checkered-flag finish disc in the stack) variants: same geometry,
	// only the finish state differs.
	const STACK_FINISH_TRACK = teamTrack([[0, 0], [60, 0], [120, 0]], TEAM_NOW, 120);
	const STACK_FINISH_MARKERS = [
		seedMarker(801, MarkerKind.MANUAL, 118, 8, 90),
		seedMarker(802, MarkerKind.MANUAL, 122, -8, 60),
	];

	// Three manual check-ins crowd the start (all within 60 m of track[0]): the first folds into the
	// start point, the rest stack onto it -> a stack carrying the green start disc.
	const STACK_WITH_START_TRACK = teamTrack([[0, 0], [100, 0], [200, 0]], TEAM_NOW, 120);
	const STACK_WITH_START_MARKERS = [
		seedMarker(811, MarkerKind.MANUAL, 6, 6, 200),
		seedMarker(812, MarkerKind.MANUAL, 8, -6, 170),
		seedMarker(813, MarkerKind.MANUAL, 3, 8, 140),
	];

	// A manual check-in and an auto-STAY at the same spot but different times: the server keeps them
	// as two entities, so they stack (a numbered disc + an auto disc) instead of merging.
	const STACK_MANUAL_STAY_TRACK = teamTrack([[0, 0], [100, 0], [200, 0]], TEAM_NOW, 120);
	const STACK_MANUAL_STAY_MARKERS = [
		seedMarker(821, MarkerKind.MANUAL, 100, 0, 180),
		seedMarker(822, MarkerKind.STAY, 102, 5, 120, 1800),
	];

	// Six manual check-ins jammed into ~10 m: one stack of six, so the disc row overflows and the
	// marker falls back to a count.
	const STACK_OVERFLOW_TRACK = teamTrack([[0, 0], [100, 0], [200, 0]], TEAM_NOW, 120);
	const STACK_OVERFLOW_MARKERS = [
		seedMarker(831, MarkerKind.MANUAL, 100, 0, 360),
		seedMarker(832, MarkerKind.MANUAL, 103, 4, 300),
		seedMarker(833, MarkerKind.MANUAL, 97, -4, 240),
		seedMarker(834, MarkerKind.MANUAL, 101, 6, 180),
		seedMarker(835, MarkerKind.MANUAL, 99, -6, 120),
		seedMarker(836, MarkerKind.MANUAL, 102, 2, 60),
	];

	// A manual check-in merged with an auto-STAY (same place, near-same time): one MERGED entity, so
	// the map shows a single marker rather than two.
	const MERGED_MANUAL_STAY_TRACK = teamTrack([[0, 0], [100, 0], [200, 0]], TEAM_NOW, 120);
	const MERGED_MANUAL_STAY_MARKERS = [seedMarker(841, MarkerKind.MERGED, 100, 0, 150)];

	// The first event lands within 60 m of track[0], so it folds into the start point; an auto-STAY
	// follows mid-route.
	const FIRST_EVENT_AT_START_TRACK = teamTrack([[0, 0], [100, 0], [200, 0]], TEAM_NOW, 120);
	const FIRST_EVENT_AT_START_MARKERS = [
		seedMarker(851, MarkerKind.MANUAL, 30, 0, 250),
		seedMarker(852, MarkerKind.STAY, 100, 0, 150, 1800),
	];

	// Team on one sparse corridor: all three share the first three vertices (fanned out into a deck of
	// cards) and then diverge to their own, well-separated finishes.
	const TEAM_SHARED_RUN_MEMBERS = TEAM_EMPLOYEES.map((employee, index) => ({
		employee,
		track: teamTrack([[0, 0], [0, 300], [0, 600], [120 + (index * 170), 740]], TEAM_NOW, 200),
		markers: [],
	}));

	// Team mid-live-append: short, still-growing tracks of different lengths. Each re-run of the
	// scenario appends the next point, which the snapshot preset cannot animate; the help text carries
	// that behaviour.
	const TEAM_LIVE_APPEND_MEMBERS = [
		{
			employee: TEAM_EMPLOYEES[0],
			track: teamTrack([[0, 0], [0, 200], [0, 400]], TEAM_NOW, 200),
			markers: [],
		},
		{
			employee: TEAM_EMPLOYEES[1],
			track: teamTrack([[120, 0], [120, 200]], TEAM_NOW, 200),
			markers: [],
		},
	];

	// One day carrying everything the route drawing has to say, so the whole set can be judged in a
	// single frame instead of a preset at a time: a start, single check-ins the employee made, automatic
	// stops the app recorded by itself, three check-ins close enough together to collapse into one dot
	// cluster, and a stretch in the middle where the signal was lost while moving.
	//
	// Written as [north, east, secondsBeforeNow] offsets in metres, because that is what the builders
	// reason in: 80 m steps 120 s apart stay under both gap thresholds (150 m / 300 s) and draw solid,
	// while the one 566 m jump over 900 s crosses both and draws as the dashed bridge. Every check-in is
	// more than 60 m from either end of the track (COINCIDE_METERS), so nothing merges into the start or
	// the finish, and the three clustered ones sit within ~11 m of each other, well inside the 30 m that
	// collapses them.
	const COMPLEX_TRACK = [
		[0, 0, 2220],
		[80, 0, 2100],
		[160, 25, 1980],
		[240, 50, 1860],
		[320, 50, 1740],
		[400, 70, 1620],
		[480, 70, 1500],
		[560, 90, 1380],
		// Signal lost here and found again 566 m on, 15 minutes later.
		[1100, 260, 480],
		[1180, 280, 360],
		[1260, 280, 240],
		[1340, 300, 120],
		[1420, 300, 0],
	].map(([north, east, back]) => {
		const [lat, lon] = offsetPoint(north, east);

		return { lat, lon, time: TEAM_NOW - back };
	});

	const COMPLEX_MARKERS = [
		// Made by the employee: a filled dot.
		seedMarker(901, MarkerKind.MANUAL, 160, 25, 1980),
		// Recorded by the app on a stop: the same dot with its middle punched out.
		seedMarker(902, MarkerKind.STAY, 320, 50, 1740, 1800),
		// Three within ~11 m -> one dot cluster carrying "3".
		seedMarker(903, MarkerKind.MANUAL, 480, 70, 1500),
		seedMarker(904, MarkerKind.MANUAL, 485, 74, 1480),
		seedMarker(905, MarkerKind.MANUAL, 490, 66, 1460),
		// Past the gap: one of each again, so both drawings can be compared at the other end of the day.
		seedMarker(906, MarkerKind.MANUAL, 1180, 280, 360),
		seedMarker(907, MarkerKind.STAY, 1260, 280, 240, 900),
	];

	/**
	 * Deterministic map-state presets built entirely from the production route builders.
	 * @param {object} routeConfig backgroundLayer / mainLayer / dashLayer style options (same shape
	 *   as the orchestrator's routeConfig), plus gapThresholdSec / gapDistanceMeters.
	 * @returns {Array<{
	 *   id: string,
	 *   title: string,
	 *   help: string,
	 *   markers: Array<object>,
	 *   layers: Array<object>,
	 *   clustering: (object | null),
	 *   grayscale: boolean,
	 *   bounds: (Array<[number, number]> | null),
	 *   fitOptions?: object,
	 *   liveTailAnchor?: (object | null),
	 *   seed?: ({
	 *     scenarioId: string,
	 *     minSubordinates: number,
	 *     targetSubordinates?: number,
	 *     mode?: ('reset' | 'append'),
	 *     params?: object,
	 *   } | null),
	 * }>}
	 */
	const getMapStatePresets = (routeConfig) => [
		{
			id: 'empty',
			title: 'Пустая карта',
			help: 'Карта открыта, но показывать нечего: ни маршрутов, ни отметок, ни сотрудников. Так выглядит экран, когда за выбранный день нет ни одного чекина и геоданных.',
			markers: [],
			layers: [],
			clustering: null,
			grayscale: false,
			bounds: null,
			seed: makeSeed('empty-today', 0),
		},
		routePreset('complex-route-open', 'Сложный маршрут (день идёт)', { markers: COMPLEX_MARKERS, track: COMPLEX_TRACK, help: 'Один день со всем сразу, чтобы посмотреть набор целиком. Снизу вверх: зелёный старт с треугольником, сплошная точка — чекин, который сотрудник отметил сам, точка с выбитой серединой — авто-чекин на остановке, кружок с числом — кластер точек (три чекина в 11 метрах друг от друга), пунктирный мостик — участок, где связь потерялась на ходу, за ним снова ручной и авто. День не закрыт, поэтому в конце стоит капля сотрудника, приподнятая над точкой последнего чекина: точка — это место, капля — кто там. У всех одна обводка 4 пикселя наружу, и она переворачивается по теме.', seed: null }, routeConfig),
		routePreset('complex-route-closed', 'Сложный маршрут (день закрыт)', { markers: COMPLEX_MARKERS, track: COMPLEX_TRACK, opts: { isDayClosed: true }, help: 'Тот же день, но завершённый: вместо капли сотрудника в конце стоит финиш — тот же диск, что и старт, только с галочкой вместо треугольника. 24 пикселя заливки и обводка 4 наружу, как у кластера точек. Всё остальное — точки, авто-точки, кластер, разрыв — то же самое.', seed: null }, routeConfig),
		{
			id: 'single-employee',
			title: 'Список: 1 сотрудник',
			help: 'Обзор команды, в которой за день отметился только один сотрудник: на карте единственный аватар без кластеризации. Руководитель сразу видит, где находится этот человек.',
			markers: [employeeListMarker(EMPLOYEE, CENTER)],
			layers: [],
			clustering: null,
			grayscale: false,
			bounds: [CENTER],
			fitOptions: { maxZoom: 16 },
			seed: makeSeed('single-route-events', 0),
		},
		{
			id: 'team-cluster',
			title: 'Список: N + кластер (8+)',
			help: 'Обзор команды, где несколько сотрудников стоят рядом: на общем масштабе их аватары сворачиваются в один кружок-кластер со счётчиком. Так карта не превращается в кашу из перекрывающихся меток.',
			markers: TEAM.map((employee, index) => employeeListMarker(employee, scatterCoords(index))),
			layers: [],
			clustering: {},
			grayscale: false,
			bounds: [CENTER],
			fitOptions: { maxZoom: 15 },
			seed: makeSeed('list-cluster', 2, { targetSubordinates: 8 }),
		},
		routePreset('route-gaps', 'Маршрут с разрывами', { markers: GAP_MARKERS, track: GAP_TRACK, help: 'Дневной маршрут одного сотрудника, во время которого пропадала связь: участок без геоданных показан пунктирным мостиком между последней и первой известными точками. Помогает увидеть, где трек прервался.', seed: makeSeed('route-with-gaps', 0) }, routeConfig),
		routePreset('route-stacks', 'Стопки ×N', { markers: STACK_MARKERS, track: STACK_TRACK, help: 'Маршрут, на котором сотрудник несколько раз отметился в одном и том же месте: близкие по координатам чекины собираются в стопку с числом отметок. Так повторные визиты в одну точку не загромождают карту.', seed: makeSeed('route-stacks', 0) }, routeConfig),
		routePreset('route-scatter', 'Стопка из GPS-разброса', { markers: SCATTER_MARKERS, track: SCATTER_TRACK, help: 'Сотрудник отметился в одном месте несколько раз, но точки GPS легли с разбросом в несколько десятков метров. Такие чекины всё равно собираются в одну стопку по общему центру, а не рассыпаются на перекрывающиеся метки. Так разброс координат одной остановки не выглядит как несколько разных точек.', seed: makeSeed('route-scatter', 0, { params: { radius: 15 } }) }, routeConfig),
		routePreset('route-live-tail', 'Live-хвост', { markers: ROUTE_MARKERS, track: ROUTE_TRACK, opts: { liveActive: true }, help: 'Просмотр своего сегодняшнего, ещё не завершённого маршрута: последняя точка — не финиш, а живой хвост, который тянется за перемещением в реальном времени. День ещё идёт, и трек продолжает расти.', seed: makeSeed('single-route-events', 0) }, routeConfig),
		routePreset('route-day-closed', 'День закрыт / grayscale', { markers: ROUTE_MARKERS, track: ROUTE_TRACK, opts: { isDayClosed: true }, grayscale: true, help: 'Просмотр завершённого прошедшего дня: маршрут заканчивается финишной точкой, а вся карта обесцвечена и показана в оттенках серого. Так подчёркивается, что данные за этот день уже не обновляются.', seed: null }, routeConfig),
		routePreset('route-start-finish', 'Старт — финиш', { markers: ROUTE_MARKERS, track: ROUTE_TRACK, help: 'Завершённый дневной маршрут целиком: в начале трека — точка старта, в конце — финиш. Руководитель видит, откуда сотрудник начал день и где его закончил.', seed: makeSeed('single-route-events', 0) }, routeConfig),
		teamPreset('team-routes', 'Команда: маршруты', 'Обзор команды в командном режиме: за день с маршрутами отметились двое подчинённых и сам руководитель, и все их треки показаны на карте разом, каждый — своим цветом из палитры. Так руководитель сразу видит, кто где перемещался, не переключаясь между людьми по одному.', TEAM_ENTRY_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-routes', 2, { targetSubordinates: 2 }) }, routeConfig),
		teamPreset('team-fanout', 'Команда: разведение линий', 'Несколько сотрудников часть пути прошли по одной улице: чтобы линии не сливались в одну жирную полосу, на общем участке они разведены веером, как колода карт, и читаются раздельно. На изгибе общего коридора линия не утолщается, а на перекрёстке, где маршруты сходятся звездой, у пересекающего трека не появляется лишнего огрызка. Расходящиеся участки нарисованы точно, без сдвига.', TEAM_FANOUT_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-shared-run', 2, { targetSubordinates: 2 }) }, routeConfig),
		teamPreset('team-freshness', 'Команда: свежесть маршрутов', 'Маршруты команды с разной давностью последних точек: линия обрывается на границе последнего часа — всё, что старше, не рисуется вообще, поэтому тап по устаревшему участку больше не открывает траекторию. Оставшийся хвост равномерно выцветает по длине: у места обрыва он полностью прозрачный, у аватарки — плотный цвет сотрудника. Маркер последнего положения остаётся непрозрачным, так что сотрудник с полностью устаревшим треком виден на карте аватаркой без линии.', TEAM_FRESHNESS_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-stale', 2, { targetSubordinates: 2 }) }, routeConfig),
		teamPreset('team-finish-group', 'Команда: групповой финиш', 'Двое-трое сотрудников закончили перемещение почти в одной точке: вместо наложенных друг на друга аватаров карта показывает единый групповой значок с их фотографиями. Объединяет именно совпадение по месту — отдаление карты сотрудников не схлопывает, а завершённый день (у третьего участника он закрыт) попадает в группу наравне с идущими. Линии маршрутов при этом остаются видимыми, а по тапу можно выбрать конкретного человека.', TEAM_FINISH_GROUP_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-finish-group', 2, { targetSubordinates: 2 }) }, routeConfig),
		teamPreset('team-open-trajectory', 'Микрокоманды: открытие траектории', 'Командная витрина в режиме микрокоманд (тот же сценарий, что «Команда: маршруты»): у каждого подчинённого показаны только линия его цвета и маркер последнего положения — без промежуточных точек, стопок и стрелок. Тап по линии или по маркеру последнего положения открывает полную траекторию этого сотрудника: одиночный вид со значимыми точками (старт, авто-остановки, ручные чекины) и живым хвостом по обычным правилам. Крестик возвращает к команде — без перезагрузки и без смены даты, на том же кадре. Прежняя «изоляция сотрудника» заменена этим обратимым открытием траектории. Что вы должны увидеть: по тапу — переход к одному подробному маршруту; по крестику — возврат к прежней командной витрине.', TEAM_ENTRY_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-routes', 2, { targetSubordinates: 2 }) }, routeConfig),
		routePreset('stack-open-finish', 'Стопка с финишем открытого дня', { markers: STACK_FINISH_MARKERS, track: STACK_FINISH_TRACK, opts: { liveActive: true }, help: 'Открытый (ещё идущий) день, где сотрудник несколько раз отметился в одной точке и там же находится сейчас: повторные отметки собраны в стопку, а на ней — живой хвост маршрута («вы здесь», обновляется в реальном времени). Финиш дня ещё не зафиксирован.', seed: makeSeed('stack-open-finish', 0) }, routeConfig),
		routePreset('stack-closed-finish', 'Стопка с финишем закрытого дня', { markers: STACK_FINISH_MARKERS, track: STACK_FINISH_TRACK, opts: { isDayClosed: true }, help: 'Завершённый день, где последние отметки сошлись в одной точке: они собраны в стопку, а точку окончания дня отмечает диск с клетчатым флажком (финиш закрытого дня) поверх стопки. Фикстурный пример — данные для него не создаются кнопкой, потому что закрыть день с сервера нельзя.', seed: null }, routeConfig),
		routePreset('stack-with-start', 'Стопка со стартом', { markers: STACK_WITH_START_MARKERS, track: STACK_WITH_START_TRACK, help: 'Сотрудник несколько раз отметился прямо на старте дня: первая отметка сливается с точкой начала маршрута, а остальные собираются с ней в общую стопку. В стопке виден зелёный диск старта и номерные диски ручных отметок.', seed: makeSeed('stack-with-start', 0) }, routeConfig),
		routePreset('stack-manual-plus-stay', 'Стопка: ручной + авто-STAY (разные визиты)', { markers: STACK_MANUAL_STAY_MARKERS, track: STACK_MANUAL_STAY_TRACK, help: 'Ручная отметка и автоматическая остановка (STAY) пришлись на одно место, но в разное время: они не сливаются, а образуют стопку из двух дисков — номерного (ручная отметка) и авто (остановка).', seed: makeSeed('stack-manual-plus-stay', 0) }, routeConfig),
		routePreset('stack-overflow', 'Стопка ×5+ (усечение дисков)', { markers: STACK_OVERFLOW_MARKERS, track: STACK_OVERFLOW_TRACK, help: 'Пять и более отметок в одной точке: стопка не может показать все диски сразу, поэтому лишние сворачиваются, а на маркере остаётся счётчик общего числа отметок. Проверяет усечение дисков в переполненной стопке.', seed: makeSeed('stack-overflow', 0) }, routeConfig),
		routePreset('merged-manual-stay', 'Слияние ручного с авто-STAY', { markers: MERGED_MANUAL_STAY_MARKERS, track: MERGED_MANUAL_STAY_TRACK, help: 'Ручная отметка и автоматическая остановка (STAY) в одном месте и почти в одно время сливаются в одну сущность: на карте виден один маркер, а не два. Так близкие по месту и времени отметки не задваиваются.', seed: makeSeed('merged-manual-stay', 0, { params: { distance: 15 } }) }, routeConfig),
		routePreset('first-event-at-start', 'Первое событие у старта', { markers: FIRST_EVENT_AT_START_MARKERS, track: FIRST_EVENT_AT_START_TRACK, help: 'Первое событие дня пришлось вплотную к точке старта (ближе 60 м): отметка сливается с началом маршрута, и старт показывает сразу и точку запуска, и первое событие. Дальше по треку — остановка и финиш.', seed: makeSeed('first-event-at-start', 0) }, routeConfig),
		teamPreset('team-shared-run', 'Разреженный общий ран', 'Двое подчинённых и сам руководитель часть пути прошли по одному разреженному коридору: общий участок разведён веером, чтобы линии читались раздельно, а дальше маршруты расходятся к своим конечным точкам. Так виден и общий ход, и индивидуальные финиши.', TEAM_SHARED_RUN_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-shared-run', 2, { targetSubordinates: 2 }) }, routeConfig),
		teamPreset('team-live-append', 'Команда: живая достройка', 'Команда в режиме живой достройки маршрута: у подчинённых короткие, ещё растущие треки. Каждый повторный запуск этого кейса дописывает маршрутам следующую точку, не стирая уже созданное, — так на стенде воспроизводится постепенное поступление геоданных. Снимок-превью саму анимацию роста не показывает.', TEAM_LIVE_APPEND_MEMBERS, { nowSec: TEAM_NOW, seed: makeSeed('team-live-append', 1, { targetSubordinates: 2, mode: 'append' }) }, routeConfig),
	];

	module.exports = {
		getMapStatePresets,
	};
});
