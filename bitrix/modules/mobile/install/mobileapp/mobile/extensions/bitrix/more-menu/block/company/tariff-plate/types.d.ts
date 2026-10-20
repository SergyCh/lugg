import { PageManager } from '../../../../../../../../dev/janative/api';

export interface TariffData {
	state: string,
	/** Backend tariff type code (DTO-01), e.g. license classification. */
	type: string,
	name: string,
	family: string,
	expireText: string | null,
	daysLeft: number | null,
	cta: boolean,
	/** Whether the demo tariff can still be activated; drives the demo-enable card. */
	isDemoAvailable: boolean,
}

export interface SubscriptionData {
	state: string,
	expireText: string | null,
	isDemoAvailable: boolean,
	cta: boolean,
}

export interface TariffPlateData {
	visible: boolean,
	tariff?: TariffData,
	subscription?: SubscriptionData,
}

export interface TariffPlateProps {
	layout: PageManager,
	tariffPlate: TariffPlateData | null,
	testId?: string,
}
