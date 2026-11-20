/* eslint-disable */
this.BX = this.BX || {};
this.BX.Tasks = this.BX.Tasks || {};
(function (exports, main_core, ui_dialogs_messagebox, ui_notification, tasks_scrum_dod) {
	'use strict';

	class RequestSender {
		sendRequest(controller, action, data = {}) {
			return new Promise((resolve, reject) => {
				main_core.ajax.runAction('bitrix:tasks.scrum.' + controller + '.' + action, {
					data: data
				}).then(resolve, reject);
			});
		}
		needUpdateTask(data) {
			return this.sendRequest('task', 'needUpdateTaskStatus', data);
		}
		getTasks(data) {
			return this.sendRequest('task', 'getTasks', data);
		}
		completeTask(data) {
			return this.sendRequest('task', 'completeTask', data);
		}
		renewTask(data) {
			return this.sendRequest('task', 'renewTask', data);
		}
		proceedParentTask(data) {
			return this.sendRequest('task', 'proceedParentTask', data);
		}
		isParentScrumTask(data) {
			return this.sendRequest('task', 'isParentScrumTask', data);
		}
		getData(data) {
			return this.sendRequest('task', 'getData', data);
		}
		showErrorAlert(response, alertTitle) {
			if (main_core.Type.isUndefined(response.errors)) {
				console.error(response);
				return;
			}
			if (response.errors.length) {
				const firstError = response.errors.shift();
				if (firstError) {
					const errorCode = firstError.code ? firstError.code : '';
					const message = firstError.message + ' ' + errorCode;
					const title = alertTitle ? alertTitle : main_core.Loc.getMessage('TST_ERROR_POPUP_TITLE');
					ui_dialogs_messagebox.MessageBox.alert(message, title);
				}
			}
		}
	}

	class TaskStatus {
		static actions = {
			complete: 'complete',
			renew: 'renew',
			proceed: 'proceed',
			skip: 'skip'
		};
		constructor(state) {
			this.setState(state);
			this.requestSender = new RequestSender();
		}
		setState(state) {
			this.taskId = parseInt(state.taskId, 10);
			this.action = state.action === TaskStatus.actions.complete ? TaskStatus.actions.complete : TaskStatus.actions.renew;
			this.groupId = main_core.Type.isUndefined(state.groupId) ? 0 : parseInt(state.groupId, 10);
			this.parentTaskId = main_core.Type.isUndefined(state.parentTaskId) ? 0 : parseInt(state.parentTaskId, 10);
			this.performActionOnParentTask = main_core.Type.isUndefined(state.performActionOnParentTask) ? false : state.performActionOnParentTask;
		}
		updateState() {
			return this.requestSender.getData({
				taskId: this.taskId
			}).then(response => {
				this.setState({
					...{
						action: this.action,
						groupId: this.groupId,
						parentTaskId: this.parentTaskId,
						performActionOnParentTask: this.performActionOnParentTask
					},
					...response.data
				});
			});
		}
		update() {
			return this.requestSender.needUpdateTask({
				taskId: this.parentTaskId,
				action: this.action
			}).then(response => response.data === true).then(needUpdate => {
				if (needUpdate) {
					return this.requestSender.getTasks({
						groupId: this.groupId,
						taskIds: [this.parentTaskId, this.taskId]
					}).then(response => {
						const tasks = response.data;
						return this.showMessage(tasks[this.parentTaskId], tasks[this.taskId]);
					});
				} else {
					return TaskStatus.actions.skip;
				}
			}).then(response => {
				if (this.performActionOnParentTask) {
					switch (response) {
						case TaskStatus.actions.complete:
							return this.completeTask(this.parentTaskId).then(() => {
								ui_notification.UI.Notification.Center.notify({
									content: main_core.Loc.getMessage('TST_PARENT_COMPLETE_NOTIFY')
								});
								return response;
							});
						case TaskStatus.actions.renew:
							return this.renewTask(this.parentTaskId).then(() => {
								ui_notification.UI.Notification.Center.notify({
									content: main_core.Loc.getMessage('TST_PARENT_RENEW_NOTIFY')
								});
								return response;
							});
						case TaskStatus.actions.proceed:
							ui_notification.UI.Notification.Center.notify({
								content: main_core.Loc.getMessage('TST_PARENT_PROCEED_NOTIFY')
							});
							return response;
						case TaskStatus.actions.skip:
							return response;
					}
				} else {
					return response;
				}
			}).catch(response => this.requestSender.showErrorAlert(response));
		}
		isParentScrumTask(taskId) {
			taskId = main_core.Type.isUndefined(taskId) ? this.parentTaskId : taskId;
			if (!taskId) {
				return new Promise(resolve => resolve(false));
			}
			return this.requestSender.isParentScrumTask({
				groupId: this.groupId,
				taskId: taskId
			}).then(response => response.data === true);
		}
		showMessage(parentTask, task) {
			return new Promise((resolve, reject) => {
				const isCompleteAction = this.action === TaskStatus.actions.complete;
				new ui_dialogs_messagebox.MessageBox({
					minWidth: 300,
					message: isCompleteAction ? main_core.Loc.getMessage('TST_PARENT_COMPLETE_MESSAGE').replace(/#name#/g, main_core.Text.encode(parentTask.name)) : main_core.Loc.getMessage('TST_PARENT_RENEW_MESSAGE').replace("#name#", main_core.Text.encode(parentTask.name)).replace("#sub-name#", main_core.Text.encode(task.name)),
					buttons: ui_dialogs_messagebox.MessageBoxButtons.OK_CANCEL,
					okCaption: isCompleteAction ? main_core.Loc.getMessage('TST_PARENT_COMPLETE_OK_CAPTION') : main_core.Loc.getMessage('TST_PARENT_RENEW_OK_CAPTION'),
					cancelCaption: isCompleteAction ? main_core.Loc.getMessage('TST_PARENT_PROCEED_CAPTION') : main_core.Loc.getMessage('TST_PARENT_RENEW_CANCEL_CAPTION'),
					onOk: messageBox => {
						if (isCompleteAction) {
							this.showDod(this.parentTaskId).then(() => {
								messageBox.close();
								resolve(TaskStatus.actions.complete);
							}).catch(() => {
								messageBox.getOkButton().setDisabled(false);
							});
						} else {
							messageBox.close();
							resolve(TaskStatus.actions.renew);
						}
					},
					onCancel: messageBox => {
						messageBox.close();
						if (isCompleteAction) {
							this.proceedParentTask(this.parentTaskId).then(() => {
								resolve(TaskStatus.actions.proceed);
							});
						} else {
							resolve(TaskStatus.actions.skip);
						}
					}
				}).show();
			});
		}
		showDod(taskId) {
			return new Promise((resolve, reject) => {
				const dod = new tasks_scrum_dod.Dod({
					taskId,
					groupId: this.groupId
				});
				dod.subscribe('resolve', () => resolve());
				dod.subscribe('reject', () => reject());
				dod.isNecessary().then(isNecessary => {
					if (isNecessary) {
						dod.showList();
					} else {
						resolve();
					}
				});
			});
		}
		completeTask(taskId) {
			return this.requestSender.completeTask({
				groupId: this.groupId,
				taskId: taskId
			});
		}
		renewTask(taskId) {
			return this.requestSender.renewTask({
				groupId: this.groupId,
				taskId: taskId
			});
		}
		proceedParentTask(taskId) {
			return this.requestSender.proceedParentTask({
				groupId: this.groupId,
				taskId: taskId
			});
		}
	}

	exports.TaskStatus = TaskStatus;

})(this.BX.Tasks.Scrum = this.BX.Tasks.Scrum || {}, BX, BX.UI.Dialogs, BX.UI.Notification, BX.Tasks.Scrum);
//# sourceMappingURL=task.status.bundle.js.map
