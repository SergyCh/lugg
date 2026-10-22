import { PageManager } from '../../../../../../../dev/janative/api';

export type DemoActivationDescriptionOptions = {
	testId?: string,
	showPurchaseCta?: boolean,
};

export type DemoActivationDescriptionProps = DemoActivationDescriptionOptions & {
	layout: PageManager,
	parentWidget: PageManager,
};

export type DemoActivationDescriptionState = {
	isActivating: boolean,
};
