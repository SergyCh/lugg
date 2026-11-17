/**
 * @module timeman/workday-pill
 */
jn.define('timeman/workday-pill', (require, exports, module) => {
	const { createTestIdGenerator } = require('utils/test');
	const { WorkDayPillShimmer } = require('timeman/workday-pill/src/ui/pill-shimmer');
	const { PopupMenu } = require('ui-system/popups/popup-menu');
	const { Icon } = require('ui-system/blocks/icon');
	const { inAppUrl } = require('in-app-url');
	const { Loc } = require('loc');
	const { connect } = require('statemanager/redux/connect');
	const { checkFeatureFlag, FeatureFlagType } = require('feature-flag');
	const { WorkdayState } = require('timeman/const');
	const {
		selectWorkdayState,
		selectRecord,
		selectRecordId,
		selectBreakLength,
		selectDuration,
		selectShift,
		fetchCurrentRecord,
		startWorkday,
		pauseWorkday,
		continueWorkday,
		stopWorkday,
		subscribeToWorkDayState,
	} = require('timeman/statemanager/redux/slices/worktime');
	const { DailyReportBox } = require('timeman/work-reports/submit/daily');
	const { PillView } = require('timeman/workday-pill/src/ui/pill-view');

	function computeDuration(workdayState, { startTime, breakLength, duration, workTimeEnd })
	{
		if (workdayState === WorkdayState.NOT_STARTED)
		{
			return 0;
		}

		if (workdayState === WorkdayState.EXPIRED)
		{
			return workTimeEnd ?? 0;
		}

		if (startTime === null)
		{
			return duration ?? 0;
		}

		const nowSec = Math.floor(Date.now() / 1000);

		if (workdayState === WorkdayState.OPENED)
		{
			return Math.max(0, nowSec - startTime - (breakLength ?? 0));
		}

		if (workdayState === WorkdayState.PAUSED)
		{
			return Math.max(0, nowSec - startTime - (duration ?? 0));
		}

		return duration ?? 0;
	}

	const MENU_ACTIONS_BY_STATE = {
		[WorkdayState.NOT_STARTED]: ({ onDispatch }) => [
			{
				id: 'start',
				title: Loc.getMessage('M_TIMEMAN_WORK_DAY_ACTION_START'),
				icon: Icon.PLAY,
				onItemSelected: () => onDispatch(startWorkday),
			},
		],
		[WorkdayState.OPENED]: ({ onDispatch, onStop }) => [
			{
				id: 'pause',
				title: Loc.getMessage('M_TIMEMAN_WORK_DAY_ACTION_PAUSE'),
				icon: Icon.PAUSE,
				onItemSelected: () => onDispatch(pauseWorkday),
			},
			{
				id: 'stop',
				title: Loc.getMessage('M_TIMEMAN_WORK_DAY_ACTION_STOP'),
				icon: Icon.POWER,
				onItemSelected: onStop,
			},
		],
		[WorkdayState.PAUSED]: ({ onDispatch, onStop }) => [
			{
				id: 'continue',
				title: Loc.getMessage('M_TIMEMAN_WORK_DAY_ACTION_CONTINUE'),
				icon: Icon.PLAY,
				onItemSelected: () => onDispatch(continueWorkday),
			},
			{
				id: 'stop',
				title: Loc.getMessage('M_TIMEMAN_WORK_DAY_ACTION_STOP'),
				icon: Icon.POWER,
				onItemSelected: onStop,
			},
		],
		[WorkdayState.CLOSED]: ({ onDispatch }) => [
			{
				id: 'reopen',
				title: Loc.getMessage('M_TIMEMAN_WORK_DAY_ACTION_REOPEN'),
				icon: Icon.REFRESH,
				onItemSelected: () => onDispatch(continueWorkday),
			},
		],
	};

	class WorkDayPill extends LayoutComponent
	{
		#liveTimer = null;
		#enabledDailyReportBox = false;

		constructor(props)
		{
			super(props);

			this.state = {
				now: Date.now(),
				isActionLoading: false,
			};

			this.getTestId = createTestIdGenerator({
				prefix: 'work-day-pill',
				context: this,
			});
		}

		componentDidMount()
		{
			BX.addCustomEvent('onPullEvent-timeman', this.#handlePullEvent);

			checkFeatureFlag(FeatureFlagType.WORK_REPORTS)
				.then((enabled) => {
					this.#enabledDailyReportBox = DailyReportBox && enabled;
				})
				.catch(console.error);
		}

		componentWillUnmount()
		{
			if (this.#liveTimer)
			{
				clearInterval(this.#liveTimer);
				this.#liveTimer = null;
			}

			BX.removeCustomEvent('onPullEvent-timeman', this.#handlePullEvent);
		}

		#handlePullEvent = () => {
			this.props.dispatch(fetchCurrentRecord());
		};

		#pillRef = null;

		#setActionLoading(loading)
		{
			this.setState({ isActionLoading: loading });
		}

		#updateLiveTimer(workdayState)
		{
			const needsTimer = workdayState === WorkdayState.OPENED || workdayState === WorkdayState.PAUSED;

			if (needsTimer && !this.#liveTimer)
			{
				this.#liveTimer = setInterval(() => this.setState({ now: Date.now() }), 1000);
			}
			else if (!needsTimer && this.#liveTimer)
			{
				clearInterval(this.#liveTimer);
				this.#liveTimer = null;
			}
		}

		#handlePress = () => {
			const { workdayState } = this.props;

			if (workdayState === WorkdayState.EXPIRED)
			{
				inAppUrl.open('/timeman/work.time');

				return;
			}

			const factory = MENU_ACTIONS_BY_STATE[workdayState];
			if (factory)
			{
				const actions = factory({
					onDispatch: (thunk) => this.#dispatchAction(thunk),
					onStop: () => this.#stopWorkday(),
				});
				new PopupMenu(actions).show({ target: this.#pillRef });
			}
		};

		#dispatchAction(thunk)
		{
			this.#setActionLoading(true);
			this.props.dispatch(thunk())
				.then(() => this.props.dispatch(fetchCurrentRecord()))
				.then(() => this.#setActionLoading(false))
				.catch(() => this.#setActionLoading(false));
		}

		async #stopWorkday()
		{
			if (!this.#enabledDailyReportBox)
			{
				this.#dispatchAction(stopWorkday);

				return;
			}

			this.#setActionLoading(true);
			const closedRecordId = this.props.recordId;
			try
			{
				await DailyReportBox.open({
					prepareRequest: async () => {
						await this.props.dispatch(stopWorkday());
						const { payload } = await this.props.dispatch(fetchCurrentRecord());
						const record = payload?.record;

						if (closedRecordId)
						{
							return { recordId: closedRecordId };
						}

						return {
							dateFilter: {
								from: record?.startTime ? new Date(record.startTime * 1000) : undefined,
								to: record?.endTime ? new Date(record.endTime * 1000) : new Date(),
							},
						};
					},
				});
			}
			catch (error)
			{
				console.error('DailyReportBox failed', error);
			}
			this.#setActionLoading(false);
		}

		render()
		{
			const { workdayState, startTime, breakLength, duration: storeDuration, workTimeEnd } = this.props;
			const duration = computeDuration(workdayState, { startTime, breakLength, duration: storeDuration, workTimeEnd });

			this.#updateLiveTimer(workdayState);

			return PillView({
				testId: this.getTestId('view'),
				widgetState: workdayState,
				duration,
				loading: this.state.isActionLoading,
				onPress: this.#handlePress,
				forwardRef: (ref) => {
					this.#pillRef = ref;
				},
			});
		}
	}

	const mapStateToProps = (state) => {
		return {
			workdayState: selectWorkdayState(state),
			recordId: selectRecordId(state),
			startTime: selectRecord(state)?.startTime ?? null,
			breakLength: selectBreakLength(state) ?? 0,
			duration: selectDuration(state) ?? 0,
			workTimeEnd: selectShift(state)?.workTimeEnd ?? 0,
		};
	};

	module.exports = {
		WorkDayPill: connect(mapStateToProps)(WorkDayPill),
		WorkDayPillShimmer,
		WorkdayState,
		subscribeToWorkDayState,
	};
});
