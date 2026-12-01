/* eslint-disable */
type OfficesTileOptions = {
	count: number;
	url: string;
};

declare namespace BX.Stafftrack {
	class OfficesTile {
		constructor(options: OfficesTileOptions);
		static create(options: OfficesTileOptions): OfficesTile | null;
		getLayout(): HTMLElement;
	}
}
