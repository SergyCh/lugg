import { SubscriptionData, TariffPlateProps } from '../../types';

type PageManager = TariffPlateProps['layout'];

export type SubscriptionDescriptionOptions = {
	subscription?: SubscriptionData,
	testId?: string,
};

export type SubscriptionDescriptionProps = SubscriptionDescriptionOptions & {
	layout: PageManager,
	parentWidget: PageManager,
};

export type SubscriptionDescriptionState = {
	isActivating: boolean,
};
