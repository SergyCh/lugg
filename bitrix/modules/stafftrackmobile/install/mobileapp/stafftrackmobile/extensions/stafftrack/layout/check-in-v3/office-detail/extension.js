/**
 * @module stafftrack/layout/check-in-v3/office-detail
 */
jn.define('stafftrack/layout/check-in-v3/office-detail', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { OfficeDetailView } = require('stafftrack/layout/check-in-v3/office-detail/src/office-detail-view');
	const { SearchResultsView } = require('stafftrack/layout/check-in-v3/office-detail/src/search-results-view');
	const {
		getOfficeDirectory,
		getOfficeList,
		loadOffice,
		LoadOfficeOutcomeKind,
		searchEmployees,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/api');

	const FALLBACK_SHEET_HEIGHT = 460;
	const WIDGET_CLOSE_EVENTS = ['onViewHidden', 'onViewRemoved'];

	function getOfficeDetailSheetHeight()
	{
		const screenHeight = device?.screen?.height;

		return screenHeight > 0 ? Math.round(screenHeight / 2) : FALLBACK_SHEET_HEIGHT;
	}

	function callOnFirstWidgetClose(widget, onClose)
	{
		let closed = false;
		const notifyOnce = () => {
			if (closed)
			{
				return;
			}

			closed = true;
			onClose();
		};

		WIDGET_CLOSE_EVENTS.forEach((eventName) => widget.on?.(eventName, notifyOnce));
	}

	/**
	 * @param {{
	 *     officeId: number,
	 *     parentWidget?: LayoutWidget,
	 *     onClose?: () => void,
	 *     onOfficeChanged?: () => void,
	 *     onOfficeDeleted?: (officeId: number) => void,
	 *     pinnedEmployee?: object,
	 * }} options
	 * @return {Promise<?LayoutWidget>}
	 */
	function openOfficeDetail({
		officeId,
		parentWidget,
		onClose,
		onOfficeChanged,
		onOfficeDeleted,
		pinnedEmployee = null,
	})
	{
		const sheetHeight = getOfficeDetailSheetHeight();
		const bottomSheet = new BottomSheet({
			component: (layoutWidget) => new OfficeDetailView({
				officeId,
				layoutWidget,
				parentWidget,
				onOfficeChanged,
				onOfficeDeleted,
				pinnedEmployee,
				sheetHeight,
			}),
		})
			.setMediumPositionHeight(sheetHeight)
			.enableSwipe()
			.disableOnlyMediumPosition();

		if (parentWidget)
		{
			bottomSheet.setParentWidget(parentWidget);
		}

		return bottomSheet.open().then((widget) => {
			if (widget && onClose)
			{
				callOnFirstWidgetClose(widget, onClose);
			}

			return widget;
		});
	}

	/**
	 * @param {{ items: object[], parentWidget?: object, onSelect: function(object): void }} options
	 * @return {Promise<?object>}
	 */
	function openSearchResults({ items, parentWidget, onSelect })
	{
		let sheetWidget = null;
		const bottomSheet = new BottomSheet({
			component: new SearchResultsView({
				items,
				onItemClick: (item) => {
					if (!sheetWidget)
					{
						onSelect(item);

						return;
					}

					sheetWidget.close(() => onSelect(item));
				},
			}),
		})
			.setMediumPositionHeight(getOfficeDetailSheetHeight())
			.enableSwipe()
			.disableOnlyMediumPosition();

		if (parentWidget)
		{
			bottomSheet.setParentWidget(parentWidget);
		}

		return bottomSheet.open().then((widget) => {
			sheetWidget = widget;

			return widget;
		});
	}

	module.exports = {
		openOfficeDetail,
		openSearchResults,
		getOfficeDirectory,
		getOfficeList,
		searchEmployees,
		getOfficeDetailSheetHeight,
		loadOffice,
		LoadOfficeOutcomeKind,
	};
});
