import { Type } from 'main.core';
import { type BaseEvent, EventEmitter } from 'main.core.events';
import { FileOrigin, FileStatus as UploaderFileStatus, isResizableImage, type UploaderFile, type UploaderError } from 'ui.uploader.core';
import { type Store } from 'ui.vue3.vuex';

import { type RestClient } from 'rest.client';

import { Core } from 'im.v2.application.core';
import { FileStatus, FileType, RestMethod } from 'im.v2.const';
import { Logger } from 'im.v2.lib.logger';
import { Notifier } from 'im.v2.lib.notifier';
import { runAction } from 'im.v2.lib.rest';
import { Utils } from 'im.v2.lib.utils';
import { type ImModelChat, type ImModelUser, type ImModelMessage } from 'im.v2.model';
import { SendingService } from 'im.v2.provider.service.sending';

import { type UploaderWrapperFileOptions } from './classes/types/uploader-wrapper';
import { UploaderWrapper } from './classes/uploader-wrapper';
import {
	type FileCommitParams,
	type UploadFilesParams,
	type PreviewSession,
	type PreviewSessionOrigin,
	type CreatePreviewSessionParams,
	type AddFilesToPreviewSessionParams,
	type RemoveFileFromPreviewSessionParams,
} from './types/uploading';
import { createDeferredPromise } from './utils/deferred-promise';

type CreateUploaderParams = {
	dialogId: number,
	autoUpload: boolean,
	sendAsFile: boolean,
	maxParallelUploads: number,
	maxParallelLoads: number,
};

const EVENT_NAMESPACE = 'BX.Messenger.v2.Service.UploadingService';

const PREVIEW_SESSION_MAX_PARALLEL_UPLOADS = 1;
const PREVIEW_SESSION_MAX_PARALLEL_LOADS = 10;

export class UploadingService extends EventEmitter
{
	#store: Store;
	#restClient: RestClient;
	#isRequestingDiskFolderId: boolean = false;
	#diskFolderIdRequestPromise: { [string]: Promise } = {};
	#uploaderWrappers: Map<string, UploaderWrapper> = new Map();
	#previewSessions: Map<string, PreviewSession> = new Map();
	#previewSessionCreations: Map<string, Promise<string>> = new Map();
	#previewSessionOwners: Map<string, Set<string>> = new Map();
	#sendingService: SendingService;

	static event = {
		uploadStart: 'uploadStart',
		uploadComplete: 'uploadComplete',
		uploadError: 'uploadError',
		uploadCancel: 'uploadCancel',
	};

	#queue: Array<string> = [];
	#isUploading: boolean = false;

	static instance = null;

	static getInstance(): UploadingService
	{
		if (!this.instance)
		{
			this.instance = new this();
		}

		return this.instance;
	}

	constructor()
	{
		super();
		this.setEventNamespace(EVENT_NAMESPACE);

		this.#store = Core.getStore();
		this.#restClient = Core.getRestClient();
		this.#sendingService = SendingService.getInstance();
	}

	// eslint-disable-next-line max-lines-per-function
	async #createUploader(params: CreateUploaderParams): Promise<{
		uploaderWrapper: UploaderWrapper,
		loadAllComplete: Promise<any>,
		uploadAllComplete: Promise<any>,
	}>
	{
		const {
			dialogId,
			autoUpload = false,
			sendAsFile = false,
			maxParallelUploads,
			maxParallelLoads,
		} = params;

		const uploaderId = Utils.text.getUuidV4();
		const chatId = this.#getChatId(dialogId);
		const folderId = await this.checkDiskFolderId(dialogId);
		const tempMessageId = Utils.text.getUuidV4();

		const loadAllComplete = createDeferredPromise();
		const uploadAllComplete = createDeferredPromise();
		const uploadPreviewPromises = [];

		const uploaderWrapper = new UploaderWrapper({
			uploaderId,
			uploaderOptions: {
				autoUpload,
				maxParallelLoads,
				maxParallelUploads,
				controllerOptions: {
					folderId,
					chat: {
						chatId,
						dialogId,
					},
				},
			},
			customData: {
				chatId,
				dialogId,
				tempMessageId,
				sendAsFile,
			},
			events: {
				[UploaderWrapper.Event.onFileAddStart]: (event: BaseEvent) => {
					const { file } = event.getData();
					this.#addFileToStore(file, sendAsFile);
				},
				[UploaderWrapper.Event.onFileStatusChange]: (event: BaseEvent) => {
					const { file }: { file: UploaderFile } = event.getData();

					// SERVER-origin files (picked from disk) settle at COMPLETE right after preload —
					// there is nothing to upload — so mirror their metadata into the store here too.
					const isLoadedFromDisk = file.getStatus() === UploaderFileStatus.COMPLETE
						&& file.getOrigin() === FileOrigin.SERVER;

					if (file.getStatus() === UploaderFileStatus.PENDING || isLoadedFromDisk)
					{
						this.#updateFileSizeInStore(file);

						if (this.#isMediaFile(file))
						{
							this.#updateFilePreviewInStore(file, sendAsFile);
						}
						else
						{
							this.#updateFilePreviewInStore(file, sendAsFile);
							this.#updateFileTypeInStore(file, FileType.file);
							file.setTreatImageAsFile(true);
							file.setCustomData('sendAsFile', true);
						}
					}

					const target: UploaderWrapper = event.getTarget();

					if (target.isAllLoadSettled())
					{
						loadAllComplete.resolve();
					}
				},
				[UploaderWrapper.Event.onFileUploadStart]: (event: BaseEvent) => {
					const { file } = event.getData();
					this.#updateFileSizeInStore(file);
					this.emit(UploadingService.event.uploadStart);
				},
				[UploaderWrapper.Event.onFileUploadProgress]: (event: BaseEvent) => {
					const { file } = event.getData();
					this.#updateFileProgress(file.getId(), file.getProgress(), FileStatus.upload);
				},
				[UploaderWrapper.Event.onFileUploadComplete]: async (event: BaseEvent) => {
					const { file } = event.getData();
					const serverFileId: number = file.getServerFileId().toString().slice(1);
					const temporaryFileId: string = file.getId();
					if (this.#isMediaFile(file))
					{
						this.#setFileMapping({ serverFileId, temporaryFileId });
					}

					this.#updateFileProgress(temporaryFileId, file.getProgress(), FileStatus.wait);

					uploadPreviewPromises.push(
						this.#uploadPreview(file),
					);

					this.emit(UploadingService.event.uploadComplete);
				},
				[UploaderWrapper.Event.onFileUploadError]: (event: BaseEvent) => {
					const { error } = event.getData();
					const target = event.getTarget();

					this.#setMessageError(target.getCustomData('tempMessageId'));

					target.getFiles().forEach((uploaderFile: UploaderFile) => {
						this.#updateFileProgress(uploaderFile.getId(), 0, FileStatus.error);
					});

					if (this.#isMaxFileSizeExceeded(error))
					{
						Notifier.file.handleUploadError(error);
					}

					Logger.error('UploadingService: upload error', error);
					this.emit(UploadingService.event.uploadError);

					this.#isUploading = false;
					this.#processQueue();
					this.stop(uploaderId);
				},
				[UploaderWrapper.Event.onFileUploadCancel]: (event: BaseEvent) => {
					const { tempFileId } = event.getData();
					this.#cancelUpload(tempMessageId, tempFileId);
					this.emit(UploadingService.event.uploadCancel);
				},
				[UploaderWrapper.Event.onUploadComplete]: async (event: BaseEvent) => {
					this.#isUploading = false;
					this.#processQueue();

					const target: UploaderWrapper = event.getTarget();
					if (target.isAllCompleted())
					{
						await Promise.all(uploadPreviewPromises);
						uploadAllComplete.resolve();

						// a refused publication keeps the holder: the retry button repeats the send through it
						if (await this.commitMessage(uploaderId))
						{
							this.#destroyUploader(uploaderId);
						}
					}
				},
			},
		});

		return {
			uploaderWrapper,
			loadAllComplete: loadAllComplete.promise,
			uploadAllComplete: uploadAllComplete.promise,
		};
	}

	prepareFilesOptions(
		files: Array<File | Blob | UploaderFile>,
		options: { chatId: number, dialogId: number },
		sendAsFile: boolean,
	): Array<UploaderWrapperFileOptions>
	{
		return files.map((file: UploaderWrapperFileOptions | UploaderFile) => {
			const id = Utils.text.getUuidV4();

			if (Type.isFunction(file.getBinary))
			{
				const binary = file.getBinary();

				return {
					file: binary,
					options: {
						...file.toJSON(),
						clientPreview: file.getClientPreview(),
						id,
						customData: {
							sendAsFile,
							...options,
						},
						treatImageAsFile: sendAsFile,
						// an own url per copy: toJSON() hands over the source one, which dies with its session
						downloadUrl: Type.isBlob(binary) ? URL.createObjectURL(binary) : file.getDownloadUrl(),
					},
				};
			}

			return {
				file,
				options: {
					id,
					customData: {
						sendAsFile,
						...options,
					},
					downloadUrl: URL.createObjectURL(file),
				},
			};
		});
	}

	async addFiles(params: UploadFilesParams): Promise<{
		uploaderFiles: UploaderFile[],
		uploaderId: string,
		loadAllComplete: Promise<any>,
		uploadAllComplete: Promise<any>,
	}>
	{
		const {
			files,
			dialogId,
			autoUpload,
			sendAsFile = false,
			maxParallelUploads,
			maxParallelLoads,
		} = params;

		const {
			uploaderWrapper,
			loadAllComplete,
			uploadAllComplete,
		} = await this.#createUploader({
			dialogId,
			autoUpload,
			sendAsFile,
			maxParallelUploads,
			maxParallelLoads,
		});
		const uploaderId: string = uploaderWrapper.getId();
		const chatId = this.#getChatId(dialogId);

		this.#uploaderWrappers.set(uploaderId, uploaderWrapper);

		const filesOptions = this.prepareFilesOptions(
			files,
			{
				chatId,
				dialogId,
			},
			sendAsFile,
		);

		const uploaderFiles = uploaderWrapper.addFiles(filesOptions);

		return {
			uploaderFiles,
			uploaderId,
			loadAllComplete,
			uploadAllComplete,
		};
	}

	async addFilesFromDisk(params: {
		files: Array<{ id: string, name: string }>,
		dialogId: string,
		sendAsFile?: boolean,
	}): Promise<{
		uploaderFiles: UploaderFile[],
		uploaderId: string,
		loadAllComplete: Promise<any>,
		uploadAllComplete: Promise<any>,
	}>
	{
		const { files, dialogId, sendAsFile = false } = params;

		const {
			uploaderWrapper,
			loadAllComplete,
			uploadAllComplete,
		} = await this.#createUploader({
			dialogId,
			autoUpload: false,
			sendAsFile,
			maxParallelUploads: 1,
			maxParallelLoads: 10,
		});
		const uploaderId: string = uploaderWrapper.getId();
		const chatId = this.#getChatId(dialogId);

		this.#uploaderWrappers.set(uploaderId, uploaderWrapper);

		const items = files.map((file: { id: string, name: string }) => {
			return {
				id: file.id,
				name: file.name,
				customData: {
					diskFileId: file.id,
					sendAsFile,
					chatId,
					dialogId,
				},
			};
		});

		const uploaderFiles = uploaderWrapper.addDiskFiles(items);

		if (Type.isArrayFilled(uploaderFiles))
		{
			this.#replacePreviewSession(dialogId, { uploaderId, origin: 'disk' });
		}
		else
		{
			// nothing was taken in: an empty holder must not become the session the next pick joins
			this.#destroyUploader(uploaderId);
		}

		return {
			uploaderFiles,
			uploaderId,
			loadAllComplete,
			uploadAllComplete,
		};
	}

	/**
	 * Preview session — the single source of truth for a batch being composed for a dialog.
	 * Its id is the id of the holder uploader, so uploader-scoped helpers accept it as is.
	 */
	async createPreviewSession(params: CreatePreviewSessionParams): Promise<string>
	{
		const { dialogId, origin = 'local' } = params;

		const currentSessionId = this.getPreviewSessionId(dialogId);
		if (currentSessionId)
		{
			return currentSessionId;
		}

		const pendingSessionId = this.#previewSessionCreations.get(dialogId);
		if (pendingSessionId)
		{
			return pendingSessionId;
		}

		const sessionIdPromise = this.#createPreviewSessionHolder(dialogId, origin);
		this.#previewSessionCreations.set(dialogId, sessionIdPromise);

		try
		{
			return await sessionIdPromise;
		}
		finally
		{
			this.#previewSessionCreations.delete(dialogId);
		}
	}

	async #createPreviewSessionHolder(dialogId: string, origin: PreviewSessionOrigin): Promise<string>
	{
		// The holder is never started — composing a batch must not upload anything.
		const { uploaderWrapper } = await this.#createUploader({
			dialogId,
			autoUpload: false,
			sendAsFile: false,
			maxParallelUploads: PREVIEW_SESSION_MAX_PARALLEL_UPLOADS,
			maxParallelLoads: PREVIEW_SESSION_MAX_PARALLEL_LOADS,
		});

		const uploaderId: string = uploaderWrapper.getId();

		this.#uploaderWrappers.set(uploaderId, uploaderWrapper);
		this.#replacePreviewSession(dialogId, { uploaderId, origin });

		return uploaderId;
	}

	addFilesToPreviewSession(params: AddFilesToPreviewSessionParams): UploaderFile[]
	{
		const { sessionId, files, sendAsFile = false } = params;

		const session = this.#getPreviewSession(sessionId);
		if (!session)
		{
			return [];
		}

		const uploaderWrapper: UploaderWrapper = this.#uploaderWrappers.get(session.uploaderId);
		const filesOptions = this.prepareFilesOptions(
			files,
			{
				chatId: uploaderWrapper.getCustomData('chatId'),
				dialogId: uploaderWrapper.getCustomData('dialogId'),
			},
			sendAsFile,
		);

		return uploaderWrapper.addFiles(filesOptions);
	}

	getPreviewSessionFiles(sessionId: string): UploaderFile[]
	{
		const session = this.#getPreviewSession(sessionId);

		return session ? this.getFiles(session.uploaderId) : [];
	}

	getPreviewSessionId(dialogId: string): ?string
	{
		return this.#previewSessions.get(dialogId)?.uploaderId;
	}

	getPreviewSessionOrigin(sessionId: string): ?PreviewSessionOrigin
	{
		return this.#getPreviewSession(sessionId)?.origin;
	}

	removeFileFromPreviewSession(params: RemoveFileFromPreviewSessionParams)
	{
		const { sessionId, fileId } = params;

		const session = this.#getPreviewSession(sessionId);
		if (!session)
		{
			return;
		}

		this.#releasePreviewFiles(
			this.getFiles(session.uploaderId).filter((file: UploaderFile) => file.getId() === fileId),
		);

		this.removeFileFromUploader({
			uploaderId: session.uploaderId,
			filesIds: [fileId],
			restartUploading: false,
		});
	}

	/**
	 * A batch belongs to its dialog, not to the consumer that composed it: the same dialog can be open
	 * in more than one place at once, and every consumer that took the session holds a lease on it.
	 */
	leasePreviewSession(sessionId: string, ownerId: string)
	{
		if (!this.#getPreviewSession(sessionId))
		{
			return;
		}

		const owners: Set<string> = this.#previewSessionOwners.get(sessionId) ?? new Set();
		owners.add(ownerId);
		this.#previewSessionOwners.set(sessionId, owners);
	}

	releasePreviewSession(sessionId: string, ownerId: string)
	{
		const owners: ?Set<string> = this.#previewSessionOwners.get(sessionId);
		if (!owners)
		{
			return;
		}

		owners.delete(ownerId);

		if (owners.size === 0)
		{
			this.destroyPreviewSession(sessionId);
		}
	}

	/**
	 * Takes the session out of the registry, keeping its holder alive.
	 * The send flow needs the holder until the last file is read, but from the moment sending starts
	 * the dialog must get a new session instead of joining the batch already on its way. The leases go
	 * with the registry entry: from here on the holder belongs to the send flow alone.
	 */
	unregisterPreviewSession(sessionId: string)
	{
		this.#previewSessionOwners.delete(sessionId);

		const dialogId = this.#getPreviewSessionDialogId(sessionId);
		if (dialogId)
		{
			this.#previewSessions.delete(dialogId);
		}
	}

	destroyPreviewSession(sessionId: string)
	{
		this.unregisterPreviewSession(sessionId);

		// The holder may be gone already — sending from disk destroys it on its own.
		if (!this.#uploaderWrappers.has(sessionId))
		{
			return;
		}

		this.#releasePreviewFiles(this.getFiles(sessionId));
		this.#destroyUploader(sessionId);
	}

	/**
	 * Keeps the registry to one batch per dialog: the batch being replaced is released here instead of
	 * relying on the caller to do it first. A batch already handed over to the send flow is not in the
	 * registry any more, so it is never touched.
	 */
	#replacePreviewSession(dialogId: string, session: PreviewSession)
	{
		const previousSession: ?PreviewSession = this.#previewSessions.get(dialogId);
		if (previousSession && previousSession.uploaderId !== session.uploaderId)
		{
			this.destroyPreviewSession(previousSession.uploaderId);
		}

		this.#previewSessions.set(dialogId, session);
	}

	#getPreviewSessionDialogId(sessionId: string): ?string
	{
		const entry = [...this.#previewSessions.entries()].find(([, session]: [string, PreviewSession]) => {
			return session.uploaderId === sessionId;
		});

		return entry?.[0];
	}

	#getPreviewSession(sessionId: string): ?PreviewSession
	{
		const dialogId = this.#getPreviewSessionDialogId(sessionId);

		return dialogId ? this.#previewSessions.get(dialogId) : undefined;
	}

	/**
	 * Frees what a file of the batch holds outside its uploader: the store record and the object urls
	 * of its previews. Neither Uploader.destroy() nor UploaderFile.remove() releases them.
	 */
	#releasePreviewFiles(files: UploaderFile[])
	{
		files.forEach((file: UploaderFile) => {
			void this.#store.dispatch('files/delete', { id: file.getId() });

			file.revokeClientPreviewUrl();

			const downloadUrl: ?string = file.getDownloadUrl();
			// a file taken from disk carries a server url, only an own object url is ours to revoke
			if (downloadUrl?.startsWith('blob:'))
			{
				URL.revokeObjectURL(downloadUrl);
			}
		});
	}

	sendDiskFilesFromPreview(params: {
		files: UploaderFile[],
		dialogId: string,
		text?: string,
		replyId?: number,
		sendAsFile?: boolean,
	})
	{
		const { files, dialogId, text = '', replyId, sendAsFile = false } = params;
		if (!Type.isArrayFilled(files))
		{
			return;
		}

		const chatId = this.#getDialog(dialogId).chatId;
		const uploaderId = this.getUploaderIdByFileId(files[0].getId());

		files.forEach((file: UploaderFile, index: number) => {
			const diskFileId: string = file.getCustomData('diskFileId');
			const realFileId: string = diskFileId.toString().slice(1); // 'n123' => '123'
			const temporaryFileId: string = file.getId();
			const tempMessageId: string = Utils.text.getUuidV4();
			// the caption belongs to the first message of the series, and the same text has to reach both
			// the record shown in the chat and the publication, otherwise it dies with the page
			const messageText: string = index === 0 ? text : '';

			const message = {
				tempMessageId,
				fileIds: [temporaryFileId],
				dialogId,
				text: messageText,
				replyId,
			};

			this.#sendingService.sendMessageWithFiles(message).then(() => {
				this.commitFile({
					chatId,
					temporaryFileId,
					tempMessageId,
					realFileId,
					fromDisk: true,
					messageText,
					sendAsFile,
					replyId,
				});
			}).catch((error) => {
				console.error('UploadingService: sendDiskFilesFromPreview error:', error);
			});
		});

		if (uploaderId)
		{
			this.#destroyUploader(uploaderId);
		}
	}

	getFiles(uploaderId): UploaderFile[]
	{
		// an id can outlive its holder: a pick that took nothing in destroys the holder and still
		// hands the id back, so reading by such an id gives an empty batch instead of throwing
		return this.#uploaderWrappers.get(uploaderId)?.getFiles() ?? [];
	}

	#addToQueue(uploaderId: string)
	{
		this.#queue.push(uploaderId);
		this.#processQueue();
	}

	#processQueue()
	{
		if (this.#isUploading || this.#queue.length === 0)
		{
			return;
		}

		this.#isUploading = true;

		const uploaderId: string = this.#queue.shift();
		this.#uploaderWrappers.get(uploaderId).start();
	}

	start(uploaderId: string)
	{
		this.getFiles(uploaderId).forEach((file: UploaderFile) => {
			this.#updateFileProgress(file.getId(), 0, FileStatus.progress);
		});

		this.#addToQueue(uploaderId);
	}

	stop(uploaderId: string)
	{
		this.#uploaderWrappers.get(uploaderId).stop();
	}

	#isMediaFile(file: UploaderFile): boolean
	{
		return (
			isResizableImage(file.getBinary())
			|| (
				file.isVideo()
				&& Type.isStringFilled(file.getPreviewUrl())
			)
		);
	}

	#setFileMapping(options: {serverFileId: number, temporaryFileId: string})
	{
		void this.#store.dispatch('files/setTemporaryFileMapping', options);
	}

	checkDiskFolderId(dialogId: string): Promise<number>
	{
		if (this.#getDiskFolderId(dialogId) > 0)
		{
			return Promise.resolve(this.#getDiskFolderId(dialogId));
		}

		if (this.#isRequestingDiskFolderId)
		{
			return this.#diskFolderIdRequestPromise[dialogId];
		}

		this.#diskFolderIdRequestPromise[dialogId] = this.#requestDiskFolderId(dialogId);

		return this.#diskFolderIdRequestPromise[dialogId];
	}

	#requestDiskFolderId(dialogId: string): Promise
	{
		return new Promise((resolve, reject) => {
			this.#isRequestingDiskFolderId = true;

			const chatId = this.#getChatId(dialogId);
			this.#restClient.callMethod(RestMethod.imDiskFolderGet, { chat_id: chatId }).then((response) => {
				const { ID: diskFolderId } = response.data();
				this.#isRequestingDiskFolderId = false;
				void this.#store.dispatch('chats/update', {
					dialogId,
					fields: {
						diskFolderId,
					},
				});
				resolve(diskFolderId);
			}).catch((error) => {
				this.#isRequestingDiskFolderId = false;
				reject(error);
			});
		});
	}

	#appendReplyId(payload: Object, replyId: ?number): Object
	{
		if (replyId > 0)
		{
			payload.reply_id = replyId;
		}

		return payload;
	}

	commitFile(params: FileCommitParams)
	{
		const { temporaryFileId, tempMessageId, chatId, realFileId, fromDisk, messageText = '', sendAsFile = false, replyId } = params;

		const fileIdParams = {};
		if (fromDisk)
		{
			fileIdParams.disk_id = realFileId;
		}
		else
		{
			fileIdParams.upload_id = realFileId.toString().slice(1);
		}

		const payload = {
			chat_id: chatId,
			message: messageText,
			template_id: tempMessageId,
			file_template_id: temporaryFileId,
			as_file: sendAsFile ? 'Y' : 'N',
			...fileIdParams,
		};

		this.#restClient.callMethod(RestMethod.imDiskFileCommit, this.#appendReplyId(payload, replyId)).catch((result) => {
			this.#setMessageError(tempMessageId);
			this.#updateFileProgress(temporaryFileId, 0, FileStatus.error);
			this.#notifyCommitError(result);
			console.error('commitFile error', result);
		});
	}

	#notifyCommitError(result): void
	{
		const errorDescription = result?.error?.()?.ex?.error_description;
		if (errorDescription)
		{
			Notifier.file.showValidationError(errorDescription);

			return;
		}

		Notifier.onDefaultError();
	}

	/**
	 * Publishes the message of an uploaded batch. A refusal does not escape as a rejection: the message
	 * gets the error flag right here, the way the disk path does it, and the caller learns whether the
	 * batch reached the chat.
	 */
	async commitMessage(uploaderId: string): Promise<boolean>
	{
		const uploader: UploaderWrapper = this.#uploaderWrappers.get(uploaderId);
		const chatId = uploader.getCustomData('chatId');
		const sendAsFile = uploader.getCustomData('sendAsFile');
		const text = uploader.getCustomData('text');
		const tempMessageId = uploader.getCustomData('tempMessageId');
		const replyId = uploader.getCustomData('replyId');

		const fileIds = uploader.getServerFilesIds();

		const payload = {
			chat_id: chatId,
			message: text,
			template_id: tempMessageId,
			as_file: sendAsFile ? 'Y' : 'N',
			upload_id: fileIds,
		};

		try
		{
			await this.#restClient.callMethod(RestMethod.imDiskFileCommit, this.#appendReplyId(payload, replyId));
		}
		catch (result)
		{
			this.#handleMessageCommitError(uploader, result);

			return false;
		}

		return true;
	}

	#handleMessageCommitError(uploader: UploaderWrapper, result): void
	{
		this.#setMessageError(uploader.getCustomData('tempMessageId'));

		uploader.getFiles().forEach((file: UploaderFile) => {
			this.#updateFileProgress(file.getId(), 0, FileStatus.error);
		});

		this.#notifyCommitError(result);
		console.error('commitMessage error', result);
	}

	async #uploadPreview(file: UploaderFile): Promise
	{
		const needPreview = this.#getFileType(file) === FileType.video || file.isAnimated();
		if (!needPreview)
		{
			return Promise.resolve();
		}

		const id = file.getServerFileId().toString().slice(1);
		const previewFile = file.getClientPreview();
		if (!previewFile)
		{
			file.setCustomData('sendAsFile', true);

			return Promise.resolve();
		}

		const formData = new FormData();
		formData.append('id', id);
		formData.append('previewFile', previewFile, `preview_${file.getName()}.jpg`);

		return runAction(RestMethod.imDiskFilePreviewUpload, { data: formData })
			.catch(([error]) => {
				console.error('imDiskFilePreviewUpload request error', error);
			});
	}

	#updateFileProgress(id: string, progress: number, status: string)
	{
		void this.#store.dispatch('files/update', {
			id,
			fields: {
				progress: (progress === 100 ? 99 : progress),
				status,
			},
		});
	}

	#cancelUpload(tempMessageId: string, tempFileId)
	{
		const message: ImModelMessage = this.#store.getters['messages/getById'](tempMessageId);
		if (message)
		{
			void this.#store.dispatch('messages/delete', { id: tempMessageId });
			void this.#store.dispatch('files/delete', { id: tempFileId });

			const chat: ImModelChat = this.#store.getters['chats/getByChatId'](message.chatId);
			const lastMessageId: string | number | null = this.#store.getters['messages/findLastChatMessageId'](message.chatId);

			if (Type.isString(lastMessageId) || Type.isNumber(lastMessageId))
			{
				void this.#store.dispatch('recent/update', {
					dialogId: chat.dialogId,
					fields: { messageId: lastMessageId },
				});
			}
			else
			{
				void this.#store.dispatch('recent/hide', { dialogId: chat.dialogId });
			}
		}
	}

	#getFileType(file: UploaderFile): string
	{
		if (isResizableImage(file.getBinary()))
		{
			return FileType.image;
		}

		if (file.isVideo())
		{
			return FileType.video;
		}

		if (file.getType().startsWith('audio'))
		{
			return FileType.audio;
		}

		return FileType.file;
	}

	#addFileToStore(file: UploaderFile, sendAsFile: boolean)
	{
		const fileType = this.#getFileType(file);
		const currentUser = this.#getCurrentUser();
		const isFile = ![FileType.image, FileType.video].includes(fileType);

		void this.#store.dispatch('files/add', {
			id: file.getId(),
			name: file.getName(),
			size: file.getSize(),
			type: fileType,
			extension: file.getExtension(),
			chatId: file.getCustomData('chatId'),
			authorId: currentUser.id,
			authorName: currentUser.name,
			status: file.isFailed() ? FileStatus.error : FileStatus.wait,
			progress: 0,
			urlDownload: file.getDownloadUrl(),
			...(() => {
				if (isFile || sendAsFile)
				{
					return { image: false };
				}

				return {};
			})(),
		});
	}

	#updateFilePreviewInStore(file: UploaderFile, sendAsFile: boolean)
	{
		void this.#store.dispatch('files/update', {
			id: file.getId(),
			fields: {
				urlPreview: (() => {
					if (file.isImage())
					{
						return file.getPreviewUrl() || file.getDownloadUrl();
					}

					return file.getPreviewUrl();
				})(),
				...(() => {
					if (sendAsFile)
					{
						return { image: false };
					}

					return {
						image: {
							width: file.getPreviewWidth(),
							height: file.getPreviewHeight(),
						},
					};
				})(),
			},
		});
	}

	#updateFileTypeInStore(file: UploaderFile, type: string)
	{
		void this.#store.dispatch('files/update', {
			id: file.getId(),
			fields: {
				type,
			},
		});
	}

	#updateFileSizeInStore(file: UploaderFile)
	{
		void this.#store.dispatch('files/update', {
			id: file.getId(),
			fields: {
				size: file.getSize(),
			},
		});
	}

	#getDiskFolderId(dialogId: string): number
	{
		return this.#getDialog(dialogId).diskFolderId;
	}

	#getDialog(dialogId: string): ImModelChat
	{
		return this.#store.getters['chats/get'](dialogId);
	}

	#getCurrentUser(): ImModelUser
	{
		const userId = Core.getUserId();

		return this.#store.getters['users/get'](userId);
	}

	#getChatId(dialogId: string): ?number
	{
		return this.#getDialog(dialogId)?.chatId;
	}

	#setMessagesText(uploaderId: string, text: string)
	{
		this.#uploaderWrappers.get(uploaderId).setCustomData('text', text);
	}

	#setMessagesReplyId(uploaderId: string, replyId: ?number)
	{
		if (replyId > 0)
		{
			this.#uploaderWrappers.get(uploaderId).setCustomData('replyId', replyId);
		}
	}

	sendMessageWithFiles(params: { uploaderId: string, text: string, replyId?: number })
	{
		const { uploaderId, text, replyId } = params;

		this.#setMessagesText(uploaderId, text);
		this.#setMessagesReplyId(uploaderId, replyId);
		this.#tryToSendMessage(uploaderId);
	}

	#createMessageFromFiles(uploaderId): {text: string, dialogId: string, tempMessageId: string, fileIds: [], replyId: ?number}
	{
		const fileIds = [];
		const files = this.getFiles(uploaderId);
		files.forEach((file) => {
			if (!file.getError())
			{
				fileIds.push(file.getId());
			}
		});

		const text = this.#uploaderWrappers.get(uploaderId).getCustomData('text');
		const dialogId = this.#uploaderWrappers.get(uploaderId).getCustomData('dialogId');
		const tempMessageId = this.#uploaderWrappers.get(uploaderId).getCustomData('tempMessageId');
		const replyId = this.#uploaderWrappers.get(uploaderId).getCustomData('replyId');

		return {
			fileIds,
			tempMessageId,
			dialogId,
			text,
			replyId,
		};
	}

	#tryToSendMessage(uploaderId: string)
	{
		const message = this.#createMessageFromFiles(uploaderId);
		void this.#sendingService.sendMessageWithFiles(message);
		this.start(uploaderId);
	}

	#isMaxFileSizeExceeded(error: UploaderError): boolean
	{
		return error.getCode() === 'MAX_FILE_SIZE_EXCEEDED';
	}

	#setMessageError(tempMessageId: string)
	{
		void this.#store.dispatch('messages/update', {
			id: tempMessageId,
			fields: {
				error: true,
			},
		});
	}

	getUploaderIdByFileId(fileId: string | number): ?string
	{
		const uploaderIds: Array<string> = [...this.#uploaderWrappers.keys()];

		return uploaderIds.find((uploaderId: string) => {
			return this.getFiles(uploaderId).some((file: UploaderFile) => {
				return file.getId() === fileId;
			});
		});
	}

	removeFileFromUploader(options: { uploaderId: string, filesIds: Array<string>, restartUploading: boolean })
	{
		const { uploaderId, filesIds, restartUploading = false } = options;

		const files = this.#uploaderWrappers.get(uploaderId).getFiles().filter((file: UploaderFile) => {
			return filesIds.includes(file.getId());
		});

		files.forEach((file: UploaderFile) => {
			file.remove();
			file.abort();
		});

		if (restartUploading)
		{
			const [firstFile] = this.getFiles(uploaderId);
			if (firstFile)
			{
				firstFile.upload();
			}
			else
			{
				this.#isUploading = false;
				this.#processQueue();
			}
		}
	}

	#destroyUploader(uploaderId: string)
	{
		this.#uploaderWrappers.get(uploaderId).destroy();
		this.#uploaderWrappers.delete(uploaderId);
	}

	async retry(uploaderId: string)
	{
		const uploaderWrapper = this.#uploaderWrappers.get(uploaderId);
		if (!uploaderWrapper)
		{
			// a message of files taken from disk keeps no holder: there are no binaries of ours to send again
			Notifier.onDefaultError();
			Logger.error('UploadingService: there is no batch to repeat the send with', uploaderId);

			return;
		}

		const dialogId = uploaderWrapper.getCustomData('dialogId');
		const text = uploaderWrapper.getCustomData('text');
		const tempMessageId = uploaderWrapper.getCustomData('tempMessageId');
		const sendAsFile = uploaderWrapper.getCustomData('sendAsFile');
		const replyId = uploaderWrapper.getCustomData('replyId');

		const binaryFiles: Array<File> = uploaderWrapper.getBinaryFiles();

		const { uploaderId: newUploaderId, loadAllComplete } = await this.addFiles({
			dialogId,
			files: binaryFiles,
			sendAsFile,
		});

		void this.#store.dispatch('messages/deleteLoadingMessageByMessageId', {
			messageId: tempMessageId,
		});

		await loadAllComplete;

		this.sendMessageWithFiles({
			uploaderId: newUploaderId,
			text,
			replyId,
		});

		this.#destroyUploader(uploaderId);
	}
}
