(() => {
	const require = (ext) => jn.require(ext);

	const { CheckInForm } = require('stafftrack/layout/check-in-v3/form');

	BX.onViewLoaded(() => {
		const dialogId = BX.componentParameters.get('DIALOG_ID', null);
		const dialogName = BX.componentParameters.get('DIALOG_NAME', null);
		const source = BX.componentParameters.get('SOURCE', null);
		const chatExpected = BX.componentParameters.get('CHAT_EXPECTED', false);
		const analyticsElement = BX.componentParameters.get('ANALYTICS_ELEMENT', null);
		const successToastToken = BX.componentParameters.get('SUCCESS_TOAST_TOKEN', null);

		layout.preventBottomSheetDismiss(true);
		layout.showComponent(
			new CheckInForm({
				layoutWidget: layout,
				dialogId,
				dialogName,
				source,
				chatExpected,
				analyticsElement,
				successToastToken,
			}),
		);
	});
})();
