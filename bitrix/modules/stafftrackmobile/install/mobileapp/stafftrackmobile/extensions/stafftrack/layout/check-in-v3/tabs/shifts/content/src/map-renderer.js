/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-renderer
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/map-renderer', (require, exports, module) => {
	const { MarkerType } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-type');
	const { getEmployeeMarkerId } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/marker-ids');
	const { upsertEmployeeInList } = require('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-list-model');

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
		 * The `isAuto` key is the map engine's contract for the dot under the avatar (location
		 * check-in/src/marker-icon-factory): it encodes the check-in type the same way the timeline row
		 * does - an auto check-in is a white dot with a blue ring, a manual one is solid blue.
		 * @param {{ id: number, name: string, avatar: string, lastCheckIn: { type: string } }} employee
		 * @param {{ latitude: number, longitude: number }} position
		 */
		renderCurrentLocation(employee, position)
		{
			this.#content.mapRef?.addMarkers([
				{
					id: this.#content.getCurrentLocationMarkerId(),
					config: {
						coords: [position.latitude, position.longitude],
						zIndex: CURRENT_LOCATION_Z_INDEX,
						overlay: true,
						markerIcon: {
							type: MarkerType.EMPLOYEE_AVATAR,
							data: {
								avatarUrl: employee.avatar,
								name: employee.name,
								id: employee.id,
								isAuto: employee.lastCheckIn?.type === MarkerType.AUTO_CHECK_IN,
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
			const employee = upsertEmployeeInList(content.employees, { userId, marker, cnt, user });

			if (content.search?.isActive() && !this.#passesActiveSearch(employee))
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
							},
						},
					},
				},
			]);

			content.setState({});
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
