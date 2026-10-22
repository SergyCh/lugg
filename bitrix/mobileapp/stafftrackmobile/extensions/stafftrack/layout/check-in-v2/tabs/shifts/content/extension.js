/**
 * @module stafftrack/layout/check-in-v2/tabs/shifts/content
 */
jn.define('stafftrack/layout/check-in-v2/tabs/shifts/content', (require, exports, module) => {
	const { Map, EventType } = require('layout/ui/map');
	const { Indent, Color, Component } = require('tokens');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { BadgeButton, BadgeButtonDesign, BadgeButtonSize } = require('ui-system/blocks/badges/button');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Text2, Text3 } = require('ui-system/typography/text');
	const { BBCodeText } = require('ui-system/typography/bbcodetext');
	const { Loc } = require('loc');
	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { MarkerType } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/marker-type');
	const { TimelineBottomSheet } = require('stafftrack/check-in-v2/timeline');
	const { AutoCheckInAggregator, AutoCheckInType } = require('stafftrack/check-in-v2/auto-check-in/aggregator');
	const { ClusterEmployeesBox } = require('stafftrack/check-in-v2/cluster-employees');
	const { CheckInBox } = require('stafftrack/layout/check-in-v2/box');
	const { DisabledCheckInView } = require('stafftrack/layout/check-in-v2/disabled-view');
	const { DisabledGeoView } = require('stafftrack/layout/check-in-v2/disabled-geo-view');
	const { UnsupportedMapView } = require('stafftrack/layout/check-in-v2/unsupported-map-view');
	const { Feature } = require('stafftrack/feature');
	const { Geo, GeoStatus } = require('utils/geo');
	const { MoreMenu } = require('stafftrack/check-in-v2/more-menu');
	const { stubImageUri } = require('stafftrack/layout/check-in-v2/tabs/shifts/stub');
	const { Type } = require('type');
	const { withCurrentDomain } = require('utils/url');
	const { PullHandler } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/pull');
	const { showErrorToast } = require('toast');
	const { DialogOpener } = require('im/messenger/api/dialog-opener');
	const { formatTime } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/utils');
	const { Search } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/search');
	const { SearchEmptyState } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/search-empty-state');
	const { DateFilter } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/date-filter');
	const { getMapData, getEmployeeRoute } = require('stafftrack/layout/check-in-v2/tabs/shifts/content/src/api');
	const { Notify } = require('notify');

	const VIEW_MODE = {
		EMPLOYEE_LIST: 'employeeList',
		EMPLOYEE_ROUTE: 'employeeRoute',
	};

	const ROUTE_STATUS = {
		IDLE: 'idle',
		LOADING: 'loading',
		READY: 'ready',
	};

	const BoundsPaddingToFit = {
		DEFAULT: [20, 50, 80, 20],
		SEARCH: [20, 50, 250, 20],
	};

	const ENTITY_TYPE_MANUAL = 1;
	const ENTITY_TYPE_AUTO = 2;

	const BOTTOM_BUTTON_HEIGHT = 58;
	const BOTTOM_BUTTON_AVATAR_SIZE = 32;

	class Content extends LayoutComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'shifts',
			});

			this.geo = new Geo();
			this.geoStatus = null;
			this.geoPosition = null;

			this.state = {
				isDisabled: this.props.preloadData.isEnabledBySettings !== true,
				isGeoDisabled: false,
				isLoading: true,
				isSearchResultEmpty: false,
				viewMode: VIEW_MODE.EMPLOYEE_LIST,
				selectedEmployeeId: null,
				isMapReady: false,
				routeStatus: ROUTE_STATUS.IDLE,
			};

			/** @type {Map} */
			this.mapRef = null;

			/** @type {Search} */
			this.search = null;

			/** @type {DateFilter} */
			this.dateFilter = null;

			this.employees = [];
			this.hasSubordinates = false;
			this.isWesternPortal = true;
			this.aggregator = new AutoCheckInAggregator();
			this.pullHandler = new PullHandler(this);

			this.routeConfig = {
				backgroundLayer: {
					color: Color.base8.toHex(),
					weight: 6,
					opacity: 1,
				},
				mainLayer: {
					color: Color.accentMainLink.toHex(),
					weight: 4,
					dashArray: '16, 8',
					opacity: 1,
				},
			};

			this.isBottomTabActive = true;
			this.isTopTabActive = true;

			this.subscribeToPullEvent = this.#subscribeToPullEvent.bind(this);
			this.requestGeo = this.#requestGeo.bind(this);
		}

		componentDidMount()
		{
			this.#setRightButtons();

			BX.addCustomEvent('check-in-settings:enabled', this.#onCheckInEnabled);
			BX.addCustomEvent('check-in-settings:disabled', this.#onCheckInDisabled);
			BX.addCustomEvent('onTabsSelected', this.#onBottomTabSelected);
			BX.addCustomEvent('stafftrack.check-in-v2.tabs:onTabSelected', this.#onTopTabSelected);

			if (Feature.isCheckinMapSupported() && !this.state.isDisabled)
			{
				void this.#requestGeo();
			}
		}

		componentWillUnmount()
		{
			this.#unsubscribeFromEvents();
		}

		#unsubscribeFromEvents()
		{
			BX.removeCustomEvent('onPullEvent-stafftrack', this.subscribeToPullEvent);
			BX.removeCustomEvent('onAppActive', this.requestGeo);
		}

		#setRightButtons()
		{
			const { parentWidget } = this.props;
			const { isDisabled, isGeoDisabled, isLoading } = this.state;

			parentWidget.setRightButtons(
				[
					!isDisabled && !isGeoDisabled && !isLoading && this.search?.getSearchButton(),
					!isDisabled && !isGeoDisabled && !isLoading && this.dateFilter?.getDateFilterButton(),
					{
						type: Icon.MORE.getIconName(),
						callback: () => {
							this.moreMenu ??= new MoreMenu({ layoutWidget: parentWidget });
							this.moreMenu.show();
						},
					},
				].filter(Boolean),
			);
		}

		#onBottomTabSelected = (tabId) => {
			this.isBottomTabActive = tabId === 'check-in';
		};

		#onTopTabSelected = ({ tabId, changed }) => {
			if (changed)
			{
				this.isTopTabActive = tabId === 'shifts';
			}
		};

		#onCheckInEnabled = () => {
			this.geoStatus = null;
			void this.#requestGeo();
		};

		#onCheckInDisabled = () => {
			this.#unsubscribeFromEvents();
			this.setState({ isDisabled: true }, () => this.#setRightButtons());
		};

		async #requestGeo()
		{
			if (!this.isBottomTabActive || !this.isTopTabActive)
			{
				return;
			}

			BX.removeCustomEvent('onAppActive', this.requestGeo);

			const { status, latitude, longitude } = await this.geo.requestPosition();
			if (status !== this.geoStatus)
			{
				this.geoStatus = status;

				if (status === GeoStatus.SUCCESS)
				{
					this.geoPosition = { latitude, longitude };
					void this.#init();
				}
				else
				{
					this.setState(
						{
							isDisabled: false,
							isGeoDisabled: true,
						},
						() => this.#setRightButtons(),
					);
				}
			}

			BX.addCustomEvent('onAppActive', this.requestGeo);
		}

		async #init()
		{
			await this.loadMapData();

			this.dateFilter = new DateFilter({
				isWesternPortal: this.isWesternPortal,
				onSelect: () => this.#reloadMap(),
				onReset: () => this.#reloadMap(),
			});

			if (this.hasSubordinates)
			{
				this.search = new Search({
					layout: this.props.parentWidget,
					onShow: this.#onSearchShow,
					onHide: this.#onSearchHide,
					onSearch: this.#onSearchChange,
					onCancel: this.#onSearchReset,
				});
			}

			BX.addCustomEvent('onPullEvent-stafftrack', this.subscribeToPullEvent);

			this.setState(
				{
					isDisabled: false,
					isGeoDisabled: false,
					isLoading: false,
				},
				() => {
					this.#setRightButtons();
					this.showEmployeeList();
				},
			);
		}

		async #reloadMap()
		{
			const timestamp = this.dateFilter.isTodaySelected() ? 0 : this.dateFilter.getSelectedTimestamp();
			void Notify.showIndicatorLoading();
			try
			{
				await this.loadMapData(timestamp);
			}
			finally
			{
				Notify.hideCurrentIndicator();
			}

			this.#setRightButtons();
			this.showEmployeeList();
		}

		#onSearchShow = () => this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.SEARCH });

		#onSearchHide = () => this.mapRef?.updateSettings({ fitBoundsPadding: BoundsPaddingToFit.DEFAULT });

		#onSearchChange = () => {
			this.#setRightButtons();
			this.#showFilteredEmployees();
		};

		#onSearchReset = () => {
			this.#setRightButtons();
			this.#onSearchHide();
			this.setState({ isSearchResultEmpty: false }, () => this.showEmployeeList());
		};

		#showFilteredEmployees(toFitBounds = true)
		{
			this.mapRef?.clearMarkers();
			this.mapRef?.clearLayers();
			this.mapRef?.disableClustering();

			const filteredEmployees = this.employees.filter((employee) => this.search.matchesEmployee(employee));
			if (!Type.isArrayFilled(filteredEmployees))
			{
				this.setState({
					isSearchResultEmpty: true,
					viewMode: VIEW_MODE.EMPLOYEE_LIST,
					selectedEmployeeId: null,
				});

				return;
			}

			this.mapRef?.addMarkers(filteredEmployees.map((employee) => this.#createEmployeeListMarker(employee)));
			this.mapRef?.enableClustering({ animated: true });
			if (toFitBounds)
			{
				this.mapRef?.fitBounds(filteredEmployees.map((employee) => employee.lastCheckIn.coords));
			}

			this.setState({
				isSearchResultEmpty: false,
				viewMode: VIEW_MODE.EMPLOYEE_LIST,
				selectedEmployeeId: null,
			});
		}

		#subscribeToPullEvent(command, params)
		{
			this.pullHandler.handle(command, params);
		}

		#createEmployeeListMarker(employee)
		{
			const { type, time, coords } = employee.lastCheckIn;

			return {
				id: this.getEmployeeMarkerId(employee.id),
				config: {
					coords,
					markerIcon: {
						type: type === MarkerType.AUTO_CHECK_IN ? MarkerType.LAST_AUTO_CHECK_IN : MarkerType.LAST_CHECK_IN,
						data: {
							time,
							id: employee.id,
							name: employee.name,
							avatarUrl: employee.avatar,
							checkInCount: employee.checkInsCount,
						},
					},
				},
			};
		}

		async loadMapData(timestamp = 0)
		{
			const { checkIns, hasSubordinates, isWesternPortal } = await getMapData(timestamp);

			this.employees = checkIns.map((checkIn) => {
				const date = new Date(checkIn.dateCreate);
				const time = formatTime(date);
				const type = checkIn.entityType === ENTITY_TYPE_MANUAL ? MarkerType.CHECK_IN : MarkerType.AUTO_CHECK_IN;
				const user = checkIn.user[0] || {};

				return {
					id: user.id,
					checkInId: checkIn.id,
					name: user.fullName,
					firstName: user.name || '',
					lastName: user.lastName || '',
					secondName: user.secondName || '',
					position: user.workPosition || '',
					avatar: user.avatarSize100 ? withCurrentDomain(user.avatarSize100) : '',
					lastCheckIn: {
						coords: [checkIn.latitude, checkIn.longitude],
						address: checkIn.address || '',
						time,
						type,
					},
					checkIns: [],
					checkInsCount: checkIn.totalCountByDay,
				};
			});
			this.hasSubordinates = hasSubordinates;
			this.isWesternPortal = isWesternPortal;
		}

		render()
		{
			if (!Feature.isCheckinMapSupported())
			{
				return new UnsupportedMapView();
			}

			const { isDisabled, isGeoDisabled, isMapReady } = this.state;

			if (isDisabled)
			{
				return new DisabledCheckInView({ onCheckInEnabled: this.#onCheckInEnabled });
			}

			if (isGeoDisabled)
			{
				return new DisabledGeoView();
			}

			return View(
				{
					style: {
						height: '100%',
						overflow: 'visible',
					},
					resizableByKeyboard: true,
				},
				Map({
					ref: this.bindMapRef,
					mapUrl: '/mobile/location/check-in-map.php',
					isLoading: !isMapReady,
					loadingOverlayImageUri: stubImageUri,
					onReceiveEvent: this.onReceiveEvent,
				}),
				...this.renderBottomButtons(),
				this.shouldShowSearchEmptyState() && SearchEmptyState(),
			);
		}

		bindMapRef = (ref) => {
			this.mapRef = ref;
		};

		onReceiveEvent = async (event) => {
			const { data, eventType } = event;

			switch (eventType)
			{
				case EventType.PAGE_WITH_MAP_LOADED:
					this.initializeMap();
					break;
				case EventType.MARKER_CLICKED:
					await this.handleMarkerClick(data);
					break;
				case EventType.CLUSTER_CLICKED:
					await this.handleClusterClick(data);
					break;
				default:
			}
		};

		initializeMap()
		{
			const mapProps = {
				fitBoundsPadding: BoundsPaddingToFit.DEFAULT,
			};
			if (this.geoPosition)
			{
				mapProps.mapCenter = [this.geoPosition.latitude, this.geoPosition.longitude];
			}

			this.mapRef?.initMap(mapProps);
			this.setState({ isMapReady: true }, () => this.showEmployeeList());
		}

		showEmployeeList(toFitBounds = true)
		{
			if (this.state.isLoading || !this.state.isMapReady)
			{
				return;
			}

			if (this.search?.isActive())
			{
				this.#showFilteredEmployees(toFitBounds);

				return;
			}

			this.mapRef?.clearMarkers();
			this.mapRef?.clearLayers();
			this.mapRef?.enableClustering({ animated: false });

			const employeeMarkers = [];
			const employeeCoords = [];

			this.employees.forEach((employee) => {
				employeeMarkers.push(this.#createEmployeeListMarker(employee));
				employeeCoords.push(employee.lastCheckIn.coords);
			});

			if (Type.isArrayFilled(employeeMarkers))
			{
				this.mapRef?.addMarkers(employeeMarkers);
			}
			this.mapRef?.enableClustering({ animated: true });
			if (toFitBounds && employeeCoords.length > 0)
			{
				this.mapRef?.fitBounds(employeeCoords);
			}

			this.setState({
				viewMode: VIEW_MODE.EMPLOYEE_LIST,
				selectedEmployeeId: null,
				isMapReady: true,
			});
		}

		showEmployeeRoute(employeeId, { clusterMarkerIds } = {})
		{
			const employee = this.getEmployeeById(employeeId);
			if (!employee)
			{
				return;
			}

			this.search?.close();

			this.setState(
				{
					viewMode: VIEW_MODE.EMPLOYEE_ROUTE,
					selectedEmployeeId: employeeId,
					routeStatus: ROUTE_STATUS.LOADING,
				},
				() => this.#loadAndRenderRoute(employee, clusterMarkerIds),
			);
		}

		async #loadAndRenderRoute(employee, clusterMarkerIds)
		{
			this.mapRef?.clearLayers();

			if (clusterMarkerIds)
			{
				this.mapRef?.updateClusterIcon(clusterMarkerIds, true);
			}
			else
			{
				this.mapRef?.addMarkers([
					{
						id: this.getEmployeeMarkerId(employee.id),
						config: {
							coords: employee.lastCheckIn.coords,
							markerIcon: {
								type: employee.lastCheckIn.type === MarkerType.AUTO_CHECK_IN
									? MarkerType.LAST_AUTO_CHECK_IN
									: MarkerType.LAST_CHECK_IN,
								data: {
									avatarUrl: employee.avatar,
									name: employee.name,
									id: employee.id,
									time: employee.lastCheckIn.time,
									checkInCount: employee.checkInsCount,
									loading: true,
								},
							},
						},
					},
				]);
			}

			const routeData = await this.loadEmployeeRoute(employee.id);
			// eslint-disable-next-line no-param-reassign
			employee.checkIns = routeData.checkIns;
			// eslint-disable-next-line no-param-reassign
			employee.checkInsCount = employee.checkIns.length;
			// eslint-disable-next-line no-param-reassign
			employee.isDayClosed = routeData.isDayClosed;

			this.mapRef?.disableClustering();

			this.mapRef?.clearMarkers();

			const routePoints = employee.checkIns.map((checkIn) => checkIn.coords);

			this.mapRef?.addLayers([
				{
					id: 'route-background',
					config: {
						type: 'polyline',
						points: routePoints,
						options: this.routeConfig.backgroundLayer,
					},
				},
				{
					id: 'route-main',
					config: {
						type: 'polyline',
						points: routePoints,
						options: this.routeConfig.mainLayer,
					},
				},
			]);

			const checkInMarkers = [];
			const routeMarkerIds = [];
			const checkInCount = employee.checkIns.length;

			employee.checkIns.forEach((checkIn, index) => {
				const isAutoCheckIn = this.#isAutoMarkerType(checkIn.type);
				const isLastCheckIn = index === checkInCount - 1;
				const markerId = this.getCheckInMarkerId(employee.id, checkIn.id, isAutoCheckIn);
				const iconConfig = {
					type: this.getCheckInType(checkIn, index, checkInCount),
					data: {
						time: checkIn.time,
					},
				};

				if (isLastCheckIn)
				{
					iconConfig.data.avatarUrl = employee.avatar;
					iconConfig.data.name = employee.name;
					iconConfig.data.id = employee.id;
					iconConfig.data.isDayClosed = employee.isDayClosed;
				}

				routeMarkerIds.push(markerId);
				checkInMarkers.push({
					id: markerId,
					config: {
						coords: checkIn.coords,
						markerIcon: iconConfig,
						zIndex: index,
					},
				});
			});

			this.mapRef?.enableClustering({
				animated: true,
				mode: 'route',
				routeMarkerIds,
				routeLayerIds: ['route-background', 'route-main'],
				maxClusterRadius: 45,
			});
			this.mapRef?.fitBounds(routePoints);
			this.mapRef?.addMarkers(checkInMarkers);
			this.mapRef?.fitToLayers();

			this.setState({ routeStatus: ROUTE_STATUS.READY });
		}

		async loadEmployeeRoute(employeeId)
		{
			const response = await getEmployeeRoute(employeeId, this.dateFilter.getSelectedTimestamp());
			if (!response)
			{
				showErrorToast(
					{ message: Loc.getMessage('M_STAFFTRACK_CHECK_IN_TOAST_ERROR') },
					this.props.parentWidget,
				);

				return { checkIns: [], isDayClosed: false };
			}

			const aggregated = this.aggregator.aggregate(response.route);
			const isDayClosed = response.isDayClosed === true;

			const checkIns = aggregated.map((checkIn) => {
				const date = new Date(checkIn.dateCreate);
				const time = formatTime(date);
				const type = this.#getMarkerType(checkIn);

				return {
					id: checkIn.id,
					coords: [checkIn.latitude, checkIn.longitude],
					time,
					type,
				};
			});

			return { checkIns, isDayClosed };
		}

		getCheckInType(checkIn, index, checkInCount)
		{
			const isAutoType = checkIn.type === MarkerType.AUTO_CHECK_IN
				|| checkIn.type === MarkerType.TRANSIT_AUTO_CHECK_IN;

			if (index === 0)
			{
				return isAutoType ? MarkerType.FIRST_AUTO_CHECK_IN : MarkerType.FIRST_CHECK_IN;
			}

			if (checkInCount === index + 1)
			{
				return isAutoType ? MarkerType.LAST_AUTO_CHECK_IN : MarkerType.LAST_CHECK_IN;
			}

			return checkIn.type;
		}

		async handleMarkerClick(data)
		{
			if (this.state.routeStatus === ROUTE_STATUS.LOADING)
			{
				return;
			}

			const { markerId } = data;

			if (this.isEmployeeMarker(markerId))
			{
				const employeeId = parseInt(markerId.replace('employee-', ''), 10);
				await this.showEmployeeRoute(employeeId);
			}
			else
			{
				const employeeId = this.#getEmployeeIdFromCheckInMarker(markerId);
				await this.#onCheckInsButtonClick(markerId, employeeId);
			}
		}

		async handleClusterClick(data)
		{
			const { markerIds } = data;
			const { parentWidget } = this.props;

			const employeeMarkerIds = markerIds.filter((id) => this.isEmployeeMarker(id));

			if (employeeMarkerIds.length > 0)
			{
				const employees = employeeMarkerIds
					.map((id) => this.employees.find((emp) => emp.id === parseInt(id.replace('employee-', ''), 10)))
					.filter(Boolean);

				if (employees.length === 0)
				{
					return;
				}

				const knownAddress = employees.find((emp) => emp.lastCheckIn?.address)?.lastCheckIn?.address;

				await ClusterEmployeesBox.open({
					employees,
					coords: employees[0]?.lastCheckIn?.coords,
					address: knownAddress,
					widget: parentWidget,
					onEmployeeSelect: (employeeId) => this.showEmployeeRoute(
						employeeId,
						{ clusterMarkerIds: markerIds },
					),
				});

				return;
			}

			// Check-in markers cluster (route mode): open timeline scrolled to the first check-in
			const firstMarkerId = markerIds[0];
			if (!firstMarkerId)
			{
				return;
			}

			const employeeId = this.#getEmployeeIdFromCheckInMarker(firstMarkerId);
			const selectedItemId = firstMarkerId.split('-').slice(-1)[0];

			TimelineBottomSheet.open({
				userId: employeeId,
				timestamp: this.dateFilter.getSelectedTimestamp(),
				widget: parentWidget,
				selectedItemId,
				onChatClick: this.#handleChatClick,
			});
		}

		getEmployeeMarkerId(employeeId)
		{
			return `employee-${employeeId}`;
		}

		getCheckInMarkerId(employeeId, checkInId, isAutocheckIn)
		{
			const prefix = isAutocheckIn ? 'auto-check-in' : 'check-in';

			return `${prefix}-${employeeId}-${checkInId}`;
		}

		isEmployeeMarker(markerId)
		{
			return markerId && markerId.startsWith('employee-');
		}

		#getMarkerType(checkIn)
		{
			if (checkIn.entityType !== ENTITY_TYPE_AUTO)
			{
				return MarkerType.CHECK_IN;
			}

			if (checkIn.description === AutoCheckInType.MOVING_POINT)
			{
				return MarkerType.TRANSIT_AUTO_CHECK_IN;
			}

			return MarkerType.AUTO_CHECK_IN;
		}

		#isAutoMarkerType(type)
		{
			return type === MarkerType.AUTO_CHECK_IN
				|| type === MarkerType.TRANSIT_AUTO_CHECK_IN;
		}

		#getEmployeeIdFromCheckInMarker(markerId)
		{
			const parts = markerId.split('-');

			return parseInt(parts[parts.length - 2], 10);
		}

		renderBottomButtons()
		{
			const { viewMode, selectedEmployeeId, routeStatus } = this.state;
			const isRouteView = viewMode === VIEW_MODE.EMPLOYEE_ROUTE;
			const buttons = [];

			if (isRouteView && selectedEmployeeId && routeStatus === ROUTE_STATUS.READY)
			{
				const checkInsButton = this.renderCheckInsButton(selectedEmployeeId);
				if (checkInsButton)
				{
					buttons.push(checkInsButton);
				}
			}

			const rightBottomButton = !this.dateFilter || this.dateFilter.isTodaySelected()
				? this.renderAddCheckInButton()
				: this.renderDateButton();

			if (rightBottomButton)
			{
				buttons.push(rightBottomButton);
			}

			return buttons;
		}

		renderCheckInsButton(selectedEmployeeId)
		{
			const selectedEmployee = this.getEmployeeById(selectedEmployeeId);
			if (!selectedEmployee)
			{
				return null;
			}

			const { avatar, name, lastCheckIn, checkInsCount } = selectedEmployee;

			return View(
				{
					testId: this.getTestId('check-ins-button'),
					style: {
						position: 'absolute',
						left: Indent.XL3.toNumber(),
						bottom: Indent.XL3.toNumber(),
						overflow: 'visible',
						paddingTop: 4,
						paddingRight: 3,
						zIndex: 2,
					},
				},
				View(
					{
						style: {
							position: 'relative',
							flexDirection: 'row',
							alignItems: 'center',
							overflow: 'visible',
							height: BOTTOM_BUTTON_HEIGHT,
							paddingHorizontal: Indent.XL.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							borderWidth: 1,
							borderColor: Color.base7.toHex(),
							backgroundColor: Color.bgContentPrimary.toHex(),
						},
						onClick: () => this.#onCheckInsButtonClick(null, selectedEmployeeId),
					},
					Avatar({
						testId: this.getTestId('check-ins-button-avatar'),
						size: BOTTOM_BUTTON_AVATAR_SIZE,
						uri: avatar,
						name,
						entityType: AvatarEntityType.USER,
						withRedux: false,
						style: {
							marginRight: Indent.M.toNumber(),
						},
					}),
					View(
						{
							style: {
								flexDirection: 'column',
								flexShrink: 1,
							},
						},
						View(
							{
								style: {
									flexDirection: 'row',
									alignItems: 'center',
									flexShrink: 1,
								},
							},
							BBCodeText({
								text: Loc.getMessage('M_STAFFTRACK_CHECKIN_SHIFTS_CHECKINS').replace(
									'#CHECKINS_COUNT#',
									`[COLOR=${Color.base3.toHex()}][SIZE=14]${checkInsCount}[/SIZE][/COLOR]`,
								),
								size: 3,
								color: Color.base1,
								numberOfLines: 1,
								ellipsize: 'end',
								style: {
									flexShrink: 1,
								},
							}),
							IconView({
								icon: Icon.CHEVRON_TO_THE_RIGHT,
								color: Color.base2,
								size: 20,
							}),
						),
						BBCodeText({
							text: Loc.getMessage('M_STAFFTRACK_CHECKIN_SHIFTS_LAST').replace(
								'#TIME#',
								`[COLOR=${Color.base2.toHex()}][SIZE=14]${lastCheckIn.time}[/SIZE][/COLOR]`,
							),
							size: 6,
							color: Color.base3,
							numberOfLines: 1,
							ellipsize: 'end',
						}),
					),
				),
				Shadow(
					{
						radius: 1,
						color: Color.base7.toHex(),
						offset: { x: -1, y: 1 },
						style: {
							position: 'absolute',
							top: 0,
							right: 0,
							zIndex: 3,
							borderRadius: BadgeButtonSize.XL / 2,
						},
					},
					BadgeButton({
						testId: this.getTestId('close'),
						icon: Icon.CROSS,
						design: BadgeButtonDesign.LIGHT,
						size: BadgeButtonSize.XL,
						stroke: false,
						onClick: this.onCheckInsButtonClose,
					}),
				),
			);
		}

		#onCheckInsButtonClick = async (markerId, employeeId) => {
			const selectedItemId = markerId ? markerId.split('-').slice(-1)[0] : null;
			const { parentWidget } = this.props;

			TimelineBottomSheet.open({
				userId: employeeId,
				timestamp: this.dateFilter.getSelectedTimestamp(),
				widget: parentWidget,
				selectedItemId,
				onChatClick: this.#handleChatClick,
			});
		};

		#handleChatClick = (dialogParams) => {
			DialogOpener.open(dialogParams);
		};

		onCheckInsButtonClose = () => {
			if (this.search?.isActive())
			{
				this.#showFilteredEmployees();
			}
			else
			{
				this.showEmployeeList(false);
			}
		};

		shouldShowSearchEmptyState()
		{
			return this.state.isSearchResultEmpty
				|| (this.dateFilter?.isActive() && !Type.isArrayFilled(this.employees));
		}

		renderDateButton()
		{
			return View(
				{
					style: {
						position: 'absolute',
						right: Indent.XL3.toNumber(),
						bottom: Indent.XL3.toNumber(),
						overflow: 'visible',
						paddingTop: 4,
						paddingRight: 3,
					},
				},
				View(
					{
						testId: this.getTestId('date-button'),
						style: {
							position: 'relative',
							flexDirection: 'row',
							alignItems: 'center',
							height: BOTTOM_BUTTON_HEIGHT,
							paddingLeft: Indent.XL.toNumber(),
							paddingRight: Indent.XL3.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							borderWidth: 1,
							borderColor: Color.base7.toHex(),
							backgroundColor: Color.bgContentPrimary.toHex(),
						},
					},
					IconView({
						icon: Icon.CALENDAR_WITH_SLOTS,
						color: Color.accentMainPrimary,
						size: 26,
					}),
					Text3({
						text: this.dateFilter.getFormattedSelectedDate(),
						accent: true,
						color: Color.base1,
						numberOfLines: 1,
						ellipsize: 'end',
						style: {
							marginLeft: Indent.M.toNumber(),
						},
					}),
				),
				Shadow(
					{
						radius: 1,
						color: Color.base7.toHex(),
						offset: { x: -1, y: 1 },
						style: {
							position: 'absolute',
							top: 0,
							right: 0,
							borderRadius: BadgeButtonSize.XL / 2,
						},
					},
					BadgeButton({
						testId: this.getTestId('date-close'),
						icon: Icon.CROSS,
						design: BadgeButtonDesign.LIGHT,
						size: BadgeButtonSize.XL,
						stroke: false,
						onClick: () => this.dateFilter.reset(),
					}),
				),
			);
		}

		renderAddCheckInButton()
		{
			return View(
				{
					style: {
						position: 'absolute',
						right: Indent.XL3.toNumber(),
						bottom: Indent.XL3.toNumber(),
					},
				},
				View(
					{
						testId: this.getTestId('add-checkin'),
						style: {
							position: 'relative',
							flexDirection: 'row',
							alignItems: 'center',
							height: BOTTOM_BUTTON_HEIGHT,
							paddingLeft: Indent.XL.toNumber(),
							paddingRight: Indent.XL3.toNumber(),
							borderRadius: Component.popupCorner.toNumber(),
							backgroundColor: Color.accentMainPrimary.toHex(),
						},
						onClick: this.onAddCheckInButtonClick,
					},
					IconView({
						icon: Icon.LOCATION_PLUS,
						color: Color.baseWhiteFixed,
						size: 32,
					}),
					Text2({
						text: Loc.getMessage('M_STAFFTRACK_CHECKIN_SHIFTS_CHECKIN'),
						accent: true,
						color: Color.baseWhiteFixed,
						numberOfLines: 1,
						ellipsize: 'end',
						style: {
							marginLeft: Indent.M.toNumber(),
						},
					}),
				),
			);
		}

		onAddCheckInButtonClick = () => {
			const { parentWidget } = this.props;

			CheckInBox.open({
				parentWidget,
			});
		};

		getEmployeeById(employeeId)
		{
			return this.employees.find((employee) => employee.id === employeeId) || null;
		}
	}

	Content.defaultProps = {
		preloadData: {},
	};

	Content.propTypes = {
		preloadData: PropTypes.object.isRequired,
		parentWidget: PropTypes.object.isRequired,
		tabsWidget: PropTypes.object.isRequired,
	};

	module.exports = {
		Content: (props) => new Content(props),
	};
});
