/**
 * @module timeman/work-reports/review/detail
 */
jn.define('timeman/work-reports/review/detail', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { showErrorToast } = require('toast');
	const { Color, Component, Corner, Indent } = require('tokens');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Box, BoxFooter } = require('ui-system/layout/box');
	const { Text4, Text5, BBCodeText, H5 } = require('ui-system/typography');
	const { Moment } = require('utils/date');
	const { dayMonth, shortTime } = require('utils/date/formats');
	const { createTestIdGenerator } = require('utils/test');
	const { openDiscussChat } = require('timeman/work-reports/actions');
	const { WorkReportsApi } = require('timeman/work-reports/api');
	const { formatPeriod, derivePeriod, openReportLink } = require('timeman/work-reports/utils');
	const { AutoReportTitleEnum } = require('timeman/work-reports/enum');
	const { Loc } = require('timeman/work-reports/loc');
	const { ApproveButton } = require('timeman/work-reports/ui/approve-button');
	const { AvatarPair } = require('timeman/work-reports/ui/avatar-pair');
	const { GptReportCard } = require('timeman/work-reports/ui/gpt-report-card');
	const { ApproveStatusEnum } = require('timeman/work-reports/enum');

	const api = new WorkReportsApi();

	class WorkReportDetail extends PureComponent
	{
		/** @param {WorkReportDetailOpenOptions} options */
		static open({ item, onApproveChange, parentWidget = PageManager })
		{
			const periodLabel = formatPeriod(item.dateFrom, item.dateTo);
			const title = Loc.getMessage('M_TIMEMAN_WORK_REPORTS_DETAIL_TITLE', { '#PERIOD#': periodLabel });

			parentWidget
				.openWidget('layout', {
					titleParams: { text: title },
					backgroundColor: Color.bgContentSecondary.toHex(),
				})
				.then((layout) => {
					layout.showComponent(new WorkReportDetail({ item, onApproveChange }));
				})
				.catch(console.error);
		}

		static #formatSubmittedAt(reportDate)
		{
			if (!reportDate)
			{
				return '';
			}

			const moment = Moment.createFromTimestamp(reportDate);

			return Loc.getMessage('M_TIMEMAN_WORK_REPORTS_DETAIL_SUBMITTED', {
				'#DATE#': moment.format(dayMonth()),
				'#TIME#': moment.format(shortTime()),
			});
		}

		/** @param {WorkReportDetailProps} props */
		constructor(props)
		{
			super(props);

			this.state = {
				isApproved: ApproveStatusEnum.isApproved(props.item?.approve),
			};

			this.getTestId = createTestIdGenerator({ prefix: 'work-report-detail', context: this });
		}

		get reportItem()
		{
			return this.props.item;
		}

		render()
		{
			return Box(
				{
					testId: this.getTestId('box'),
					withScroll: true,
					footer: this.#renderFooter(),
				},
				this.#renderHeader(),
				View(
					{
						style: {
							paddingHorizontal: Component.paddingLr.toNumber(),
							paddingBottom: Indent.XL3.toNumber(),
						},
					},
					this.#renderGptReport(),
					this.#renderReport(),
				),
			);
		}

		#renderHeader()
		{
			const { dateFrom, dateTo, reportDate } = this.reportItem;

			return View(
				{
					testId: this.getTestId('header'),
					style: {
						backgroundColor: Color.bgContentPrimary.toHex(),
						borderRadius: Corner.L.toNumber(),
						padding: Component.paddingLr.toNumber(),
						marginBottom: Indent.XL3.toNumber(),
					},
				},
				Text4({
					testId: this.getTestId('period'),
					text: formatPeriod(dateFrom, dateTo),
					accent: true,
					color: Color.base1,
				}),
				Text5({
					testId: this.getTestId('submitted'),
					text: WorkReportDetail.#formatSubmittedAt(reportDate),
					color: Color.base4,
					style: {
						marginTop: Indent.XS.toNumber(),
					},
				}),
				View(
					{
						style: {
							flexDirection: 'row',
							alignItems: 'center',
							justifyContent: 'space-between',
							marginTop: Indent.XL2.toNumber(),
						},
					},
					this.#renderAvatars(),
					this.#renderApproveButton(),
				),
			);
		}

		#renderAvatars()
		{
			return AvatarPair({
				fromUser: this.reportItem.fromUser,
				toUser: this.#getToUser(),
				getTestId: this.getTestId,
			});
		}

		#renderApproveButton()
		{
			const { isApproved } = this.state;

			return ApproveButton({
				isApproved,
				testId: this.getTestId('approve-button'),
				userId: this.reportItem.userId,
				onClick: this.#handleApproveClick,
			});
		}

		#handleApproveClick = async () => {
			const reportId = this.reportItem?.id;
			if (!reportId)
			{
				return;
			}

			const wasApproved = this.state.isApproved;
			const nextApproved = !wasApproved;

			this.setState({ isApproved: nextApproved });

			try
			{
				await api.approveToggle(reportId, nextApproved);

				this.props.onApproveChange?.(reportId, nextApproved);
			}
			catch (error)
			{
				this.setState({ isApproved: wasApproved });
				showErrorToast();
				console.error(error);
			}
		};

		#renderGptReport()
		{
			const { dateFrom, dateTo, reportType, gptReport, hasGpt, hasAutoReport } = this.reportItem;
			const period = derivePeriod({ dateFrom, dateTo, reportType })?.type;

			return new GptReportCard({
				testId: this.getTestId('report-gpt'),
				report: gptReport,
				period,
				title: AutoReportTitleEnum.fromReportType(period).getText({ isRobot: !hasGpt }),
				hasAutoReport,
				hasGpt,
			});
		}

		#renderReport()
		{
			const { report } = this.reportItem;

			if (!report)
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId('report'),
					style: {
						marginTop: Indent.XL4.toNumber(),
					},
				},
				H5({
					testId: this.getTestId('report-title'),
					text: Loc.getMessage('M_TIMEMAN_WORK_REPORTS_DETAIL_REPORT_TITLE'),
					color: Color.base0,
					style: {
						marginBottom: Indent.XL3.toNumber(),
					},
				}),
				BBCodeText({
					testId: this.getTestId('report-text'),
					text: report,
					size: 4,
					onLinkClick: openReportLink,
				}),
			);
		}

		#renderFooter()
		{
			if (!this.#shouldRenderDiscussButton())
			{
				return null;
			}

			return BoxFooter(
				{
					testId: this.getTestId('footer'),
					style: {
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
				},
				Button({
					testId: this.getTestId('discuss-button'),
					text: Loc.getMessage('M_TIMEMAN_WORK_REPORTS_DETAIL_DISCUSS'),
					design: ButtonDesign.FILLED,
					size: ButtonSize.XL,
					stretched: true,
					withStateDecorator: true,
					ref: (ref) => {
						this.discussButtonRef = ref;
					},
					onClick: this.#handleDiscussClick,
				}),
			);
		}

		#handleDiscussClick = async () => {
			this.discussButtonRef?.setLoading(true);

			const { report, fromUser, id, dateFrom, dateTo } = this.reportItem;
			const toUser = this.#getToUser();
			const title = Loc.getMessage(
				'M_TIMEMAN_WORK_REPORTS_DETAIL_TITLE',
				{ '#PERIOD#': formatPeriod(dateFrom, dateTo) },
			);

			try
			{
				await openDiscussChat({
					title,
					message: report,
					userIds: [fromUser.id, toUser.id],
					entityId: id,
				});
			}
			catch (error)
			{
				showErrorToast();
				console.error(error);
			}
			finally
			{
				this.discussButtonRef?.setLoading(false);
			}
		};

		#shouldRenderDiscussButton()
		{
			const { fromUser } = this.reportItem;
			const toUser = this.#getToUser();

			return Boolean(fromUser && toUser && fromUser.id !== toUser.id);
		}

		#getToUser()
		{
			const { toUsers } = this.reportItem;

			return Array.isArray(toUsers) && toUsers.length > 0 ? toUsers[0] : null;
		}
	}

	module.exports = { WorkReportDetail };
});
