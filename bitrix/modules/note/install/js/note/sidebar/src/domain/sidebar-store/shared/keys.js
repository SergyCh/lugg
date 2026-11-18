export function normalizeParentId(parentId: mixed): number | null
{
	if (parentId === null || parentId === undefined || parentId === '')
	{
		return null;
	}

	const normalized = Number(parentId);

	return Number.isFinite(normalized) ? normalized : null;
}

export function keyOf(collectionId: number, parentId: number | null = null): string
{
	const normalizedCollectionId = Number(collectionId);
	const normalizedParentId = normalizeParentId(parentId);

	return `${normalizedCollectionId}:${normalizedParentId === null ? 'root' : normalizedParentId}`;
}

// Accessible-tree ("Shared with me") branch namespace. The `shared:` prefix keeps these keys from
// ever colliding with the regular collection branches living in the parallel docsByParent store.
export function sharedKey(collectionId: number, parentId: number | null = null): string
{
	const normalizedCollectionId = Number(collectionId);
	const normalizedParentId = normalizeParentId(parentId);

	return `shared:${normalizedCollectionId}:${normalizedParentId === null ? 'root' : normalizedParentId}`;
}

export function sharedRootKey(collectionId: number): string
{
	return sharedKey(collectionId, null);
}
