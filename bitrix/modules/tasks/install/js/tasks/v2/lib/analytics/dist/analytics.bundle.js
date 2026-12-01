/* eslint-disable */
this.BX = this.BX || {};
this.BX.Tasks = this.BX.Tasks || {};
this.BX.Tasks.V2 = this.BX.Tasks.V2 || {};
(function (exports, main_core, ui_analytics, ui_uploader_core, tasks_v2_const) {
	'use strict';

	const Tier = Object.freeze({
		Mini: 'mini',
		Full: 'full_form'
	});

	// Mini-tier keys also ship in the full_form snapshot (mini is a subset of full_form).
	const miniTiers = [Tier.Mini, Tier.Full];
	const fullTiers = [Tier.Full];
	// Single source of truth: key -> source field(s) -> _-safe primitive.
	// Order of entries defines the order of keys in the p5 JSON snapshot.
	const REGISTRY = [{
		key: 'viewersCount',
		tiers: miniTiers,
		transform: task => task.auditorsIds.length
	}, {
		key: 'coexecutorsCount',
		tiers: miniTiers,
		transform: task => task.accomplicesIds.length
	}, {
		key: 'attachFile',
		tiers: miniTiers,
		transform: task => task.fileIds.length > 0 || task.containsCommentFiles ? 1 : 0
	}, {
		key: 'deadlineState',
		tiers: miniTiers,
		transform: task => task.deadlineTs > 0 ? 1 : 0
	}, {
		key: 'flowState',
		tiers: miniTiers,
		transform: task => task.flowId > 0 ? 1 : 0
	}, {
		key: 'CRMElementState',
		tiers: miniTiers,
		transform: task => main_core.Type.isArrayFilled(task.crmItemIds) ? 1 : 0
	}, {
		key: 'scrumState',
		tiers: miniTiers,
		transform: task => task.epicId > 0 || task.stageId > 0 || main_core.Type.isStringFilled(task.storyPoints) ? 1 : 0
	}, {
		key: 'timeTrackingState',
		tiers: miniTiers,
		transform: task => task.allowsTimeTracking ? 1 : 0
	}, {
		key: 'timeLinePlanningState',
		tiers: miniTiers,
		transform: task => task.startPlanTs > 0 || task.endPlanTs > 0 ? 1 : 0
	}, {
		key: 'TagsCount',
		tiers: miniTiers,
		transform: task => task.tags.length
	}, {
		key: 'CheckListCount',
		tiers: miniTiers,
		transform: task => task.containsChecklist ? task.checklist.length : 0
	}, {
		key: 'DescriptionState',
		tiers: miniTiers,
		transform: task => main_core.Type.isStringFilled(task.description) ? 1 : 0
	}, {
		key: 'hightPriorityState',
		tiers: miniTiers,
		transform: task => task.isImportant ? 1 : 0
	}, {
		key: 'ProjectId',
		tiers: miniTiers,
		transform: task => task.groupId > 0 ? task.groupId : 0
	}, {
		key: 'regularTaskState',
		tiers: miniTiers,
		transform: task => task.replicate ? 1 : 0
	}, {
		key: 'reminderState',
		tiers: fullTiers,
		transform: task => task.numberOfReminders > 0 ? 1 : 0
	}, {
		key: 'linkedTaskCount',
		tiers: fullTiers,
		transform: task => task.relatedTaskIds.length
	}, {
		key: 'GanttState',
		tiers: fullTiers,
		transform: task => task.containsGanttLinks || task.ganttTaskIds.length > 0 ? 1 : 0
	}];

	// Snapshot keys no longer introduce any '_', but the guard still mirrors the analytics
	// transport limit: it drops the whole event when a p1..p5 value carries more than one underscore.
	const MAX_ALLOWED_UNDERSCORES = 1;
	function buildTaskSnapshot(task, cardType) {
		const tier = cardType === tasks_v2_const.CardType.Full ? Tier.Full : Tier.Mini;
		const snapshot = {};
		try {
			for (const rule of REGISTRY) {
				if (!rule.tiers.includes(tier)) {
					continue;
				}
				const value = rule.transform(task);
				if (value === null) {
					continue;
				}
				snapshot[rule.key] = value;
			}
		} catch (error) {
			// eslint-disable-next-line no-console
			console.error('Tasks.V2.Analytics: p5 snapshot build failed', error);
			return null;
		}
		const json = JSON.stringify(snapshot);
		if (countUnderscores(json) > MAX_ALLOWED_UNDERSCORES) {
			// eslint-disable-next-line no-console
			console.error('Tasks.V2.Analytics: p5 snapshot broke the single-underscore invariant', json);
			return null;
		}
		return json;
	}
	function countUnderscores(value) {
		return value.split('_').length - 1;
	}

	const EXTENSION_NAME = 'tasks.v2.lib.analytics';
	const settings = main_core.Extension.getSettings(EXTENSION_NAME);
	const SNAPSHOT_FORMAT = 'snapshot';

	// The format is re-read per event instead of being captured at import: the settings collection
	// is frozen, so this is the only seam where the switch can be observed from the outside.
	function getP5Format() {
		return main_core.Extension.getSettings(EXTENSION_NAME).p5Format;
	}
	const SNAPSHOT_EVENTS = new Set([tasks_v2_const.Analytics.Event.TaskCreate, tasks_v2_const.Analytics.Event.TaskCreateWithChecklist, tasks_v2_const.Analytics.Event.SubTaskAdd, tasks_v2_const.Analytics.Event.PatternTaskCreate, tasks_v2_const.Analytics.Event.TaskComplete, tasks_v2_const.Analytics.Event.TaskDelete]);
	class AnalyticsSender {
		sendClickCreate(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.ClickCreate,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.IsDemo(settings.isDemo),
				p2: settings.userType,
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				...(options.collabId ? {
					p4: tasks_v2_const.Analytics.Params.CollabId(options.collabId)
				} : {}),
				p5: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
			});
		}
		sendTaskView(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.TaskView,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId),
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				p5: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
			});
		}
		sendTaskComplete(params, options) {
			const p5 = this.#resolveLifecycleP5(tasks_v2_const.Analytics.Event.TaskComplete, options.task);
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.TaskComplete,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId),
				...(p5 ? {
					p5
				} : {})
			});
		}
		sendOpenFullCard(params) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.FillTaskFormView,
				type: tasks_v2_const.Analytics.Type.TaskMini,
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.FullTaskForm,
				c_element: tasks_v2_const.Analytics.Element.FullFormButton,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.IsDemo(settings.isDemo)
			});
		}
		sendAddTask(params, options) {
			const event = options.event ?? tasks_v2_const.Analytics.Event.TaskCreate;
			this.#sendData({
				event,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: options.isSuccess ? tasks_v2_const.Analytics.Status.Success : tasks_v2_const.Analytics.Status.Error,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId),
				p2: settings.userType,
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				...(options.collabId ? {
					p4: tasks_v2_const.Analytics.Params.CollabId(options.collabId)
				} : {}),
				p5: this.#resolveSnapshotP5({
					event,
					task: options.task,
					cardType: options.cardType,
					legacyValue: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
				})
			});
		}
		sendAddTaskWithCheckList(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.TaskCreateWithChecklist,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId),
				p2: settings.userType,
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				...(options.collabId ? {
					p4: tasks_v2_const.Analytics.Params.CollabId(options.collabId)
				} : {}),
				p5: this.#resolveSnapshotP5({
					event: tasks_v2_const.Analytics.Event.TaskCreateWithChecklist,
					task: options.task,
					cardType: options.cardType,
					legacyValue: tasks_v2_const.Analytics.Params.ChecklistCount(options.checklistCount, options.checklistItemsCount)
				})
			});
		}
		sendDeleteTask(params, options) {
			const p5 = this.#resolveLifecycleP5(tasks_v2_const.Analytics.Event.TaskDelete, options.task);
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.TaskDelete,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId),
				...(p5 ? {
					p5
				} : {})
			});
		}
		sendDescription(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.DescriptionTask,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				status: tasks_v2_const.Analytics.Status.Success,
				p2: tasks_v2_const.Analytics.Params.HasDescription(options.hasDescription),
				p3: tasks_v2_const.Analytics.Params.HasScroll(options.hasScroll)
			});
		}
		sendDescriptionEdit(params, options) {
			this.#sendData({
				category: tasks_v2_const.Analytics.Category.TaskOperations,
				event: tasks_v2_const.Analytics.Event.DescriptionEdit,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
			});
		}
		sendDescriptionExpand(params, options) {
			this.#sendData({
				category: tasks_v2_const.Analytics.Category.TaskOperations,
				event: tasks_v2_const.Analytics.Event.DescriptionExpand,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
			});
		}
		sendAddProject(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.AddProject,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				c_element: tasks_v2_const.Analytics.Element.ProjectButton,
				status: tasks_v2_const.Analytics.Status.Success,
				...(options.taskId ? {
					p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
				} : {}),
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				p5: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
			});
		}
		sendDeadlineSet(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.DeadlineSet,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: options?.subSection ?? tasks_v2_const.Analytics.SubSection.TaskCard,
				c_element: options.element,
				status: tasks_v2_const.Analytics.Status.Success,
				...(options.taskId ? {
					p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
				} : {}),
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				p5: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
			});
		}
		sendBannerInteraction(params, options) {
			this.#sendData({
				event: options.event,
				// Card banners (events 3-8) derive the type from the card. The notification hint
				// (events 1-2) has no card, so it passes a fixed `type` that wins over the derivation.
				type: options.type ?? this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				// The notification hint carries no element, so `c_element` is omitted when unset.
				...(options.element ? {
					c_element: options.element
				} : {}),
				...(options.status ? {
					status: options.status
				} : {})
			});
		}
		#sendRoleChange(params, options) {
			this.#sendData({
				event: options.event,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				c_element: options.element,
				status: tasks_v2_const.Analytics.Status.Success,
				...(options.taskId ? {
					p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
				} : {}),
				p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount),
				p5: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
			});
		}
		sendAssigneeChange(params, options) {
			this.#sendRoleChange(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.AssigneeChange,
				element: tasks_v2_const.Analytics.Element.ChangeButton
			});
		}
		sendAddCoexecutor(params, options) {
			this.#sendRoleChange(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.AddCoexecutor,
				element: tasks_v2_const.Analytics.Element.CoexecutorButton
			});
		}
		sendAddViewer(params, options) {
			this.#sendRoleChange(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.AddViewer,
				element: tasks_v2_const.Analytics.Element.ViewerButton
			});
		}
		sendAttachFile(params, options) {
			const subSection = {
				[ui_uploader_core.FileOrigin.CLIENT]: tasks_v2_const.Analytics.SubSection.MyFiles
			}[options.fileOrigin] ?? tasks_v2_const.Analytics.SubSection.Bitrix24Files;
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.AttachFile,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: subSection,
				c_element: tasks_v2_const.Analytics.Element.UploadButton,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.FileSize(options.fileSize),
				p2: settings.userType,
				p3: tasks_v2_const.Analytics.Params.FilesCount(options.filesCount),
				...(options.collabId ? {
					p4: tasks_v2_const.Analytics.Params.CollabId(options.collabId)
				} : {}),
				p5: tasks_v2_const.Analytics.Params.FileExtension(options.fileExtension)
			});
		}
		sendStatusSummaryAdd(params, options) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.StatusSummaryAdd,
				type: this.#getTypeFromCardType(options.cardType),
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: options?.subSection ?? tasks_v2_const.Analytics.SubSection.TaskCard,
				c_element: options?.element ?? tasks_v2_const.Analytics.Element.AddResult,
				status: options.isSuccess ? tasks_v2_const.Analytics.Status.Success : tasks_v2_const.Analytics.Status.Error,
				...(options.taskId ? {
					p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
				} : {})
			});
		}
		sendRoleClick(params) {
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.RoleClick,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				c_element: tasks_v2_const.Analytics.Element.RoleButton,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.IsDemo(settings.isDemo)
			});
		}
		sendRoleClickType(params, options) {
			const element = {
				view_all: tasks_v2_const.Analytics.Element.RoleAllButton,
				view_role_responsible: tasks_v2_const.Analytics.Element.RoleDoingButton,
				view_role_accomplice: tasks_v2_const.Analytics.Element.RoleHelpButton,
				view_role_auditor: tasks_v2_const.Analytics.Element.RoleWatchingButton,
				view_role_originator: tasks_v2_const.Analytics.Element.RoleAssignedButton
			}[options.role];
			this.#sendData({
				event: tasks_v2_const.Analytics.Event.RoleClickType,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(params.additionalContext ? {
					c_sub_section: params.additionalContext
				} : {}),
				c_element: element,
				p1: tasks_v2_const.Analytics.Params.IsDemo(settings.isDemo),
				p2: tasks_v2_const.Analytics.Params.FilterEnabled(options.isFilterEnabled)
			});
		}
		sendManualTimeTracking(params, options) {
			this.#sendData({
				category: tasks_v2_const.Analytics.Category.TimeTracking,
				event: tasks_v2_const.Analytics.Event.TimeEntryCreate,
				type: tasks_v2_const.Analytics.Type.Manual,
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
			});
		}
		sendAutoTimeTracking(params, options) {
			this.#sendData({
				category: tasks_v2_const.Analytics.Category.TimeTracking,
				event: tasks_v2_const.Analytics.Event.TimeEntryCreate,
				type: tasks_v2_const.Analytics.Type.Auto,
				...(params.context ? {
					c_section: params.context
				} : {}),
				c_sub_section: tasks_v2_const.Analytics.SubSection.TaskCard,
				status: tasks_v2_const.Analytics.Status.Success,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId)
			});
		}
		#sendContextMenuAction(params, options) {
			const subSection = options.subSection ?? params.additionalContext;
			this.#sendData({
				event: options.event,
				type: tasks_v2_const.Analytics.Type.Task,
				...(params.context ? {
					c_section: params.context
				} : {}),
				...(subSection ? {
					c_sub_section: subSection
				} : {}),
				...(params.element ? {
					c_element: params.element
				} : {}),
				status: options.isSuccess ? tasks_v2_const.Analytics.Status.Success : tasks_v2_const.Analytics.Status.Error,
				p1: tasks_v2_const.Analytics.Params.TaskId(options.taskId),
				p2: settings.userType,
				...(main_core.Type.isNumber(options.viewersCount) ? {
					p3: tasks_v2_const.Analytics.Params.ViewersCount(options.viewersCount)
				} : {}),
				...(main_core.Type.isNumber(options.projectId) ? {
					p4: tasks_v2_const.Analytics.Params.ProjectId(options.projectId)
				} : {}),
				...(main_core.Type.isNumber(options.coexecutorsCount) ? {
					p5: tasks_v2_const.Analytics.Params.CoexecutorsCount(options.coexecutorsCount)
				} : {})
			});
		}
		sendSaveAsTemplate(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.SaveAsTemplate
			});
		}
		sendAddToFavourite(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.AddToFavourite
			});
		}
		sendOpenAutomation(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.OpenSection,
				subSection: tasks_v2_const.Analytics.SubSection.Automation
			});
		}
		sendOpenInNewTab(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.WindowTaskForm
			});
		}
		sendSoundState(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.SoundState
			});
		}
		sendCopyLink(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.CopyLink
			});
		}
		sendCopyClickCreate(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.CopyClickCreate
			});
		}
		sendOpenMarket(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.OpenMarket
			});
		}
		sendStopViewing(params, options) {
			this.#sendContextMenuAction(params, {
				...options,
				event: tasks_v2_const.Analytics.Event.StopViewing
			});
		}
		#resolveSnapshotP5(options) {
			if (getP5Format() !== SNAPSHOT_FORMAT || !SNAPSHOT_EVENTS.has(options.event) || !options.task) {
				return options.legacyValue;
			}
			return buildTaskSnapshot(options.task, options.cardType) ?? options.legacyValue;
		}
		#resolveLifecycleP5(event, task) {
			// Complete and delete are always reported as type=task no matter where the action came from
			// (card, list row, chat action), so their snapshot tier is full_form as well.
			return this.#resolveSnapshotP5({
				event,
				task,
				cardType: tasks_v2_const.CardType.Full,
				legacyValue: null
			});
		}
		#sendData(data) {
			ui_analytics.sendData({
				tool: tasks_v2_const.Analytics.Tool.Tasks,
				category: tasks_v2_const.Analytics.Category.TaskOperations,
				...data
			});
		}
		#getTypeFromCardType(cardType) {
			return {
				[tasks_v2_const.CardType.Compact]: tasks_v2_const.Analytics.Type.TaskMini,
				[tasks_v2_const.CardType.Full]: tasks_v2_const.Analytics.Type.Task
			}[cardType];
		}
	}
	const analytics = new AnalyticsSender();

	exports.AnalyticsSender = AnalyticsSender;
	exports.analytics = analytics;
	exports.settings = settings;

})(this.BX.Tasks.V2.Lib = this.BX.Tasks.V2.Lib || {}, BX, BX.UI.Analytics, BX.UI.Uploader, BX.Tasks.V2.Const);
//# sourceMappingURL=analytics.bundle.js.map
