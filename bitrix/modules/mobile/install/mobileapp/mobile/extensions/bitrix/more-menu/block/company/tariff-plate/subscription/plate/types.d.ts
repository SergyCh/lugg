import { SubscriptionData, TariffPlateProps } from '../../types';

type PageManager = TariffPlateProps['layout'];

export type SubscriptionPlateProps = {
	layout: PageManager,
	subscription?: SubscriptionData,
	testId?: string,
};
