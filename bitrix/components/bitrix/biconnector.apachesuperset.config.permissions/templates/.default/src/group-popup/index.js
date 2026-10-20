import { Popup } from 'main.popup';
import { BitrixVue } from 'ui.vue3';
import { Store } from './store';
import { App } from './app';
import { type AppState, GroupType } from './type';

export class GroupPopup
{
	static open(appParams: AppState = {})
	{
		const app = this.getApp(appParams);

		const popup = new Popup({
			id: 'biconnector-dashboard-group',
			width: 800,
			height: 560,
			overlay: true,
			closeIcon: true,
			padding: 0,
			cacheable: false,
			content: '<div id="app"></div>',
			events: {
				onPopupClose: () => {
					app.unmount();
				},
			},
		});
		popup.show();
		app.mount('#app');
	}

	static getApp(appParams: AppState = {})
	{
		const state: AppState = {
			groupName: appParams.groupName ?? '',
			groupType: appParams.groupType ?? GroupType.system,
			dashboards: appParams.dashboards ?? [],
			right: appParams.right ?? null,
			dashboardScopes: appParams.dashboardScopes ?? {},
		};

		const app = BitrixVue.createApp({
			name: 'GroupPopupApp',
			data()
			{
				return {};
			},
			components: {
				App,
			},
			computed: {
				componentName()
				{
					return App;
				},
			},
			// language=Vue
			template: `
				<App/>
			`,
		});

		const store = Store.buildStore(state);
		app.use(store);

		return app;
	}
}
