/**
 * @module stafftrack/check-in-v3/timeline/src/scroll-offset
 */
jn.define('stafftrack/check-in-v3/timeline/src/scroll-offset', (require, exports, module) => {
	const { isRowSelected: isSameRowId } = require('stafftrack/check-in-v3/timeline/src/row-selection');

	/**
	 * Whether the heights are given as a source this module can read: a Map or a plain object.
	 *
	 * @param {*} heights
	 * @returns {boolean}
	 */
	const isHeightSource = (heights) => heights instanceof Object && !Array.isArray(heights);

	/**
	 * Height of a single row, or null when the row has not been laid out yet.
	 *
	 * @param {(Map|Object)} heights
	 * @param {(string|number)} rowId
	 * @returns {(number|null)}
	 */
	const readRowHeight = (heights, rowId) => {
		const key = String(rowId);
		const height = heights instanceof Map ? heights.get(key) : heights[key];

		return Number.isFinite(height) && height >= 0 ? height : null;
	};

	/**
	 * Height of the rows measured so far; a row still waiting for its layout adds nothing, so the
	 * sum stays at or below the content the rows stand for.
	 *
	 * @param {Array<{ id: (string|number) }>} rows
	 * @param {(Map|Object)} heights
	 * @returns {number}
	 */
	const sumMeasuredHeights = (rows, heights) => rows.reduce(
		(total, row) => total + (readRowHeight(heights, row?.id) ?? 0),
		0,
	);

	/**
	 * Furthest offset the list can be scrolled to, or no bound at all while nothing is known about
	 * the content yet. Two estimates stand for the content and neither of them exceeds it - the
	 * height the native list reports stands at 0 until the first scroll and never leaves the visible
	 * area on Android, and the rows leave out the ones still waiting for their layout - so the larger
	 * of the two is the closest at hand. An estimate below the real content can stop the scroll
	 * before the target reaches the middle, but it never takes the list past the end: the rows down
	 * to the target are measured whenever a delta is resolved at all, so the target stays in view.
	 *
	 * @param {Object} params
	 * @param {Array<{ id: (string|number) }>} params.rows
	 * @param {(Map|Object)} params.heights
	 * @param {*} params.contentHeight
	 * @param {number} params.viewportHeight
	 * @param {*} params.extraContentHeight
	 * @returns {number}
	 */
	const resolveMaxOffset = ({ rows, heights, contentHeight, viewportHeight, extraContentHeight }) => {
		const reportedHeight = Number.isFinite(contentHeight) ? contentHeight : 0;
		const extraHeight = Number.isFinite(extraContentHeight) && extraContentHeight > 0 ? extraContentHeight : 0;
		const estimatedHeight = Math.max(reportedHeight, sumMeasuredHeights(rows, heights) + extraHeight);

		if (estimatedHeight <= 0)
		{
			return Number.POSITIVE_INFINITY;
		}

		return Math.max(0, estimatedHeight - viewportHeight);
	};

	const resolveFollowingRowSafeOffset = ({
		rows,
		heights,
		targetIndex,
		targetTop,
		targetHeight,
		viewportHeight,
		maxOffset,
		desiredOffset,
	}) => {
		// Android can report content only down to the selected row while the following row has not
		// laid out yet. In that case the conservative content bound would make the selected row the
		// last visible item; allow centering until the next row reports its real height.
		if (targetHeight >= viewportHeight || targetIndex >= rows.length - 1)
		{
			return maxOffset;
		}

		if (readRowHeight(heights, rows[targetIndex + 1]?.id) !== null)
		{
			return maxOffset;
		}

		if (targetTop + targetHeight < maxOffset + viewportHeight)
		{
			return maxOffset;
		}

		return Math.max(maxOffset, desiredOffset);
	};

	/**
	 * How far the list has to travel to put the target row in the middle of the visible area, in
	 * pixels (positive scrolls down), or null when the geometry is not complete enough to tell.
	 *
	 * @param {Object} params
	 * @param {Array<{ id: (string|number) }>} params.rows rows in render order
	 * @param {(Map|Object)} params.heights row id to its rendered height in pixels
	 * @param {(string|number|null|undefined)} params.targetId id of the row to center
	 * @param {number} params.contentOffsetY current vertical scroll offset of the list
	 * @param {number} params.viewportHeight height of the list's visible area
	 * @param {number} params.contentHeight height the native list reports for its content, 0 until it does
	 * @param {number} [params.extraContentHeight] height the list renders on top of the rows, 0 when there is none
	 * @returns {(number|null)}
	 */
	const resolveScrollDelta = ({
		rows,
		heights,
		targetId,
		contentOffsetY,
		viewportHeight,
		contentHeight,
		extraContentHeight,
	}) => {
		if (!Array.isArray(rows) || !isHeightSource(heights))
		{
			return null;
		}

		if (!Number.isFinite(contentOffsetY) || !Number.isFinite(viewportHeight) || viewportHeight <= 0)
		{
			return null;
		}

		const targetIndex = rows.findIndex((row) => isSameRowId(row?.id, targetId));
		if (targetIndex === -1)
		{
			return null;
		}

		let targetTop = 0;
		for (let index = 0; index < targetIndex; index++)
		{
			const height = readRowHeight(heights, rows[index]?.id);
			if (height === null)
			{
				return null;
			}

			targetTop += height;
		}

		const targetHeight = readRowHeight(heights, rows[targetIndex]?.id);
		if (targetHeight === null)
		{
			return null;
		}

		const desiredOffset = targetTop - ((viewportHeight - targetHeight) / 2);
		const maxOffset = resolveMaxOffset({ rows, heights, contentHeight, viewportHeight, extraContentHeight });
		const followingRowSafeOffset = resolveFollowingRowSafeOffset({
			rows,
			heights,
			targetIndex,
			targetTop,
			targetHeight,
			viewportHeight,
			maxOffset,
			desiredOffset,
		});

		return Math.min(Math.max(desiredOffset, 0), followingRowSafeOffset) - contentOffsetY;
	};

	module.exports = { resolveScrollDelta };
});
