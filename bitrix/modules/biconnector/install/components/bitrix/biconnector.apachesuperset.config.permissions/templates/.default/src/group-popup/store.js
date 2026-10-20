/* eslint-disable no-param-reassign */
import { createStore } from 'ui.vue3.vuex';
import { type AppState, type Dashboard, type Scope, GroupType } from './type';

export class Store
{
	static buildStore(defaultValues: AppState)
	{
		return createStore({
			state(): AppState
			{
				return defaultValues;
			},
			mutations: {
				setGroupName(state, groupName: string)
				{
					state.groupName = groupName;
				},
				removeDashboard(state, dashboardId: number)
				{
					state.dashboards = state.dashboards.filter((dashboard) => dashboard.id !== dashboardId);
				},
				addDashboard(state, dashboard: Dashboard)
				{
					state.dashboards.unshift(dashboard);
				},
				setDashboardScopes(state, data: {dashboardId: number, scopes: Scope[]})
				{
					const { dashboardId, scopes } = data;
					state.dashboardScopes[dashboardId] = scopes;
				},
			},
			getters: {
				groupName(state): string
				{
					return state.groupName;
				},
				isSystemGroup(state): boolean
				{
					return state.groupType === GroupType.system;
				},
				getDashboardScopes(state): Array
				{
					return (dashboardId: number) => state.dashboardScopes[dashboardId];
				},
			},
		});
	}
}
