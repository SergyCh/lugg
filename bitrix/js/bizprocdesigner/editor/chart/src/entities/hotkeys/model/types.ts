/**
 * One action of the editor as the catalog declares it. A record carries no caption of its own: the
 * name of the action is the phrase behind `labelKey`, and the caption of a combo is formatted by
 * `formatComboCaption()` of `ui.block-diagram`.
 */
export type EditorAction = {
	// Stable between versions: this is what a saved personal binding names.
	id: string,
	// Id of a group declared in EDITOR_ACTION_GROUPS. An action of an undeclared group is not rendered.
	group: string,
	labelKey: string,
	// Canonical combo the action ships with, null when it ships without one.
	defaultCombo: string | null,
	// Whether the settings panel may hand the action another combo.
	isReassignable: boolean,
};

export type EditorActionGroup = {
	id: string,
	labelKey: string,
};
