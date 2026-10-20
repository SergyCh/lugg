import { PageManager } from '../../../../../../../../../dev/janative/api';

export interface UsersFloatingBannerProps {
	testId: string,
	layout: PageManager,
	onLayout?: (params: { height: number }) => void,
}

export interface CollapsedInviteButtonProps {
	testId: string,
	onClick: () => void,
}
