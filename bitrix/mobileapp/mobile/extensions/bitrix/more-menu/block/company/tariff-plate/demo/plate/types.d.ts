import { TariffPlateProps } from '../../types';

type PageManager = TariffPlateProps['layout'];

export type DemoPlateProps = {
	layout: PageManager,
	/** Comes from tariff.cta: whether the demo drawer offers a purchase call to action. */
	showPurchaseCta: boolean,
	testId?: string,
};
