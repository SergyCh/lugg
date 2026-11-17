import { PageManager } from '../../../../../../../../mobile/dev/janative/api';

type DialogSheetOptions = {
	title: string,
	component: (layoutWidget: object) => LayoutComponent,
	height: number,
	parentWidget: PageManager
};

export { DialogSheetOptions };
