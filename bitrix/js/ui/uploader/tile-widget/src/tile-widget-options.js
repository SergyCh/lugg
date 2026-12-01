import type { BaseEvent } from 'main.core.events';
import type { BitrixVueComponentProps } from 'ui.vue3';

import type { TileWidgetSlot } from './tile-widget-slot';

export type TileWidgetOptions = {
	slots?: Object<$Values<TileWidgetSlot>, BitrixVueComponentProps>,
	showSettingsButton?: boolean,
	showItemMenuButton?: boolean,
	autoCollapse?: boolean,
	enableDropzone?: boolean,
	insertIntoText?: boolean,
	events?: Object<string, (event: BaseEvent) => {}>,
	hideDropArea: boolean,
	compact: boolean,
	readonly: boolean,
	removeFromServer?: boolean,
	forceDisableSelection?: boolean,
	// The visible label of the field without the required mark; it goes into the name of the file list as text.
	fieldLabel?: string,
};
