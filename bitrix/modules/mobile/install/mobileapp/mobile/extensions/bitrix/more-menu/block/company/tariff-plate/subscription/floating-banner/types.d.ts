import { SubscriptionData, TariffPlateProps } from '../../types';

type PageManager = TariffPlateProps['layout'];

export type SubscriptionFloatingBannerProps = {
	testId: string,
	layout: PageManager,
	subscription: SubscriptionData,
	onLayout?: (params: { height: number }) => void,
};
