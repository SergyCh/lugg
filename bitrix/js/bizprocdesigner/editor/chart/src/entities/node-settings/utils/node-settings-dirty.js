import { type Port } from '../../../shared/types';
import { type NodeSettings } from '../types';

type NodeSettingsFormState = {
	nodeSettings: NodeSettings | null,
	prevSavedNodeSettings: NodeSettings | null,
	ports: Array<Port> | null,
	blockPorts: Array<Port> | null,
};

const isTextChanged = (value: ?string, prevValue: ?string): boolean => {
	return (value ?? '').trim() !== (prevValue ?? '').trim();
};

/**
 * Tells whether the complex node form holds unsaved changes.
 *
 * The base is prevSavedNodeSettings: the snapshot fetchNodeSettings() takes after every
 * auto-initialization and the one discardFormSettings() reverts to, so "dirty" means
 * "discarding would change something".
 *
 * The block itself is not a valid base for the title: node.title keeps the catalog default
 * of the node type and is not rewritten on rename, while nodeSettings.title stays empty
 * while the saved title equals that default.
 */
export const areNodeSettingsDirty = ({
	nodeSettings,
	prevSavedNodeSettings,
	ports,
	blockPorts,
}: NodeSettingsFormState): boolean => {
	if (!nodeSettings || !prevSavedNodeSettings)
	{
		return false;
	}

	return (ports ?? []).length !== (blockPorts ?? []).length
		|| isTextChanged(nodeSettings.title, prevSavedNodeSettings.title)
		|| isTextChanged(nodeSettings.description, prevSavedNodeSettings.description);
};
