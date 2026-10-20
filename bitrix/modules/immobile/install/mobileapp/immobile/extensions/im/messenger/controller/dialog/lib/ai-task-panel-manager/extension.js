/**
 * @module im/messenger/controller/dialog/lib/ai-task-panel-manager
 */
jn.define('im/messenger/controller/dialog/lib/ai-task-panel-manager', (require, exports, module) => {
	const { Type } = require('type');
	const { EventType, AiTasksStatusType } = require('im/messenger/const');
	const { Feature } = require('im/messenger/lib/feature');
	const { getLogger } = require('im/messenger/lib/logger');
	const { Loc } = require('im/messenger/loc');
	const { Notification, ToastType } = require('im/messenger/lib/ui/notification');

	const logger = getLogger('dialog--ai-task-panel-manager');

	// Max silence (ms) between non-terminal autoTaskStatus pull events before the panel is
	// force-hidden. A silent transcription failure may never send the terminal event
	// (CONTRACT-BE-01), so the watchdog guarantees the panel does not stay on screen forever.
	// Re-armed on every non-terminal status, so this is the ceiling for a single stalled stage.
	const AI_TASK_PANEL_WATCHDOG_TIMEOUT = 60000;

	/**
	 * @class AiTaskPanelManager
	 */
	class AiTaskPanelManager
	{
		/** @type {number|null} */
		#activeAnchor = null;
		#watchdogTimer = null;

		/**
		 * @param {{ dialogLocator: DialogLocator }} params
		 */
		constructor({ dialogLocator })
		{
			this.view = dialogLocator.get('view');
			this.aiTaskPanel = this.view.aiTaskPanel;
		}

		unsubscribeViewEvents()
		{
			this.#cancelWatchdog();
			this.#activeAnchor = null;

			this.aiTaskPanel.off(EventType.dialog.aiTaskPanel.closeTap, this.#onCloseTap);
			this.aiTaskPanel.off(EventType.dialog.aiTaskPanel.tap, this.#onTap);
		}

		subscribeViewEvents()
		{
			this.aiTaskPanel.on(EventType.dialog.aiTaskPanel.closeTap, this.#onCloseTap);
			this.aiTaskPanel.on(EventType.dialog.aiTaskPanel.tap, this.#onTap);
		}

		/**
		 * @param {AiTaskPanelShowParams} params
		 * @param {AiTaskPanelOptions} options
		 * @return {void}
		 */
		show(params, options = { animated: true })
		{
			this.#activeAnchor = Type.isNumber(params?.anchor) && !Number.isNaN(params.anchor)
				? params.anchor
				: null;

			logger.log(`${this.constructor.name}.show`, params);

			this.aiTaskPanel.show(params, options);
		}

		/**
		 * @param {AiTaskPanelOptions} options
		 * @return {void}
		 */
		hide(options = { animated: true })
		{
			if (!Feature.isAiTaskPanelSupported)
			{
				return;
			}

			logger.log(`${this.constructor.name}.hide`);

			this.#cancelWatchdog();
			this.#activeAnchor = null;

			this.aiTaskPanel.hide(options);
		}

		/**
		 * @param {AiTaskPanelUpdateParams} params
		 */
		update(params)
		{
			if (!Feature.isAiTaskPanelSupported)
			{
				return;
			}

			logger.log(`${this.constructor.name}.update`, params);

			this.aiTaskPanel.update(params);
		}

		/**
		 * @desc Applies an autoTaskStatus pull transition to the panel.
		 * With no active operation, a non-terminal status adopts the event anchor and shows the panel:
		 * this covers auto-flows (voice/video notes) that have no preceding tap to open the panel.
		 * Once an operation is active, events whose anchor does not match it are ignored, so concurrent
		 * operations in the same chat never affect this panel. A terminal status without an active
		 * operation is ignored (nothing to close).
		 * @param {string} status one of AiTasksStatusType
		 * @param {number} anchor params.messageId of the pull event (operation anchor)
		 * @return {void}
		 */
		applyStatus(status, anchor)
		{
			if (!Feature.isAiTaskPanelSupported)
			{
				return;
			}

			if (this.#activeAnchor === null)
			{
				if (this.#isNonTerminalStatus(status))
				{
					logger.log(`${this.constructor.name}.applyStatus adopt anchor`, { status, anchor });

					const text = this.#getStatusText(status);
					this.show({ text: text || '', anchor });
					this.#armWatchdog();
				}
				else
				{
					logger.log(`${this.constructor.name}.applyStatus skipped: terminal status without active anchor`, {
						status,
						anchor,
					});
				}

				return;
			}

			if (!this.#isActiveAnchor(anchor))
			{
				logger.log(`${this.constructor.name}.applyStatus skipped: anchor mismatch`, {
					status,
					anchor,
					activeAnchor: this.#activeAnchor,
				});

				return;
			}

			logger.log(`${this.constructor.name}.applyStatus`, status);

			switch (status)
			{
				case AiTasksStatusType.search:
				case AiTasksStatusType.taskCreationStarted:
				case AiTasksStatusType.resultCreationStarted:
				{
					const text = this.#getStatusText(status);
					if (text)
					{
						this.update({ text });
					}

					this.#armWatchdog();

					break;
				}

				case AiTasksStatusType.taskCreationCompleted:
				case AiTasksStatusType.resultCreationCompleted:
					this.hide();

					break;

				case AiTasksStatusType.notFound:
					this.hide();
					Notification.showToast(ToastType.aiTaskNotFound);

					break;

				default:
					logger.log(`${this.constructor.name}.applyStatus: unhandled status`, status);
			}
		}

		/**
		 * @desc Whether the panel currently shows indication for the given anchor.
		 * Lets callers avoid re-launching creation while indication is on screen (SDD P2.T1),
		 * while still allowing a fresh task once indication has cleared (ADR A7).
		 * @param {number} anchor
		 * @return {boolean}
		 */
		isActive(anchor)
		{
			return this.#isActiveAnchor(anchor);
		}

		/**
		 * @param {number} anchor
		 * @return {boolean}
		 */
		#isActiveAnchor(anchor)
		{
			return this.#activeAnchor !== null && Number(anchor) === this.#activeAnchor;
		}

		/**
		 * @desc Non-terminal statuses keep the panel on screen; terminal ones hide it.
		 * @param {string} status
		 * @return {boolean}
		 */
		#isNonTerminalStatus(status)
		{
			return status === AiTasksStatusType.search
				|| status === AiTasksStatusType.taskCreationStarted
				|| status === AiTasksStatusType.resultCreationStarted;
		}

		/**
		 * @param {string} status
		 * @return {string|null}
		 */
		#getStatusText(status)
		{
			switch (status)
			{
				case AiTasksStatusType.search:
					return Loc.getMessage('IMMOBILE_MESSENGER_DIALOG_AI_TASK_PANEL_MANAGER_SEARCH');
				case AiTasksStatusType.taskCreationStarted:
					return Loc.getMessage('IMMOBILE_MESSENGER_DIALOG_AI_TASK_PANEL_MANAGER_TASK_CREATION');
				case AiTasksStatusType.resultCreationStarted:
					return Loc.getMessage('IMMOBILE_MESSENGER_DIALOG_AI_TASK_PANEL_MANAGER_RESULT_CREATION');
				default:
					return null;
			}
		}

		#armWatchdog()
		{
			this.#cancelWatchdog();

			this.#watchdogTimer = setTimeout(() => {
				logger.log(`${this.constructor.name}.watchdog fired -> hide`);
				this.hide();
			}, AI_TASK_PANEL_WATCHDOG_TIMEOUT);
		}

		#cancelWatchdog()
		{
			if (this.#watchdogTimer)
			{
				clearTimeout(this.#watchdogTimer);
				this.#watchdogTimer = null;
			}
		}

		#onCloseTap = () => {
			logger.log(`${this.constructor.name}.onCloseTap`);
			this.hide();
		};

		// No task id is delivered in the pull payload, so opening the task from the panel is not
		// available in v1. A body tap dismisses the transient status panel, mirroring the close button.
		#onTap = () => {
			logger.log(`${this.constructor.name}.onTap`);
			this.hide();
		};
	}

	module.exports = { AiTaskPanelManager };
});
