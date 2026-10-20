import { BaseMenu } from 'im.v2.lib.menu';

import { type ImModelRecentItem } from 'im.v2.model';

// @vue/component
// Keyboard context menu for list rows. Any list that renders BaseRecentList and owns a
// `contextMenuManager` (a BaseMenu subclass) gets the keyboard path by adding this mixin and binding
// `@itemContextMenu="onItemContextMenu"`. The mouse path stays in each list's own onItemRightClick.
export const ItemContextMenuMixin = {
	methods: {
		onItemContextMenu(payload: { item: ImModelRecentItem, anchor: HTMLElement })
		{
			const { item, anchor } = payload;

			const context = {
				dialogId: item.dialogId,
				recentItem: item,
			};

			// Keyboard: anchor the menu to the focused row element itself.
			this.contextMenuManager.openMenu(context, anchor);
			this.returnFocusAfterMenuClose(anchor);
		},
		returnFocusAfterMenuClose(anchor: HTMLElement)
		{
			// With an active focus trap the popup captures the opener and restores focus to it on
			// close by itself, so subscribing here as well would move focus twice. The trap is
			// opt-in (useFocusTrapInDialogs) and off by default in production, where we restore it.
			const focusTrap = this.contextMenuManager.menuInstance?.getPopup()?.getFocusTrap() ?? null;
			if (focusTrap !== null)
			{
				return;
			}

			// subscribeOnce auto-removes the listener after the first close, so repeated keyboard
			// opens never accumulate subscriptions (both re-open and unmount emit close).
			this.contextMenuManager.subscribeOnce(BaseMenu.events.close, () => {
				anchor.focus();
			});
		},
	},
};
