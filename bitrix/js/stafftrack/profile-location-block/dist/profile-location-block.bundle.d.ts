/* eslint-disable */
type LocationBlock = {
	mode: string;
	officeId: number | null;
	officeTitle: string | null;
	address: string | null;
	time: number | null;
	dateCreate: string | null;
	timezoneOffset: number | null;
	snapshotUrl: string | null;
	isRouteAvailable: boolean;
	mapUrl: string;
	avatarUrl?: string | null;
};

type ProfileLocationBlockOptions = {
	employeeId: number;
};

declare namespace BX.Stafftrack {
	class ProfileLocationBlock {
		constructor(container: HTMLElement, options: ProfileLocationBlockOptions);
		render(): Promise<boolean>;
	}
}
