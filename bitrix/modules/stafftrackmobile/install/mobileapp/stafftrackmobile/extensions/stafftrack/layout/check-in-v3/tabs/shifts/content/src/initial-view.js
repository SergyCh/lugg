/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/initial-view
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/initial-view', (require, exports, module) => {
	const VIEW_MODE = Object.freeze({
		EMPLOYEE_LIST: 'employeeList',
		EMPLOYEE_ROUTE: 'employeeRoute',
		TEAM_ROUTES: 'teamRoutes',
	});

	// A team of 1..MAX_TEAM_ROUTES employees with routes opens the joint team map; 4+ falls back to
	// the clustered overview list.
	const MAX_TEAM_ROUTES = 3;

	// How the team map reacts to a CHECK_IN_ADD push while already in the team-routes view.
	const PUSH_TRANSITION = Object.freeze({
		REFRESH: 'refresh', // the pushed employee already sits on the team: refresh only their layer
		ADD: 'add', // a new employee still fits within MAX_TEAM_ROUTES: add their route
		OVERVIEW: 'overview', // a new employee overflows the team: fall back to the clustered overview
	});

	// "Has something to show on the map" is the day having geo points, not significant events: a day of
	// nothing but technical move points scores zero check-ins and still draws a route. The client-side
	// equivalent is membership in getMapData's checkIns - the server lists an employee there only when
	// the day's last check-in resolves and carries geo - and every employee built from a check-in keeps
	// its id. A self placeholder materialised ahead of its first real point has none, so it stays out.
	const employeesWithRoutes = (employees) => (Array.isArray(employees) ? employees : [])
		.filter((employee) => (employee.checkInId ?? null) !== null);

	/**
	 * Decides how the team-routes map should react to a CHECK_IN_ADD push, from the pushed employee id
	 * and the ids currently drawn on the team. A push from a current member refreshes only that member;
	 * a push from a new employee adds their route while the team still fits maxTeamRoutes, otherwise the
	 * map falls back to the clustered overview (the 3->4 transition). Pure, so it is unit-tested apart
	 * from the orchestrator.
	 * @param {{ pushedEmployeeId: number, teamEmployeeIds: Array<number>, maxTeamRoutes?: number }} params
	 * @returns {string} one of PUSH_TRANSITION
	 */
	const decideTeamRoutePush = ({ pushedEmployeeId, teamEmployeeIds, maxTeamRoutes = MAX_TEAM_ROUTES }) => {
		const ids = Array.isArray(teamEmployeeIds) ? teamEmployeeIds : [];
		if (ids.includes(pushedEmployeeId))
		{
			return PUSH_TRANSITION.REFRESH;
		}

		return (ids.length + 1) > maxTeamRoutes ? PUSH_TRANSITION.OVERVIEW : PUSH_TRANSITION.ADD;
	};

	/**
	 * Chooses the entry view for the map: an executor without subordinates lands on their own
	 * route; a manager with exactly one employee with a route lands on that route; a manager with
	 * 2..MAX_TEAM_ROUTES employees with routes lands on the joint team map; otherwise the team
	 * overview list.
	 * @param {{ employees: Array<object>, selfId: number, hasSubordinates: boolean }} params
	 * @returns {{ mode: string, employeeId?: number, employeeIds?: Array<number> }}
	 */
	const selectInitialView = ({ employees, selfId, hasSubordinates }) => {
		if (!hasSubordinates)
		{
			const self = (Array.isArray(employees) ? employees : []).find((employee) => employee.id === selfId);
			if (self)
			{
				return { mode: VIEW_MODE.EMPLOYEE_ROUTE, employeeId: selfId };
			}
		}

		const withRoutes = employeesWithRoutes(employees);
		if (withRoutes.length === 1)
		{
			return { mode: VIEW_MODE.EMPLOYEE_ROUTE, employeeId: withRoutes[0].id };
		}

		if (withRoutes.length >= 2 && withRoutes.length <= MAX_TEAM_ROUTES)
		{
			return { mode: VIEW_MODE.TEAM_ROUTES, employeeIds: withRoutes.map((employee) => employee.id) };
		}

		return { mode: VIEW_MODE.EMPLOYEE_LIST };
	};

	module.exports = {
		VIEW_MODE,
		MAX_TEAM_ROUTES,
		PUSH_TRANSITION,
		selectInitialView,
		decideTeamRoutePush,
		employeesWithRoutes,
	};
});
