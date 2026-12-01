import { type Office } from '../api/office-api';

export const MIN_QUERY_LENGTH = 3;

export function normalizeQuery(query: string): string
{
	return query.trim().replaceAll(/\s+/g, ' ');
}

function toComparable(text: string): string
{
	return text.toLocaleLowerCase().replaceAll('ё', 'е');
}

export function matchesOffice(office: Office, query: string): boolean
{
	const words = toComparable(normalizeQuery(query)).split(' ').filter(Boolean);
	if (words.length === 0)
	{
		return false;
	}

	const haystack = toComparable(`${office.title} ${office.address.value}`);

	return words.every((word) => haystack.includes(word));
}
