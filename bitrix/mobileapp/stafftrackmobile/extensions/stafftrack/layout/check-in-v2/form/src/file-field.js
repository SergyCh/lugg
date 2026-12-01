/**
 * @module stafftrack/layout/check-in-v2/form/src/file-field
 */
jn.define('stafftrack/layout/check-in-v2/form/src/file-field', (require, exports, module) => {
	/* global include, MediaConverter */
	include('MediaConverter');

	const { Type } = require('type');
	const { Filesystem } = require('native/filesystem');
	const { FileFieldClass } = require('layout/ui/fields/file');
	const { AirCompactThemeField } = require('layout/ui/fields/file/theme/air-compact');
	const { getMimeType } = require('utils/file');

	const MEDIA_RESIZE_OPTIONS = Object.freeze({
		quality: 80,
		width: 1920,
		height: 1080,
	});

	// Check-in own limit: larger images are downscaled on the device before upload.
	// The server keeps its own default (ui: FileUploader\Configuration) as the last line of defence.
	const CHECKIN_IMAGE_MAX_SIDE = 1920;

	const OVERSIZE_RESIZE_OPTIONS = Object.freeze({
		quality: 90,
		width: CHECKIN_IMAGE_MAX_SIDE,
		height: CHECKIN_IMAGE_MAX_SIDE,
	});

	class CheckInFileFieldClass extends FileFieldClass
	{
		async onAddFile(addedFiles)
		{
			const preparedFiles = await this.resolveICloudFiles(addedFiles);
			super.onAddFile(preparedFiles);

			this.getConfig()?.onAddFile?.(preparedFiles);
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
			const isiCloudFile = url.startsWith('icloudvideo://') || url.startsWith('icloudimage://');
			if (!isiCloudFile)
			{
				return file;
			}

			try
			{
				const iCloudFile = await MediaConverter.getUrliCloudFile(url);
				const fileInfo = await Filesystem.getFile(iCloudFile.url);

				return {
					...file,
					name: fileInfo?.name ?? file.name,
					type: fileInfo?.type ?? file.type,
					size: fileInfo?.size ?? file.size,
				};
			}
			catch (error)
			{
				console.warn('CheckInFileField: failed to resolve iCloud file', error);

				return file;
			}
		}

		/**
		 * The frame is decided by the actual pixel size of the picked file. `width` and `height` come
		 * from the image picker (`diskmobile`: `disk/uploader/types/uploader-task.d.ts`), which declares
		 * both as optional, and `FileFieldItem` does not declare them at all - so a file may well arrive
		 * without them. Such a file is deliberately left alone: an unconditional frame would re-encode
		 * images already within the limit and make them heavier instead of lighter.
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

			// A gif is left as it is: the native converter re-encodes it into a single frame and the
			// animation is lost - the same exclusion the platform makes in `layout/postform/utils`.
			if (!task.mimeType.startsWith('image/') || task.mimeType === 'image/gif')
			{
				return task;
			}

			const { width, height } = file;
			if (!Type.isNumber(width) || !Type.isNumber(height) || width <= 0 || height <= 0)
			{
				// eslint-disable-next-line no-console -- the missing size is the open question of the fix
				console.warn('Check-in file field: image size is unknown, no frame is set', { width, height });

				return task;
			}

			if (width <= CHECKIN_IMAGE_MAX_SIDE && height <= CHECKIN_IMAGE_MAX_SIDE)
			{
				return task;
			}

			task.resize = OVERSIZE_RESIZE_OPTIONS;

			return task;
		}

		getResizeOptions(type)
		{
			// stafftrackmobile: 0244771:
			// mobile: 0177829:
			const mimeType = getMimeType(type);
			if (
				mimeType === 'image/heic'
				|| mimeType === 'image/heif'
				|| mimeType.startsWith('video/')
			)
			{
				return MEDIA_RESIZE_OPTIONS;
			}

			return null;
		}
	}

	const CheckInFileField = AirCompactThemeField(CheckInFileFieldClass);

	module.exports = { CheckInFileField };
});
