/**
 * @module im/messenger/view/dialog/ai-task-panel
 */
jn.define('im/messenger/view/dialog/ai-task-panel', (require, exports, module) => {
	const { EventFilterType } = require('im/messenger/const');
	const { StateManager } = require('im/messenger/view/lib/state-manager');
	const { ProxyView } = require('im/messenger/view/lib/proxy-view');

	/**
	 * @class DialogAiTaskPanel
	 */
	class DialogAiTaskPanel extends ProxyView
	{
		/**
		 * @param {JNBaseClassInterface} ui
		 * @param {EventFilter} eventFilter
		 */
		constructor(ui, eventFilter)
		{
			super(ui, eventFilter);

			this.initStateManager();
		}

		initStateManager()
		{
			this.stateManager = new StateManager({
				isShow: false,
				panelParams: null,
			});
		}

		/**
		 * @return {AvailableEventCollection}
		 */
		getAvailableEvents()
		{
			return {
				[EventFilterType.selectMessagesMode]: [],
			};
		}

		/**
		 * @param {{ text: string, isClosable?: boolean }} params
		 * @param {{ animated?: boolean }} [options]
		 * @return {Promise|void}
		 */
		show(params, options = {})
		{
			const newState = { isShow: true, panelParams: params };
			const hasChanges = this.stateManager.hasChanges(newState);

			if (this.isUiAvailable() && hasChanges)
			{
				this.stateManager.updateState(newState);

				return this.ui.show(params, options);
			}
		}

		/**
		 * @param {{ animated?: boolean }} [options]
		 * @return {Promise|void}
		 */
		hide(options = {})
		{
			const newState = { isShow: false };
			const hasChanges = this.stateManager.hasChanges(newState);

			if (this.isUiAvailable() && hasChanges)
			{
				this.stateManager.updateState(newState);

				return this.ui.hide(options);
			}
		}

		/**
		 * @param {{ text?: string, isClosable?: boolean }} params
		 */
		update(params)
		{
			const newState = { panelParams: params };
			const hasChanges = this.stateManager.hasChanges(newState);

			if (this.isUiAvailable() && hasChanges)
			{
				this.stateManager.updateState(newState);
				this.ui.update(params);
			}
		}
	}

	module.exports = { DialogAiTaskPanel };
});
