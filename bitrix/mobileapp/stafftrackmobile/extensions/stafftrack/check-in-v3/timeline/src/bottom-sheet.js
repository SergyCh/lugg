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
	const { NavigationBar } = require('stafftrack/check-in-v3/timeline/src/ui/navigation-bar');
	const { TimelineContent } = require('stafftrack/check-in-v3/timeline/src/ui/timeline-content');
	const { Shimmer } = require('stafftrack/check-in-v3/timeline/src/ui/shimmer');
	const { PullCommand } = require('stafftrack/check-in-v3/enums');
	const {
		buildRoutePoints,
		countSignificantEvents,
		routeDistanceMeters,
		RoutePointKind,
	} = require('stafftrack/check-in-v3/significant-events');
	const { buildTimelineRows } = require('stafftrack/check-in-v3/timeline/src/timeline-view-model');
	const { applyResolvedAddresses } = require('stafftrack/check-in-v3/timeline/src/address-patch');
	const { confirmDefaultAction } = require('alert');
	const { PerfPoint } = require('debug/prism');
	const { Type } = require('type');
	const { showErrorToast } = require('toast');
	const { withCurrentDomain } = require('utils/url');
	const store = require('statemanager/redux/store');
	const { dispatch } = store;
	const { usersUpserted, usersSelector } = require('statemanager/redux/slices/users');

	// Sheet opens to roughly half the screen - the top half stays for the map so a selected
	// point can be centered in the visible (non-overlapped) area.
	const TIMELINE_SHEET_HEIGHT_RATIO = 0.5;
	const getTimelineSheetHeight = () => Math.round(device.screen.height * TIMELINE_SHEET_HEIGHT_RATIO);
	const ADDRESS_RERENDER_DELAY = 300;
	// How long a synthetic endpoint row waits for the address of its own track point to arrive by pull
	// before it drops the skeleton and falls back to the static endpoint label (the label is the last
	// resort).
	const ADDRESS_WAIT_FALLBACK_DELAY = 10000;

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
			this.markers = [];
			this.track = [];

			this.handlePullEvent = this.#onPullEvent.bind(this);
			this.mounted = false;
			this.addressWaitExpired = false;
			this.addressWaitFallbackTimer = null;

			this.rerenderAfterAddress = debounce(this.#rerenderAfterAddress, ADDRESS_RERENDER_DELAY, this);
		}

		async componentDidMount()
		{
			this.mounted = true;
			await this.#getTimelineData();

			if (!this.mounted)
			{
				return;
			}

			BX.addCustomEvent('onPullEvent-stafftrack', this.handlePullEvent);
			this.#armAddressWaitFallback();
		}

		componentWillUnmount()
		{
			this.mounted = false;
			this.#clearAddressWaitFallback();
			BX.removeCustomEvent('onPullEvent-stafftrack', this.handlePullEvent);
		}

		#armAddressWaitFallback()
		{
			if (!this.mounted || this.addressWaitFallbackTimer)
			{
				return;
			}

			this.addressWaitFallbackTimer = setTimeout(() => {
				this.addressWaitFallbackTimer = null;

				if (!this.mounted || !this.#isEndpointAddressPending())
				{
					return;
				}

				this.addressWaitExpired = true;
				this.setState({});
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

		// Only the synthetic endpoints read addressWaitExpired, so the fallback looks at those rows alone:
		// a route whose ends are real markers, or whose endpoint addresses already arrived, would
		// otherwise rebuild the whole list for nothing.
		#isEndpointAddressPending()
		{
			return buildRoutePoints(this.markers, this.track, { isDayClosed: this.isDayClosed })
				.some((point) => (
					(point.kind === RoutePointKind.START || point.kind === RoutePointKind.END)
					&& point.awaitingAddress === true
					&& !Type.isStringFilled(point.address)
				));
		}

		#rerenderAfterAddress()
		{
			if (this.mounted)
			{
				this.setState({});
			}
		}

		#onPullEvent(command, params)
		{
			if (command === PullCommand?.CHECK_IN_ADDRESS_RESOLVED.getValue())
			{
				this.#handleAddressResolved(params);
			}
		}

		#handleAddressResolved(params)
		{
			if (!Type.isPlainObject(params))
			{
				return;
			}

			// Both lists are patched: the markers feed the event rows, the track feeds the START / END rows,
			// whose check-ins are technical moving points and never appear among the markers.
			const patchedMarkers = applyResolvedAddresses(this.markers, params);
			const patchedTrack = applyResolvedAddresses(this.track, params);

			if (!patchedMarkers && !patchedTrack)
			{
				return;
			}

			this.markers = patchedMarkers ?? this.markers;
			this.track = patchedTrack ?? this.track;

			this.rerenderAfterAddress();
		}

		async #getTimelineData()
		{
			const point = new PerfPoint('StaffTrack Timeline Open', `user ${this.props.userId}`).start();
			point.startPoint('Fetch');
			const timelineData = await this.#getUserCheckInByDate();
			if (!timelineData)
			{
				point.endPoint('Fetch');
				point.end();

				return;
			}

			this.#prepareData(timelineData);
			point.endPoint('Fetch', { itemsCount: this.markers.length });

			// Covers the row model build (buildRoutePoints / buildTimelineRows / routeDistanceMeters), which
			// runs inside the render triggered by this very setState, plus the native list creation.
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
			const rawUsers = timelineData.users;
			const rawMarkers = timelineData.markers || [];

			if (Type.isArrayFilled(rawUsers))
			{
				dispatch(usersUpserted(rawUsers));
			}

			this.markers = [...rawMarkers].sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
			this.track = Array.isArray(timelineData.track) ? timelineData.track : [];
			this.isDayClosed = timelineData.isDayClosed === true;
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
				addressWaitExpired: this.addressWaitExpired,
			});

			return {
				rows: buildTimelineRows(routePoints),
				// Same counter as the map button "Check-ins N", so both show one number.
				eventCount: countSignificantEvents(this.markers),
				distanceMeters: routeDistanceMeters(this.track),
			};
		}

		#getUser()
		{
			const userId = Number(this.props.userId);

			return usersSelector.selectById(store.getState(), userId) || null;
		}

		#getUserCheckInByDate = async () => {
			const { userId, timestamp, layoutWidget } = this.props;
			if (!userId)
			{
				return [];
			}

			const result = await BX.ajax.runAction('stafftrackmobile.v2.CheckIn.getUserCheckInByDate', {
				data: {
					userId,
					timestamp,
				},
			});

			if (result.status === 'success' && result.data)
			{
				return result.data;
			}

			console.error('Failed to load getUserCheckInByDate', result);
			showErrorToast({
				message: Loc.getMessage('STAFFTRACK_TIMELINE_TOAST_ERROR'),
				layoutWidget,
			});

			return [];
		};

		static open({ userId, timestamp, isToday = true, selectedItemId, widget, onChatClick, onEventTap })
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
				}),
			})
				.setMediumPositionHeight(getTimelineSheetHeight())
				// Fixed height: medium position only, no swipe-to-fullscreen expansion.
				.enableOnlyMediumPosition()
				.hideNavigationBar();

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
				!loading && this.#renderNavigationBar(),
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

		#renderNavigationBar()
		{
			const user = this.#getUser();
			if (!user)
			{
				return null;
			}

			return NavigationBar({
				testId: this.getTestId('navbar'),
				id: user.id,
				name: user.fullName,
				position: user.workPosition,
				avatarUri: user.avatarSize100 ? withCurrentDomain(user.avatarSize100) : null,
				withRedux: true,
			});
		}

		#renderTimeline(model, withFooterStub)
		{
			const { timestamp, selectedItemId } = this.props;
			const date = new Date(timestamp * 1000);

			if (model.rows.length === 0)
			{
				return null;
			}

			return new TimelineContent({
				items: model.rows,
				eventCount: model.eventCount,
				distanceMeters: model.distanceMeters,
				date,
				withFooterStub,
				selectedItemId,
				isDayClosed: this.isDayClosed,
				// Row tap: do NOT close the sheet - the orchestrator centers the map so the
				// point lands in the visible (non-overlapped) top area.
				onEventTap: (eventId) => this.props.onEventTap?.(eventId),
			});
		}
	}

	module.exports = { TimelineBottomSheet, getTimelineSheetHeight };
});
