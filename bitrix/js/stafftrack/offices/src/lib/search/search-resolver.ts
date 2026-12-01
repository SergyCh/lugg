import { type EmployeeSearchResult, type Office, type SearchEmployee } from '../api/office-api';
import { matchesOffice, MIN_QUERY_LENGTH, normalizeQuery } from './office-matcher';

type SearchOffice = { id: number, title: string };

export type SearchListItem =
	| { type: 'office', office: Office }
	| { type: 'employee', employee: SearchEmployee, office: SearchOffice | null }
;

export type SearchView =
	| { kind: 'all' }
	| { kind: 'unchanged', notifyError: true }
	| {
		kind: 'single',
		officeId: number,
		pinned: SearchEmployee | null,
		notifyError: boolean,
		visibleOfficeIds?: number[],
	}
	| { kind: 'list', officeIds: number[], items: SearchListItem[], notifyError: boolean }
	| { kind: 'empty', reason: 'none' | 'no_office' | 'dismissed' }
;

function officeIdOf(item: SearchListItem): number | null
{
	return item.type === 'office' ? item.office.id : (item.office?.id ?? null);
}

function resolveItem(item: SearchListItem, notifyError: boolean): SearchView
{
	const officeId = officeIdOf(item);
	if (officeId === null)
	{
		return { kind: 'empty', reason: 'no_office' };
	}

	return {
		kind: 'single',
		officeId,
		pinned: item.type === 'employee' ? item.employee : null,
		notifyError,
	};
}

export function resolveListItem(item: SearchListItem, officeIds: number[]): SearchView
{
	const view = resolveItem(item, false);

	return view.kind === 'single' ? { ...view, visibleOfficeIds: officeIds } : view;
}

export function resolveSearch(offices: Office[], query: string, employees: EmployeeSearchResult | null): SearchView
{
	const normalizedQuery = normalizeQuery(query);
	if (normalizedQuery.length < MIN_QUERY_LENGTH)
	{
		return { kind: 'all' };
	}

	const items: SearchListItem[] = [
		...offices
			.filter((office) => matchesOffice(office, normalizedQuery))
			.map((office): SearchListItem => ({ type: 'office', office })),
		...(employees?.employees ?? [])
			.map(({ employee, office }): SearchListItem => ({ type: 'employee', employee, office })),
	];
	const notifyError = employees === null;

	if (items.length === 0)
	{
		if (notifyError)
		{
			return { kind: 'unchanged', notifyError };
		}

		return { kind: 'empty', reason: employees.hasDismissed ? 'dismissed' : 'none' };
	}

	if (items.every((item) => officeIdOf(item) === null))
	{
		return { kind: 'empty', reason: 'no_office' };
	}

	if (items.length === 1)
	{
		return resolveItem(items[0], notifyError);
	}

	return {
		kind: 'list',
		officeIds: [...new Set(items.map((item) => officeIdOf(item)).filter((id): id is number => id !== null))],
		items,
		notifyError,
	};
}
