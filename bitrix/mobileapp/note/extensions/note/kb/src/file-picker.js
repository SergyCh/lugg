/**
 * @module note/kb/src/file-picker
 */
jn.define('note/kb/src/file-picker', (require, exports, module) => {
	const { Loc } = require('loc');

	// How many files one visit to the picker may bring back. Nothing else counts them for us: the
	// ceiling of the document and the ceiling of the size live on the server and answer later.
	const MAX_FILES_PER_PICK = 100;

	const PREVIEW_MAX_SIDE = 120;

	// Every kind of file, the same value the neighbours pass for an attachment of any type.
	const MEDIA_TYPE_ANY = 2;

	// The list of Disk is a screen of the app, not ours: the picker opens it by address and brings the
	// chosen object back among its own elements.
	function buildDiskUrl()
	{
		return `/mobile/?mobile_action=disk_folder_list&type=user&path=%2F&entityId=${env.userId}`;
	}

	function buildAttachItems(multiple)
	{
		return [
			{
				id: 'mediateka',
				name: Loc.getMessage('NOTE_KB_FILE_PICKER_GALLERY'),
			},
			{
				id: 'camera',
				name: Loc.getMessage('NOTE_KB_FILE_PICKER_CAMERA'),
			},
			{
				id: 'disk',
				name: Loc.getMessage('NOTE_KB_FILE_PICKER_DISK'),
				dataSource: {
					multiple,
					url: buildDiskUrl(),
				},
			},
		];
	}

	/**
	 * Shows the picker of the app: the one native call of the file path of the shell.
	 *
	 * The picker answers with two callbacks whose order is not defined and which may stand up to four
	 * seconds apart. Closing means the list left the screen, not that the reader is done, so nothing is
	 * sent from there and nothing waits for it: a cancel is a choice that never arrives.
	 *
	 * @param {object} options
	 * @param {boolean} [options.multiple] whether more than one file may come back
	 * @param {function(Array): void} options.onPick receives the elements of the picker as they are
	 */
	function showFilePicker({ multiple = true, onPick })
	{
		dialogs.showImagePicker(
			{
				settings: {
					resize: {
						// No downscaling of our own: what the reader chose is what goes to the server.
						targetWidth: -1,
						targetHeight: -1,
						sourceType: 1,
						encodingType: 0,
						mediaType: MEDIA_TYPE_ANY,
						allowsEdit: true,
						saveToPhotoAlbum: true,
						cameraDirection: 0,
					},
					editingMediaFiles: false,
					maxAttachedFilesCount: multiple ? MAX_FILES_PER_PICK : 1,
					previewMaxWidth: PREVIEW_MAX_SIDE,
					previewMaxHeight: PREVIEW_MAX_SIDE,
					attachButton: { items: buildAttachItems(multiple) },
				},
			},
			(items) => onPick(Array.isArray(items) ? items : []),
		);
	}

	module.exports = { showFilePicker, MAX_FILES_PER_PICK };
});
