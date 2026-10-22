/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/finish-group
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/finish-group', (require, exports, module) => {
	const { distanceMeters } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/route-segmenter');
	// FINISH_GROUP_RADIUS_METERS (TPL-02 #2) is defined in the map-thresholds contract module; re-exported
	// below so external importers (content/extension.js, map-testing-tool) keep resolving it from here.
	const { FINISH_GROUP_RADIUS_METERS } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-thresholds');

	const hasFiniteCoords = (finish) => Array.isArray(finish?.coords)
		&& Number.isFinite(finish.coords[0])
		&& Number.isFinite(finish.coords[1]);

	const centroidOf = (members) => {
		const lat = members.reduce((sum, member) => sum + member.coords[0], 0) / members.length;
		const lon = members.reduce((sum, member) => sum + member.coords[1], 0) / members.length;

		return [lat, lon];
	};

	/**
	 * Groups the finish avatars of open days that land within radiusMeters of each other into a
	 * single FINISH_GROUP marker. Mirrors the geo-grouping style of route-stacker but works across
	 * employees instead of within one route: it is what turns several people finishing at the same
	 * spot into one stacked-avatar icon.
	 *
	 * Rules:
	 *   - by default only ends of open days group; a closed-day (checker) finish never groups and passes
	 *     through as a single, so the chessboard finish is untouched;
	 *   - with includeClosedDays the day status is ignored and the distance is the only criterion. That is
	 *     what the team command view passes: its terminal marker is the employee avatar on every
	 *     day, closed ones included, so there is no checker left to keep out of a group;
	 *   - a group needs two or more members, a lone finish stays a single avatar;
	 *   - grouping wins over an individual finish at the same point (the caller drops the members'
	 *     single markers in favour of the one grouped marker).
	 *
	 * Pure: no map / device / network. The caller feeds the result into the map engine.
	 *
	 * @param {Array<{
	 *   id: number,
	 *   coords: [number, number],
	 *   avatarUrl?: string,
	 *   name?: string,
	 *   isDayClosed?: boolean,
	 * }>} finishes
	 * @param {number} [radiusMeters=FINISH_GROUP_RADIUS_METERS]
	 * @param {{ includeClosedDays?: boolean }} [options]
	 * The clustering is order-independent (single-linkage: connected components of the "two open finishes
	 * within radiusMeters" graph) and the group icon sits at the centroid of its members, so neither the
	 * grouping nor its coordinate depends on the order finishes arrive in - which changes with the
	 * freshness z-order sort upstream.
	 * @returns {Array<
	 *   | { grouped: true, coords: [number, number], members: Array<{ id: number, avatarUrl: string, name: string }>, memberIds: Array<number> }
	 *   | { grouped: false, finish: object }
	 * >}
	 */
	const groupFinishes = (finishes, radiusMeters = FINISH_GROUP_RADIUS_METERS, { includeClosedDays = false } = {}) => {
		const list = (Array.isArray(finishes) ? finishes : []).filter(hasFiniteCoords);
		const result = [];
		const staysSingle = (finish) => !includeClosedDays && finish.isDayClosed === true;

		// Closed-day finishes are chessboard checkers, not people still en route: never grouped. A caller
		// that draws them as ordinary avatars opts out of the rule with includeClosedDays.
		list
			.filter((finish) => staysSingle(finish))
			.forEach((finish) => result.push({ grouped: false, finish }));

		// The groupable finishes are clustered by single-linkage via union-find: any two within radiusMeters
		// end up in one cluster, transitively. Being the connected components of the proximity graph, the
		// clustering does not depend on input order (the previous greedy anchor flipped [A,B]+C vs {A,B,C}
		// with the order). Sorting by id only stabilises the member order inside a cluster.
		const groupable = list
			.filter((finish) => !staysSingle(finish))
			.sort((a, b) => a.id - b.id);

		const parent = groupable.map((_, index) => index);
		const find = (index) => {
			let root = index;
			while (parent[root] !== root)
			{
				root = parent[root];
			}
			let cursor = index;
			while (parent[cursor] !== root)
			{
				const next = parent[cursor];
				parent[cursor] = root;
				cursor = next;
			}

			return root;
		};
		const union = (a, b) => {
			parent[find(a)] = find(b);
		};

		for (let i = 0; i < groupable.length; i++)
		{
			for (let j = i + 1; j < groupable.length; j++)
			{
				if (distanceMeters(groupable[i].coords, groupable[j].coords) <= radiusMeters)
				{
					union(i, j);
				}
			}
		}

		const clusters = new Map();
		groupable.forEach((finish, index) => {
			const root = find(index);
			if (!clusters.has(root))
			{
				clusters.set(root, []);
			}
			clusters.get(root).push(finish);
		});

		clusters.forEach((members) => {
			if (members.length >= 2)
			{
				result.push({
					grouped: true,
					coords: centroidOf(members),
					members: members.map((member) => ({
						id: member.id,
						avatarUrl: member.avatarUrl,
						name: member.name,
					})),
					memberIds: members.map((member) => member.id),
				});
			}
			else
			{
				result.push({ grouped: false, finish: members[0] });
			}
		});

		return result;
	};

	module.exports = {
		groupFinishes,
		FINISH_GROUP_RADIUS_METERS,
	};
});
