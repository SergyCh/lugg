(() => {
	const require = (ext) => jn.require(ext);

	const { Loc } = require('loc');
	const { PureComponent } = require('layout/pure-component');
	const { DashboardDetail } = require('biconnector/dashboard-detail');

	/**
	 * @class BIConnectorDashboardDetailComponent
	 */
	class BIConnectorDashboardDetailComponent extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.dashboardId = props.dashboardId;
			this.layout = props.layout;
		}

		render()
		{
			return View(
				{
					style: {
						flex: 1,
					},
				},
				new DashboardDetail({ dashboardId: this.dashboardId, layout: this.layout }),
			);
		}
	}

	BX.onViewLoaded(() => {
		const dashboardId = BX.componentParameters.get('DASHBOARD_ID', null);
		const title = BX.componentParameters.get('DASHBOARD_TITLE', '');

		layout.setTitle({
			text: title || Loc.getMessage('M_BIC_DASHBOARD_DETAIL_TITLE'),
		});
		layout.showComponent(new BIConnectorDashboardDetailComponent({ dashboardId, layout }));
	});
})();
