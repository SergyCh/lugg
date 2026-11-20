/**
 * @module timeman/work-days
 */
jn.define('timeman/work-days', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Corner } = require('tokens');
	const { Moment } = require('utils/date');
	const { Icon } = require('ui-system/blocks/icon');
	const { PopupMenu, PopupMenuType } = require('ui-system/popups/popup-menu');
	const { FilterBar } = require('timeman/work-days/ui/filter-bar');
	const { CalendarLegend } = require('timeman/work-days/ui/legend');
	const { WorkDayCalendar } = require('timeman/work-days/ui/calendar');
	const { WorkDaysList } = require('timeman/work-days/ui/list');
	const { WorkDaysSettings } = require('timeman/work-days/settings');
	const { createTestIdGenerator } = require('utils/test');
	const { fetchWorkDaysData } = require('timeman/work-days/api');
	const { buildDayMap, getCalendarGridRange } = require('timeman/work-days/utils');
	const { WorkDaysListSkeleton } = require('timeman/work-days/ui/skeleton/list');
	const { WorkDaysLegendSkeleton } = require('timeman/work-days/ui/skeleton/legend');
	const { isEmpty } = require('utils/object');

	const MORE_MENU_CACHE_ID = 'timeman-work-days-more-menu';

	const getCurrentMonthTime = () => new Moment().startOfMonth.date.getTime();

	class WorkDays extends LayoutComponent
	{
		/**
		 * @param {WorkDaysProps} props
		 */
		constructor(props)
		{
			super(props);

			const currentUserId = Number(props.userId || env.userId);

			this.state = {
				loaded: false,
				timestamp: getCurrentMonthTime(),
				userId: currentUserId,
				user: null,
				absences: [],
				records: [],
				reports: [],
			};

			this.getTestId = createTestIdGenerator({ prefix: 'work-days', context: this });
			this.listRef = null;
			this.loadId = 0;
		}

		componentDidMount()
		{
			this.#loadData();
			this.#setRightButtons();
		}

		#setRightButtons()
		{
			this.parentWidget?.setRightButtons?.([
				{
					id: 'more',
					type: Icon.MORE.getIconName(),
					callback: this.#showMoreMenu,
				},
			]);
		}

		#showMoreMenu = () => {
			PopupMenu
				.create({ cacheId: MORE_MENU_CACHE_ID })
				.setActions([
					{
						id: 'SETTINGS',
						title: Loc.getMessage('M_TIMEMAN_WORK_DAYS_MORE_MENU_SETTINGS'),
						icon: Icon.SETTINGS,
						onItemSelected: () => WorkDaysSettings.open({ parentWidget: this.parentWidget }),
					},
					{
						type: PopupMenuType.HELPDESK,
						data: {
							articleCode: '28469478',
						},
					},
				])
				.show()
			;
		};

		get parentWidget()
		{
			const { parentWidget } = this.props;

			return parentWidget;
		}

		render()
		{
			const { monthDayMap, calendarDayMap } = this.#buildDayMaps();

			return View(
				{
					testId: this.getTestId('container'),
					style: {
						flex: 1,
						backgroundColor: Color.bgContentSecondary.toHex(),
					},
				},
				View(
					{
						style: {
							backgroundColor: Color.bgContentPrimary.toHex(),
							borderBottomRightRadius: Corner.XL.toNumber(),
							borderBottomLeftRadius: Corner.XL.toNumber(),
						},
					},
					this.#renderFilterBar(),
					this.#renderCalendar(calendarDayMap),
					this.#renderLegend(monthDayMap),
				),
				this.#renderList(monthDayMap),
			);
		}

		#renderFilterBar()
		{
			const { userId, user, timestamp } = this.state;

			return new FilterBar({
				testId: this.getTestId('filter-bar'),
				userId,
				user,
				timestamp,
				parentWidget: this.parentWidget,
				onUserSelected: this.#handleUserSelected,
				onMonthSelected: this.#handleMonthSelected,
			});
		}

		#buildDayMaps()
		{
			const {
				timestamp,
				records,
				absences,
				reports,
				user,
			} = this.state;

			const moment = new Moment(timestamp);
			const { start: gridStart, end: gridEnd } = getCalendarGridRange(moment.startOfMonth.date);
			const registerDate = user?.dateRegister ? new Date(user.dateRegister * 1000) : null;

			const monthDayMap = buildDayMap(moment.startOfMonth.date, moment.endOfMonth.date, records, absences, reports, registerDate);
			const calendarDayMap = buildDayMap(gridStart, gridEnd, records, absences, reports, registerDate);

			return { monthDayMap, calendarDayMap };
		}

		#renderCalendar(dayMap)
		{
			const { timestamp } = this.state;

			return new WorkDayCalendar({
				testId: this.getTestId('calendar'),
				timestamp,
				dayMap,
				onMonthSwitched: this.#handleMonthSelected,
				onDateSelected: this.#handleDateSelected,
			});
		}

		#renderLegend(dayMap)
		{
			if (!this.state.loaded)
			{
				return WorkDaysLegendSkeleton();
			}

			const counts = {};

			dayMap.forEach(({ dayType }) => {
				if (dayType)
				{
					counts[dayType.id] = (counts[dayType.id] || 0) + 1;
				}
			});

			return !isEmpty(counts) && new CalendarLegend({
				testId: this.getTestId('legend'),
				counts,
			});
		}

		#renderList(dayMap)
		{
			const { timestamp, loaded, userId } = this.state;

			if (!loaded)
			{
				return WorkDaysListSkeleton();
			}

			return new WorkDaysList({
				ref: (ref) => {
					this.listRef = ref;
				},
				timestamp,
				dayMap,
				userId,
				layout: this.parentWidget,
			});
		}

		#loadData()
		{
			const { userId, timestamp } = this.state;
			const moment = new Moment(timestamp);
			const { start: gridStart, end: gridEnd } = getCalendarGridRange(moment.startOfMonth.date);
			const currentLoadId = ++this.loadId;

			const isActual = () => currentLoadId === this.loadId;

			const applyData = (data) => {
				this.setState({
					loaded: true,
					records: data.records || [],
					absences: data.absences || [],
					reports: data.reports || [],
					user: data.user || null,
				});
			};

			fetchWorkDaysData({
				userId,
				dateFrom: new Moment(gridStart.getTime()).timestamp,
				dateTo: new Moment(gridEnd.getTime()).timestamp,
				onCache: (cache) => {
					if (!isActual())
					{
						return;
					}

					applyData(cache.data || {});
				},
			})
				.then((response) => {
					if (!isActual())
					{
						return;
					}

					applyData(response.data || {});
				})
				.catch((error) => {
					console.error(error);

					if (!isActual())
					{
						return;
					}

					this.setState({ loaded: true });
				});
		}

		#reload(stateUpdate)
		{
			const userChanged = stateUpdate.userId && stateUpdate.userId !== this.state.userId;

			this.setState({
				...stateUpdate,
				loaded: false,
				absences: [],
				records: [],
				reports: [],
				...(userChanged ? { user: null } : {}),
			}, () => {
				this.#loadData();
			});
		}

		#handleUserSelected = (selectedUser) => {
			if (!selectedUser)
			{
				return;
			}

			const userId = Number(selectedUser.id);
			if (userId === this.state.userId)
			{
				return;
			}

			const timestamp = new Moment().startOfMonth.date.getTime();
			this.#reload({ userId, timestamp });
		};

		#handleDateSelected = (timestamp) => {
			if (this.listRef)
			{
				this.listRef.scrollToDate(timestamp);
			}
		};

		#handleMonthSelected = (timestamp) => {
			const monthTime = new Moment(timestamp).startOfMonth.date.getTime();

			if (monthTime === this.state.timestamp)
			{
				return;
			}

			this.#reload({ timestamp: monthTime });
		};
	}

	module.exports = { WorkDays };
});
