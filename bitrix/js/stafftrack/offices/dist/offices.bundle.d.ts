/* eslint-disable */
type MapParams = {
	sourceCode: string;
	sourceParams: Record<string, unknown>;
	languageId: string;
	sourceLanguageId: string;
	mapCenter: {
		latitude: number;
		longitude: number;
	};
	focusOfficeId?: number | null;
	focusRouteUserId?: number | null;
	searchContainerId?: string;
	officeForm?: {
		isPhotoUploadAvailable: boolean;
	};
};

declare namespace BX.Stafftrack {
	class Offices {
		constructor(container: HTMLElement, params: MapParams);
		focusOffice(officeId: number): void;
		focusEmployeeRoute(userId: number): void;
		destroy(): void;
	}
}
