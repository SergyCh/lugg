/**
 * @module timeman/work-reports/review/list
 */
jn.define('timeman/work-reports/review/list', (require, exports, module) => {
	const { Loc } = require('timeman/work-reports/loc');
	const { Color, Indent, Component, Typography } = require('tokens');
	const { Moment } = require('utils/date');
	const { StatefulList } = require('layout/ui/stateful-list');
	const { TypeGenerator } = require('layout/ui/stateful-list/type-generator');
	const { StatusBlock } = require('ui-system/blocks/status-block');
	const { GptBanner } = require('ui-system/blocks/banners/gpt-banner');
	const { showErrorToast } = require('toast');
	const { makeLibraryImagePath } = require('asset-manager');
	const { DraftReportBanner } = require('timeman/work-reports/ui/draft-report-banner');
	const { FilterBar } = require('timeman/work-reports/review/list/src/filter-bar');
	const { WorkReportDetail } = require('timeman/work-reports/review/detail');
	const { WorkReportsApi } = require('timeman/work-reports/api');
	const { FullReportBox } = require('timeman/work-reports/submit/full');
	const {
		ListItemsFactory,
		REPORT_ITEM_TYPE,
	} = require('timeman/work-reports/review/list/src/item-factory');
	const { WorkReportListSkeleton } = require('timeman/work-reports/ui/skeleton');
	const { ApproveStatusEnum } = require('timeman/work-reports/enum');
	const { normalizeUserIds } = require('timeman/work-reports/utils');
	const { isEqual } = require('utils/object');
	const { createTestIdGenerator } = require('utils/test');

	const getCurrentMonthTime = () => new Moment().startOfMonth.date.getTime();

	class WorkReportsList extends LayoutComponent
	{
		#api = new WorkReportsApi();

		/**
		 * @param {WorkReportsListProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				loaded: false,
				draftReport: props.draftReport ?? null,
				timestamp: getCurrentMonthTime(),
				selectedUserIds: WorkReportsList.#normalizeInitialUserIds(props),
				hasOtherSubordinates: false,
			};

			this.getTestId = createTestIdGenerator({
				prefix: 'work-reports',
				context: this,
			});

			this.itemsMap = new Map();
			this.lastPagination = { hasMore: true, nextOffset: 0 };
			this.filterBar = this.#createFilterBar();

			ListItemsFactory.setHandlers({
				onApproveChange: this.#handleRowApproveClick,
			});

			void this.#refreshHasOtherSubordinates();
		}

		#refreshHasOtherSubordinates = async () => {
			try
			{
				const hasOtherSubordinates = await this.#api.hasOtherSubordinates();
				if (this.state.hasOtherSubordinates !== hasOtherSubordinates)
				{
					this.setState({ hasOtherSubordinates });
				}
			}
			catch (error)
			{
				console.error(error);
			}
		};

		get parentWidget()
		{
			const { parentWidget } = this.props;

			return parentWidget;
		}

		render()
		{
			const loaded = this.#hasLoaded();

			if (loaded)
			{
				this.filterBar.refresh({
					selectedUserIds: this.state.selectedUserIds,
					timestamp: this.state.timestamp,
					hasOtherSubordinates: this.#hasOtherSubordinates(),
				});
			}

			return View(
				{
					testId: this.getTestId('list-container'),
					style: {
						flex: 1,
						backgroundColor: Color.bgPrimary.toHex(),
					},
				},
				this.#renderBanner(),
				this.#renderWorkReportListSkeleton(),
				View(
					{
						style: {
							flex: loaded ? 1 : undefined,
							display: loaded ? 'flex' : 'none',
						},
					},
					this.#renderList(),
				),
			);
		}

		#createFilterBar()
		{
			const { selectedUserIds, timestamp } = this.state;

			return new FilterBar({
				parentWidget: this.parentWidget,
				selectedUserIds,
				timestamp,
				hasOtherSubordinates: this.#hasOtherSubordinates(),
				onUsersSelected: this.#handleUsersSelected,
				onMonthSelected: this.#handleMonthSelected,
			});
		}

		#renderWorkReportListSkeleton()
		{
			if (!this.#hasLoaded())
			{
				return new WorkReportListSkeleton({});
			}

			return null;
		}

		#renderBanner()
		{
			return View(
				{
					style: {
						paddingTop: Indent.XL.toNumber(),
					},
				},
				this.#renderGptBanner(),
				this.#renderDraftBanner(),
			);
		}

		#renderGptBanner()
		{
			return GptBanner({
				testId: 'work-reports-gpt-banner',
				text: Loc.getMessage(
					'M_TIMEMAN_WORK_REPORTS_BANNER_DESCRIPTION',
					{
						'#BBCODE_START#': `[COLOR=${Color.copilotAccentLess2.toHex()}][B]`,
						'#BBCODE_END#': '[/B][/COLOR]',
					},
				),
				typography: Typography.text6,
				style: {
					paddingHorizontal: Component.paddingLr.toNumber(),
					marginBottom: Indent.S.toNumber(),
				},
			});
		}

		#renderDraftBanner()
		{
			if (!this.#hasDraftReport())
			{
				return null;
			}

			return DraftReportBanner({
				testId: 'work-reports-draft-banner',
				count: 1,
				onClick: this.#handleDraftBannerClick,
			});
		}

		#handleDraftBannerClick = () => {
			const { draftReport } = this.state;
			if (!draftReport)
			{
				return;
			}

			FullReportBox.openReport({
				parentWidget: this.parentWidget,
				reportToSend: draftReport,
				onSent: this.#refreshDraftReport,
			});
		};

		#refreshDraftReport = async () => {
			let nextDraftReport = null;

			try
			{
				const report = await this.#api.getPendingDraft();
				if (report?.id > 0)
				{
					nextDraftReport = report;
				}
			}
			catch (e)
			{
				console.error(e);
			}

			if (this.state.draftReport !== nextDraftReport)
			{
				this.setState({ draftReport: nextDraftReport });

				if (nextDraftReport === null)
				{
					BX.postComponentEvent('stafftrack.check-in-v2.tabs:set-tab-label', [
						{
							tabId: 'work-reports',
							label: '',
						},
					]);
				}
			}
		};

		#renderList()
		{
			return new StatefulList({
				testId: this.getTestId('list'),
				jsonEnabled: true,
				actions: {
					loadItems: 'timemanmobile.FullReport.getSubordinateUserReports',
				},
				actionParams: this.#getActionParams(),
				actionCallbacks: {
					loadItems: this.#onItemsLoaded,
				},
				typeGenerator: {
					generator: TypeGenerator.generators.bySelectedProperties,
					groups: ['this', 'report', 'user'],
					properties: [
						'itemType',
						'dateFrom',
						'dateTo',
						'approve',
						'name',
					],
				},
				showAirStyle: true,
				onBeforeItemsRender: this.#onBeforeItemsRender,
				itemType: REPORT_ITEM_TYPE,
				itemFactory: ListItemsFactory,
				hasActions: false,
				itemsLoadLimit: 20,
				isShowFloatingButton: false,
				layout: this.parentWidget,
				ref: this.#bindRef,
				itemDetailOpenHandler: this.#handleItemClick,
				getItemCustomStyles: this.#getItemCustomStyles,
				animationTypes: {
					insertRows: 'fade',
					updateRows: 'none',
					deleteRow: 'fade',
				},
				getEmptyListComponent: this.#renderEmptyState,
				getRequestNavigation: this.#getRequestNavigation,
				isAllItemsLoaded: this.#isAllItemsLoaded,
				forceLoadMoreEnabled: true,
			});
		}

		#getRequestNavigation = ({ blockPage, itemsLoadLimit, defaultNavigation }) => {
			if (blockPage === 1)
			{
				this.lastPagination = { hasMore: true, nextOffset: 0 };

				return defaultNavigation;
			}

			const offset = this.lastPagination?.nextOffset;
			if (!Number.isFinite(offset) || offset <= 0)
			{
				return defaultNavigation;
			}

			return {
				page: Math.floor(offset / itemsLoadLimit) + 1,
				size: itemsLoadLimit,
			};
		};

		#isAllItemsLoaded = ({ response }) => response?.hasMore === false;

		#getItemCustomStyles = () => ({
			wrapper: {
				paddingBottom: 0,
			},
		});

		#renderEmptyState = () => {
			return StatusBlock({
				testId: this.getTestId('empty-state'),
				title: Loc.getMessage('M_TIMEMAN_WORK_REPORTS_EMPTY_TITLE'),
				description: Loc.getMessage('M_TIMEMAN_WORK_REPORTS_EMPTY_DESCRIPTION'),
				emptyScreen: true,
				image: Image({
					resizeMode: 'contain',
					style: {
						width: 224,
						height: 224,
					},
					uri: makeLibraryImagePath('misunderstanding.png', 'marshmallow', 'mobile', false),
				}),
			});
		};

		#bindRef = (ref) => {
			if (ref)
			{
				this.statefulList = ref;
			}
		};

		#onItemsLoaded = (responseData, renderType, config) => {
			const { items = [], hasMore, nextOffset } = responseData || {};

			const isFirstPage = (config?.navigation?.page ?? 1) === 1;
			if (isFirstPage)
			{
				this.itemsMap.clear();
			}

			items.forEach((item) => {
				const normalizedItem = WorkReportsList.#isReportRow(item) && item.report
					? { ...item, report: WorkReportsApi.normalizeReportPayload(item.report) }
					: item;

				this.itemsMap.set(normalizedItem.id, normalizedItem);
			});

			this.lastPagination = {
				hasMore: hasMore !== false,
				nextOffset: Number.isFinite(nextOffset) ? nextOffset : null,
			};

			if (!this.#hasLoaded())
			{
				this.setState({ loaded: true });
			}
		};

		#onBeforeItemsRender = (items) => {
			return items.map((item) => ({
				...item,
				showBorder: WorkReportsList.#isReportRow(item),
			}));
		};

		#reload(stateUpdate)
		{
			this.setState(stateUpdate, () => {
				this.statefulList?.reload(
					{
						actionParams: this.#getActionParams(),
					},
					{
						useCache: false,
					},
				);
			});
		}

		#handleUsersSelected = (selectedUsers) => {
			const nextUserIds = normalizeUserIds(selectedUsers?.map((user) => user?.id));

			if (isEqual(new Set(nextUserIds), new Set(this.state.selectedUserIds)))
			{
				return;
			}

			this.#reload({ selectedUserIds: nextUserIds });
		};

		/**
		 * @returns {WorkReportsListActionParams}
		 */
		#getActionParams()
		{
			const { selectedUserIds, timestamp } = this.state;
			const moment = new Moment(timestamp);

			const filter = {
				dateFrom: moment.startOfMonth.timestamp,
				dateTo: Math.floor(moment.endOfMonth.date.getTime() / 1000),
			};

			if (Array.isArray(selectedUserIds) && selectedUserIds.length > 0)
			{
				filter.userIds = selectedUserIds;
			}

			return {
				loadItems: { filter },
			};
		}

		static #normalizeInitialUserIds(props)
		{
			if (Array.isArray(props.selectedUserIds))
			{
				return normalizeUserIds(props.selectedUserIds);
			}

			const singleId = Number(props.userId);

			return singleId > 0 ? [singleId] : [];
		}

		static #isReportRow(item)
		{
			return item?.itemType === REPORT_ITEM_TYPE;
		}

		#handleMonthSelected = (timestamp) => {
			if (timestamp === this.state.timestamp)
			{
				return;
			}

			this.#reload({ timestamp });
		};

		#handleItemClick = (rowId) => {
			const item = this.itemsMap.get(rowId);
			if (!WorkReportsList.#isReportRow(item))
			{
				return;
			}

			WorkReportDetail.open({
				item: item.report ?? item,
				onApproveChange: this.#applyApproveByReportId,
				parentWidget: this.parentWidget,
			});
		};

		#handleRowApproveClick = async (rowId) => {
			const prev = this.itemsMap.get(rowId);
			const reportId = prev?.report?.id;
			if (!reportId)
			{
				return;
			}

			const wasApproved = ApproveStatusEnum.isApproved(prev.report.approve);
			const nextApproved = !wasApproved;

			this.#applyApprove(rowId, nextApproved);

			try
			{
				await this.#api.approveToggle(reportId, nextApproved);
			}
			catch (error)
			{
				this.#applyApprove(rowId, wasApproved);
				showErrorToast();
				console.error(error);
			}
		};

		#applyApproveByReportId = (reportId, isApproved) => {
			this.itemsMap.forEach((item, rowId) => {
				if (WorkReportsList.#isReportRow(item) && item.report?.id === reportId)
				{
					this.#applyApprove(rowId, isApproved);
				}
			});
		};

		#applyApprove = (rowId, isApproved) => {
			const prev = this.itemsMap.get(rowId);
			if (!prev?.report)
			{
				return;
			}

			const next = {
				...prev,
				report: {
					...prev.report,
					approve: ApproveStatusEnum.toValue(isApproved),
				},
			};

			this.itemsMap.set(rowId, next);
			this.statefulList?.updateItemsData?.([next]);
		};

		#hasLoaded()
		{
			return Boolean(this.state.loaded);
		}

		#hasDraftReport()
		{
			return Boolean(this.state.draftReport);
		}

		#hasOtherSubordinates()
		{
			return Boolean(this.state.hasOtherSubordinates);
		}
	}

	module.exports = { WorkReportsList };
});
