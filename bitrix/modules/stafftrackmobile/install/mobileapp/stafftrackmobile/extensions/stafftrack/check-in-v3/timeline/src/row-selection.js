/**
 * @module stafftrack/check-in-v3/timeline/src/row-selection
 */
jn.define('stafftrack/check-in-v3/timeline/src/row-selection', (require, exports, module) => {
	/**
	 * Row ids mix numeric check-in ids (ordinary points) with string ids like "track-0" - the
	 * synthetic START built by significant-events.endpointFromTrack. A numeric compare
	 * (Number(a) === Number(b)) turns "track-0" into NaN on both sides, so NaN === NaN is always
	 * false and the synthetic start never gets selected. Compare as strings: exact for numeric ids
	 * ("12345" === "12345", including cross-type 12345 vs "12345") and for synthetic ids
	 * ("track-0" === "track-0"); a null/undefined selectedId ("null"/"undefined") matches nothing.
	 *
	 * @param {(string|number)} rowId row id from the view-model
	 * @param {(string|number|null|undefined)} selectedId currently selected id
	 * @returns {boolean}
	 */
	const isRowSelected = (rowId, selectedId) => String(rowId) === String(selectedId);

	/**
	 * Rows whose selection flag flips when the selection moves from previousId to nextId.
	 *
	 * @param {Array<{ id: (string|number) }>} rows timeline row descriptors
	 * @param {(string|number|null|undefined)} previousId previously selected id
	 * @param {(string|number|null|undefined)} nextId newly selected id
	 * @returns {Array<Object>}
	 */
	const resolveSelectionChange = (rows, previousId, nextId) => {
		if (!Array.isArray(rows) || isRowSelected(previousId, nextId))
		{
			return [];
		}

		return rows.filter((row) => isRowSelected(row?.id, previousId) || isRowSelected(row?.id, nextId));
	};

	module.exports = { isRowSelected, resolveSelectionChange };
});
