/**
 * @module stafftrack/layout/check-in-v3/map
 */
jn.define('stafftrack/layout/check-in-v3/map', (require, exports, module) => {
	const { Map: MapView, EventType } = require('layout/ui/map');
	const { PerfPoint } = require('debug/prism');
	const { Geo, GeoStatus } = require('utils/geo');
	const { Feature } = require('stafftrack/feature');
	const { NO_RESULT, withDeadline, createCancellationToken } = require('stafftrack/check-in-v3/deadline');
	const { UnsupportedMapView } = require('stafftrack/layout/check-in-v3/unsupported-map-view');
	const { DisabledGeoView } = require('stafftrack/layout/check-in-v3/disabled-geo-view');

	const MAP_URL = '/mobile/location/check-in-map.php?mapEngine=maplibre';
	const GEO_REQUEST_DEADLINE_MS = 15_000;
	const GEO_PERMISSION_DEADLINE_MS = 180_000;
	const PAGE_CONFIRM_POINT = 'Page Confirm';
	const POSITION_WAIT_POINT = 'Position Wait';
	const UNMOUNTED_STATUS = 'unmounted';
	const LOCATION_SERVICES_OFF_STATUS = 'location services off';

	class CheckInMap extends LayoutComponent
	{
		#geoPosition = null;
		#mapCenterWithoutGeoPosition = null;
		#hasMapCenterWithoutGeoPositionAnswer = false;
		#geoDeniedStatus = null;
		#mapPageAwaitingInit = false;
		#isMounted = false;
		#geoRequestToken = null;
		/** @type {?PerfPoint} */
		#mapReadyPoint = null;
		#endedPoints = new Set();
		#isUnavailableReported = false;

		constructor(props)
		{
			super(props);

			this.mapRef = null;
			this.state = {
				isMapReady: false,
				isGeoDenied: false,
			};
		}

		componentDidMount()
		{
			this.#isMounted = true;

			BX.addCustomEvent('onAppActive', this.#onAppActive);

			if (!Feature.isCheckinMapSupported())
			{
				this.#reportUnavailable();

				return;
			}

			this.#mapReadyPoint = new PerfPoint('StaffTrack CheckIn Map Ready', this.props.perfPointContext).start();
			this.#mapReadyPoint.startPoint(PAGE_CONFIRM_POINT);
			this.#mapReadyPoint.startPoint(POSITION_WAIT_POINT);

			void this.#resolveMapCenterWithoutGeoPosition();
			void this.#requestGeoPosition();
		}

		componentWillUnmount()
		{
			this.#isMounted = false;
			this.#geoRequestToken?.cancel();
			BX.removeCustomEvent('onAppActive', this.#onAppActive);
			this.#endMapReadyPoint({ status: UNMOUNTED_STATUS });
		}

		render()
		{
			return View(
				{
					style: {
						flex: 1,
						alignItems: 'center',
						justifyContent: 'center',
					},
				},
				this.#renderContent(),
			);
		}

		#renderContent()
		{
			if (!Feature.isCheckinMapSupported())
			{
				return new UnsupportedMapView();
			}

			if (this.state.isGeoDenied)
			{
				return new DisabledGeoView();
			}

			return View(
				{
					style: {
						flex: 1,
						alignSelf: 'stretch',
					},
				},
				MapView({
					testId: this.props.testId,
					ref: this.bindMapRef,
					mapUrl: this.props.mapUrl ?? MAP_URL,
					isLoading: !this.state.isMapReady,
					loadingOverlayImageUri: this.props.loadingOverlayImageUri,
					onReceiveEvent: this.onReceiveEvent,
					showFitToLayers: this.props.showFitToLayers ?? false,
				}),
			);
		}

		bindMapRef = (ref) => {
			this.mapRef = ref;
		};

		onReceiveEvent = (event) => {
			if (event.eventType === EventType.PAGE_WITH_MAP_LOADED)
			{
				this.#endPoint(PAGE_CONFIRM_POINT);
				this.#mapPageAwaitingInit = true;
				this.#initializeMapWhenCenterKnown();
			}

			this.props.onMapEvent?.(event);
		};

		// The view the tab shows instead of the map sends the user into the system settings, so a return
		// from the background is the moment an enabled geolocation becomes askable again. It is also the
		// only way out of an attempt whose wait lapsed without an answer.
		#onAppActive = () => {
			if (!Feature.isCheckinMapSupported() || this.#geoPosition)
			{
				return;
			}

			void this.#requestGeoPosition();
		};

		async #requestGeoPosition()
		{
			const token = createCancellationToken();
			this.#geoRequestToken = token;

			const permissionStatus = await this.#readLocationPermission(token);

			if (!this.#isMounted || this.#geoRequestToken !== token || token.cancelled)
			{
				return;
			}

			if (permissionStatus && !permissionStatus.isLocationServiceEnabled)
			{
				this.#enterGeoDenied(LOCATION_SERVICES_OFF_STATUS);

				return;
			}

			const deadline = Geo.isLocationPermissionGranted(permissionStatus)
				? this.getGeoRequestDeadline()
				: this.getGeoPermissionDeadline();

			const position = await withDeadline(
				new Geo({ shouldShowAlert: false }).requestPosition(),
				deadline,
				token,
			);

			if (!this.#isMounted || this.#geoRequestToken !== token)
			{
				return;
			}

			// A lapsed wait is a failed attempt, not a geo status: read as a denial it would put the
			// geo-disabled view in front of a geolocation that is merely slow. The next resume asks again.
			if (position === NO_RESULT)
			{
				return;
			}

			const { status } = position;

			if (status !== GeoStatus.SUCCESS)
			{
				this.#enterGeoDenied(status);

				return;
			}

			this.#endPoint(POSITION_WAIT_POINT, { status });
			this.#geoPosition = [position.latitude, position.longitude];
			this.#geoDeniedStatus = null;

			if (this.state.isGeoDenied)
			{
				this.setState({ isGeoDenied: false });
			}

			this.#initializeMapWhenCenterKnown();
		}

		async #resolveMapCenterWithoutGeoPosition()
		{
			if (!this.props.getMapCenterWithoutGeoPosition)
			{
				return;
			}

			const mapCenter = await this.#readMapCenterWithoutGeoPosition();

			if (!this.#isMounted)
			{
				return;
			}

			this.#mapCenterWithoutGeoPosition = Array.isArray(mapCenter) ? mapCenter : null;
			this.#hasMapCenterWithoutGeoPositionAnswer = true;

			this.#initializeMapWhenCenterKnown();
			this.#applyGeoDenial();
		}

		/**
		 * @returns {Promise<?number[]>}
		 */
		async #readMapCenterWithoutGeoPosition()
		{
			try
			{
				return await this.props.getMapCenterWithoutGeoPosition();
			}
			catch (error)
			{
				console.error(error);

				return null;
			}
		}

		#enterGeoDenied(status)
		{
			this.#geoDeniedStatus = status;
			this.#applyGeoDenial();
		}

		#applyGeoDenial()
		{
			if (this.#geoDeniedStatus === null || this.#mapCenter() !== null)
			{
				return;
			}

			if (this.props.getMapCenterWithoutGeoPosition && !this.#hasMapCenterWithoutGeoPositionAnswer)
			{
				return;
			}

			this.#endMapReadyPoint({ status: this.#geoDeniedStatus });
			this.#mapPageAwaitingInit = false;
			this.setState({ isGeoDenied: true });
			this.#reportUnavailable();
		}

		#reportUnavailable()
		{
			if (this.#isUnavailableReported)
			{
				return;
			}

			this.#isUnavailableReported = true;
			this.props.onMapUnavailable?.();
		}

		#mapCenter()
		{
			return this.#mapCenterWithoutGeoPosition ?? this.#geoPosition;
		}

		/**
		 * @param {{ cancelled: boolean, cancel: function }} token
		 * @returns {Promise<?{
		 *     isLocationServiceEnabled: boolean,
		 *     isUserApproximatePermissionGranted: boolean,
		 *     isUserPrecisePermissionGranted: boolean,
		 * }>}
		 */
		async #readLocationPermission(token)
		{
			try
			{
				const status = await withDeadline(Geo.getLocationStatus(), this.getGeoRequestDeadline(), token);

				return status === NO_RESULT ? null : status;
			}
			catch (error)
			{
				console.error(error);

				return null;
			}
		}

		/**
		 * @returns {number}
		 */
		getGeoRequestDeadline()
		{
			return this.props.geoRequestDeadline ?? GEO_REQUEST_DEADLINE_MS;
		}

		/**
		 * @returns {number}
		 */
		getGeoPermissionDeadline()
		{
			return this.props.geoPermissionDeadline ?? GEO_PERMISSION_DEADLINE_MS;
		}

		// The map page hides everything it draws while it stands on the portal region point it falls back
		// to (ci-stand-in-center), and only a framing carrying real coordinates reveals it. A map with no
		// data layer never sends one, so the centre has to arrive with INIT_MAP itself.
		#initializeMapWhenCenterKnown()
		{
			const mapCenter = this.#mapCenter();

			if (!this.#mapPageAwaitingInit || !mapCenter)
			{
				return;
			}

			this.#mapPageAwaitingInit = false;
			this.mapRef?.initMap({ mapCenter });
			this.setState({ isMapReady: true });
			this.#endMapReadyPoint();
			this.props.onMapReady?.({ mapRef: this.mapRef, mapCenter });
		}

		#endMapReadyPoint(extra = {})
		{
			this.#endPoint(PAGE_CONFIRM_POINT, extra);
			this.#endPoint(POSITION_WAIT_POINT, extra);
			this.#mapReadyPoint?.end();
			this.#mapReadyPoint = null;
		}

		#endPoint(name, extra = {})
		{
			if (this.#endedPoints.has(name))
			{
				return;
			}

			this.#endedPoints.add(name);
			this.#mapReadyPoint?.endPoint(name, extra);
		}
	}

	module.exports = {
		CheckInMap: (props) => new CheckInMap(props),
	};
});
