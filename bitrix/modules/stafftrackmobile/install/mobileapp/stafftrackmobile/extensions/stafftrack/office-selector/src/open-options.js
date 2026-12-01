/**
 * @module stafftrack/office-selector/src/open-options
 */
jn.define('stafftrack/office-selector/src/open-options', (require, exports, module) => {
	const { OFFICE_ENTITY_ID, toOfficeSelectorItems } = require('stafftrack/office-selector/src/result');

	const BACKDROP_MEDIUM_POSITION_PERCENT = 70;

	/**
	 * @param {*} excludedIds
	 * @return {number[]}
	 */
	const toExcludedIds = (excludedIds) => (Array.isArray(excludedIds) ? excludedIds : [])
		.filter((id) => Number.isInteger(id) && id > 0);

	/**
	 * @param {{ multiple?: boolean, selectedIds?: number[], excludedIds?: number[] }} [options]
	 * @return {object}
	 */
	const buildSelectorProps = (options = {}) => {
		const multiple = options?.multiple === true;
		const selectedIds = Array.isArray(options?.selectedIds) ? options.selectedIds : [];
		const excludedIds = toExcludedIds(options?.excludedIds);

		return {
			allowMultipleSelection: multiple,
			closeOnSelect: !multiple,
			initSelectedIds: selectedIds.map((id) => [OFFICE_ENTITY_ID, id]),
			createOptions: {
				enableCreation: false,
				closeAfterCreation: false,
			},
			widgetParams: {
				backdrop: {
					mediumPositionPercent: BACKDROP_MEDIUM_POSITION_PERCENT,
					horizontalSwipeAllowed: false,
				},
			},
			...(excludedIds.length > 0 ? { provider: { options: { excludedIds } } } : {}),
		};
	};

	/**
	 * The choice is handed over once the sheet is gone, so the caller does not raise a dialog over a closing sheet:
	 * after a choice by the close callback, after a swipe by the removal of the view, whichever comes first.
	 *
	 * @param {boolean} allowMultipleSelection
	 * @param {function(OfficeSelectorItem[]): void} resolve
	 * @param {function(): boolean} [isCreating]
	 * @param {number[]} [excludedIds]
	 * @return {object}
	 */
	const buildSelectorEvents = (allowMultipleSelection, resolve, isCreating = () => false, excludedIds = []) => {
		const excluded = new Set(toExcludedIds(excludedIds));
		let chosenOffices = null;
		let settled = false;
		const settle = (offices) => {
			if (!settled)
			{
				settled = true;
				resolve(offices);
			}
		};
		const settleClosed = () => settle(chosenOffices ?? []);

		return {
			onClose: (entityItems) => {
				chosenOffices = toOfficeSelectorItems(entityItems, allowMultipleSelection)
					.filter(({ id }) => !excluded.has(id))
				;
			},
			onWidgetClosed: settleClosed,
			onViewRemoved: settleClosed,
			// the sheet is also hidden on its way to closing with a choice and under the office form
			onViewHiddenStrict: () => {
				if (chosenOffices === null && !isCreating())
				{
					settle([]);
				}
			},
		};
	};

	module.exports = {
		buildSelectorProps,
		buildSelectorEvents,
	};
});
