import { Type } from 'main.core';
import { VueUploaderWidget } from 'ui.uploader.vue';

import { TileWidgetComponent } from './components/tile-widget-component';

import type { UploaderOptions } from 'ui.uploader.core';
import type { TileWidgetOptions } from './tile-widget-options';

/**
 * @memberof BX.UI.Uploader
 */
export default class TileWidget extends VueUploaderWidget
{
	constructor(uploaderOptions: UploaderOptions, tileWidgetOptions: TileWidgetOptions)
	{
		const widgetOptions = Type.isPlainObject(tileWidgetOptions) ? Object.assign({}, tileWidgetOptions) : {};
		super(uploaderOptions, widgetOptions);
	}

	defineComponent(): ?Function
	{
		return TileWidgetComponent;
	}

	/**
	 * Runs a consumer action with files without announcing it to screen readers.
	 *
	 * The action runs synchronously once; its result is returned and its exception is rethrown.
	 * Only files added or removed before the action returns are kept quiet: anything that happens
	 * later (after a promise the action returned, for example) is announced as usual.
	 * File and uploader errors are announced inside the action too.
	 */
	runQuietly(action: () => any): any
	{
		const root = this.getRootComponent();
		if (root === null)
		{
			return action();
		}

		root.enterQuietScope();

		try
		{
			return action();
		}
		finally
		{
			root.leaveQuietScope();
		}
	}
}
