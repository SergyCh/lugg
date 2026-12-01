/**
 * @module stafftrack/check-in-v3/timeline/src/bottom-sheet
 */
jn.define('stafftrack/check-in-v3/timeline/src/bottom-sheet', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Box, BoxFooter } = require('ui-system/layout/box');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Indent } = require('tokens');
	const { Loc } = require('loc');
	const { Color } = require('tokens');
	const { createTestIdGenerator } = require('utils/test');
	const { debounce } = require('utils/function');
	const { TimelineContent } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-content');
	const { Shimmer } = require('stafftrack/check-in-v3/timeline/src/ui/shimmer');
	const { PullCommand } = require('stafftrack/check-in-v3/enums');
	const { selectCheckInPush } = require('stafftrack/check-in-v3/check-in-push');
	const { DateHelper } = require('stafftrack/date-helper');
	const { distanceMeters } = require('stafftrack/check-in-v3/geo-distance');
	const {
		buildRoutePoints,
		countSignificantEvents,
		isLivePositionApart,
		routeDistanceMeters,
		StayVerdict,
		LIVE_ROUTE_POINT_ID,
		monotonicNowMs,
	} = require('stafftrack/check-in-v3/significant-events');
	const { buildTimelineRows, checkInIdOf } = require('stafftrack/check-in-v3/timeline/src/timeline-view-model');
	const { headerDayMoment } = require('stafftrack/check-in-v3/timeline/src/header-date');
	const { applyResolvedAddresses } = require('stafftrack/check-in-v3/timeline/src/address-patch');
	const { LiveAddressResolver } = require('stafftrack/check-in-v3/timeline/src/live-address');
	const { confirmDefaultAction } = require('alert');
	const { PerfPoint } = require('debug/prism');
	const { Type } = require('type');
	const { showErrorToast } = require('toast');
	const { AvatarClass, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { UserType } = require('layout/ui/user/user-name');
	const { withCurrentDomain } = require('utils/url');
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const { usersUpserted, usersSelector } = require('statemanager/redux/slices/users');

	const {
		CheckInV3Analytics,
		DrawerOpenSectionEnum,
		DrawerOpenElementEnum,
		ViewTypeEnum,
	} = require('stafftrack/check-in-v3/analytics');

	// Sheet opens to roughly half the screen - the top half stays for the map so a selected
	// point can be centered in the visible (non-overlapped) area.
	const TIMELINE_SHEET_HEIGHT_RATIO = 0.5;
	const getTimelineSheetHeight = () => Math.round(device.screen.height * TIMELINE_SHEET_HEIGHT_RATIO);
	// The drawer's ceiling: the top edge of the section's own tabs (Check-ins / Working days). Grown
	// all the way, the sheet covers the map and the tabs but never the section header - the reader
	// still sees where they are, and the drawer never turns into a page. The tabs sit one navigation
	// bar below the safe area; the height is the design's, not measured off any one device.
	const TIMELINE_SHEET_NAV_HEADER_HEIGHT = 52;
	const getTimelineSheetTopOffset = () => Math.round(
		(device.screen.safeArea?.top ?? 47) + TIMELINE_SHEET_NAV_HEADER_HEIGHT,
	);
	// The native panel the drawer is dragged by (see open). The platform stands a panel on screen on top of
	// the medium height it is handed, so the drawer is handed that much less: grown by its panel, it still
	// covers exactly the height the map ducks under (getTimelineSheetHeight). The height of a compact
	// navigation bar, not measured off any one device.
	const TIMELINE_SHEET_PANEL_HEIGHT = 44;
	// The avatar of the panel title is described at the size of the panel photo, not at the size of the row of
	// the employee it replaced.
	const TIMELINE_PANEL_AVATAR_SIZE = 32;
	const ADDRESS_RERENDER_DELAY = 300;
	// How long a synthetic endpoint row waits for the address of its own track point to arrive by pull
	// before it drops the skeleton and falls back to the static endpoint label (the label is the last
	// resort).
	const ADDRESS_WAIT_FALLBACK_DELAY = 10000;
	// How often an open sheet asks after the live position - deliberately the slowest rhythm of the live
	// scene: the screen moves the marker and the camera on the fix itself and redraws the live tail every
	// ROUTE_REFRESH_THROTTLE_MS, while a row of text is worth rebuilding only once its place has changed.
	// The live silence of the day rides on this same tick rather than on one of its own: it is drawn rounded
	// to five- and ten-minute steps, so anything under a minute is often enough for it.
	const LIVE_ROW_REFRESH_INTERVAL = 15000;
	// How many live ticks pass between two re-reads of an open day. The tail and the open break are
	// extrapolated from the answer of the day by the ticks alone, and no push says the day was closed or
	// the break continued - timeman writes no check-in for either. So a day held open on screen is
	// re-read once in a while, and the extrapolation is squared with the server instead of running on
	// whatever the day looked like when the sheet was opened. Twenty ticks of fifteen seconds put that
	// check five minutes apart - close enough for a ribbon someone is staring at, far enough to cost
	// the server no more than an occasional reopen would.
	const DAY_RE_READ_EVERY_TICKS = 20;
	// How far the employee has to walk from the position the live row was last built for before the row
	// is rebuilt.
	const LIVE_ROW_REFRESH_MIN_METERS = 50;

	// The verdict on the stop the day ends at, as the screen holding the map and the geoposition session
	// publishes it on every change (nextStayVerdict of significant-events). Payload: `[{ verdict }]`,
	// where verdict is StayVerdict.INSIDE, StayVerdict.OUTSIDE or null for "nothing judged yet".
	//
	// Declared here because the sheet is the listener and the map already depends on this extension - the
	// other way round would be a cycle. A broadcast, so a sheet showing a colleague or a day past hears it
	// too; such a sheet drops it as it arrives (#onStayVerdict), because the map measures the verdict
	// against the stop the user's own day ends at and it says nothing about anybody else's.
	const STAY_VERDICT_EVENT = 'stafftrack.check-in-v3.map:stay-verdict';

	/**
	 * The live silence of the ribbon as the model has just written it: the stretch between the end of the
	 * track and now. It stands BEFORE the row for where the employee is when there is such a row, and AFTER
	 * the last row when there is not - either way the last row of the list is the one carrying it.
	 *
	 * @param {Array<Object>} rows
	 * @returns {?string} the text of that silence, null when it is too short for the ribbon to name
	 */
	const liveGapLabelOf = (rows) => {
		const last = rows.length > 0 ? rows[rows.length - 1] : null;
		if (last === null)
		{
			return null;
		}

		return last.id === LIVE_ROUTE_POINT_ID ? last.gapDurationLabel : last.gapAfterDurationLabel;
	};

	class TimelineBottomSheet extends LayoutComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'timeline',
			});

			this.state = {
				loading: true,
			};
			this.isDayClosed = false;
			// Whether the answer of the day says the employee has put off granting the geo permission. Taken off
			// every answer that is laid out, and kept along with the day when a re-read fails.
			this.geoPermissionPostponed = false;
			this.markers = [];
			this.track = [];
			// The bounds of the work day and the lengths of its edges as the answer of the day gave them,
			// stamped with the reading of the device clock the moment it arrived. Null until an answer says
			// anything about them: an older portal never does, and the ribbon then has no edges at all.
			this.dayEdges = null;
			// The live silence as the list last drew it. The tick redraws only when this text has moved: the
			// native list rebuilds every row it is handed, so a redraw on each tick would bring back the
			// flicker this surface has already cured.
			this.liveGapLabel = null;

			this.handlePullEvent = this.#onPullEvent.bind(this);
			this.handleStayVerdict = this.#onStayVerdict.bind(this);
			this.handleAppPaused = this.#onAppPaused.bind(this);
			this.handleAppActive = this.#onAppActive.bind(this);
			this.mounted = false;
			this.addressWaitExpired = false;
			this.addressWaitFallbackTimer = null;
			// The ends the wait now running was started for. The end of a route is not one point for the
			// length of a session: it moves onto every technical point the tracker writes, so an expiry
			// belongs to the ends it expired for and not to the ones that appear after it.
			this.addressWaitCoveredIds = [];
			this.liveRowRefreshTimer = null;
			// The live position the live row was last built for. Once the employee has walked
			// LIVE_ROW_REFRESH_MIN_METERS away from it the row is rebuilt and this moves after them.
			this.liveRowAnchor = null;
			// What place that position is. The live row stands on no check-in, so the address pull that names
			// every other row has nothing keyed by it; the server is asked directly, by the same path the
			// addresses of the check-ins come by - one timeline, one spelling of a street.
			this.liveAddress = new LiveAddressResolver(() => this.rerenderAfterAddress());
			this.dayReadInFlight = false;
			this.dayReadQueued = false;
			// Addresses pushed before the day they belong to arrived. Null once the day is here and every
			// payload goes straight onto the lists.
			this.pendingAddresses = {};
			// Whether the row for where the employee is now is on the list. Three things put it up and
			// nothing else: the verdict below, the distance past the tip on a day ending nowhere, and - on
			// that same day alone - the tap on the live overlay this sheet was opened by. The tap seeds the
			// row because the map has already drawn the very point being asked about; what is still never
			// owed to a tap is a row INSIDE a stop, where it would double the stop's own row - the defect
			// this screen was fixed for. There the verdict keeps the only word.
			this.liveRowShown = false;
			// Whether this sheet was opened by the tap on the live overlay: the only caller passing this id
			// is that tap. Read where the row is decided, not once at mount - the position the row needs
			// may arrive later than the sheet.
			this.liveRowChosenAtOpen = String(this.props.selectedItemId ?? '') === LIVE_ROUTE_POINT_ID;
			// The local count of the open terminal stay, held ACROSS verdict turns: what the count reached
			// by the moment the verdict saw the employee leave is kept, not rolled back, and a return to
			// the stop resumes the count without the absent interval. Keyed by the stay and by the server's
			// own number for it - a fresh server answer supersedes the local count entirely.
			// { stayId, serverDurationSec, heldSec, observedHeldSec, countingFromSec }
			this.stayGrowth = null;
			// The verdict on the stop the day ends at, as the map last published it (STAY_VERDICT_EVENT).
			// Null until something says otherwise, and a null verdict shows no row: the employee whose
			// position has been judged against nothing is not yet known to have gone anywhere.
			this.stayVerdict = null;

			this.dayRoutePointsCache = null;
			// The title last handed to the native panel, kept to tell a new one from a repeat (#showEmployeeInPanel).
			this.panelTitleKey = null;

			this.rerenderAfterAddress = debounce(this.#rerenderAfterAddress, ADDRESS_RERENDER_DELAY, this);
		}

		async componentDidMount()
		{
			this.mounted = true;
			// Whether the app is on screen right now: a reading that lands while it is away must not arm
			// the tick behind its back (#armLiveRowRefresh) - the way back rearms it (#onAppActive).
			this.appActive = true;
			// The local date the sheet was opened on. props.isToday says the day was opened as the one being
			// lived through; whether it still is gets asked of the clock every time (#isToday), so a sheet
			// left open across midnight lets its day become history instead of growing the tail past it.
			this.openedLocalDate = DateHelper.getLocalDateFromTimestamp(Math.floor(Date.now() / 1000));
			// Subscribed before the day is asked for: the server queues the address of every point it has just
			// answered with, so the push can land while the first render is still being built. A subscription
			// taken after that loses it, and nothing repeats it.
			BX.addCustomEvent('onPullEvent-stafftrack', this.handlePullEvent);
			BX.addCustomEvent(STAY_VERDICT_EVENT, this.handleStayVerdict);
			// The map publishes the verdict on every CHANGE of it, and the change that matters most may well
			// have happened before this subscription existed - the sheet is opened onto a scene already
			// running. So the standing verdict is read once, straight off the screen that holds it - and only on
			// the scene it is about, the same one #onStayVerdict takes every change after this on.
			this.stayVerdict = this.#showsOwnToday() ? (this.props.getStayVerdict?.() ?? null) : null;
			// The moment that verdict took effect, for the opening seed alone: a sheet opened after the
			// departure owes the row the stretch the server never wrote, and only the map remembers when
			// the turn happened. Every change heard live stamps its own moment (#onStayVerdict).
			this.stayVerdictSinceSec = this.#showsOwnToday() ? (this.props.getStayVerdictSinceSec?.() ?? null) : null;
			// The observed share grows only while this screen actually observes, and a backgrounded app
			// observes nothing: the running interval is booked closed at the pause, and the next tick of
			// a resumed screen reopens it - without the background stretch inside. The live silence of the
			// day rides on the same two edges: it keeps growing while the app is away, and the tick that
			// would have found it grown is not frozen everywhere the app runs. Both ways are watched for as
			// long as the sheet is mounted and dropped with it: a live sheet must not outlive its screen.
			BX.addCustomEvent('onAppPaused', this.handleAppPaused);
			BX.addCustomEvent('onAppActive', this.handleAppActive);

			// Insurance. The named bus is not proven to deliver inside one JS context, so the map is
			// handed a way to reach this sheet without it. Delivery by both paths at once is the same as by
			// one: the verdict is state, and #onStayVerdict assigns it rather than counting it.
			// TO REMOVE once the bus is confirmed on device: drop this line, the pair in
			// componentWillUnmount, and the onStayVerdictReceiver prop at the open call site.
			this.props.onStayVerdictReceiver?.(this.handleStayVerdict);

			this.#sendOpenAnalytics();
			// The panel names the employee before the day is read whenever the store already knows them: the
			// screen behind has usually laid them in, and a panel standing empty under the shimmer reads as a
			// sheet about nobody.
			this.#showEmployeeInPanel();
			await this.#getTimelineData();

			if (!this.mounted)
			{
				return;
			}

			this.#armAddressWaitFallback();
			this.#armLiveRowRefresh();
		}

		#sendOpenAnalytics()
		{
			const viewType = this.#isCurrentUser() ? ViewTypeEnum.SELF : ViewTypeEnum.EMPLOYEE;
			CheckInV3Analytics.sendTimelineOpen(DrawerOpenSectionEnum.CHECKIN, DrawerOpenElementEnum.TIMELINE, viewType);
		}

		componentWillUnmount()
		{
			this.mounted = false;
			this.#clearAddressWaitFallback();
			this.#clearLiveRowRefresh();
			this.liveAddress.dispose();
			BX.removeCustomEvent('onPullEvent-stafftrack', this.handlePullEvent);
			BX.removeCustomEvent(STAY_VERDICT_EVENT, this.handleStayVerdict);
			BX.removeCustomEvent('onAppPaused', this.handleAppPaused);
			BX.removeCustomEvent('onAppActive', this.handleAppActive);
			// Insurance, given back: the map must not be left holding a way into a sheet that is gone.
			this.props.onStayVerdictReceiver?.(null);
			// The sheet going away is the only news of it the opener gets: BottomSheet itself reports no
			// close, and the map behind keeps ducking under a sheet that is no longer there.
			this.props.onClose?.();
		}

		#armAddressWaitFallback()
		{
			if (!this.mounted || this.addressWaitFallbackTimer)
			{
				return;
			}

			this.addressWaitCoveredIds = this.#pendingAddressIds();
			this.addressWaitFallbackTimer = setTimeout(() => {
				this.addressWaitFallbackTimer = null;

				if (!this.mounted || !this.#isAddressPending())
				{
					return;
				}

				this.addressWaitExpired = true;
				this.#redraw();
			}, ADDRESS_WAIT_FALLBACK_DELAY);
		}

		#clearAddressWaitFallback()
		{
			if (this.addressWaitFallbackTimer)
			{
				clearTimeout(this.addressWaitFallbackTimer);
				this.addressWaitFallbackTimer = null;
			}
		}

		// The wait belongs to the rows that are still without an address, and it is started again for a row
		// that appeared after it expired: the day grows all through a walk, and one expiry in the morning
		// would otherwise leave every row of the rest of it reading as an address that never came.
		#rearmAddressWaitFallback()
		{
			const pending = this.#pendingAddressIds();
			if (pending.every((id) => this.addressWaitCoveredIds.includes(id)))
			{
				return;
			}

			this.addressWaitExpired = false;
			// restarted rather than joined: a row that has just appeared gets the whole window, not the
			// remainder of the one the row before it was given
			this.#clearAddressWaitFallback();
			this.#armAddressWaitFallback();
		}

		// A day whose addresses have all arrived reads nothing off addressWaitExpired, so the fallback
		// leaves it alone rather than rebuilding the whole list for nothing.
		#isAddressPending()
		{
			return this.#pendingAddressIds().length > 0;
		}

		/**
		 * @returns {Array<number>} check-ins of the rows still waiting for an address. Every row of the
		 *          timeline is in it, not only the ends of the route: the address of any of them is
		 *          delivered by the same pull, and an answer naming no place sends nothing at all - so a
		 *          row left outside this wait holds its skeleton for the rest of the session.
		 */
		#pendingAddressIds()
		{
			return this.#dayRoutePoints()
				.filter((point) => !Type.isStringFilled(point.address))
				.map((point) => checkInIdOf(point))
				.filter((checkInId) => checkInId !== null)
			;
		}

		#rerenderAfterAddress()
		{
			if (this.mounted)
			{
				this.#redraw();
			}
		}

		#onPullEvent(command, params)
		{
			if (command === PullCommand?.CHECK_IN_ADDRESS_RESOLVED.getValue())
			{
				this.#handleAddressResolved(params);

				return;
			}

			this.#handleCheckInPush(command, params);
		}

		/**
		 * A check-in written while the sheet is open. Only one that produced a significant event matters: a
		 * technical point of movement grows no row of its own, and the live row already stands for the
		 * stretch walked since the drawn route ended.
		 *
		 * The day is re-read rather than patched from the delta of the push: a row carries its number among
		 * the events of the day, the gap in coverage before it and the address the server resolves - none of
		 * them in the delta. selectCheckInPush and not selectMapPush: there is no check-in slice behind this
		 * sheet, so dropping own batches would lose the user their own stays.
		 */
		#handleCheckInPush(command, params)
		{
			const push = selectCheckInPush(command, params, this.#viewedLocalDate());
			if (!push || push.userId !== Number(this.props.userId))
			{
				return;
			}

			if (push.isTechnical === true || !push.lastMarker)
			{
				return;
			}

			void this.#refreshTimelineData();
		}

		// The local day the sheet shows, in the 'YYYY-MM-DD' scale a batch delta states its own day in:
		// the queue of auto points survives an offline night, so a batch sent in the morning can still
		// count yesterday and has no business in the timeline of today.
		#viewedLocalDate()
		{
			return DateHelper.getLocalDateFromTimestamp(this.props.timestamp);
		}

		// A second reading of the same day, laid over the lists the rows are built from. Never two at
		// once, the first reading included: the answer in flight was asked for before the check-in that
		// came next was written, so a push arriving while it travels is served once it has landed.
		async #refreshTimelineData()
		{
			if (this.dayReadInFlight)
			{
				this.dayReadQueued = true;

				return;
			}

			this.dayReadInFlight = true;
			// Any actual reading restarts the tick stretch, whatever road asked for it - a push, the way
			// back from the background, or the stretch itself. Without this a tick landing right after a
			// push-driven read would order the same day again within one interval.
			this.dayReReadTicks = 0;
			// Addresses pushed while the answer travels are held rather than laid onto lists about to be
			// replaced - the same buffer the first reading fills, emptied onto the new lists below.
			this.pendingAddresses = {};

			// Freed however this reading ends, the same as the first one: a refresh that never gave the
			// line back would take the timeline out of the live scene for the rest of the session, with
			// every push after it queued behind a reading that has long finished.
			try
			{
				// The reading alone, without a first render to follow it: a refresh lays its answer onto lists
				// the user is already reading.
				const point = new PerfPoint('StaffTrack Timeline Refresh', `user ${this.props.userId}`).start();
				point.startPoint('Fetch');
				const timelineData = await this.#getUserCheckInByDate({ silent: true });
				point.endPoint('Fetch', { status: Type.isPlainObject(timelineData) ? 'ok' : 'empty' });
				point.end();

				if (!this.mounted)
				{
					return;
				}

				// The reading answers with an empty day whatever failed it, and a refresh must not draw that:
				// emptying a list the user is reading over a hiccup of the network is worse than showing it
				// one check-in late, so the day stays as it is and only the addresses held meanwhile land.
				if (Type.isPlainObject(timelineData))
				{
					this.#prepareData(timelineData);
					this.#rearmAddressWaitFallback();
					// A day that reads as open again arms the tick it was denied while it read as closed.
					this.#armLiveRowRefresh();
					this.#redraw();
				}
				else if (this.#flushPendingAddresses())
				{
					this.#redraw();
				}
			}
			finally
			{
				this.dayReadInFlight = false;

				if (this.mounted)
				{
					// Before the queued reading, never after: that one opens a buffer of its own as it
					// starts, and emptying it here would lay its addresses onto lists about to be replaced.
					if (this.#flushPendingAddresses())
					{
						this.#redraw();
					}

					this.#drainQueuedDayRead();
				}
			}
		}

		// A check-in pushed while the day was on its way: the answer just laid out was asked for before
		// that check-in was written, so the day is read once more now that the line is free.
		#drainQueuedDayRead()
		{
			if (this.dayReadQueued)
			{
				this.dayReadQueued = false;
				void this.#refreshTimelineData();
			}
		}

		#handleAddressResolved(params)
		{
			if (!Type.isPlainObject(params))
			{
				return;
			}

			// The lists to patch are not here yet: hold the payload until the day arrives and lands it on
			// them. There is nowhere else to keep it - a missed push never comes again.
			if (this.pendingAddresses)
			{
				Object.assign(this.pendingAddresses, params);

				return;
			}

			if (this.#patchAddresses(params))
			{
				this.rerenderAfterAddress();
			}
		}

		// Empties the buffer of addresses that travelled ahead of the day onto the lists it belongs to.
		// Asked more than once on the way out of a reading, so an already emptied buffer is no news.
		#flushPendingAddresses()
		{
			const pending = this.pendingAddresses;
			if (!pending)
			{
				return false;
			}

			this.pendingAddresses = null;

			return this.#patchAddresses(pending);
		}

		// Both lists are patched: the markers feed the event rows, the track feeds the START / END rows,
		// whose check-ins are technical moving points and never appear among the markers.
		#patchAddresses(addressByCheckInId)
		{
			const patchedMarkers = applyResolvedAddresses(this.markers, addressByCheckInId);
			const patchedTrack = applyResolvedAddresses(this.track, addressByCheckInId);

			if (!patchedMarkers && !patchedTrack)
			{
				return false;
			}

			this.markers = patchedMarkers ?? this.markers;
			this.track = patchedTrack ?? this.track;

			return true;
		}

		async #getTimelineData()
		{
			const point = new PerfPoint('StaffTrack Timeline Open', `user ${this.props.userId}`).start();
			point.startPoint('Fetch');
			this.dayReadInFlight = true;

			// The line is freed and the queue behind it drained however this reading ends: a day left in
			// flight for good would send every push that followed into the queue and nothing would ever
			// take it out, and the shimmer would stay on a list nothing is going to fill.
			try
			{
				let timelineData = null;

				// Closed off the reading itself, the way the refresh closes it, rather than off the laying
				// out that follows: a sheet taken down mid-read returns below, and laying the day out can
				// throw - and neither path has anything left after it able to close this sub-measure.
				try
				{
					timelineData = await this.#getUserCheckInByDate();
				}
				finally
				{
					point.endPoint('Fetch', { itemsCount: timelineData?.markers?.length ?? 0 });
				}

				// Off a sheet that is gone the same as the refresh below: the store and the native list
				// outlive it, and there is nobody left to read what would be written into them.
				if (!this.mounted)
				{
					return;
				}

				// A reading that failed answers with no day, and the first one draws that as an empty day -
				// there is no list on screen yet to keep, unlike the refresh.
				this.#prepareData(Type.isPlainObject(timelineData) ? timelineData : {});

				// Before the first render rather than inside it: the row is then there from that render, and
				// the place it stands on is already asked about, so it holds a skeleton from the very first one.
				this.#syncLiveRow();

				// And the text of the live silence that render is about to draw, taken down before it: the
				// first tick after it then has something to compare against instead of redrawing a list
				// nothing has changed on.
				this.#recordLiveGap();
			}
			finally
			{
				this.dayReadInFlight = false;

				if (this.mounted)
				{
					this.#showDay(point);
					this.#drainQueuedDayRead();
				}
				else
				{
					// Nothing renders onto a sheet that is gone, so there is no First Render to wait for and
					// the measure closes here instead of in `#showDay`.
					point.end();
				}
			}
		}

		// The end of the first reading, owed however laying the day out went: laying it out can throw
		// (dispatch of the users does), and a sheet left under the shimmer with the address buffer still
		// closed would stay there for the rest of the session - nothing else takes either of them off.
		#showDay(point)
		{
			this.#flushPendingAddresses();

			// Covers the row model build (buildRoutePoints / buildTimelineRows / routeDistanceMeters),
			// which runs inside the render triggered by this very setState, plus the native list creation.
			point.startPoint('First Render');
			this.setState(
				{
					loading: false,
				},
				() => {
					point.endPoint('First Render');
					point.end();
				},
			);
		}

		#prepareData(timelineData)
		{
			// First thing off the answer and before anything slower: the live silence is measured from the
			// moment that answer arrived, so the reading of the device clock taken with it has to be that
			// moment rather than the end of laying the day out.
			this.dayEdges = this.#readDayEdges(timelineData);

			const rawUsers = timelineData.users;
			const rawMarkers = timelineData.markers || [];

			if (Type.isArrayFilled(rawUsers))
			{
				dispatch(usersUpserted(rawUsers));
			}

			this.markers = [...rawMarkers].sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
			this.track = Array.isArray(timelineData.track) ? timelineData.track : [];
			this.isDayClosed = timelineData.isDayClosed === true;
			// Only an explicit yes: an older portal sends no such field, and its timeline reads as it always has.
			this.geoPermissionPostponed = timelineData.isGeoPermissionPostponed === true;

			// The addresses that travelled ahead of the day land on the lists before the first render, so a
			// row shows its address straight away instead of a skeleton nothing is going to replace.
			this.#flushPendingAddresses();

			// The answer is what brings the employee to the store when the screen behind had not. Named once the
			// lists of the day are laid, so nothing the panel is dressed with can leave the day unread.
			this.#showEmployeeInPanel();
		}

		/**
		 * The edges of the day as the answer states them, stamped with the reading of the device clock the
		 * moment it arrived. That stamp is the whole of the clock the live silence is measured by: the
		 * absolute time of the device may be off by hours, while the difference between two readings of it
		 * is the waiting the user has really seen.
		 *
		 * An answer carrying no moment of its own is an older portal: it gets no edges, and the ribbon reads
		 * exactly as it did before. The bounds are no such mark - a day opened last night and closed this
		 * morning is found by its closing alone, and states no start of its own while still owing a tail.
		 *
		 * @param {Object} timelineData
		 * @returns {?Object} the option the row model reads the edges of the day out of
		 */
		#readDayEdges(timelineData)
		{
			if (!Number.isFinite(timelineData.serverNow))
			{
				return null;
			}

			return {
				serverNow: timelineData.serverNow,
				// The same clock elapsedSinceResponse reads later: monotonic where the runtime has one, so
				// an adjustment of the wall clock between the two readings never lands in the difference.
				deviceNowAtResponse: monotonicNowMs(),
				// Whether the day of the answer is being lived through by the employee's own clock. Only an
				// explicit no is carried as one: an older portal does not say, and its ribbon keeps growing
				// the way it always has.
				isDayLive: timelineData.isDayLive,
				dayStartTimestamp: timelineData.dayStartTimestamp,
				dayCloseTimestamp: timelineData.dayCloseTimestamp,
				headGapSec: timelineData.headGapSec,
				headPausedSec: timelineData.headPausedSec,
				tailPausedSec: timelineData.tailPausedSec,
				tailPauseOpen: timelineData.tailPauseOpen,
				// A day thinned out by the retention rules says so, and the lengths of its edges are not to be
				// worked out on this side either. An answer that does not say so has nothing suppressed.
				durationsSuppressed: timelineData.durationsSuppressed === true,
			};
		}

		#buildTimelineModel()
		{
			const { userId } = this.props;
			const user = this.#getUser();

			const { avatarSize100, fullName } = user || {};
			const routePoints = buildRoutePoints(this.markers, this.track, {
				avatarUrl: avatarSize100 ? withCurrentDomain(avatarSize100) : null,
				name: fullName ?? '',
				employeeId: Number(userId),
				isDayClosed: this.isDayClosed,
				// The live tail of the ribbon is measured to now, and only a day still being lived through
				// has a now to measure to: a day past is over whatever the server said about its closing.
				isToday: this.#isToday(),
				addressWaitExpired: this.addressWaitExpired,
				livePosition: this.#livePositionForRows(),
				liveAddress: this.liveAddress.getAddress(),
				dayEdges: this.dayEdges,
			});

			return {
				// The live row is anchored before the redraw that shows it, so by this line the resolver
				// already knows whether an answer is on its way - and the row is built holding a skeleton
				// from the very first render rather than from the one after it.
				rows: buildTimelineRows(this.#withLocalStayDuration(routePoints), {
					liveAddressPending: this.liveAddress.isAwaitingFirstAnswer(),
					addressWaitExpired: this.addressWaitExpired,
					// What the rail measures the day gradient against, the way the map does: by the path.
					track: this.track,
				}),
				// Same counter as the map button "Check-ins N", so both show one number.
				eventCount: countSignificantEvents(this.markers),
				distanceMeters: routeDistanceMeters(this.track),
			};
		}

		// The route of the day as the model builds it from the day alone - the rows the sheet would show with
		// no live one appended. Kept against the very lists it was built from - those are replaced, never
		// mutated - because building it is a pass over the whole track per marker and a redraw asks twice.
		//
		// The edges of the day are deliberately not asked for here: what this serves is the addresses still
		// missing and the place the route ends on, and an edge touches neither. The live silence among them
		// would go stale the moment the clock moved, since the day alone is what this is keyed by.
		#dayRoutePoints()
		{
			const cached = this.dayRoutePointsCache;
			if (
				cached
				&& cached.markers === this.markers
				&& cached.track === this.track
				&& cached.isDayClosed === this.isDayClosed
			)
			{
				return cached.points;
			}

			const points = buildRoutePoints(this.markers, this.track, { isDayClosed: this.isDayClosed });
			this.dayRoutePointsCache = {
				markers: this.markers,
				track: this.track,
				isDayClosed: this.isDayClosed,
				points,
			};

			return points;
		}

		#getUser()
		{
			const userId = Number(this.props.userId);

			return usersSelector.selectById(store.getState(), userId) || null;
		}

		// Where the employee is right now, asked of the screen that owns the map and the geoposition
		// session: the sheet must not raise a session of its own. The screen also answers for whose position
		// it is and for which day - none for a colleague's timeline or for a day that is not today.
		#getLivePosition()
		{
			const { getLivePosition } = this.props;

			return Type.isFunction(getLivePosition) ? getLivePosition() : null;
		}

		// The same position, as the rows are allowed to take it: a plain read of what #syncLiveRow has
		// decided already. Rendering the list again over the same position must cost neither a write nor a
		// request, so the decision is made on the paths that move the row and never here.
		#livePositionForRows()
		{
			return this.liveRowShown ? this.#getLivePosition() : null;
		}

		// Whether the day on screen is the one being lived through - the only one anything on the ribbon may
		// still be measured to now. A day past is over whatever the server said about its closing: work time
		// not tracked on the portal leaves an old day open for good. The flag of the props says which day
		// the sheet was OPENED on; the clock is asked whether that is still so, because a sheet held open
		// across midnight is looking at history - its tail stops growing and its timers stand down.
		#isToday()
		{
			return this.props.isToday === true
				&& DateHelper.getLocalDateFromTimestamp(Math.floor(Date.now() / 1000)) === this.openedLocalDate;
		}

		// Whether that day is also the user's own. The only scene where this sheet may count anything of its
		// own or take a verdict about a live position - a colleague's day is watched from here by nobody.
		// The screen behind answers by the same two (timelineLivePosition).
		#showsOwnToday()
		{
			return this.#isToday() && this.#isCurrentUser();
		}

		// Whether the day on screen has a place for the live row at all - the condition buildRoutePoints
		// appends it by: a closed day is a route that has ended, and a day with no track has nothing for
		// the row to stand past. Read before the row is moved, so a row the model is going to drop costs
		// neither an address request nor a rebuild of the whole list on every tick of the timer.
		#dayHoldsLiveRow()
		{
			return !this.isDayClosed && this.track.length > 0;
		}

		/**
		 * Moves the live row onto the position of the moment: it appears once the employee has left the place
		 * the route already ends on, and is anchored on the position its address is asked about. The one path
		 * that writes the state of the row and asks the server anything - it runs before a redraw and on the
		 * tick of the timer below, never from inside render().
		 *
		 * On a day ending nowhere the distance is asked only until the row is there: one that has appeared
		 * stays for the rest of the session, or it would vanish mid-session like a defect, and the drift of
		 * the receiver at a standstill would rebuild the native list back and forth on one spot.
		 *
		 * @returns {boolean} whether the rows have to be rebuilt for it
		 */
		#syncLiveRow()
		{
			const position = this.#getLivePosition();
			if (!position || !this.#dayHoldsLiveRow())
			{
				return false;
			}

			const wasAnchored = this.liveRowShown && Boolean(this.liveRowAnchor);
			const due = this.#confirmLiveRowDue(position);
			// The latch belongs to the day ending nowhere and to it alone: there the row is decided by a
			// plain distance past the tip of the track, and one reading back inside would drop a row that
			// has been right all along. A day ending AT a stop is decided by the verdict, which is carried
			// between fixes and confirmed three times over - so the row simply follows it, out and back.
			this.liveRowShown = this.#isDayTerminalSynthetic()
				? (this.liveRowShown || due)
				: due;
			if (!this.liveRowShown)
			{
				return false;
			}

			if (wasAnchored && !this.#hasWalkedOffLiveRow(position))
			{
				return false;
			}

			this.#anchorLiveRow(position);

			return true;
		}

		/**
		 * Whether the live position has earned a row of its own, judged against the row the route already ends
		 * on. A bare track tip is no place at all - the tracker writes one on every leg walked - so there it
		 * keeps the plain distance past the tip, and the tap on the overlay counts as earning too: the map
		 * has drawn the point, and a sheet opened AT it with nothing to scroll to answers a real question
		 * with a shrug.
		 *
		 * A day ending AT a stop asks nothing of the position here: the map has already weighed it against
		 * that very stop, fix by fix, and the answer it publishes is the one this row follows. A verdict
		 * this sheet has not heard shows no row at all - a row put up on nothing is the defect itself.
		 *
		 * @param {{ lat: number, lon: number, time?: number, accuracyMeters?: ?number }} position
		 * @returns {boolean}
		 */
		#confirmLiveRowDue(position)
		{
			if (this.#isDayTerminalSynthetic())
			{
				// The tap on the overlay seeds the row on this day alone: the tip of the track is no place,
				// so there is nothing the row could double - it REPLACES the synthetic end row. Inside a
				// stop the tap seeds nothing, and the verdict below keeps the only word.
				return this.liveRowChosenAtOpen || isLivePositionApart(position, this.track);
			}

			return this.stayVerdict === StayVerdict.OUTSIDE;
		}

		/**
		 * Whether the day ends nowhere - on the bare tip of the track the tracker writes on every leg
		 * walked, with no stop of the employee's own at the end of it. There is nothing for a verdict to
		 * stand on there, and the row is decided by the plain distance past that tip instead.
		 */
		#isDayTerminalSynthetic()
		{
			const points = this.#dayRoutePoints();
			const terminal = points[points.length - 1] ?? null;

			return terminal === null || terminal.isSynthetic === true;
		}

		/**
		 * The verdict as the map states it, from the bus or from the direct call beside it. A plain
		 * assignment and a redraw, so hearing it twice is the same as hearing it once.
		 *
		 * Only the sheet the verdict is about takes it: the map judges the live route of the user themselves
		 * and publishes for everyone listening, so on a colleague or on a day past this is somebody else's
		 * news - and a redraw spent on it is a native list rebuilt for nothing.
		 *
		 * @param {{ verdict: ?string }} payload
		 */
		#onStayVerdict({ verdict = null } = {})
		{
			if (!this.mounted || !this.#showsOwnToday() || verdict === this.stayVerdict)
			{
				return;
			}

			// The turn books the running count HERE, at the moment it is heard, not at the next rebuild:
			// booked lazily, the whole stretch between the turn and the next tick would land on whichever
			// side that tick happens to read, and a departure would keep earning seconds until something
			// redrew the list.
			this.#bookStayGrowth(verdict);
			this.stayVerdict = verdict;
			this.stayVerdictSinceSec = Math.floor(Date.now() / 1000);
			this.#redraw();
		}

		/**
		 * Closes or reopens the running count intervals of the terminal stay at the moment the verdict
		 * turns. The reached seconds move into the held part on a departure and the interval reopens on a
		 * return - without the minutes spent away.
		 * @param {?string} nextVerdict
		 */
		#bookStayGrowth(nextVerdict)
		{
			const growth = this.stayGrowth;
			if (growth === null)
			{
				return;
			}

			const nowSec = Math.floor(Date.now() / 1000);
			const counting = nextVerdict !== StayVerdict.OUTSIDE;

			if (!counting && growth.countingFromSec !== null)
			{
				growth.heldSec += Math.max(0, nowSec - growth.countingFromSec);
				growth.countingFromSec = null;
			}
			if (!counting && growth.observingFromSec !== null)
			{
				growth.observedHeldSec += Math.max(0, nowSec - growth.observingFromSec);
				growth.observingFromSec = null;
			}
			if (counting && growth.countingFromSec === null)
			{
				growth.countingFromSec = nowSec;
			}
		}

		// A backgrounded app observes nobody: the seconds of the pause must not land in the observed
		// share when the screen comes back. The TOTAL keeps running - the stop itself runs on whether
		// anyone watches or not - and the next tick of the resumed screen reopens the observation.
		//
		// The tick goes down with the app for the same reason: nobody is looking at the sheet, and where
		// the app is left running there the timer would go on rebuilding the model behind a screen that is
		// not on. Nothing is lost by dropping it - the whole of the time away is read at once on the way
		// back.
		#onAppPaused()
		{
			this.appActive = false;
			this.#clearLiveRowRefresh();

			const growth = this.stayGrowth;
			if (growth === null || growth.observingFromSec === null)
			{
				return;
			}

			const nowSec = Math.floor(Date.now() / 1000);
			growth.observedHeldSec += Math.max(0, nowSec - growth.observingFromSec);
			growth.observingFromSec = null;
		}

		// The way back from the background: the live silence has grown by the whole time the app was away,
		// and the tick that would have found it grown was dropped on the way out. Read at once rather than
		// waited for, so the ribbon is right by the time the user is looking at it, and asked after again
		// from here on - the same reading reopens the observed share of a stop still running.
		#onAppActive()
		{
			this.appActive = true;
			this.#refreshLiveRow();
			this.#armLiveRowRefresh();

			// The whole day is asked after too, not just the row: while the app was away the employee may
			// have closed the day or continued a break, and neither writes a check-in push. Only a day
			// still growing needs it - a closed or past one extrapolates nothing, and a day the server
			// declared past by the employee's clock is such a day too (the same gate the tick stands
			// behind). The explicit read restarts the tick stretch: without that, an app backgrounded
			// near the end of one would read the day twice within a single interval.
			if (!this.isDayClosed && this.#isToday() && this.dayEdges?.isDayLive !== false)
			{
				this.dayReReadTicks = 0;
				void this.#refreshTimelineData();
			}
		}

		// Every redraw of the list goes through here: the live row is moved onto the position of the moment
		// first, so it appears and follows the employee on the same redraws as before, and render() is left
		// reading what this leaves behind.
		#redraw()
		{
			this.#syncLiveRow();
			this.setState({});
		}

		// The place the row stands for from here on: the timer below measures the walk against it and the
		// address the row shows is the one resolved for it. The row itself keeps following every fix, so the
		// two can be up to LIVE_ROW_REFRESH_MIN_METERS apart - that gap is the throttle.
		#anchorLiveRow(position)
		{
			this.liveRowAnchor = position;
			this.liveAddress.requestFor(position);
		}

		#armLiveRowRefresh()
		{
			// A day that has been closed is a route that has ended: it grows no live row, and its silence has
			// stopped growing along with it, so there is nothing left for a tick to find. A day already past
			// left open the same way - nothing on it is measured to now, so it is asked after no more either;
			// a day the server says is past by the employee's own clock (isDayLive: false) is that day too.
			// Neither is an app that is away: a reading that lands in the background would otherwise arm the
			// tick behind the pause, and the way back rearms it anyway (#onAppActive).
			if (
				!this.mounted
				|| !this.appActive
				|| this.isDayClosed
				|| !this.#isToday()
				|| this.dayEdges?.isDayLive === false
				|| this.liveRowRefreshTimer
			)
			{
				return;
			}

			this.liveRowRefreshTimer = setTimeout(() => {
				this.liveRowRefreshTimer = null;

				if (!this.mounted)
				{
					return;
				}

				this.#refreshLiveRow();

				// Once in a stretch of ticks the day itself is re-read: closing the day and continuing a
				// break leave no push behind, and the extrapolated tail and break must not outlive them
				// on a screen that is simply being watched (see DAY_RE_READ_EVERY_TICKS).
				this.dayReReadTicks = (this.dayReReadTicks ?? 0) + 1;
				if (this.dayReReadTicks >= DAY_RE_READ_EVERY_TICKS)
				{
					this.dayReReadTicks = 0;
					void this.#refreshTimelineData();
				}

				this.#armLiveRowRefresh();
			}, LIVE_ROW_REFRESH_INTERVAL);
		}

		#clearLiveRowRefresh()
		{
			if (this.liveRowRefreshTimer)
			{
				clearTimeout(this.liveRowRefreshTimer);
				this.liveRowRefreshTimer = null;
			}
		}

		// Nothing else asks where the employee is while the sheet simply sits open: it redraws only when
		// something happens to it, and the rows are built from the position the last redraw left behind - so
		// the live row is asked after on a timer of its own.
		//
		// The row of a stop still running is redrawn by the same tick, and it has to be asked for
		// separately: standing on that stop there is no live row to move, and the number the user is
		// watching grow would then only ever move on some other event reaching the sheet.
		#refreshLiveRow()
		{
			const liveRowMoved = this.#syncLiveRow();
			// Asked whatever the walk decided, so the text this tick leaves behind is the one the redraw it
			// may ask for is going to draw.
			const gapMoved = this.#takeLiveGapMoved();

			if (liveRowMoved || gapMoved || this.#openTerminalStay() !== null)
			{
				this.setState({});
			}
		}

		// The live silence as the list would draw it right now. Built the way render builds it - through the
		// model, rather than off the arithmetic of the tail - so the tick can never disagree with the row the
		// redraw after it shows. Deliberately not through #dayRoutePoints(): that cache is keyed by the day
		// alone and would hand back the same tail for the rest of the session.
		#liveGapLabelNow()
		{
			if (this.dayEdges === null)
			{
				return null;
			}

			return liveGapLabelOf(this.#buildTimelineModel().rows);
		}

		#recordLiveGap()
		{
			this.liveGapLabel = this.#liveGapLabelNow();
		}

		// Whether that text has moved since it was last taken down. The silence is drawn rounded to five- and
		// ten-minute steps, so most ticks find the very same words and cost the list nothing.
		#takeLiveGapMoved()
		{
			const shown = this.liveGapLabel;
			this.#recordLiveGap();

			return this.liveGapLabel !== shown;
		}

		/**
		 * The stop the day ends at while it is still running - the one whose duration goes on growing where
		 * the user can see it, and the only point this sheet counts a duration for itself.
		 *
		 * Narrow on purpose. Only the user's own today is running at all, and `isDayClosed` is no guard for
		 * that: the server leaves it false on a day long past whenever nothing closed the day - work time
		 * not tracked on the portal is enough. A closed day has no stop still running. A terminal that
		 * merged a check-in the employee made by hand is a moment and not a stay, so its number is the
		 * server's to state. A day ending on the bare tip of the track is no stop at all.
		 *
		 * @returns {?object} the terminal route point, see buildRoutePoints
		 */
		#openTerminalStay()
		{
			if (!this.#showsOwnToday() || this.isDayClosed)
			{
				return null;
			}

			const points = this.#dayRoutePoints();
			const terminal = points[points.length - 1] ?? null;

			return terminal?.isAutoStay === true && Number.isFinite(terminal.time) ? terminal : null;
		}

		/**
		 * The route points with the duration of a still-running stop counted up to this moment. The server
		 * states that duration as of the last time it wrote about the stop, and it writes nothing more while
		 * the employee stands there - so between two of its answers the number on screen is this sheet's to
		 * keep. The entry moment is the time of the marker itself.
		 *
		 * The observed part moves by the very same seconds: this screen is watching the employee stand there,
		 * so the seconds it adds are as evidenced as the ones the server counted. Left behind, they would turn
		 * a fully covered stay into a partly observed one at the next tick of the timer.
		 *
		 * @param {Array<object>} points route points of the day, terminal last (buildRoutePoints)
		 * @returns {Array<object>}
		 */
		#withLocalStayDuration(points)
		{
			const stay = this.#openTerminalStay();
			if (stay === null)
			{
				this.stayGrowth = null;

				return points;
			}

			const nowSec = Math.floor(Date.now() / 1000);
			// A verdict the sheet has not heard keeps the count running: an unheard verdict is no evidence
			// of a departure, and freezing on it would stop the clock of every ordinary stay opened before
			// the first fix. What a heard OUTSIDE stops is the GROWTH alone - the number already reached
			// stays on the row rather than rolling back to the server's, and a return to the stop resumes
			// the count without the minutes spent away.
			const counting = this.stayVerdict !== StayVerdict.OUTSIDE;
			// The seconds of the screen are evidence only while the screen actually observes: with no
			// position at hand - geolocation refused, the session lost - the sheet being open confirms
			// nothing, and the observed share must not grow on it. The total duration still does: the stop
			// itself runs on whether anyone watches or not.
			const observing = counting && this.#getLivePosition() !== null;

			// A fresh server answer supersedes the local count entirely: the server's number already
			// carries everything it confirmed, and a held local surplus on top of it would count the same
			// seconds twice.
			const held = this.stayGrowth;
			if (held === null || held.stayId !== String(stay.id) || held.serverDurationSec !== stay.durationSec)
			{
				// A seed taken AFTER the departure still owes the row the stretch between the server's
				// last number and the moment the verdict turned: the server stopped writing while the
				// employee still stood there. Unknown, the moment prices that stretch at nothing - the
				// number can only come out under, never invented.
				const departedAtSec = (!counting && Number.isFinite(this.stayVerdictSinceSec))
					? this.stayVerdictSinceSec
					: null;
				this.stayGrowth = {
					stayId: String(stay.id),
					serverDurationSec: stay.durationSec,
					heldSec: departedAtSec === null
						? 0
						: Math.max(0, departedAtSec - (stay.time + stay.durationSec)),
					observedHeldSec: 0,
					// The total counts from where the server's number ends, however late this list was first
					// built: the stop has been running all along, and the first build must not swallow the
					// stretch before it. The negative of a server ahead of the clock is clamped at the read.
					countingFromSec: counting ? (stay.time + stay.durationSec) : null,
					// The observed share counts from NOW at the earliest: the stretch before this screen
					// held a position was watched by nobody it can vouch for.
					observingFromSec: observing ? Math.max(nowSec, stay.time + stay.durationSec) : null,
				};
			}

			const growth = this.stayGrowth;

			// Turns of the verdict move the reached seconds into the held part and open or close the
			// running interval; a tick with no turn only reads the clock.
			if (counting && growth.countingFromSec === null)
			{
				growth.countingFromSec = nowSec;
			}
			if (!counting && growth.countingFromSec !== null)
			{
				growth.heldSec += Math.max(0, nowSec - growth.countingFromSec);
				growth.countingFromSec = null;
			}
			if (observing && growth.observingFromSec === null)
			{
				growth.observingFromSec = nowSec;
			}
			if (!observing && growth.observingFromSec !== null)
			{
				growth.observedHeldSec += Math.max(0, nowSec - growth.observingFromSec);
				growth.observingFromSec = null;
			}

			const grownSec = growth.heldSec
				+ (growth.countingFromSec === null ? 0 : Math.max(0, nowSec - growth.countingFromSec));
			const observedGrownSec = growth.observedHeldSec
				+ (growth.observingFromSec === null ? 0 : Math.max(0, nowSec - growth.observingFromSec));

			if (grownSec <= 0)
			{
				return points;
			}

			return points.map((point) => {
				if (String(point.id) !== String(stay.id) || point.isAutoStay !== true)
				{
					return point;
				}

				return {
					...point,
					durationSec: point.durationSec + grownSec,
					observedDurationSec: Number.isFinite(point.observedDurationSec)
						? point.observedDurationSec + observedGrownSec
						: point.observedDurationSec,
				};
			});
		}

		// Measured from the position the row was last built for, never from the previous tick: a single fix
		// thrown off by the receiver carries nothing with it, since the tick after it measures from the same
		// place. At a standstill the drift alone would rebuild the row around one spot all session long.
		#hasWalkedOffLiveRow(position)
		{
			const anchor = this.liveRowAnchor;
			if (!anchor)
			{
				return true;
			}

			return distanceMeters([anchor.lat, anchor.lon], [position.lat, position.lon])
				>= LIVE_ROW_REFRESH_MIN_METERS;
		}

		// The one place the answer of the server is read: a refusal of the command and a request that never
		// reached one are both rejections of the transport, so a day that did not come is caught here and
		// answered with an empty one - which is what both callers above are written against.
		//
		// `silent` belongs to the readings nobody asked for: a failed refresh leaves the day on screen one
		// check-in behind, and a toast over it would blame the reading the user is doing right now.
		#getUserCheckInByDate = async ({ silent = false } = {}) => {
			const { userId, timestamp } = this.props;
			if (!userId)
			{
				return [];
			}

			try
			{
				const result = await BX.ajax.runAction('stafftrackmobile.v2.CheckIn.getUserCheckInByDate', {
					data: {
						userId,
						timestamp,
						// the rows of this timeline are built from `markers` and `track`; the flat list the
						// answer carries for the v2 client is the same day a second time and stays unread
						withFlatList: false,
					},
				});

				if (result.status === 'success' && result.data)
				{
					return result.data;
				}

				this.#reportDayNotRead(result, silent);
			}
			catch (failure)
			{
				this.#reportDayNotRead(failure, silent);
			}

			return [];
		};

		#reportDayNotRead(failure, silent)
		{
			const { layoutWidget } = this.props;

			console.error('Failed to load getUserCheckInByDate', failure);

			if (!silent)
			{
				showErrorToast({
					message: Loc.getMessage('STAFFTRACK_TIMELINE_TOAST_ERROR'),
					layoutWidget,
				});
			}
		}

		static open({
			userId,
			timestamp,
			isToday = true,
			selectedItemId,
			widget,
			onChatClick,
			onEventTap,
			getLivePosition,
			getStayVerdict,
			getStayVerdictSinceSec,
			onStayVerdictReceiver,
			onClose,
		})
		{
			const bottomSheet = new BottomSheet({
				component: (layoutWidget) => new TimelineBottomSheet({
					userId,
					timestamp,
					isToday,
					selectedItemId,
					layoutWidget,
					onChatClick,
					onEventTap,
					getLivePosition,
					getStayVerdict,
					getStayVerdictSinceSec,
					onStayVerdictReceiver,
					onClose,
				}),
			})
				.setMediumPositionHeight(getTimelineSheetHeight() - TIMELINE_SHEET_PANEL_HEIGHT)
				// Opens at half height so the map keeps its top half. onlyMediumPosition defaults to true,
				// so the raised position has to be unlocked explicitly - and it is capped by setTopPosition,
				// so the drawer never turns into a page.
				.setTopPosition(getTimelineSheetTopOffset())
				.disableOnlyMediumPosition()
				// A drag over the content only scrolls the list. With the content swipe on, the native sheet
				// takes a vertical drag over the list for itself until it stands at its raised position, so
				// a long day could not be scrolled at half height - the drawer grew instead.
				.disableContentSwipe()
				// With the content swipe off, the drag of the sheet belongs to its native panel alone: a hidden
				// panel would leave the drawer with no height to change. So the panel stays on screen and names
				// the employee (#showEmployeeInPanel) - the header the drawer is read by is the one it is dragged
				// by. Painted as the drawer, and with no border: the builder draws none unless asked to.
				.showNavigationBar()
				.setNavigationBarColor(Color.bgPrimary)
				// A flick of the panel down from the ceiling lowers the drawer back to half height; from half height
				// it closes the drawer, the same as a tap on the dimmed map above it. Left to the default, any
				// flick down closes it from wherever it stands.
				.disableForceDismissOnSwipeDown();

			if (widget)
			{
				bottomSheet.setParentWidget(widget);
			}

			return bottomSheet.open();
		}

		render()
		{
			const { loading } = this.state;
			const showFooter = !this.#isCurrentUser();
			const model = loading
				? { rows: [], eventCount: 0, distanceMeters: 0 }
				: this.#buildTimelineModel();

			return Box(
				{
					testId: this.getTestId('backdrop'),
					footer: showFooter ? this.#renderFooter() : null,
					backgroundColor: Color.bgPrimary,
				},
				!loading && this.#renderTimeline(model, showFooter),
				loading && Shimmer(),
			);
		}

		#isCurrentUser()
		{
			const { userId } = this.props;

			return userId === Number(env.userId);
		}

		#renderFooter = () => {
			const { loading } = this.state;

			return BoxFooter(
				{
					testId: this.getTestId('box-footer'),
					style: {
						justifyContent: 'center',
					},
				},
				View(
					{
						style: {
							flexDirection: 'row',
						},
					},
					Button({
						testId: this.getTestId('chat-button'),
						text: Loc.getMessage('STAFFTRACK_TIMELINE_CHAT_BUTTON'),
						design: ButtonDesign.FILLED,
						size: ButtonSize.L,
						stretched: true,
						onClick: this.#handleChatClick,
						disabled: Boolean(loading),
					}),
					Button({
						testId: this.getTestId('call-button'),
						text: Loc.getMessage('STAFFTRACK_TIMELINE_CALL_BUTTON'),
						design: ButtonDesign.OUTLINE,
						size: ButtonSize.L,
						stretched: true,
						disabled: Boolean(loading),
						style: {
							marginLeft: Indent.XL.toNumber(),
						},
						onClick: this.#handleCallClick,
					}),
				),
			);
		};

		#handleChatClick = () => {
			CheckInV3Analytics.sendOpenChat();

			const { layoutWidget, onChatClick, userId } = this.props;
			const dialogParams = { dialogId: String(userId) };

			if (Type.isFunction(onChatClick))
			{
				layoutWidget.close(() => onChatClick(dialogParams));

				return;
			}

			BX.postComponentEvent('onOpenDialog', [dialogParams], 'im.recent');
			BX.postComponentEvent('ImMobile.Messenger.Dialog:open', [dialogParams], 'im.messenger');
		};

		#handleCallClick = () => {
			confirmDefaultAction({
				title: Loc.getMessage('STAFFTRACK_TIMELINE_CALL_CONFIRM_TITLE'),
				actionButtonText: Loc.getMessage('STAFFTRACK_TIMELINE_CALL_CONFIRM_ACTION'),
				cancelButtonText: Loc.getMessage('STAFFTRACK_TIMELINE_CALL_CONFIRM_CANCEL'),
				onAction: () => this.#startVideoCall(),
			});
		};

		#startVideoCall()
		{
			CheckInV3Analytics.sendStartVideoCall();

			const { userId } = this.props;
			const user = this.#getUser();

			BX.postComponentEvent(
				'onCallInvite',
				[
					{
						userId,
						video: true,
						chatData: {
							dialogId: String(userId),
							chatId: String(userId),
							name: user?.fullName,
							avatar: user?.avatarSize100 ? withCurrentDomain(user.avatarSize100) : null,
						},
						userData: {
							[userId]:
								{
									id: userId,
									avatar: user?.avatarSize100 ? withCurrentDomain(user.avatarSize100) : null,
									name: user?.fullName,
								},
						},
					},
				],
			);
		}

		// The employee the day belongs to is named in the native panel of the sheet, not in a row of the
		// content: the panel is what the drawer is dragged by (see open). The user is read off the store, which
		// the answer of the day fills, so this is asked again after every reading - and a title the panel
		// already shows is not handed over a second time: the native side builds the whole title anew for
		// each one it is given, photo included.
		#showEmployeeInPanel()
		{
			const user = this.#getUser();
			if (!user)
			{
				return;
			}

			const kind = this.#employeeKind(user);
			const title = {
				type: 'common',
				text: user.fullName ?? '',
				detailText: user.workPosition ?? '',
				// The avatar of the design system, the one the row of the employee was drawn with: the photo, the
				// initials in its place and the ring an extranet user or a collaber wears.
				avatar: AvatarClass.getAvatar({
					testId: this.getTestId('panel-avatar'),
					id: user.id,
					uri: user.avatarSize100,
					name: user.fullName,
					size: TIMELINE_PANEL_AVATAR_SIZE,
					useLetterImage: true,
					entityType: kind.avatar,
				}).getAvatarNativeProps(),
				// What a panel that draws no avatar of that kind shows instead: the photo, or the initials in its
				// place.
				imageUrl: user.avatarSize100 ? withCurrentDomain(user.avatarSize100) : '',
				useLetterImage: true,
			};

			// An ordinary employee keeps the color of the panel itself, the one that follows the theme.
			if (kind.name)
			{
				title.textColor = kind.name.toHex();
			}

			const titleKey = JSON.stringify(title);
			if (titleKey === this.panelTitleKey)
			{
				return;
			}

			this.panelTitleKey = titleKey;
			this.props.layoutWidget?.setTitle(title);
		}

		/**
		 * Who the employee is to the portal, as the design system draws it: the kind of their avatar and the
		 * color of their name, null for the name of an ordinary employee. A collaber is drawn as one even when
		 * also marked extranet - the order the avatar and the name of the design system read the store in.
		 *
		 * @param {Object} user
		 * @returns {{ avatar: AvatarEntityType, name: ?UserType }}
		 */
		#employeeKind(user)
		{
			if (user.isCollaber)
			{
				return { avatar: AvatarEntityType.COLLAB, name: UserType.COLLAB };
			}

			if (user.isExtranet)
			{
				return { avatar: AvatarEntityType.EXTRANET, name: UserType.EXTRANET };
			}

			return { avatar: AvatarEntityType.USER, name: null };
		}

		#renderTimeline(model, withFooterStub)
		{
			const { timestamp, selectedItemId } = this.props;
			const date = headerDayMoment(this.markers, this.track, timestamp);

			if (model.rows.length === 0)
			{
				return null;
			}

			// The tap on the live overlay names a row this list may hold no row for: inside a stop the
			// verdict substitutes the stop's own row for where the employee is. The selection then falls
			// back to the terminal row - the place the employee actually stands - instead of pointing at
			// nothing and leaving the list unscrolled at its top.
			const liveRowMissing = selectedItemId === LIVE_ROUTE_POINT_ID
				&& !model.rows.some((row) => String(row.id) === LIVE_ROUTE_POINT_ID);

			// The server answers for the verdict, the sheet for the day still being today: a sheet left open past
			// midnight is looking at history, whatever the last answer said.
			const showGeoPermissionPlaque = this.geoPermissionPostponed && this.#isToday();

			return new TimelineContent({
				items: model.rows,
				eventCount: model.eventCount,
				distanceMeters: model.distanceMeters,
				date,
				withFooterStub,
				selectedItemId: liveRowMissing ? model.rows[model.rows.length - 1].id : selectedItemId,
				isDayClosed: this.isDayClosed,
				// Row tap: do NOT close the sheet - the orchestrator centers the map so the
				// point lands in the visible (non-overlapped) top area. The coordinate travels with the
				// id, because that point is read off the row that was tapped rather than looked up.
				onEventTap: (eventId, coords) => this.props.onEventTap?.(eventId, coords),
				showGeoPermissionPlaque,
				// The list is deliberately NOT wired to expandBottomSheet: the native expand knows only
				// "full screen" and turned the drawer into a page with its own close cross, losing the
				// section around it. A long day scrolls inside the sheet at whatever height it stands (see
				// open), and the raised position is capped by setTopPosition - the drawer stays a drawer.
			});
		}
	}

	module.exports = { TimelineBottomSheet, getTimelineSheetHeight, STAY_VERDICT_EVENT };
});
