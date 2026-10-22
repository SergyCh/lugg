/**
 * @module stafftrack/check-in-v2/timeline/src/bottom-sheet
 */
jn.define('stafftrack/check-in-v2/timeline/src/bottom-sheet', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Box, BoxFooter } = require('ui-system/layout/box');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Indent } = require('tokens');
	const { isEmpty } = require('utils/object');
	const { Loc } = require('loc');
	const { Color } = require('tokens');
	const { createTestIdGenerator } = require('utils/test');
	const { NavigationBar } = require('stafftrack/check-in-v2/timeline/src/ui/navigation-bar');
	const { TimelineContent } = require('stafftrack/check-in-v2/timeline/src/ui/timeline-content');
	const { Shimmer } = require('stafftrack/check-in-v2/timeline/src/ui/shimmer');
	const { PullCommand } = require('stafftrack/check-in-v2/enums');
	const { AutoCheckInAggregator, PushAction } = require('stafftrack/check-in-v2/auto-check-in/aggregator');
	const { confirmDefaultAction } = require('alert');
	const { Type } = require('type');
	const { showErrorToast } = require('toast');
	const { DateHelper } = require('stafftrack/date-helper');
	const { withCurrentDomain } = require('utils/url');

	const BOTTOM_SHEET_HEIGHT = 480;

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
			this.items = [];
			this.user = {};
			this.isDayClosed = false;
			this.aggregator = new AutoCheckInAggregator();

			this.handlePullEvent = this.#onPullEvent.bind(this);
		}

		async componentDidMount()
		{
			await this.#getTimelineData();
			BX.addCustomEvent('onPullEvent-stafftrack', this.handlePullEvent);
		}

		componentWillUnmount()
		{
			BX.removeCustomEvent('onPullEvent-stafftrack', this.handlePullEvent);
		}

		#onPullEvent(command, params)
		{
			if (command === PullCommand?.CHECK_IN_ADD.getValue())
			{
				this.#handleCheckInAdd(params);

				return;
			}

			if (command === PullCommand?.CHECK_IN_ADDRESS_RESOLVED.getValue())
			{
				this.#handleAddressResolved(params);
			}
		}

		#handleCheckInAdd(params)
		{
			const checkIn = params?.checkIn;
			if (!checkIn)
			{
				return;
			}

			const { userId, timestamp } = this.props;
			if (checkIn.userId !== userId)
			{
				return;
			}

			if (
				timestamp
				&& DateHelper.getCheckInLocalDate(checkIn) !== DateHelper.getLocalDateFromTimestamp(timestamp)
			)
			{
				return;
			}

			const actions = this.aggregator.push(checkIn);
			for (const action of actions)
			{
				this.#applyPushAction(action);
			}
			this.setState({});
		}

		#applyPushAction(action)
		{
			if (action.type === PushAction.NONE || !action.item)
			{
				return;
			}

			const mapped = this.#mapCheckIn(action.item);

			if (action.type === PushAction.REPLACE)
			{
				const index = this.items.findIndex((item) => item.id === action.replaceId);
				if (index !== -1)
				{
					this.items[index] = mapped;

					return;
				}
			}

			this.#insertSorted(mapped);
		}

		#insertSorted(mapped)
		{
			const time = new Date(mapped.dateCreate).getTime();

			let insertIndex = this.items.length;
			for (let i = this.items.length - 1; i >= 0; i--)
			{
				if (new Date(this.items[i].dateCreate).getTime() <= time)
				{
					break;
				}
				insertIndex = i;
			}

			this.items.splice(insertIndex, 0, mapped);
		}

		#handleAddressResolved(params)
		{
			if (!Type.isPlainObject(params))
			{
				return;
			}

			let updated = false;
			for (const [checkInId, address] of Object.entries(params))
			{
				if (!Type.isStringFilled(address))
				{
					continue;
				}

				const item = this.items.find((i) => i.id === Number(checkInId));
				if (item)
				{
					item.address = address;
					updated = true;
				}
			}

			if (updated)
			{
				this.setState({});
			}
		}

		async #getTimelineData()
		{
			const timelineData = await this.#getUserCheckInByDate();
			if (!timelineData)
			{
				return;
			}

			this.#prepareData(timelineData);
			this.setState({
				loading: false,
			});
		}

		#prepareData(timelineData)
		{
			const rawUser = timelineData.users?.[0] || {};

			this.user = {
				id: rawUser.id,
				name: rawUser.fullName,
				position: rawUser.workPosition,
				avatarUri: rawUser.avatarSize100 ? withCurrentDomain(rawUser.avatarSize100) : null,
				withRedux: true,
			};

			const rawCheckIns = timelineData.checkIns || [];
			this.items = this.aggregator.aggregate(rawCheckIns).map((checkIn) => this.#mapCheckIn(checkIn));

			this.isDayClosed = timelineData.isDayClosed === true;
		}

		#mapCheckIn(checkIn)
		{
			return {
				id: checkIn.id,
				userId: checkIn.userId,
				dateCreate: checkIn.dateCreate,
				checkInType: checkIn.entityType,
				address: checkIn.address || '',
				description: checkIn.description || '',
				duration: checkIn.duration ?? null,
				files: checkIn.files,
			};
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

		static open({ userId, timestamp, selectedItemId, widget, onChatClick })
		{
			const bottomSheet = new BottomSheet({
				component: (layoutWidget) => new TimelineBottomSheet({
					userId,
					timestamp,
					selectedItemId,
					layoutWidget,
					onChatClick,
				}),
			})
				.setMediumPositionHeight(BOTTOM_SHEET_HEIGHT)
				.disableOnlyMediumPosition()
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

			return Box(
				{
					testId: this.getTestId('backdrop'),
					footer: showFooter ? this.#renderFooter() : null,
					backgroundColor: Color.bgPrimary,
				},
				!loading && this.#renderNavigationBar(),
				!loading && this.#renderTimeline(showFooter),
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

			BX.postComponentEvent(
				'onCallInvite',
				[
					{
						userId,
						video: true,
						chatData: {
							dialogId: String(userId),
							chatId: String(userId),
						},
						userData: {
							[userId]:
								{
									avatar: this.user.avatarUri,
									name: this.user.name,
								},
						},
					},
				],
			);
		}

		#renderNavigationBar()
		{
			if (isEmpty(this.user))
			{
				return null;
			}

			return NavigationBar({ ...this.user, testId: this.getTestId('navbar') });
		}

		#renderTimeline(withFooterStub)
		{
			const { timestamp, selectedItemId } = this.props;
			const date = new Date(timestamp * 1000);

			if (this.items.length === 0)
			{
				return null;
			}

			return new TimelineContent({
				items: this.items,
				date,
				withFooterStub,
				selectedItemId,
				isDayClosed: this.isDayClosed,
			});
		}
	}

	module.exports = { TimelineBottomSheet };
});
