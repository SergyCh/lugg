/**
 * @module stafftrack/layout/check-in-v3/tabs/offices/content
 */
jn.define('stafftrack/layout/check-in-v3/tabs/offices/content', (require, exports, module) => {
	const { Icon } = require('assets/icons');
	const { Loc } = require('loc');
	const { showErrorToast } = require('toast');
	const { Type } = require('type');
	const { MemoryStorage } = require('native/memorystore');
	const { PerfPoint } = require('debug/prism');
	const { EventType } = require('layout/ui/map');
	const { requireLazy } = require('require-lazy');
	const { FloatingActionButton } = require('ui-system/form/buttons/floating-action-button');
	const { CheckInMap } = require('stafftrack/layout/check-in-v3/map');
	const { stubImageUri } = require('stafftrack/layout/check-in-v3/tabs/offices/stub');
	const {
		openOfficeDetail,
		openSearchResults,
		getOfficeDirectory,
		getOfficeDetailSheetHeight,
		searchEmployees,
	} = require('stafftrack/layout/check-in-v3/office-detail');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');
	const { SearchEmptyState } = require('stafftrack/layout/check-in-v3/search-empty-state');
	const {
		getOfficeMarkerId,
		getOfficeIdFromMarker,
	} = require('stafftrack/layout/check-in-v3/tabs/offices/content/src/marker-ids');
	const { OfficeSearch } = require('stafftrack/layout/check-in-v3/tabs/offices/content/src/search');
	const { resolveListItem } = require('stafftrack/layout/check-in-v3/tabs/offices/content/src/search-resolver');
	const { OfficePush } = require('stafftrack/layout/check-in-v3/tabs/offices/content/src/office-push');

	const PERF_POINT_CONTEXT = 'offices';
	const LIST_LOAD_PERF_POINT = 'List Load';
	const UNMOUNTED_PERF_STATUS = 'unmounted';
	const LIST_ERROR_PERF_STATUS = 'error';
	const SHEET_OPEN_PERF_POINT = 'Sheet Open';
	const SHEET_OPENED_PERF_STATUS = 'opened';
	const SHEET_REJECTED_PERF_STATUS = 'rejected';
	const FORM_LOAD_PERF_POINT = 'Form Load';
	const FORM_LOADED_PERF_STATUS = 'loaded';
	const FORM_LOAD_FAILED_PERF_STATUS = 'failed';
	const OFFICE_CREATED_PERF_LABEL = 'office created';
	const OFFICE_CHANGED_PERF_LABEL = 'office changed';
	const INTRO_UNCOVERED_PERF_SOURCE = 'uncovered';

	const OFFICE_PIN_DISC = 56;
	const OFFICE_PIN_KANT = 4;
	const OFFICE_MARKER_WIDTH = OFFICE_PIN_DISC + OFFICE_PIN_KANT * 2;
	const OFFICE_MARKER_HEIGHT_ABOVE_ANCHOR = OFFICE_PIN_DISC + OFFICE_PIN_KANT;
	const OFFICE_MARKER_HALF_WIDTH = OFFICE_MARKER_WIDTH / 2;
	const MAP_EDGE_GAP = 12;
	const MAP_ZOOM_CONTROLS_WIDTH = 40;
	const MAP_ZOOM_CONTROLS_RIGHT_INSET = 18;
	const MAP_RIGHT_CONTROLS_CLEARANCE = MAP_ZOOM_CONTROLS_WIDTH + MAP_ZOOM_CONTROLS_RIGHT_INSET + MAP_EDGE_GAP;
	const OFFICE_MARKER_FIT_BOUNDS_PADDING = [
		OFFICE_MARKER_HEIGHT_ABOVE_ANCHOR + MAP_EDGE_GAP,
		OFFICE_MARKER_HALF_WIDTH + MAP_RIGHT_CONTROLS_CLEARANCE,
		MAP_EDGE_GAP,
		OFFICE_MARKER_HALF_WIDTH + MAP_EDGE_GAP,
	];
	const OFFICE_MARKER_FRAME_MAX_ZOOM = 16;
	const MAP_BOTTOM_CHROME = 84;
	const MAP_CAMERA_SETTLE_MS = 750;
	const SEARCH_EMPTY_STATE_TEST_ID = 'offices-search-empty';
	const PENDING_OFFICE_STORAGE_ID = 'stafftrack.check-in';
	const PENDING_OFFICE_KEY = 'pendingOffice';
	const PENDING_OFFICE_TTL = 60000;

	const getSearchEmptyTexts = (reason) => {
		switch (reason)
		{
			case 'no_office':
				return {
					title: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_EMPTY_NO_OFFICE_TITLE'),
					description: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_EMPTY_NO_OFFICE_DESCRIPTION'),
				};
			case 'dismissed':
				return {
					title: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_EMPTY_DISMISSED_TITLE'),
					description: '',
				};
			default:
				return {
					title: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_EMPTY_NONE_TITLE'),
					description: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_EMPTY_NONE_DESCRIPTION'),
				};
		}
	};

	const waitForMapCamera = () => new Promise((resolve) => {
		setTimeout(resolve, MAP_CAMERA_SETTLE_MS);
	});

	const OFFICE_FORM_EXTENSION = 'stafftrack:layout/check-in-v3/office-form';
	const CREATE_OFFICE_BUTTON_TEST_ID = 'offices-create-office-button';
	const WIDGET_CLOSE_EVENTS = ['onViewHidden', 'onViewRemoved'];

	const hasOfficeCoords = (office) => Type.isNumber(office?.address?.latitude)
		&& Type.isNumber(office?.address?.longitude);

	const officeCoords = (office) => [office.address.latitude, office.address.longitude];

	class Content extends LayoutComponent
	{
		static #pendingOfficeScreen = null;

		// The storage the only listener of the intent hangs on, kept so that the listener lives with the process.
		static #listenedPendingOfficeStorage = null;

		#mapRef = null;
		#officeDirectoryRequest = null;
		#listErrorShown = false;
		#openOfficeSheet = null;
		#officeSheetWidget = null;
		#officeFormToken = null;
		#createOfficeButton = null;
		#canCreateOffice = false;
		#isCreateOfficeButtonShown = false;
		#shownOfficeIds = new Set();
		#isMounted = false;
		#isTopTabActive = true;
		/** @type {?PerfPoint} */
		#firstRenderPoint = null;
		#search = null;
		#searchViewToken = null;
		#visibleOfficeIds = null;
		#pendingFrameOfficeId = null;
		#pinned = null;
		#searchSheetWidget = null;
		#pendingOfficeStorage = null;
		#isOfficeListShown = false;
		#unsubscribeFromIntro = null;
		#officePush = new OfficePush({
			onOfficeChanged: () => {
				this.#officeDirectoryRequest = null;
			},
			onOfficeLoaded: (office) => this.#showPushedOffice(office),
			onOfficeUnavailable: (officeId) => this.#hidePushedOffice(officeId),
		});

		constructor(props)
		{
			super(props);

			this.state = {
				searchEmpty: null,
			};

			try
			{
				this.#pendingOfficeStorage = new MemoryStorage(PENDING_OFFICE_STORAGE_ID);
			}
			catch (error)
			{
				console.error(error);
			}
		}

		componentDidMount()
		{
			this.#isMounted = true;
			this.#firstRenderPoint = new PerfPoint('StaffTrack Offices First Render', PERF_POINT_CONTEXT).start();
			this.#firstRenderPoint.startPoint(LIST_LOAD_PERF_POINT);
			this.#officePush.subscribe();
			BX.addCustomEvent('stafftrack.check-in-v2.tabs:onTabSelected', this.#onTopTabSelected);
			this.props.parentWidget.on?.('onViewRemoved', this.#disposeCreateOfficeButton);
			this.#subscribeToPendingOffice();
			this.#followIntroCover();

			void this.#requestOfficeList().then((offices) => {
				if (offices === null)
				{
					this.#reportIntroReady();
				}
			});
		}

		componentWillUnmount()
		{
			this.#isMounted = false;
			BX.removeCustomEvent('stafftrack.check-in-v2.tabs:onTabSelected', this.#onTopTabSelected);
			this.#releasePendingOffice();
			this.#stopFollowingIntroCover();
			this.#officePush.destroy();
			this.#mapRef = null;
			this.#shownOfficeIds = new Set();
			this.#openOfficeSheet = null;
			this.#officeSheetWidget = null;
			this.#officeFormToken = null;
			this.props.parentWidget.off?.('onViewRemoved', this.#disposeCreateOfficeButton);
			this.#disposeCreateOfficeButton();
			this.#search?.close();
			this.#search = null;
			this.#searchViewToken = null;
			this.#searchSheetWidget = null;
			this.#endFirstRenderPoint({ status: UNMOUNTED_PERF_STATUS });
		}

		render()
		{
			const { searchEmpty } = this.state;

			return View(
				{
					testId: 'offices-root',
					style: {
						height: '100%',
					},
					resizableByKeyboard: true,
				},
				View(
					{
						style: {
							flex: 1,
							display: searchEmpty ? 'none' : 'flex',
						},
					},
					CheckInMap({
						testId: 'offices',
						perfPointContext: PERF_POINT_CONTEXT,
						loadingOverlayImageUri: stubImageUri,
						onMapReady: this.#onMapReady,
						onMapUnavailable: this.#onMapUnavailable,
						onMapEvent: this.#onMapEvent,
						getMapCenterWithoutGeoPosition: this.#getMapCenterWithoutGeoPosition,
						showFitToLayers: true,
					}),
				),
				searchEmpty && SearchEmptyState({
					title: searchEmpty.title,
					description: searchEmpty.description,
					testId: SEARCH_EMPTY_STATE_TEST_ID,
				}),
			);
		}

		#getMapCenterWithoutGeoPosition = async () => {
			const offices = await this.#loadOfficeList();
			const office = offices?.find((item) => hasOfficeCoords(item));

			return office ? officeCoords(office) : null;
		};

		#onMapReady = ({ mapRef }) => {
			if (!this.#isMounted)
			{
				return;
			}

			this.#mapRef = mapRef;
			this.#mapRef?.updateSettings({ fitBoundsPadding: OFFICE_MARKER_FIT_BOUNDS_PADDING });
			void this.#renderOfficeMarkers();
		};

		#onMapUnavailable = () => {
			this.#reportIntroReady();
		};

		#followIntroCover()
		{
			const run = this.props.introClipRun;
			if (!run?.isCovering)
			{
				return;
			}

			this.#unsubscribeFromIntro = run.subscribe(this.#onIntroChanged);
		}

		#stopFollowingIntroCover()
		{
			this.#unsubscribeFromIntro?.();
			this.#unsubscribeFromIntro = null;
		}

		#onIntroChanged = () => {
			const run = this.props.introClipRun;
			if (run.isCovering)
			{
				return;
			}

			this.#stopFollowingIntroCover();
			run.endMeasure(INTRO_UNCOVERED_PERF_SOURCE);
		};

		#reportIntroReady()
		{
			const run = this.props.introClipRun;
			if (run?.isCovering && !run.isContentReady)
			{
				run.contentReady();
			}
		}

		#onMapEvent = (event) => {
			if (event.eventType === EventType.MARKER_CLICKED)
			{
				void this.#selectOfficeMarker(event.data?.markerId);
			}

			if (event.eventType === EventType.CLUSTER_CLICKED)
			{
				void this.#frameOfficeCluster(event.data?.markerIds);
			}
		};

		async #renderOfficeMarkers()
		{
			const offices = await this.#officePush.trackListLoad(this.#requestOfficeList());

			if (!this.#isMounted)
			{
				return;
			}

			if (offices === null)
			{
				this.#endFirstRenderPoint();
				this.#reportIntroReady();
				this.#markOfficeListShown();

				return;
			}

			this.#replaceOfficeMarkers(this.#createVisibleOfficeMarkers(offices));
			this.#endFirstRenderPoint();
			this.#reportIntroReady();
			this.#framePendingOffice();
			this.#markOfficeListShown();
		}

		#framePendingOffice()
		{
			const officeId = this.#pendingFrameOfficeId;
			this.#pendingFrameOfficeId = null;

			if (officeId !== null && this.#shownOfficeIds.has(officeId))
			{
				void this.#frameOfficeMarker(officeId);
			}
		}

		#markOfficeListShown()
		{
			if (this.#isOfficeListShown)
			{
				return;
			}

			this.#isOfficeListShown = true;
			this.#applyPendingOffice();
		}

		// MemoryStorage has no way to drop a listener, so a single one is hung, by the first tab mounted, and it
		// passes a change to whichever tab is mounted now; an unmounted tab is only forgotten.
		#subscribeToPendingOffice()
		{
			Content.#pendingOfficeScreen = this;

			if (Content.#listenedPendingOfficeStorage !== null || this.#pendingOfficeStorage === null)
			{
				return;
			}

			try
			{
				this.#pendingOfficeStorage.on('changed', Content.#onPendingOfficeAnnounced);
				Content.#listenedPendingOfficeStorage = this.#pendingOfficeStorage;
			}
			catch (error)
			{
				console.error(error);
			}
		}

		#releasePendingOffice()
		{
			if (Content.#pendingOfficeScreen === this)
			{
				Content.#pendingOfficeScreen = null;
			}
		}

		static #onPendingOfficeAnnounced = ({ key } = {}) => {
			Content.#pendingOfficeScreen?.#onPendingOfficeChanged(key);
		};

		#onPendingOfficeChanged(key)
		{
			if (key !== PENDING_OFFICE_KEY || !this.#isMounted || !this.#isOfficeListShown)
			{
				return;
			}

			this.#applyPendingOffice();
		}

		#applyPendingOffice()
		{
			const officeId = this.#consumePendingOffice();

			if (officeId === null)
			{
				return;
			}

			if (this.#openOfficeSheet !== null)
			{
				if (this.#openOfficeSheet.officeId === officeId)
				{
					return;
				}

				this.#closeOfficeSheet();
			}

			void this.#selectOfficeMarker(getOfficeMarkerId(officeId), { waitForCamera: true });
		}

		/**
		 * Reads the intent and clears it right away, so that it is applied once whatever comes of it.
		 *
		 * @return {number|null}
		 */
		#consumePendingOffice()
		{
			let intent = null;

			try
			{
				intent = this.#pendingOfficeStorage?.getSync(PENDING_OFFICE_KEY) ?? null;

				if (Type.isPlainObject(intent))
				{
					void this.#pendingOfficeStorage.set(PENDING_OFFICE_KEY, null);
				}
			}
			catch (error)
			{
				console.error(error);

				return null;
			}

			if (!Type.isPlainObject(intent))
			{
				return null;
			}

			const { officeId, requestedAt } = intent;

			if (!Number.isInteger(officeId) || officeId <= 0)
			{
				return null;
			}

			if (!Type.isNumber(requestedAt) || Date.now() - requestedAt > PENDING_OFFICE_TTL)
			{
				return null;
			}

			return officeId;
		}

		#createVisibleOfficeMarkers(offices)
		{
			return this.#getVisibleOffices(offices).map((office) => this.#createOfficeMarker(office));
		}

		#getVisibleOffices(offices)
		{
			const visibleOfficeIds = this.#visibleOfficeIds;

			return offices
				.filter((office) => hasOfficeCoords(office))
				.filter((office) => visibleOfficeIds === null || visibleOfficeIds.includes(office.id));
		}

		#replaceOfficeMarkers(markers, { fit = true } = {})
		{
			if (this.#shownOfficeIds.size > 0)
			{
				this.#mapRef?.clearMarkers();
				this.#shownOfficeIds = new Set();
			}

			if (!Type.isArrayFilled(markers))
			{
				return;
			}

			this.#mapRef?.enableClustering({ animated: false });
			this.#mapRef?.addMarkers(markers);
			this.#mapRef?.enableClustering({ animated: true });
			this.#shownOfficeIds = new Set(markers.map((marker) => getOfficeIdFromMarker(marker.id)));

			if (fit)
			{
				this.#mapRef?.fitBounds(markers.map((marker) => marker.config.coords));
			}
		}

		#updateOfficeMarkers(visibleOffices, { fit = true } = {})
		{
			const shownOfficeIds = this.#shownOfficeIds;
			const nextOfficeIds = new Set(visibleOffices.map((office) => office.id));
			const hiddenMarkerIds = [...shownOfficeIds]
				.filter((officeId) => !nextOfficeIds.has(officeId))
				.map((officeId) => getOfficeMarkerId(officeId));
			const addedMarkers = visibleOffices
				.filter((office) => !shownOfficeIds.has(office.id))
				.map((office) => this.#createOfficeMarker(office));

			if (Type.isArrayFilled(hiddenMarkerIds))
			{
				this.#mapRef?.removeMarkers(hiddenMarkerIds);
			}

			if (Type.isArrayFilled(addedMarkers))
			{
				this.#mapRef?.addMarkers(addedMarkers);
			}

			this.#shownOfficeIds = nextOfficeIds;

			if (fit && Type.isArrayFilled(visibleOffices))
			{
				this.#mapRef?.fitBounds(visibleOffices.map((office) => officeCoords(office)));
			}
		}

		#endFirstRenderPoint(extra = {})
		{
			this.#firstRenderPoint?.endPoint(LIST_LOAD_PERF_POINT, extra);
			this.#firstRenderPoint?.end();
			this.#firstRenderPoint = null;
		}

		async #requestOfficeList()
		{
			const directory = await this.#loadOfficeDirectory();

			// A failed load says nothing about the right to create, so the button keeps its last known state.
			if (directory === null)
			{
				this.#showListLoadError();

				return null;
			}

			this.#canCreateOffice = directory.canCreate === true;
			this.#actualizeCreateOfficeButton();
			this.#listErrorShown = false;
			this.#initSearch();

			return directory.offices;
		}

		#initSearch()
		{
			if (this.#search !== null || !this.#isMounted)
			{
				return;
			}

			const { parentWidget } = this.props;

			this.#search = new OfficeSearch({
				layout: parentWidget,
				getOffices: () => this.#loadOfficeList(),
				searchEmployees,
				onView: this.#applySearchView,
				onInput: this.#dropPendingSearchView,
				onButtonChange: this.#setSearchButton,
			});
			this.#setSearchButton();
		}

		#setSearchButton = () => {
			if (this.#search === null || !this.#isMounted)
			{
				return;
			}

			this.props.parentWidget.setRightButtons([this.#search.getSearchButton()]);
		};

		#dropPendingSearchView = () => {
			this.#searchViewToken = null;
		};

		#applySearchView = (view) => {
			if (!this.#isMounted)
			{
				return;
			}

			if (view.notifyError)
			{
				this.#showSearchError();
			}

			if (view.kind === 'unchanged')
			{
				return;
			}

			const token = {};
			this.#searchViewToken = token;
			this.#pendingFrameOfficeId = null;
			this.#pinned = null;
			this.#closeSearchSheet();

			if (view.kind !== 'all')
			{
				this.#closeOfficeSheet();
			}

			switch (view.kind)
			{
				case 'empty':
					this.setState({ searchEmpty: getSearchEmptyTexts(view.reason) });
					break;
				case 'single':
					this.#pinned = view.pinned ? { officeId: view.officeId, employee: view.pinned } : null;
					void this.#showSearchedOffice(view.officeId, token, view.visibleOfficeIds ?? [view.officeId]);
					break;
				case 'list':
					void this.#showSearchResults(view, token);
					break;
				default:
					void this.#showVisibleOffices(null);
			}
		};

		async #showVisibleOffices(officeIds, { fit = true } = {})
		{
			this.#visibleOfficeIds = officeIds;

			if (this.state.searchEmpty)
			{
				this.setState({ searchEmpty: null });
			}

			const offices = await this.#officePush.trackListLoad(this.#loadOfficeList());

			if (!this.#isMounted || offices === null)
			{
				return;
			}

			if (this.#shownOfficeIds.size === 0)
			{
				this.#replaceOfficeMarkers(this.#createVisibleOfficeMarkers(offices), { fit });

				return;
			}

			this.#updateOfficeMarkers(this.#getVisibleOffices(offices), { fit });
		}

		async #showSearchedOffice(officeId, token, officeIds)
		{
			await this.#showVisibleOffices(officeIds, { fit: false });

			if (this.#searchViewToken !== token)
			{
				return;
			}

			void this.#selectOfficeMarker(getOfficeMarkerId(officeId), {
				waitForCamera: true,
				isActual: () => this.#searchViewToken === token,
			});
		}

		async #showSearchResults({ officeIds, items }, token)
		{
			await this.#showVisibleOffices(officeIds);
			await waitForMapCamera();

			if (!this.#isMounted || this.#searchViewToken !== token)
			{
				return;
			}

			const widget = await openSearchResults({
				items,
				parentWidget: this.props.parentWidget,
				onSelect: (item) => this.#applySearchView(resolveListItem(item, officeIds)),
			});

			if (this.#searchViewToken === token)
			{
				this.#searchSheetWidget = widget ?? null;
			}
			else
			{
				widget?.close();
			}
		}

		#closeSearchSheet()
		{
			this.#searchSheetWidget?.close();
			this.#searchSheetWidget = null;
		}

		#showSearchError()
		{
			showErrorToast(
				{ message: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_SEARCH_EMPLOYEES_ERROR') },
				this.props.parentWidget,
			);
		}

		async #loadOfficeList()
		{
			const directory = await this.#loadOfficeDirectory();

			return directory?.offices ?? null;
		}

		#loadOfficeDirectory()
		{
			this.#officeDirectoryRequest ??= getOfficeDirectory().then((directory) => {
				if (directory === null)
				{
					this.#firstRenderPoint?.endPoint(LIST_LOAD_PERF_POINT, { status: LIST_ERROR_PERF_STATUS });
					this.#officeDirectoryRequest = null;

					return null;
				}

				this.#firstRenderPoint?.endPoint(LIST_LOAD_PERF_POINT, { itemsCount: directory.offices.length });

				return directory;
			});

			return this.#officeDirectoryRequest;
		}

		#showListLoadError()
		{
			if (!this.#isMounted || this.#listErrorShown)
			{
				return;
			}

			this.#listErrorShown = true;

			showErrorToast(
				{ message: Loc.getMessage('M_STAFFTRACK_CHECKIN_OFFICES_DETAIL_ENTRY_LIST_ERROR') },
				this.props.parentWidget,
			);
		}

		#onTopTabSelected = ({ tabId, changed }) => {
			if (!changed || !this.#isMounted)
			{
				return;
			}

			this.#isTopTabActive = tabId === 'offices';
			if (!this.#isTopTabActive)
			{
				return;
			}

			this.#actualizeCreateOfficeButton();
			void this.#requestOfficeList();
		};

		#disposeCreateOfficeButton = () => {
			this.#createOfficeButton?.dispose();
			this.#createOfficeButton = null;
			this.#isCreateOfficeButtonShown = false;
		};

		#actualizeCreateOfficeButton()
		{
			if (!this.#canCreateOffice || !this.#isMounted)
			{
				this.#createOfficeButton?.hide();
				this.#isCreateOfficeButtonShown = false;

				return;
			}

			if (!this.#isTopTabActive || this.#isCreateOfficeButtonShown)
			{
				return;
			}

			this.#createOfficeButton ??= new FloatingActionButton({
				testId: CREATE_OFFICE_BUTTON_TEST_ID,
				layout: this.props.parentWidget,
				icon: Icon.PLUS,
				onClick: () => {
					if (this.#isMounted && this.#isTopTabActive && this.#canCreateOffice)
					{
						void this.#openOfficeForm();
					}
				},
			});

			this.#createOfficeButton.show();
			this.#isCreateOfficeButtonShown = true;
		}

		async #openOfficeForm()
		{
			if (this.#officeFormToken !== null)
			{
				return;
			}

			const openToken = {};
			this.#officeFormToken = openToken;

			const point = new PerfPoint('StaffTrack Office Form Open', PERF_POINT_CONTEXT).start();
			let widget = null;

			try
			{
				widget = await this.#showOfficeForm(point);
			}
			finally
			{
				point.end();

				if (!widget)
				{
					this.#releaseOfficeForm(openToken);
				}
			}

			if (!widget)
			{
				return;
			}

			WIDGET_CLOSE_EVENTS.forEach((eventName) => {
				widget.on?.(eventName, () => this.#releaseOfficeForm(openToken));
			});
		}

		async #showOfficeForm(point)
		{
			point.startPoint(FORM_LOAD_PERF_POINT);
			const OfficeForm = await this.#loadOfficeForm();
			point.endPoint(FORM_LOAD_PERF_POINT, {
				status: OfficeForm ? FORM_LOADED_PERF_STATUS : FORM_LOAD_FAILED_PERF_STATUS,
			});

			if (!this.#isMounted)
			{
				return null;
			}

			if (!OfficeForm)
			{
				showErrorToast({}, this.props.parentWidget);

				return null;
			}

			let widget = null;

			try
			{
				point.startPoint(SHEET_OPEN_PERF_POINT);
				widget = await OfficeForm.openInBottomSheet({
					parentWidget: this.props.parentWidget,
					onOfficeCreated: () => this.#refreshOffices(OFFICE_CREATED_PERF_LABEL),
				});
			}
			finally
			{
				point.endPoint(SHEET_OPEN_PERF_POINT, {
					status: widget ? SHEET_OPENED_PERF_STATUS : SHEET_REJECTED_PERF_STATUS,
				});
			}

			return widget;
		}

		async #loadOfficeForm()
		{
			// Without the loader: its indicator stays over a sheet opened right after the load on iOS.
			const { OfficeForm } = await requireLazy(OFFICE_FORM_EXTENSION, false) ?? {};

			return OfficeForm ?? null;
		}

		#releaseOfficeForm(openToken)
		{
			if (this.#officeFormToken === openToken)
			{
				this.#officeFormToken = null;
			}
		}

		#showPushedOffice(office)
		{
			if (!this.#mapRef)
			{
				return;
			}

			if (Type.isArrayFilled(this.#getVisibleOffices([office])))
			{
				this.#putPushedOfficeMarker(office);

				return;
			}

			this.#hidePushedOffice(office.id);
		}

		#hidePushedOffice(officeId)
		{
			if (this.#mapRef && this.#shownOfficeIds.has(officeId))
			{
				this.#mapRef.removeMarkers([getOfficeMarkerId(officeId)]);
				this.#shownOfficeIds.delete(officeId);
			}
		}

		#putPushedOfficeMarker(office)
		{
			const marker = this.#createOfficeMarker(office);

			if (this.#shownOfficeIds.has(office.id))
			{
				this.#mapRef.addMarkers([marker]);

				return;
			}

			const appearingMarker = { ...marker, config: { ...marker.config, appear: true } };

			if (this.#shownOfficeIds.size === 0)
			{
				this.#replaceOfficeMarkers([appearingMarker], { fit: false });

				return;
			}

			this.#mapRef.addMarkers([appearingMarker]);
			this.#shownOfficeIds.add(office.id);
		}

		#refreshOffices(label)
		{
			const point = new PerfPoint('StaffTrack Offices Refresh', label).start();

			this.#officeDirectoryRequest = null;
			void this.#renderOfficeMarkers().finally(() => point.end());
		}

		#createOfficeMarker(office)
		{
			return {
				id: getOfficeMarkerId(office.id),
				config: {
					coords: officeCoords(office),
					markerIcon: {
						type: MarkerType.OFFICE,
						data: {
							officeId: office.id,
							...this.#getOfficeClusterFace(office),
						},
					},
				},
			};
		}

		#getOfficeClusterFace(office)
		{
			const [firstPhoto] = office.photos ?? [];
			const photoUrl = [firstPhoto?.previewUrl, firstPhoto?.url].find((url) => Type.isStringFilled(url));

			return photoUrl
				? { avatarUrl: photoUrl, name: office.title }
				: { name: office.title };
		}

		async #selectOfficeMarker(markerId, { waitForCamera = false, isActual = () => true } = {})
		{
			const officeId = getOfficeIdFromMarker(markerId);

			if (officeId === null || this.#openOfficeSheet !== null)
			{
				return;
			}

			const openToken = { officeId };
			this.#openOfficeSheet = openToken;
			const point = new PerfPoint('StaffTrack Office Marker Select', `office ${officeId}`).start();
			let sheetShown = false;

			try
			{
				point.startPoint('Frame Marker');
				await this.#frameOfficeMarker(officeId);
				if (waitForCamera)
				{
					await waitForMapCamera();
				}
				point.endPoint('Frame Marker');

				if (this.#isMounted && isActual() && this.#openOfficeSheet === openToken)
				{
					point.startPoint('Detail Open');
					const widget = await openOfficeDetail({
						officeId,
						parentWidget: this.props.parentWidget,
						onClose: () => this.#releaseOfficeSheet(openToken),
						onOfficeChanged: () => this.#refreshOffices(OFFICE_CHANGED_PERF_LABEL),
						onOfficeDeleted: (deletedOfficeId) => this.#officePush.applyDeletion(deletedOfficeId),
						pinnedEmployee: this.#pinned?.officeId === officeId ? this.#pinned.employee : null,
					});
					point.endPoint('Detail Open');

					sheetShown = Boolean(widget);
					this.#keepOfficeSheetWidget(widget, openToken);
				}
			}
			finally
			{
				point.end();

				if (!sheetShown)
				{
					this.#releaseOfficeSheet(openToken);
				}
			}
		}

		#releaseOfficeSheet(openToken)
		{
			if (this.#openOfficeSheet === openToken)
			{
				this.#openOfficeSheet = null;
				this.#officeSheetWidget = null;
			}
		}

		#keepOfficeSheetWidget(widget, openToken)
		{
			if (!widget)
			{
				return;
			}

			if (this.#openOfficeSheet === openToken)
			{
				this.#officeSheetWidget = widget;
			}
			else
			{
				widget.close();
			}
		}

		#closeOfficeSheet()
		{
			const widget = this.#officeSheetWidget;
			this.#openOfficeSheet = null;
			this.#officeSheetWidget = null;
			widget?.close();
		}

		async #frameOfficeMarker(officeId)
		{
			const offices = await this.#loadOfficeList();

			if (!this.#isMounted || offices === null)
			{
				return;
			}

			const office = offices.find((item) => item.id === officeId);

			if (!office || !hasOfficeCoords(office))
			{
				return;
			}

			if (!this.#mapRef)
			{
				this.#pendingFrameOfficeId = officeId;

				return;
			}

			this.#mapRef.fitBounds(
				[officeCoords(office)],
				{
					animate: true,
					maxZoom: OFFICE_MARKER_FRAME_MAX_ZOOM,
					skipClusterTransition: true,
					offset: this.#officeSheetOffset(),
				},
			);
		}

		async #frameOfficeCluster(markerIds)
		{
			const clusteredOfficeIds = (Array.isArray(markerIds) ? markerIds : [])
				.map((markerId) => getOfficeIdFromMarker(markerId))
				.filter((officeId) => officeId !== null);

			if (clusteredOfficeIds.length === 0)
			{
				return;
			}

			const offices = await this.#loadOfficeList();

			if (!this.#isMounted || offices === null)
			{
				return;
			}

			const coords = offices
				.filter((office) => clusteredOfficeIds.includes(office.id) && hasOfficeCoords(office))
				.map((office) => officeCoords(office));

			if (!Type.isArrayFilled(coords))
			{
				return;
			}

			this.#mapRef?.fitBounds(coords, { animate: true, maxZoom: OFFICE_MARKER_FRAME_MAX_ZOOM });
		}

		#officeSheetOffset()
		{
			const coveredMapHeight = Math.max(0, getOfficeDetailSheetHeight() - MAP_BOTTOM_CHROME);

			return [0, -Math.round(coveredMapHeight / 2)];
		}
	}

	module.exports = {
		Content: (props) => new Content(props),
		MAP_CAMERA_SETTLE_MS,
	};
});
