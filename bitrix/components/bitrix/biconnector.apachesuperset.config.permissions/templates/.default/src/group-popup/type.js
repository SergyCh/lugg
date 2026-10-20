export type AppState = {
	dashboards: Dashboard[],
	groupName: string,
	groupType: 'SYSTEM' | 'CUSTOM',
	/** @type AccessRightItem */
	right: ?Object,
	dashboardScopes: {[dashboardId: number]: Scope[]},
};

export const GroupType = {
	system: 'SYSTEM',
	custom: 'CUSTOM',
};

export type Dashboard = {
	id: number,
	name: string,
	icon: string,
};

export type Scope = {
	code: string,
	name: string,
};
