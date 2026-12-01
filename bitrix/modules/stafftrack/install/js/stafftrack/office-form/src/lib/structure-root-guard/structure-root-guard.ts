import { type BaseEvent } from 'main.core.events';
import { type Dialog, type Item, type ItemNode } from 'ui.entity-selector';

const STRUCTURE_ENTITY_ID = 'structure-node';
const STRUCTURE_TREE_TAB_ID = 'structure-departments-tab';
const FLAT_ID_SUFFIX = ':F';

function getRootIds(dialog: Dialog): string[]
{
	const tab = dialog.getTab(STRUCTURE_TREE_TAB_ID);
	if (tab === null)
	{
		return [];
	}

	return tab.getRootNode().getChildren().getAll().map((node: ItemNode) => String(node.getItem().getId()));
}

// The server refuses the structure root and its flat variant, yet the structure provider offers the flat one
// in the tree and leaves the root to the local search. The root node stays in the tree to open the departments
export function guardStructureRoot(dialog: Dialog): void
{
	let guardedIds: string[] = [];

	dialog.subscribe('onLoad', () => {
		const rootIds = getRootIds(dialog);
		rootIds.forEach((rootId: string) => {
			dialog.removeItem(dialog.getItem([STRUCTURE_ENTITY_ID, `${rootId}${FLAT_ID_SUFFIX}`]));
			dialog.getItem([STRUCTURE_ENTITY_ID, rootId])?.setSearchable(false);
		});

		guardedIds = rootIds.flatMap((rootId: string) => [rootId, `${rootId}${FLAT_ID_SUFFIX}`]);
	});

	dialog.subscribe('Item:onBeforeSelect', (event: BaseEvent) => {
		const { item }: { item: Item } = event.getData();
		if (item.getEntityId() === STRUCTURE_ENTITY_ID && guardedIds.includes(String(item.getId())))
		{
			event.preventDefault();
		}
	});
}
