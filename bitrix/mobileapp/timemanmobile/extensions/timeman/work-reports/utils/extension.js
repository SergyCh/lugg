/**
 * @module timeman/work-reports/utils
 */
jn.define('timeman/work-reports/utils', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { Moment } = require('utils/date');
	const { dayMonth } = require('utils/date/formats');

	/**
	 * @param {Date} date
	 * @returns {string}
	 */
	function formatDate(date)
	{
		return new Moment(date).format(dayMonth());
	}

	/**
	 * @param {number} dateFrom
	 * @param {number} dateTo
	 * @returns {string}
	 */
	function formatPeriod(dateFrom, dateTo)
	{
		if (!dateFrom || !dateTo)
		{
			return '';
		}

		const from = Moment.createFromTimestamp(dateFrom);
		const to = Moment.createFromTimestamp(dateTo);

		if (from.date.toDateString() === to.date.toDateString())
		{
			return from.format(dayMonth());
		}

		if (from.date.getMonth() === to.date.getMonth())
		{
			return `${from.date.getDate()}-${to.format(dayMonth())}`;
		}

		return `${from.format(dayMonth())}-${to.format(dayMonth())}`;
	}

	/**
	 * @param {DialogSheetOptions} options
	 * @returns {BottomSheet}
	 */
	function createDialogSheet({ title, component, height, parentWidget })
	{
		const options = { component };

		if (title)
		{
			options.titleParams = {
				text: title,
				type: 'dialog',
			};
		}

		return new BottomSheet(options)
			.setParentWidget(parentWidget)
			.setMediumPositionHeight(height)
			.enableOnlyMediumPosition()
			.disableSwipe()
			.disableContentSwipe();
	}

	/**
	 * @param {unknown} value
	 * @returns {number[]}
	 */
	function normalizeUserIds(value)
	{
		if (!Array.isArray(value))
		{
			return [];
		}

		return value.map(Number).filter((id) => id > 0);
	}

	module.exports = {
		createDialogSheet,
		formatDate,
		formatPeriod,
		normalizeUserIds,
	};
});
