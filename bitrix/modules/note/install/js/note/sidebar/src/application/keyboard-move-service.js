export const KeyboardMove = Object.freeze({
	UP: 'up',
	DOWN: 'down',
	IN: 'in',
	OUT: 'out',
});

export type KeyboardMoveResult = {
	direction: string,
	title: string,
	targetTitle: string | null,
};

function toNullableInt(value: mixed): number | null
{
	const parsed = Number(value);

	return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

// The second way to move a row. The first one is the mouse, and until now it was the only one: a row
// says it is draggable, and a hand that never holds a mouse is left with a tree it cannot rearrange.
// Targets here are built from where the row stands among its neighbours, and the move itself goes
// through the same service the drag ends in - same checks, same request, same repair of the state.
export class KeyboardMoveService
{
	#store: Object;
	#documentDndService: Object;
	#collectionDndService: Object;

	constructor({ store, documentDndService, collectionDndService }: {
		store: Object,
		documentDndService: Object,
		collectionDndService: Object,
	})
	{
		this.#store = store;
		this.#documentDndService = documentDndService;
		this.#collectionDndService = collectionDndService;
	}

	async moveDocument(row: Object, direction: string): Promise<KeyboardMoveResult | null>
	{
		// The row that presses the key was drawn before the previous move, so where it stands now is
		// asked of the store and not of the press.
		const doc = this.#store.queries.findLoadedDocument(Number(row.collectionId), Number(row.id)) ?? row;
		const plan = this.#planDocumentMove(doc, direction);
		if (plan === null)
		{
			return null;
		}

		// A row that lands in a collapsed branch would vanish from under the focus that moved it, so the
		// branch is opened first - and opening it is also what loads the children the move is measured
		// against.
		if (plan.expand && !this.#store.state.expandedDocs[Number(plan.expand.id)])
		{
			await this.#store.actions.toggleDocExpanded(plan.expand);
		}

		const moved = await this.#documentDndService.moveDocument(doc, plan.target);
		if (!moved)
		{
			return null;
		}

		return { direction, title: String(doc.title ?? ''), targetTitle: plan.targetTitle };
	}

	// A knowledge base stands among its neighbours and nowhere else, so only up and down are its
	// directions - the same pair the block of favourites has.
	async moveCollection(rows: Array<Object>, row: Object, direction: string): Promise<KeyboardMoveResult | null>
	{
		const index = rows.findIndex((item) => Number(item.id) === Number(row.id));
		if (index < 0)
		{
			return null;
		}

		const neighbour = direction === KeyboardMove.UP ? rows[index - 1] : rows[index + 1];
		if (!neighbour)
		{
			return null;
		}

		const moved = await this.#collectionDndService.moveCollection(
			Number(row.id),
			Number(neighbour.id),
			direction === KeyboardMove.UP ? 'before' : 'after',
		);

		if (!moved)
		{
			return null;
		}

		return { direction, title: String(row.name ?? row.title ?? ''), targetTitle: null };
	}

	async moveFavorite(rows: Array<Object>, row: Object, direction: string): Promise<KeyboardMoveResult | null>
	{
		const index = rows.findIndex((item) => Number(item.id) === Number(row.id));
		if (index < 0)
		{
			return null;
		}

		const neighbour = direction === KeyboardMove.UP ? rows[index - 1] : rows[index + 1];
		if (!neighbour)
		{
			return null;
		}

		const moved = await this.#store.actions.moveFavoriteRow(
			Number(row.id),
			Number(neighbour.id),
			direction === KeyboardMove.UP ? 'before' : 'after',
		);

		// Nothing is announced for a move the server refused: the row is already back where it stood,
		// and a screen reader hearing "moved" would be the only one told otherwise.
		if (!moved)
		{
			return null;
		}

		return { direction, title: String(row.title ?? ''), targetTitle: null };
	}

	#planDocumentMove(doc: Object, direction: string): Object | null
	{
		const collectionId = Number(doc.collectionId);
		const parentId = toNullableInt(doc.parentId);

		if (direction === KeyboardMove.OUT)
		{
			return this.#planMoveOut(collectionId, parentId);
		}

		const siblings = this.#store.queries.getChildren(collectionId, parentId) ?? [];
		const index = siblings.findIndex((row) => Number(row.id) === Number(doc.id));
		if (index < 0)
		{
			return null;
		}

		if (direction === KeyboardMove.DOWN)
		{
			return this.#planAmongSiblings(collectionId, parentId, siblings[index + 1] ?? null, 'after');
		}

		const previous = siblings[index - 1] ?? null;
		if (direction === KeyboardMove.UP)
		{
			return this.#planAmongSiblings(collectionId, parentId, previous, 'before');
		}

		return direction === KeyboardMove.IN ? this.#planMoveIn(collectionId, previous) : null;
	}

	#planAmongSiblings(
		collectionId: number,
		parentId: number | null,
		neighbour: Object | null,
		placement: string,
	): Object | null
	{
		if (neighbour === null)
		{
			return null;
		}

		return {
			target: { collectionId, parentId, targetId: Number(neighbour.id), placement },
			targetTitle: null,
		};
	}

	#planMoveIn(collectionId: number, previous: Object | null): Object | null
	{
		if (previous === null)
		{
			return null;
		}

		return {
			target: {
				collectionId,
				parentId: Number(previous.id),
				targetId: Number(previous.id),
				placement: 'inside',
			},
			targetTitle: String(previous.title ?? ''),
			expand: previous,
		};
	}

	// Out of the parent means after it, among what the parent itself stands in.
	#planMoveOut(collectionId: number, parentId: number | null): Object | null
	{
		if (parentId === null)
		{
			return null;
		}

		const parent = this.#store.queries.findLoadedDocument(collectionId, parentId);

		return {
			target: {
				collectionId,
				parentId: parent ? toNullableInt(parent.parentId) : null,
				targetId: parentId,
				placement: 'after',
			},
			targetTitle: String(parent?.title ?? ''),
		};
	}
}
