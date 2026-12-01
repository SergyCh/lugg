/**
 * @module stafftrack/layout/check-in-v3/description-editor/src/file-field
 */
jn.define('stafftrack/layout/check-in-v3/description-editor/src/file-field', (require, exports, module) => {
	/* global include, MediaConverter */
	include('MediaConverter');

	const { Loc } = require('loc');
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

	const PREVIEW_MAX_SIDE = 640;

	const UPLOAD_ENDPOINT = 'stafftrack.Internal.Integration.Disk.CheckInUploadController';

	const POSTER_TASK_ID_PREFIX = 'stafftrack-check-in-poster-';
	const POSTER_MIME_TYPE = 'image/jpeg';
	const FILE_EXTENSION_REGEXP = /\.[^./\\]+$/;

	const hasVideoPoster = (file) => (
		getMimeType(file?.type ?? '').startsWith('video/') && Type.isStringFilled(file?.previewUrl)
	);

	const buildPosterName = (videoName) => (
		`poster_${String(videoName ?? '').replace(FILE_EXTENSION_REGEXP, '')}.jpg`
	);

	/**
	 * Media normalization of the check-in attachments: the same behaviour the full form gets from
	 * `check-in-v3/form/src/file-field`. It is repeated here and not required from there, because
	 * the internal files of another extension must not be imported.
	 */
	class CheckInDescriptionFileFieldClass extends FileFieldClass
	{
		/**
		 * @public
		 */
		openFilePicker()
		{
			this.isShowImagePickerOpen = true;
			if (this.isReadOnly())
			{
				return;
			}

			const items = [
				{
					id: 'mediateka',
					name: Loc.getMessage('FIELDS_FILE_MEDIATEKA'),
				},
				{
					id: 'camera',
					name: Loc.getMessage('FIELDS_FILE_CAMERA'),
				},
			];

			if (this.isDiskEnabled())
			{
				items.push({
					id: 'disk',
					name: Loc.getMessage('FIELDS_FILE_B24_DISK_MSGVER_1'),
					dataSource: {
						multiple: this.isMultiple(),
						url: this.getConfig().disk.fileAttachPath,
					},
				});
			}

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
						maxAttachedFilesCount: (this.isMultiple() ? '100' : '1'),
						previewMaxWidth: PREVIEW_MAX_SIDE,
						previewMaxHeight: PREVIEW_MAX_SIDE,
						attachButton: { items },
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

		prepareFileUploadTasks(files)
		{
			const tasks = super.prepareFileUploadTasks(files);

			return [
				...tasks,
				...tasks.map((task) => this.createPosterUploadTask(task)).filter(Boolean),
			];
		}

		/**
		 * @param {FileFieldUploadTask} task
		 * @return {FileFieldUploadTask|null}
		 */
		createPosterUploadTask(task)
		{
			if (!hasVideoPoster(task.params))
			{
				return null;
			}

			const taskId = POSTER_TASK_ID_PREFIX + task.taskId;

			return {
				taskId,
				controller: task.controller,
				controllerOptions: task.controllerOptions,
				params: { id: taskId, uuid: this.uuid },
				name: buildPosterName(task.name),
				type: POSTER_MIME_TYPE,
				mimeType: POSTER_MIME_TYPE,
				url: task.params.previewUrl,
				resize: null,
				onDestroyEventName: task.onDestroyEventName,
			};
		}

		isOwnPosterUploadEvent(eventData)
		{
			const params = eventData?.file?.params;

			return params?.uuid === this.uuid
				&& Type.isStringFilled(params?.id)
				&& params.id.startsWith(POSTER_TASK_ID_PREFIX);
		}

		onUploadDone(id, eventData)
		{
			if (!this.isOwnPosterUploadEvent(eventData))
			{
				super.onUploadDone(id, eventData);

				return;
			}

			const { result, file } = eventData;
			if (result?.status !== 'success' || !Type.isStringFilled(result?.data?.token))
			{
				// eslint-disable-next-line no-console -- the poster is optional and stays out of the interface
				console.warn('CheckInDescriptionFileField: video poster upload rejected', result?.status);

				return;
			}

			const attachmentId = file.params.id.slice(POSTER_TASK_ID_PREFIX.length);

			this.applyPosterToken(attachmentId, result.data.token);
		}

		onUploadError(id, eventData)
		{
			if (!this.isOwnPosterUploadEvent(eventData))
			{
				super.onUploadError(id, eventData);

				return;
			}

			// eslint-disable-next-line no-console -- the poster is optional and stays out of the interface
			console.warn('CheckInDescriptionFileField: video poster upload failed', eventData?.error);
		}

		cancelFileUploadTask(file)
		{
			super.cancelFileUploadTask(file);

			if (!file?.id || !hasVideoPoster(file))
			{
				return;
			}

			this.getUploader().cancelTask(POSTER_TASK_ID_PREFIX + file.id);
		}

		applyPosterToken(attachmentId, posterToken)
		{
			const files = this.getValue();
			if (!files.some((file) => file?.id === attachmentId))
			{
				return;
			}

			this.handleChange(files.map((file) => (
				file?.id === attachmentId ? { ...file, posterToken } : file
			)));
		}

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

	const CheckInDescriptionFileField = AirCompactThemeField(CheckInDescriptionFileFieldClass);

	/**
	 * @param {LayoutWidget} parentWidget
	 * @return {object}
	 */
	const buildCheckInFileFieldConfig = (parentWidget) => ({
		parentWidget,
		uploadController: {
			endpoint: UPLOAD_ENDPOINT,
		},
		disk: {
			isDiskModuleInstalled: true,
			isWebDavModuleInstalled: true,
			fileAttachPath: `/mobile/?mobile_action=disk_folder_list&type=user&path=%2F&entityId=${env.userId}`,
		},
	});

	module.exports = {
		CheckInDescriptionFileField,
		CheckInDescriptionFileFieldClass,
		buildCheckInFileFieldConfig,
	};
});
