/**
 * @module stafftrack/layout/check-in-v3/office-form/src/file-field
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/file-field', (require, exports, module) => {
	/* global include, MediaConverter */
	include('MediaConverter');

	const { Loc } = require('loc');
	const { Type } = require('type');
	const { Filesystem } = require('native/filesystem');
	const { FileFieldClass } = require('layout/ui/fields/file');
	const { AirCompactThemeField } = require('layout/ui/fields/file/theme/air-compact');
	const { getMimeType } = require('utils/file');

	const MAX_PHOTOS = 10;

	const MEDIA_RESIZE_OPTIONS = Object.freeze({
		quality: 80,
		width: 1920,
		height: 1080,
	});

	// Same limit and frame as the check-in form, so the module keeps a single attachment policy.
	const IMAGE_MAX_SIDE = 1920;

	const OVERSIZE_RESIZE_OPTIONS = Object.freeze({
		quality: 90,
		width: IMAGE_MAX_SIDE,
		height: IMAGE_MAX_SIDE,
	});

	const PREVIEW_MAX_SIDE = 640;

	class OfficeFileFieldClass extends FileFieldClass
	{
		/**
		 * @public
		 */
		openFilePicker()
		{
			if (this.isReadOnly())
			{
				return;
			}

			// The picker limits a single pick, so it gets what is left of the limit, not the whole of it.
			const remainingCount = this.getRemainingCount();
			if (remainingCount === 0)
			{
				this.removeFocus().catch(console.error);

				return;
			}

			this.isShowImagePickerOpen = true;

			dialogs.showImagePicker(
				{
					settings: {
						resize: {
							targetWidth: -1,
							targetHeight: -1,
							sourceType: 1,
							encodingType: 0,
							mediaType: this.getMediaTypeId(this.getConfig().mediaType),
							allowsEdit: true,
							saveToPhotoAlbum: true,
							cameraDirection: 0,
						},
						maxAttachedFilesCount: String(remainingCount),
						previewMaxWidth: PREVIEW_MAX_SIDE,
						previewMaxHeight: PREVIEW_MAX_SIDE,
						attachButton: {
							items: [
								{
									id: 'mediateka',
									name: Loc.getMessage('FIELDS_FILE_MEDIATEKA'),
								},
								{
									id: 'camera',
									name: Loc.getMessage('FIELDS_FILE_CAMERA'),
								},
							],
						},
					},
				},
				(data) => {
					this.isShowImagePickerOpen = false;

					this.removeFocus()
						.then(() => this.onAddFile(data))
						.catch(console.error);
				},
				() => {
					this.isShowImagePickerOpen = false;

					this.removeFocus();
				},
			);
		}

		getRemainingCount()
		{
			return Math.max(0, MAX_PHOTOS - this.getValue().length);
		}

		async onAddFile(addedFiles)
		{
			const preparedFiles = await this.resolveICloudFiles(addedFiles);

			// The picker may hand over more files than maxAttachedFilesCount allowed.
			super.onAddFile(
				Array.isArray(preparedFiles)
					? preparedFiles.slice(0, this.getRemainingCount())
					: preparedFiles,
			);
		}

		async resolveICloudFiles(files)
		{
			if (
				!Array.isArray(files)
				|| Application.getPlatform() !== 'ios'
				|| !Type.isFunction(MediaConverter.getUrliCloudFile)
			)
			{
				return files;
			}

			return Promise.all(files.map((file) => this.resolveICloudFile(file)));
		}

		async resolveICloudFile(file)
		{
			const url = file?.url ?? '';
			if (!url.startsWith('icloudimage://'))
			{
				return file;
			}

			try
			{
				const iCloudFile = await MediaConverter.getUrliCloudFile(url);
				const localUrl = iCloudFile?.url;
				if (!Type.isStringFilled(localUrl))
				{
					return file;
				}

				const fileInfo = await Filesystem.getFile(localUrl);

				return {
					...file,
					url: localUrl,
					name: fileInfo?.name ?? file.name,
					type: fileInfo?.type ?? file.type,
					size: fileInfo?.size ?? file.size,
				};
			}
			catch (error)
			{
				// eslint-disable-next-line no-console -- the photo is still uploaded by its original url
				console.warn('OfficeFileField: failed to resolve iCloud file', error);

				return file;
			}
		}

		/**
		 * `width` and `height` are optional in the picker contract: an image without them is left
		 * as it is, since an unconditional frame would re-encode images already within the limit.
		 *
		 * @param {FileFieldUploadingItem} file
		 * @return {FileFieldUploadTask}
		 */
		createFileUploadTask(file)
		{
			const task = super.createFileUploadTask(file);

			if (task.resize)
			{
				return task;
			}

			// The native converter keeps only the first frame of a gif, so the animation would be lost.
			if (!task.mimeType.startsWith('image/') || task.mimeType === 'image/gif')
			{
				return task;
			}

			const { width, height } = file;
			if (!Type.isNumber(width) || !Type.isNumber(height) || width <= 0 || height <= 0)
			{
				return task;
			}

			if (width <= IMAGE_MAX_SIDE && height <= IMAGE_MAX_SIDE)
			{
				return task;
			}

			task.resize = OVERSIZE_RESIZE_OPTIONS;

			return task;
		}

		getResizeOptions(type)
		{
			const mimeType = getMimeType(type);
			if (mimeType === 'image/heic' || mimeType === 'image/heif')
			{
				return MEDIA_RESIZE_OPTIONS;
			}

			return null;
		}
	}

	const OfficeFileField = AirCompactThemeField(OfficeFileFieldClass);

	module.exports = { OfficeFileField };
});
