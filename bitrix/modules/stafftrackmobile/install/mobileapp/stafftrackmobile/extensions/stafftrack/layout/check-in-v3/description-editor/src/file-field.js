/**
 * @module stafftrack/layout/check-in-v3/description-editor/src/file-field
 */
jn.define('stafftrack/layout/check-in-v3/description-editor/src/file-field', (require, exports, module) => {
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

	/**
	 * Media normalization of the check-in attachments: the same behaviour the full form gets from
	 * `check-in-v3/form/src/file-field`. It is repeated here and not required from there, because
	 * the internal files of another extension must not be imported.
	 */
	class CheckInDescriptionFileFieldClass extends FileFieldClass
	{
		cancelAllUploadTasks()
		{
			// The upload runs in the background context and does not depend on the editor, so it
			// is left to finish after the sheet is closed: the check-in is not sent yet and would
			// otherwise lose the attachment. A cancelled task reports nothing the field
			// understands anyway, so the file would stay uploading forever.
		}

		async onAddFile(addedFiles)
		{
			const preparedFiles = await this.resolveICloudFiles(addedFiles);
			super.onAddFile(preparedFiles);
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
				// eslint-disable-next-line no-console -- the fallback is diagnostic, not an error
				console.warn('CheckInDescriptionFileField: failed to resolve iCloud file', error);

				return file;
			}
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

	const CheckInDescriptionFileField = AirCompactThemeField(CheckInDescriptionFileFieldClass);

	module.exports = { CheckInDescriptionFileField };
});
