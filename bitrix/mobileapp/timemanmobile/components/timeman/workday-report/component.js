(async () => {
	const require = (extension) => jn.require(extension);
	const { StatusBox } = require('timeman/layout/status-box');
	const { DailyReportBox } = require('timeman/work-reports/submit/daily');
	const {
		component: dailyReportComponent,
		data,
	} = await DailyReportBox.openLayout({ parentWidget: layout }).catch(console.error);
	const height = StatusBox.getContentHeight({
		hasGpt: data.hasGpt,
		hasTitle: true,
	});

	layout.setBottomSheetParams({
		mediumPositionHeight: height,
	});
	layout.setBottomSheetHeight(height);

	layout.showComponent(dailyReportComponent(layout));
})();
