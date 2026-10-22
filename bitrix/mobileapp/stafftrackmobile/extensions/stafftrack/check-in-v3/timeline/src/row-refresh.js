/**
 * @module stafftrack/check-in-v3/timeline/src/row-refresh
 */
jn.define('stafftrack/check-in-v3/timeline/src/row-refresh', (require, exports, module) => {
	const { isRowSelected: isSameRowId } = require('stafftrack/check-in-v3/timeline/src/row-selection');
	const { buildRowType } = require('stafftrack/check-in-v3/timeline/src/row-type');

	/**
	 * Rows still in the list whose type has moved, and which the native list therefore has to be
	 * handed again.
	 *
	 * @param {Array<Object>} previousRows timeline rows of the previous render
	 * @param {Array<Object>} nextRows timeline rows of the current render
	 * @returns {Array<Object>} rows from nextRows, in their order
	 */
	const resolveRowsToRemeasure = (previousRows, nextRows) => {
		if (!Array.isArray(previousRows) || !Array.isArray(nextRows))
		{
			return [];
		}

		return nextRows.filter((row) => {
			const previous = previousRows.find((candidate) => isSameRowId(candidate?.id, row?.id));

			return previous !== undefined && buildRowType(previous) !== buildRowType(row);
		});
	};

	module.exports = { resolveRowsToRemeasure };
});
