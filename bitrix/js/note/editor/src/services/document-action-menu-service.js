import { Type } from 'main.core';
import { ActionMenuService } from 'note.ui.action-menu';
import { App as PermissionsApp } from 'note.permissions';

const POPUP_CLASS = 'note-action-menu';

export class DocumentActionMenuService
{
	#service: ActionMenuService;
	#messages: Object;

	constructor(messages: Object)
	{
		this.#messages = messages || {};
		this.#service = new ActionMenuService({ popupClass: POPUP_CLASS });
	}

	destroy(): void
	{
		this.#service?.destroy?.();
	}

	isOpen(): boolean
	{
		return this.#service.isOpen();
	}

	open(documentId: number, bindElement: HTMLElement, context: Object = {}): void
	{
		const docId = Number(documentId);
		if (!Number.isInteger(docId) || docId <= 0 || !bindElement)
		{
			return;
		}

		const items = this.#buildMenuItems(docId, context);
		if (items.length === 0)
		{
			return;
		}

		this.#service.open(items, bindElement, {
			key: `document-${docId}`,
			popupClass: POPUP_CLASS,
			onClose: Type.isFunction(context?.onClose) ? context.onClose : null,
		});
	}

	// The settings section is appended in one place because #buildActionItems returns early
	// for the main/trashed/archived documents and each of those branches needs it too.
	#buildMenuItems(docId: number, context: Object): Array<Object>
	{
		const items = this.#buildActionItems(docId, context);
		const settingsItems = this.#buildSettingsItems(context);

		if (settingsItems.length === 0)
		{
			return items;
		}

		if (items.length > 0)
		{
			items.push({ separator: true });
		}

		return items.concat(settingsItems);
	}

	#buildSettingsItems(context: Object): Array<Object>
	{
		const onToggleFullWidth = typeof context?.onToggleFullWidth === 'function' ? context.onToggleFullWidth : null;
		if (!onToggleFullWidth)
		{
			return [];
		}

		// A personal, portal-wide preference rather than a property of this document, so it stays
		// available for the main document and in the trash/archive branches as well.
		return [
			{
				text: this.#messages.fullWidth ?? '',
				title: this.#messages.fullWidthHint ?? '',
				isSelected: Boolean(context?.isFullWidth),
				testId: 'note-doc-menu-full-width',
				onClick: onToggleFullWidth,
			},
		];
	}

	#buildActionItems(docId: number, context: Object): Array<Object>
	{
		const isMain = Boolean(context?.isMain);
		const isTrashed = Boolean(context?.isTrashed);
		const isArchived = Boolean(context?.isArchived);
		const canEditCollection = Boolean(context?.canEditCollection);
		const canManagePermissions = Boolean(context?.canManagePermissions);
		const canHardDelete = Boolean(context?.canHardDelete);
		const onCopyLink = typeof context?.onCopyLink === 'function' ? context.onCopyLink : null;
		const canEdit = Boolean(context?.canEdit);
		const onCopyMarkdown = typeof context?.onCopyMarkdown === 'function' ? context.onCopyMarkdown : null;
		const onDownload = typeof context?.onDownload === 'function' ? context.onDownload : null;
		const onImportMarkdown = typeof context?.onImportMarkdown === 'function' ? context.onImportMarkdown : null;
		const onArchive = typeof context?.onArchive === 'function' ? context.onArchive : null;
		const onDelete = typeof context?.onDelete === 'function' ? context.onDelete : null;
		const onHardDelete = typeof context?.onHardDelete === 'function' ? context.onHardDelete : null;
		const items = [];

		if (onCopyLink)
		{
			items.push({
				text: this.#messages.copyLink ?? '',
				iconModifier: 'o-link',
				testId: 'note-doc-menu-copy-link',
				onClick: onCopyLink,
			});
		}

		if (onCopyMarkdown)
		{
			items.push({
				text: this.#messages.copyMarkdown ?? '',
				iconModifier: 'o-copy',
				testId: 'note-doc-menu-copy-markdown',
				onClick: onCopyMarkdown,
			});
		}

		// Not gated by isTrashed/isArchived/canEditCollection: viewing the document page
		// already implies view access, and downloading is allowed for trashed/archived docs too.
		if (onDownload)
		{
			items.push({
				text: this.#messages.download ?? '',
				iconModifier: 'o-download',
				testId: 'note-doc-menu-download',
				onClick: onDownload,
			});
		}

		// The collection's main document (the "About" description) cannot be archived,
		// deleted, moved, or have its permissions managed - it lives and dies with the
		// collection. Expose only the safe, non-destructive actions (e.g. copy markdown).
		if (isMain)
		{
			return items;
		}

		// The return is not in this menu: inside a deleted or archived document it stands in the
		// header, where the edit button is on an ordinary one - under the same conditions, so nothing
		// is lost by leaving it out here. Only what destroys the document stays behind the dots.
		if (isTrashed)
		{
			if (canHardDelete && onHardDelete)
			{
				items.push({
					text: this.#messages.hardDelete ?? '',
					iconModifier: 'o-trashcan',
					danger: true,
					testId: 'note-doc-menu-hard-delete',
					onClick: onHardDelete,
				});
			}

			return items;
		}

		if (isArchived && canEditCollection)
		{
			if (onDelete)
			{
				items.push({
					text: this.#messages.delete ?? '',
					iconModifier: 'o-trashcan',
					danger: true,
					testId: 'note-doc-menu-delete',
					onClick: onDelete,
				});
			}

			return items;
		}

		if (!isArchived && canEdit && onImportMarkdown)
		{
			items.push({
				text: this.#messages.importMarkdown ?? '',
				iconModifier: 'o-share',
				testId: 'note-doc-menu-import-markdown',
				onClick: onImportMarkdown,
			});
		}

		if (!isArchived && canEditCollection && onArchive)
		{
			items.push({
				text: this.#messages.archive ?? '',
				iconModifier: 'o-box-with-lid',
				testId: 'note-doc-menu-archive',
				onClick: onArchive,
			});
		}

		if (!isArchived && canManagePermissions)
		{
			items.push({
				text: this.#messages.permissions ?? '',
				iconModifier: 'o-settings',
				testId: 'note-doc-menu-permissions',
				onClick: () => {
					void PermissionsApp.openDocumentPopup(docId);
				},
			});
		}

		if (!isArchived && canEditCollection && onDelete)
		{
			items.push({
				text: this.#messages.delete ?? '',
				iconModifier: 'o-trashcan',
				danger: true,
				testId: 'note-doc-menu-delete',
				onClick: onDelete,
			});
		}

		return items;
	}
}
