/* eslint-disable */
type OfficeSelectorOpenOptions = {
	multiple?: boolean;
	selectedIds?: number[];
	excludedIds?: number[];
	targetNode?: HTMLElement;
};

type OfficeSelectorItem = {
	id: number;
	title: string;
};

type OfficeSelectorPermissions = {
	canCreate: boolean;
};

declare namespace BX.Stafftrack {
	class OfficeSelector {
		open(options?: OfficeSelectorOpenOptions): Promise<OfficeSelectorItem[]>;
		choose(options?: OfficeSelectorOpenOptions): Promise<OfficeSelectorItem[] | null>;
		close(): void;
		protected createDialog(options: BX.UI.EntitySelector.DialogOptions): BX.UI.EntitySelector.Dialog;
	}

	const OFFICE_ENTITY_ID = "stafftrack-office";

	class OfficeSelectorAccessError extends Error {
		readonly code: string;
		constructor(code: string);
	}

	const OFFICE_SELECTOR_NETWORK_ERROR = "NETWORK_ERROR";
}
