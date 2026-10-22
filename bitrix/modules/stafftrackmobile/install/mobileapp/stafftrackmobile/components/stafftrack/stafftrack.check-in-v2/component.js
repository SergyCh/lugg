(() => {
	const require = (ext) => jn.require(ext);

	const { CheckInBox } = require('stafftrack/layout/check-in-v2/box');

	BX.onViewLoaded(() => {
		const dialogId = BX.componentParameters.get('DIALOG_ID', null);
		const dialogName = BX.componentParameters.get('DIALOG_NAME', null);

		layout.preventBottomSheetDismiss(true);
		layout.showComponent(
			new CheckInBox({
				layoutWidget: layout,
				dialogId,
				dialogName,
			}),
		);
	});
})();
