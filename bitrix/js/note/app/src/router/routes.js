import { HomePage } from '../pages/home-page';
import { DocumentPage } from '../pages/document-page';
import { SearchPage } from '../pages/search-page';
import { SharedPage } from '../pages/shared-page';
import { ArchivePage } from '../pages/archive-page';
import { RecycleBinPage } from '../pages/recyclebin-page';
import { WorkspacePage } from '../pages/workspace-page';
import {
	ROUTE_NAME_ARCHIVE,
	ROUTE_NAME_DOCUMENT,
	ROUTE_NAME_HOME,
	ROUTE_NAME_RECYCLE_BIN,
	ROUTE_NAME_SEARCH,
	ROUTE_NAME_SHARED,
	ROUTE_NAME_WORKSPACE,
} from './route-names';

export {
	ROUTE_NAME_ARCHIVE,
	ROUTE_NAME_DOCUMENT,
	ROUTE_NAME_HOME,
	ROUTE_NAME_RECYCLE_BIN,
	ROUTE_NAME_SEARCH,
	ROUTE_NAME_SHARED,
	ROUTE_NAME_WORKSPACE,
};

type RouteConfig = {
	path: string,
	name?: string,
	component?: Object,
	props?: Function,
	redirect?: Function | Object
};

// Hidden in the public circuit, see the list in public-mode.js. The four screens a visitor has no
// data for: declared, they would mount and ask for actions closed to them, showing an error instead
// of a screen. Undeclared, their addresses fall to the catch-all at the end of the list and lead
// home.
const PUBLIC_EXCLUDED_ROUTE_NAMES = new Set([
	ROUTE_NAME_SEARCH,
	ROUTE_NAME_SHARED,
	ROUTE_NAME_ARCHIVE,
	ROUTE_NAME_RECYCLE_BIN,
]);

export const routes: RouteConfig[] = [
	{
		path: '/',
		name: ROUTE_NAME_HOME,
		component: HomePage,
	},
	{
		path: '/search/',
		name: ROUTE_NAME_SEARCH,
		component: SearchPage,
		props: (route) => ({ query: String(route.query.q ?? '') }),
	},
	{
		path: '/shared/',
		name: ROUTE_NAME_SHARED,
		component: SharedPage,
	},
	{
		path: '/archive/',
		name: ROUTE_NAME_ARCHIVE,
		component: ArchivePage,
	},
	{
		path: '/recyclebin/',
		name: ROUTE_NAME_RECYCLE_BIN,
		component: RecycleBinPage,
	},
	{
		path: '/document/:id(\\d+)/',
		name: ROUTE_NAME_DOCUMENT,
		component: DocumentPage,
		props: (route) => ({ documentId: Number(route.params.id) }),
	},
	{
		path: '/document/:id(\\d+)',
		redirect: (to) => ({
			name: ROUTE_NAME_DOCUMENT,
			params: { id: to.params.id },
			hash: to.hash,
			query: to.query,
		}),
	},
	{
		path: '/workspace/:id(\\d+)/',
		name: ROUTE_NAME_WORKSPACE,
		component: WorkspacePage,
		props: (route) => ({ collectionId: Number(route.params.id) }),
	},
	{
		path: '/workspace/:id(\\d+)',
		redirect: (to) => ({
			name: ROUTE_NAME_WORKSPACE,
			params: { id: to.params.id },
			hash: to.hash,
			query: to.query,
		}),
	},
	{
		path: '/:pathMatch(.*)*',
		redirect: { name: ROUTE_NAME_HOME },
	},
];

// The route set is not forked: the public circuit gets the same list minus four declarations, so the
// paths inside the base stay the same in both circuits.
//
// The one screen that cannot survive the move is the home page: it lists the knowledge bases of an
// account, and a visitor has neither an account nor a second base. Left as it is, `/pub/note/{token}/`
// - the very address the moderator copies out of the popup - opens an empty content area. So in the
// public circuit the home route is not a page but a redirect to the one base the link opens, and
// every other way home (the root of the breadcrumb, the catch-all below) lands there with it.
export function createRoutes(publicMode: boolean = false, publicCollectionId: number = 0): RouteConfig[]
{
	if (!publicMode)
	{
		return routes;
	}

	const publicRoutes = routes.filter((route) => !PUBLIC_EXCLUDED_ROUTE_NAMES.has(route.name));
	if (!(publicCollectionId > 0))
	{
		return publicRoutes;
	}

	return publicRoutes.map((route) => (route.name === ROUTE_NAME_HOME
		? {
			path: route.path,
			name: route.name,
			redirect: { name: ROUTE_NAME_WORKSPACE, params: { id: String(publicCollectionId) } },
		}
		: route
	));
}
