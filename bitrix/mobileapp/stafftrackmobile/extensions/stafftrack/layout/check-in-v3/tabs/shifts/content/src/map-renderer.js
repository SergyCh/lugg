/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-renderer
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-renderer', (require, exports, module) => {
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { getEmployeeMarkerId } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const {
		upsertEmployeeInList,
		applyLivePoint,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-list-model');
	const {
		buildEmployeeListMarker,
		latestLivePoint,
	} = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/live-position');

	// Keeps the "you are here" marker above every route check-in marker (their zIndex is the route index).
	const CURRENT_LOCATION_Z_INDEX = 100000;

	class CheckInMapRenderer
	{
		#content;

		constructor(content)
		{
			this.#content = content;
		}

		/**
		 * Draws (or moves) the "you are here" marker. It is an overlay marker (config.overlay),
		 * so it is not a terminal route marker: it stays on the map outside clustering and never
		 * merges into a cluster badge. The route polyline is owned by clustering and stops at the
		 * last real check-in; the live dashed tail from that point to here is drawn separately.
		 * `isAuto` used to style a dot under the avatar, encoding the check-in type the way the timeline
		 * row does. The design retired that dot and gave its place to the count badge, so the key is still
		 * sent (marker-icon-factory keeps accepting it) but nothing draws it today. `checkInCount` is what
		 * the pin now shows: how many check-ins this employee has for the day on screen.
		 * The `animate` key is the engine's contract for the move itself: re-adding this id is a move
		 * in place, and the engine walks the marker to the new coordinate instead of teleporting it.
		 * It is ignored when the marker is created, so the first fix still draws instantly.
		 * @param {{ id: number, name: string, avatar: string, checkInsCount: number, lastCheckIn: { type: string } }} employee
		 * @param {{ latitude: number, longitude: number }} position
		 */
		renderCurrentLocation(employee, position)
		{
			this.#content.mapRef?.addMarkers([
				{
					id: this.#content.getCurrentLocationMarkerId(),
					config: {
						coords: [position.latitude, position.longitude],
						animate: true,
						zIndex: CURRENT_LOCATION_Z_INDEX,
						overlay: true,
						markerIcon: {
							type: MarkerType.EMPLOYEE_AVATAR,
							data: {
								avatarUrl: employee.avatar,
								name: employee.name,
								id: employee.id,
								isAuto: employee.lastCheckIn?.type === MarkerType.AUTO_CHECK_IN,
								checkInCount: employee.checkInsCount,
								// "You are here" is live by definition - the halo breathes.
								live: true,
							},
						},
					},
				},
			]);
		}

		/**
		 * Removes the "you are here" overlay marker. The route polyline is unaffected - it is
		 * owned by clustering and already stops at the last real check-in. The live dashed tail
		 * layer is removed separately by the content component.
		 */
		removeCurrentLocationMarker()
		{
			this.#content.mapRef?.removeMarkers([this.#content.getCurrentLocationMarkerId()]);
		}

		applyMarkerFromPush({ userId, marker, cnt, user })
		{
			if (!marker)
			{
				return;
			}

			const content = this.#content;
			if (!content.subscribedUserIds.includes(Number(userId)))
			{
				return;
			}

			const employee = upsertEmployeeInList(content.employees, { userId, marker, cnt, user });

			if (content.search?.hasSearchText() && !this.#passesActiveSearch(employee))
			{
				return;
			}

			content.mapRef?.addMarkers([
				{
					id: getEmployeeMarkerId(userId),
					config: {
						coords: employee.lastCheckIn.coords,
						markerIcon: {
							type: MarkerType.EMPLOYEE_AVATAR,
							data: {
								avatarUrl: employee.avatar,
								name: employee.name,
								id: userId,
								isAuto: employee.lastCheckIn?.type === MarkerType.AUTO_CHECK_IN,
								checkInCount: employee.checkInsCount,
							},
						},
					},
				},
			]);

			content.setState({});
		}

		/**
		 * Moves an employee's marker onto the freshest technical point a push carries. Such a point is
		 * not a check-in: it made no marker on the server, it is in no daily total and the timeline never
		 * shows it, so the card of the employee - address, time, type, count - is left exactly as their
		 * last check-in left it and the coordinate of the marker is the whole of what changes.
		 *
		 * The move is sent unanimated, as the check-in path above sends its own: a batch of points is
		 * gathered over minutes and carries the employee a street or a district onward, which is a jump
		 * and not the step of a marker being walked.
		 *
		 * @param {{ userId: number, points: Array<{ lat: number, lon: number, time: number }> }} push
		 */
		applyLivePointFromPush({ userId, points })
		{
			const content = this.#content;
			const employee = applyLivePoint(content.employees, { userId, point: latestLivePoint(points) });

			if (!employee || (content.search?.hasSearchText() && !this.#passesActiveSearch(employee)))
			{
				return;
			}

			// An empty context, not a missing one: this path draws a colleague and never the user - own
			// batches are dropped by selectMapPush - so the position of the session, which is the user's
			// own, has no say here. The marker stands on the point the push carried and wears no ring.
			content.mapRef?.addMarkers([buildEmployeeListMarker(employee, {})]);
		}

		#passesActiveSearch(employee)
		{
			const content = this.#content;
			if (!content.search.matchesEmployee(employee))
			{
				return false;
			}

			if (content.state.isSearchResultEmpty)
			{
				content.mapRef?.enableClustering({ animated: true });
				content.setState({ isSearchResultEmpty: false });
			}

			return true;
		}
	}

	module.exports = {
		CheckInMapRenderer,
	};
});
