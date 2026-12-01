/**
 * @module stafftrack/layout/check-in-v3/office-form/src/mini-map
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/mini-map', (require, exports, module) => {
	const { Type } = require('type');
	const { Component, Corner, Indent } = require('tokens');
	const { isEqual } = require('utils/object');
	const { PureComponent } = require('layout/pure-component');
	const { CheckInMap } = require('stafftrack/layout/check-in-v3/map');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { createTestIdGenerator } = require('utils/test');

	const MAP_HEIGHT = 160;
	const POINT_MARKER_ID = 'office-form-point';
	const POINT_MAX_ZOOM = 16;
	// The office is not saved yet, and the icon factory of the engine draws a plate only for a name it
	// was given: a point with neither id nor title stays a plain building pin.
	const NEW_OFFICE_ID = 0;
	const PERF_POINT_CONTEXT = 'office-form';

	const hasCoords = (coords) => Array.isArray(coords) && Type.isNumber(coords[0]) && Type.isNumber(coords[1]);

	class MiniMap extends PureComponent
	{
		#mapRef = null;

		/**
		 * @param {MiniMapProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'mini-map',
				context: this,
			});
		}

		componentWillReceiveProps(nextProps)
		{
			const isSamePoint = isEqual(this.props.coords, nextProps.coords);
			if (isSamePoint && this.props.photoUrl === nextProps.photoUrl)
			{
				return;
			}

			// An address cleared takes the map down with it, and the ref of an unmounted map leads nowhere.
			if (!hasCoords(nextProps.coords))
			{
				this.#mapRef = null;

				return;
			}

			this.#drawPoint(nextProps.coords, nextProps.photoUrl, !isSamePoint);
		}

		componentWillUnmount()
		{
			this.#mapRef = null;
		}

		// The slot stays mounted without a point: a component whose first render is null gets no native
		// view, and none of its later renders ever reach the screen.
		render()
		{
			return View(
				{
					testId: this.getTestId(),
				},
				hasCoords(this.props.coords) ? this.#renderMap() : null,
			);
		}

		#renderMap()
		{
			const { style } = this.props;

			return View(
				{
					testId: this.getTestId('frame'),
					interactable: true,
					style: {
						height: MAP_HEIGHT,
						overflow: 'hidden',
						borderRadius: Corner.M.toNumber(),
						marginHorizontal: Component.paddingLr.toNumber(),
						marginTop: Indent.XL.toNumber(),
						...style,
					},
				},
				CheckInMap({
					testId: this.getTestId('map'),
					perfPointContext: PERF_POINT_CONTEXT,
					onMapReady: this.#onMapReady,
					getMapCenterWithoutGeoPosition: this.#getMapCenter,
				}),
			);
		}

		#getMapCenter = () => this.props.coords;

		#onMapReady = ({ mapRef }) => {
			this.#mapRef = mapRef;
			this.#drawPoint(this.props.coords, this.props.photoUrl, true);
		};

		/**
		 * @param {number[]} coords
		 * @param {string|null|undefined} photoUrl
		 * @param {boolean} shouldFrame
		 */
		#drawPoint(coords, photoUrl, shouldFrame)
		{
			if (!this.#mapRef)
			{
				return;
			}

			this.#mapRef.clearMarkers();
			this.#mapRef.addMarkers([
				{
					id: POINT_MARKER_ID,
					config: {
						coords,
						markerIcon: {
							type: MarkerType.OFFICE,
							data: {
								officeId: NEW_OFFICE_ID,
								...(Type.isStringFilled(photoUrl) ? { avatarUrl: photoUrl } : {}),
							},
						},
					},
				},
			]);

			if (shouldFrame)
			{
				this.#mapRef.fitBounds([coords], { maxZoom: POINT_MAX_ZOOM });
			}
		}
	}

	module.exports = { MiniMap };
});
