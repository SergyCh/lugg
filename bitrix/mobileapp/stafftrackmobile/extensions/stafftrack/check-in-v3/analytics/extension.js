/**
 * @module stafftrack/check-in-v3/analytics
 */
jn.define('stafftrack/check-in-v3/analytics', (require, exports, module) => {
	const { AnalyticsEvent } = require('analytics');
	const { BaseEnum } = require('utils/enums/base');

	const { CheckinSentTypeEnum } = require('stafftrack/check-in-v3/analytics/src/enum/checkin-sent-type');
	const { CheckinSentElementEnum } = require('stafftrack/check-in-v3/analytics/src/enum/checkin-sent-element');
	const { MessageBoolEnum } = require('stafftrack/check-in-v3/analytics/src/enum/message-bool');
	const { FileBoolEnum } = require('stafftrack/check-in-v3/analytics/src/enum/file-bool');
	const { OpenTabElementEnum } = require('stafftrack/check-in-v3/analytics/src/enum/open-tab-element');
	const { ViewTypeEnum } = require('stafftrack/check-in-v3/analytics/src/enum/view-type');
	const { FileAddTypeEnum } = require('stafftrack/check-in-v3/analytics/src/enum/file-add-type');
	const { SettingsTypeEnum } = require('stafftrack/check-in-v3/analytics/src/enum/settings-type');

	const { ChatBoolEnum } = require('stafftrack/check-in-v3/analytics/src/enum/chat-bool');
	const { DrawerOpenSectionEnum } = require('stafftrack/check-in-v3/analytics/src/enum/drawer-open-section');
	const { DrawerOpenElementEnum } = require('stafftrack/check-in-v3/analytics/src/enum/drawer-open-element');
	const { AccessAlertTypeEnum } = require('stafftrack/check-in-v3/analytics/src/enum/access-alert-type');
	const { AccessPermissionEnum } = require('stafftrack/check-in-v3/analytics/src/enum/access-permission');
	const { AccessFailReasonEnum } = require('stafftrack/check-in-v3/analytics/src/enum/access-fail-reason');

	const TOOL = 'checkin';
	const CATEGORY = 'shift';
	const SETTINGS_CATEGORY = 'settings';
	const WORK_REPORT_CATEGORY = 'work_report';

	// The three statuses of the shared builder. They are not a vocabulary of the domain: the
	// values are the platform's own and the facade is the only place that names them.
	const Status = Object.freeze({
		ATTEMPT: 'attempt',
		SUCCESS: 'success',
		ERROR: 'error',
	});

	class CheckInV3Analytics
	{
		/**
		 * @param {DrawerOpenSectionEnum} section
		 * @param {DrawerOpenElementEnum} element
		 */
		static sendDrawerOpen(section, element)
		{
			this.sendAnalytics('drawer_open', { section, element });
		}

		/**
		 * @param {DrawerOpenSectionEnum} section
		 * @param {DrawerOpenElementEnum} element
		 * @param {ViewTypeEnum} [viewType]
		 */
		static sendTimelineOpen(section, element, viewType)
		{
			this.sendAnalytics('drawer_open', { section, element, p1: viewType });
		}

		/**
		 * The source of the check-in reaches the event for every caller: one that names none is reported
		 * as the catch-all of the vocabulary.
		 *
		 * @param {CheckinSentTypeEnum} type
		 * @param {{
		 *     hasMessage?: boolean,
		 *     hasChat?: boolean,
		 *     hasFile?: boolean,
		 *     element?: CheckinSentElementEnum,
		 * }} [params]
		 */
		static sendCheckInSent(type, params = {})
		{
			const { hasMessage = false, hasChat = false, hasFile = false, element = CheckinSentElementEnum.OTHER } = params;

			this.sendAnalytics('checkin_sent', {
				type,
				section: DrawerOpenSectionEnum.CHECKIN,
				element,
				p1: hasMessage ? MessageBoolEnum.MESSAGE_Y : MessageBoolEnum.MESSAGE_N,
				p2: hasChat ? ChatBoolEnum.CHAT_Y : ChatBoolEnum.CHAT_N,
				p3: hasFile ? FileBoolEnum.FILE_Y : FileBoolEnum.FILE_N,
			});
		}

		static sendChatAdd()
		{
			this.sendAnalytics('chat_add', { section: DrawerOpenSectionEnum.CHECKIN });
		}

		/**
		 * @param {FileAddTypeEnum} [type]
		 */
		static sendFileAdd(type)
		{
			this.sendAnalytics('file_add', { type, section: DrawerOpenSectionEnum.CHECKIN });
		}

		static sendMessageAdd()
		{
			this.sendAnalytics('message_add', { section: DrawerOpenSectionEnum.CHECKIN });
		}

		/**
		 * @param {OpenTabElementEnum} element
		 */
		static sendOpenTab(element)
		{
			this.sendAnalytics('open_tab', { section: DrawerOpenSectionEnum.CHECKIN, element });
		}

		static sendOpenChat()
		{
			this.sendAnalytics('open_chat', {
				section: DrawerOpenSectionEnum.CHECKIN,
				element: DrawerOpenElementEnum.TIMELINE,
			});
		}

		static sendStartVideoCall()
		{
			this.sendAnalytics('start_video_call', {
				section: DrawerOpenSectionEnum.CHECKIN,
				element: DrawerOpenElementEnum.TIMELINE,
			});
		}

		/**
		 * @param {boolean} enabled
		 */
		static sendSyncWithWorkday(enabled)
		{
			const type = enabled ? SettingsTypeEnum.TURN_ON : SettingsTypeEnum.TURN_OFF;
			this.sendSettingsAnalytics('sync_with_workday', { type });
		}

		/**
		 * @param {boolean} enabled
		 */
		static sendAutoCheckInToggle(enabled)
		{
			const type = enabled ? SettingsTypeEnum.TURN_ON : SettingsTypeEnum.TURN_OFF;
			this.sendSettingsAnalytics('auto_checkin', { type });
		}

		/**
		 * @param {boolean} enabled
		 */
		static sendRequiredCheckInToggle(enabled)
		{
			const type = enabled ? SettingsTypeEnum.TURN_ON : SettingsTypeEnum.TURN_OFF;
			this.sendSettingsAnalytics('required_checkin', { type });
		}

		/**
		 * Show of the row of the geo access. Reported by the screen that opened the settings and
		 * once per opening: a re-render is not a second show.
		 *
		 * @param {boolean} hasAccess
		 */
		static sendAccessAlertShow(hasAccess)
		{
			this.sendSettingsAnalytics('access_alert_show', {
				type: hasAccess ? AccessAlertTypeEnum.GRANTED : AccessAlertTypeEnum.NEED_ACCESS,
				section: DrawerOpenSectionEnum.SETTINGS,
				element: DrawerOpenElementEnum.ACCESS_ALERT,
			});
		}

		/**
		 * @param {boolean} hadPermission - the permission of the phone as it stood BEFORE the request
		 */
		static sendAccessGrantAttempt(hadPermission)
		{
			this.#sendAccessGrant(Status.ATTEMPT, hadPermission);
		}

		/**
		 * @param {boolean} hadPermission - the permission of the phone as it stood BEFORE the request
		 */
		static sendAccessGrantSuccess(hadPermission)
		{
			this.#sendAccessGrant(Status.SUCCESS, hadPermission);
		}

		/**
		 * @param {boolean} hadPermission - the permission of the phone as it stood BEFORE the request
		 * @param {AccessFailReasonEnum} [reason]
		 */
		static sendAccessGrantError(hadPermission, reason)
		{
			this.#sendAccessGrant(Status.ERROR, hadPermission, reason);
		}

		/**
		 * @private
		 * @param {string} status
		 * @param {boolean} hadPermission
		 * @param {AccessFailReasonEnum} [reason]
		 */
		static #sendAccessGrant(status, hadPermission, reason)
		{
			this.sendSettingsAnalytics('access_grant', {
				section: DrawerOpenSectionEnum.SETTINGS,
				element: DrawerOpenElementEnum.ACCESS_ALERT,
				status,
				p1: hadPermission ? AccessPermissionEnum.PERM_Y : AccessPermissionEnum.PERM_N,
				p2: reason,
			});
		}

		/**
		 * Show of the hint by the button of three dots. Reported under the category of the shift
		 * and not of the settings, unlike the four events above: the hint is shown on the tab of
		 * the check-in, and the category names the surface the employee is looking at.
		 */
		static sendAccessHintShow()
		{
			this.sendAnalytics('access_hint_show', {
				type: AccessAlertTypeEnum.AFTER_DECLINE,
				section: DrawerOpenSectionEnum.CHECKIN,
				element: DrawerOpenElementEnum.MORE_MENU,
			});
		}

		static sendOpenWebVersion()
		{
			this.sendWorkReportAnalytics('open_web_version', {
				section: DrawerOpenSectionEnum.CHECKIN,
				element: OpenTabElementEnum.REPORTS_TAB,
			});
		}

		/**
		 * @private
		 * @param event {string}
		 * @param params {{
		 *     type: BaseEnum,
		 *     section: BaseEnum,
		 *     element: BaseEnum,
		 *     status: string,
		 *     p1: BaseEnum,
		 *     p2: BaseEnum,
		 *     p3: BaseEnum,
		 * }}
		 */
		static sendAnalytics(event, params)
		{
			this.#send(TOOL, CATEGORY, event, params);
		}

		/**
		 * @private
		 * @param event {string}
		 * @param params {{
		 *     type: BaseEnum,
		 *     section: BaseEnum,
		 *     element: BaseEnum,
		 *     status: string,
		 *     p1: BaseEnum,
		 *     p2: BaseEnum,
		 *     p3: BaseEnum,
		 * }}
		 */
		static sendSettingsAnalytics(event, params)
		{
			this.#send(TOOL, SETTINGS_CATEGORY, event, params);
		}

		/**
		 * @private
		 * @param event {string}
		 * @param params {{
		 *     type: BaseEnum,
		 *     section: BaseEnum,
		 *     element: BaseEnum,
		 *     status: string,
		 *     p1: BaseEnum,
		 *     p2: BaseEnum,
		 *     p3: BaseEnum,
		 * }}
		 */
		static sendWorkReportAnalytics(event, params)
		{
			this.#send(TOOL, WORK_REPORT_CATEGORY, event, params);
		}

		/**
		 * @private
		 */
		static #send(tool, category, event, params)
		{
			const { type, section, element, status, p1, p2, p3 } = params;

			const analytics = new AnalyticsEvent()
				.setTool(tool)
				.setCategory(category)
				.setEvent(event)
			;

			if (type instanceof BaseEnum)
			{
				analytics.setType(type.getValue());
			}

			if (section instanceof BaseEnum)
			{
				analytics.setSection(section.getValue());
			}

			if (element instanceof BaseEnum)
			{
				analytics.setElement(element.getValue());
			}

			// the only field the facade names itself: the statuses belong to the shared builder and
			// come from its own set, not from a vocabulary of the domain
			if (status)
			{
				analytics.setStatus(status);
			}

			if (p1 instanceof BaseEnum)
			{
				analytics.setP1(p1.getValue());
			}

			if (p2 instanceof BaseEnum)
			{
				analytics.setP2(p2.getValue());
			}

			if (p3 instanceof BaseEnum)
			{
				analytics.setP3(p3.getValue());
			}

			analytics.send();
		}
	}

	module.exports = {
		CheckInV3Analytics,
		CheckinSentTypeEnum,
		CheckinSentElementEnum,
		MessageBoolEnum,
		FileBoolEnum,
		OpenTabElementEnum,
		ViewTypeEnum,
		FileAddTypeEnum,
		SettingsTypeEnum,
		ChatBoolEnum,
		DrawerOpenSectionEnum,
		DrawerOpenElementEnum,
		AccessAlertTypeEnum,
		AccessPermissionEnum,
		AccessFailReasonEnum,
	};
});
