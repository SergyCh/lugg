/**
 * @module stafftrack/layout/check-in-v3/tabs/offices/content/src/search-resolver
 */
jn.define('stafftrack/layout/check-in-v3/tabs/offices/content/src/search-resolver', (require, exports, module) => {
	const MIN_QUERY_LENGTH = 3;

	const normalizeQuery = (query) => String(query ?? '').trim().replaceAll(/\s+/g, ' ');

	const toComparable = (text) => text.toLocaleLowerCase().replaceAll('ё', 'е');

	function matchesOffice(office, query)
	{
		const words = toComparable(normalizeQuery(query)).split(' ').filter(Boolean);
		if (words.length === 0)
		{
			return false;
		}

		const title = toComparable(office.title ?? '');
		const address = toComparable(office.address?.value ?? '');

		return words.every((word) => title.includes(word) || address.includes(word));
	}

	const officeIdOf = (item) => (item.type === 'office' ? item.office.id : (item.office?.id ?? null));

	function resolveItem(item, notifyError)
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

	function resolveListItem(item, officeIds)
	{
		const view = resolveItem(item, false);
		if (view.kind !== 'single')
		{
			return view;
		}

		return { ...view, visibleOfficeIds: officeIds };
	}

	function resolveSearch(offices, query, employees)
	{
		const normalizedQuery = normalizeQuery(query);
		if (normalizedQuery.length < MIN_QUERY_LENGTH)
		{
			return { kind: 'all' };
		}

		const items = [
			...offices
				.filter((office) => matchesOffice(office, normalizedQuery))
				.map((office) => ({ type: 'office', office })),
			...(employees?.employees ?? []).map(({ employee, office }) => ({ type: 'employee', employee, office })),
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
			officeIds: [...new Set(items.map((item) => officeIdOf(item)).filter((id) => id !== null))],
			items,
			notifyError,
		};
	}

	module.exports = { MIN_QUERY_LENGTH, normalizeQuery, matchesOffice, resolveSearch, resolveListItem };
});
