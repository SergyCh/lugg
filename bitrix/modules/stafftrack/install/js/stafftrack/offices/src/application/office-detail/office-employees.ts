import { Dom, Event, Extension, Loc, Tag, Text, Type } from 'main.core';
import { SidePanel } from 'main.sidepanel';
import { AvatarRound } from 'ui.avatar';
import { Circle, Line } from 'ui.system.skeleton';
import 'main.polyfill.intersectionobserver';

import { type OfficeEmployeesPage, type OfficePresence, type SearchEmployee } from '../../lib/api/office-api';

export type OfficeEmployeesLoader = (afterUserId: number) => Promise<OfficeEmployeesPage | null>;

export type OfficeEmployeesOptions = {
	hasMore?: boolean,
	loadMore?: OfficeEmployeesLoader,
	signal?: AbortSignal,
};

const EMPLOYEES_TEST_ID = 'stafftrack-offices-detail-employees';
const LOAD_MORE_TEST_ID = 'stafftrack-offices-detail-employees-more';
const SKELETON_NAME_WIDTH = 160;
const SKELETON_NAME_HEIGHT = 14;
const SKELETON_RADIUS = 4;
const EMPLOYEE_TEST_ID = 'stafftrack-offices-detail-employee';
const EMPLOYEE_NAME_TEST_ID = 'stafftrack-offices-detail-employee-name';
const PRESENCE_TEST_ID = 'stafftrack-offices-detail-presence';
const AVATAR_SIZE = 28;
const EXTENSION_NAME = 'stafftrack.offices';
const PATH_TO_USER_SETTING = 'pathToUser';
const USER_ID_PLACEHOLDER = '#USER_ID#';
const OPEN_KEYS: ReadonlySet<string> = new Set(['Enter', ' ', 'Spacebar']);
const PRESENCE_MESSAGE_ID: Record<OfficePresence, string> = Object.freeze({
	present: 'STAFFTRACK_OFFICES_DETAIL_PRESENCE_PRESENT',
	absent: 'STAFFTRACK_OFFICES_DETAIL_PRESENCE_ABSENT',
	unknown: 'STAFFTRACK_OFFICES_DETAIL_PRESENCE_UNKNOWN',
});

function getPresenceText(presence: OfficePresence | null): string
{
	const messageId = presence === null ? undefined : PRESENCE_MESSAGE_ID[presence];

	return messageId === undefined ? '' : (Loc.getMessage(messageId) ?? '');
}

function renderPresence(presence: OfficePresence | null): HTMLElement | null
{
	const text = getPresenceText(presence);

	if (text === '')
	{
		return null;
	}

	const modifier = presence === 'present' ? ' --present' : '';

	return Tag.render`
		<div class="stafftrack-offices-detail__presence${modifier}" data-testid="${PRESENCE_TEST_ID}">
			${text}
		</div>
	`;
}

function getPathToUser(): string
{
	const pathToUser = Extension.getSettings(EXTENSION_NAME).get(PATH_TO_USER_SETTING);

	return Type.isStringFilled(pathToUser) ? pathToUser : '';
}

function getProfileUrl(pathToUser: string, employeeId: number): string
{
	if (pathToUser === '' || !Number.isInteger(employeeId) || employeeId <= 0)
	{
		return '';
	}

	return pathToUser.replaceAll(USER_ID_PLACEHOLDER, String(employeeId));
}

function bindProfileOpening(row: HTMLElement, employee: SearchEmployee, pathToUser: string): void
{
	const profileUrl = getProfileUrl(pathToUser, employee.id);

	if (profileUrl === '')
	{
		return;
	}

	const label = [employee.name, getPresenceText(employee.presence)].filter((part) => part !== '').join(', ');
	const openProfile = (): void => {
		SidePanel.Instance.open(profileUrl);
	};

	Dom.addClass(row, '--interactive');
	Dom.attr(row, { role: 'button', tabindex: '0', 'aria-label': label });
	Event.bind(row, 'click', openProfile);
	Event.bind(row, 'keydown', (event: KeyboardEvent) => {
		if (!OPEN_KEYS.has(event.key))
		{
			return;
		}

		event.preventDefault();
		openProfile();
	});
}

function renderEmployee(employee: SearchEmployee, pathToUser: string): HTMLElement
{
	const avatar = new AvatarRound({
		userName: employee.name,
		userpicPath: Type.isStringFilled(employee.avatar) ? employee.avatar : undefined,
		size: AVATAR_SIZE,
	});

	const row = Tag.render`
		<div class="stafftrack-offices-detail__employee" data-testid="${EMPLOYEE_TEST_ID}">
			${avatar.getContainer()}
			<div
				class="stafftrack-offices-detail__employee-name"
				data-testid="${EMPLOYEE_NAME_TEST_ID}"
			>${Text.encode(employee.name)}</div>
			${renderPresence(employee.presence)}
		</div>
	`;

	bindProfileOpening(row, employee, pathToUser);

	return row;
}

function namedOnly(employees: SearchEmployee[]): SearchEmployee[]
{
	return (Array.isArray(employees) ? employees : []).filter((employee) => Type.isStringFilled(employee?.name));
}

function lastUserId(employees: SearchEmployee[]): number
{
	return employees.reduce((last, employee) => Math.max(last, employee.id), 0);
}

function renderLoadMore(): HTMLElement
{
	return Tag.render`
		<div class="stafftrack-offices-detail__employee --loading" data-testid="${LOAD_MORE_TEST_ID}" aria-busy="true">
			${Circle(AVATAR_SIZE)}
			${Line(SKELETON_NAME_WIDTH, SKELETON_NAME_HEIGHT, SKELETON_RADIUS)}
		</div>
	`;
}

class OfficeEmployeesPaging
{
	#loadMore: OfficeEmployeesLoader;
	#pathToUser: string;
	#afterUserId: number;
	#hasMore: boolean = true;
	#isLoading: boolean = false;
	#isStopped: boolean = false;
	#sentinel: HTMLElement;
	#observer: IntersectionObserver;

	constructor(
		list: HTMLElement,
		employees: SearchEmployee[],
		loadMore: OfficeEmployeesLoader,
		pathToUser: string,
		signal: AbortSignal | null,
	)
	{
		this.#loadMore = loadMore;
		this.#pathToUser = pathToUser;
		this.#afterUserId = lastUserId(employees);
		this.#sentinel = renderLoadMore();
		Dom.append(this.#sentinel, list);
		this.#observer = new IntersectionObserver(this.#handleIntersection, { root: list });
		this.#observer.observe(this.#sentinel);
		if (signal?.aborted)
		{
			this.#stop();
		}
		else if (signal)
		{
			Event.bindOnce(signal, 'abort', this.#stop);
		}
	}

	#stop = (): void => {
		this.#isStopped = true;
		this.#observer.disconnect();
	};

	#handleIntersection = (records: IntersectionObserverEntry[]): void => {
		if (records.some((record) => record.isIntersecting))
		{
			void this.#loadPage();
		}
	};

	async #loadPage(): Promise<void>
	{
		if (this.#isLoading || !this.#hasMore || this.#isStopped)
		{
			return;
		}

		this.#isLoading = true;
		const page = await this.#loadMore(this.#afterUserId);
		this.#isLoading = false;

		if (page === null || this.#isStopped)
		{
			return;
		}

		const rows = namedOnly(page.employees);
		rows.forEach((employee) => Dom.insertBefore(renderEmployee(employee, this.#pathToUser), this.#sentinel));
		this.#afterUserId = Math.max(page.nextAfterUserId, lastUserId(rows), this.#afterUserId);
		this.#hasMore = page.hasMore;

		if (this.#hasMore)
		{
			this.#observer.unobserve(this.#sentinel);
			this.#observer.observe(this.#sentinel);
		}
		else
		{
			this.#finish();
		}
	}

	#finish(): void
	{
		this.#stop();
		Dom.remove(this.#sentinel);
	}
}

export function createOfficeEmployees(
	employees: SearchEmployee[],
	options: OfficeEmployeesOptions = {},
): HTMLElement | null
{
	const rows = namedOnly(employees);

	if (rows.length === 0)
	{
		return null;
	}

	const pathToUser = getPathToUser();
	const list = Tag.render`
		<div class="stafftrack-offices-detail__employees" data-testid="${EMPLOYEES_TEST_ID}">
			${rows.map((employee) => renderEmployee(employee, pathToUser))}
		</div>
	`;

	if (options.hasMore === true && Type.isFunction(options.loadMore))
	{
		new OfficeEmployeesPaging(list, rows, options.loadMore, pathToUser, options.signal ?? null);
	}

	return list;
}
