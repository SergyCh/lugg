/**
 * @module stafftrack/office-selector/src/created-office
 */
jn.define('stafftrack/office-selector/src/created-office', (require, exports, module) => {
	/**
	 * @param {object} selector
	 * @param {object} createdItem
	 */
	const selectCreatedOffice = (selector, createdItem) => {
		const preparedItem = selector.getProvider().prepareItemForDrawing(createdItem);
		const keptItems = selector.getAllowMultipleSelection()
			? selector.getCurrentSelectedItems().filter(({ id }) => id !== preparedItem.id)
			: [];

		if (!selector.hasItemsInCurrentItems([preparedItem]))
		{
			selector.setItems([preparedItem, ...selector.getCurrentItems()]);
		}

		selector.setShouldSetInitiallySelectedItems(true);
		selector.setSelected([preparedItem, ...keptItems]);
	};

	/**
	 * @param {function(): ?object} getSelector
	 * @param {function(): Promise<object>} createOffice
	 * @return {function(): Promise<object>}
	 */
	const createSelectingCreationHandler = (getSelector, createOffice) => {
		let pendingItem = null;

		const selectPendingOffice = () => {
			const selector = getSelector();
			if (pendingItem && selector?.widget)
			{
				selectCreatedOffice(selector, pendingItem);
				pendingItem = null;
			}
		};

		const handler = async () => {
			const createdItem = await createOffice();
			pendingItem = createdItem;
			selectPendingOffice();

			return createdItem;
		};
		handler.onSelectorShown = selectPendingOffice;

		return handler;
	};

	module.exports = { createSelectingCreationHandler };
});
