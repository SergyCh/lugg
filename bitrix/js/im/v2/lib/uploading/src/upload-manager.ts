import { Loc, Type } from 'main.core';

import { Core } from 'im.v2.application.core';
import { Utils } from 'im.v2.lib.utils';
import { UploadingService } from 'im.v2.provider.service.uploading';

import { resolveFileUploadPolicy } from './policy/policy-resolver';
import { getMaxParallelLoads, makeChunks, takeWithinBatchLimit } from './utils/chunks';
import {
	FileValidationError,
	validateFileList,
	type AnnotatedFile,
	type FileLike,
	type FileUploadPolicy,
	type ValidationError,
} from './validator/file-validator';

import { FileStatus, type UploaderFile } from 'ui.uploader.core';
import type { AddFilesResult } from 'im.v2.provider.service.uploading';
import { type MultiUploadingResult, type ValueOf } from './types/uploading';

const MAX_PARALLEL_UPLOADS = 3;
const BYTES_IN_MB = 1024 * 1024;

const SET_LEVEL_ERROR_CODES: Set<ValueOf<typeof FileValidationError>> = new Set([
	FileValidationError.DUPLICATE_FILE,
	FileValidationError.TOO_MANY_FILES,
]);

export type ResolvedValidationError = {
	code: ValueOf<typeof FileValidationError>,
	text: string,
};

type DiskFileRaw = {
	id: string,
	name: string,
	sizeInt: string | number,
	size?: string | number,
};

type AddDiskFilesParams = {
	files: DiskFileRaw[],
	dialogId: string,
};

type AddDiskFilesResult = MultiUploadingResult & {
	errors: ResolvedValidationError[],
};

type AddFilesToPreviewParams = {
	files: File[],
	dialogId: string,
	sendAsFile?: boolean,
};

type AddFilesToPreviewResult = {
	sessionId: string,
	addedCount: number,
	overLimitCount: number,
	errors: ResolvedValidationError[],
};

type UploadParams = {
	files: Array<File | Blob | Object>,
	dialogId: string,
	autoUpload?: boolean,
	sendAsFile?: boolean,
	maxFilesCount?: number,
};

/**
 * Single entry point for "user attaches files to a chat".
 * Owns policy validation, error annotation and file-set routing;
 * delegates chunking to utils/chunks and the actual upload to UploadingService.
 */
export class UploadManager
{
	#getUploadingService(): UploadingService
	{
		return UploadingService.getInstance();
	}

	getPolicy(dialogId: string): FileUploadPolicy | null
	{
		return resolveFileUploadPolicy(dialogId);
	}

	getAcceptAttribute(dialogId: string): string | null
	{
		const policy = resolveFileUploadPolicy(dialogId);
		if (!policy || !Type.isArrayFilled(policy.allowedExtensions))
		{
			return null;
		}

		return policy.allowedExtensions.map((ext: string) => `.${ext}`).join(',');
	}

	/**
	 * Adds files to the dialog preview session, validating them against the batch already composed.
	 * Files over the batch limit are not taken in, so the batch never grows past it; no policy error
	 * covers that limit, so their count goes back to the caller as overLimitCount.
	 * Session state lives in UploadingService; this facade only validates and delegates.
	 */
	async addFilesToPreview(params: AddFilesToPreviewParams): Promise<AddFilesToPreviewResult>
	{
		const { files, dialogId, sendAsFile = false } = params;
		const policy = resolveFileUploadPolicy(dialogId);
		const service = this.#getUploadingService();

		let sessionId: string | null = service.getPreviewSessionId(dialogId) ?? null;

		// a batch never mixes sources, so a session composed from disk is replaced, not joined
		if (sessionId !== null && service.getPreviewSessionOrigin(sessionId) !== 'local')
		{
			service.destroyPreviewSession(sessionId);
			sessionId = null;
		}

		sessionId = sessionId ?? await service.createPreviewSession({ dialogId, origin: 'local' });

		const existing: FileLike[] = service.getPreviewSessionFiles(sessionId).map((file: UploaderFile) => ({
			name: file.getName(),
			size: file.getSize(),
		}));

		const { annotated, errors } = validateFileList(files, existing, policy);
		const withinLimit = takeWithinBatchLimit(annotated, existing.length);
		const accepted = withinLimit.map((item) => item.file);

		service.addFilesToPreviewSession({ sessionId, files: accepted, sendAsFile });

		this.#annotateValidationErrors([sessionId], withinLimit, policy);

		const setLevelErrors = errors.filter((error: ValidationError) => SET_LEVEL_ERROR_CODES.has(error.code));

		return {
			sessionId,
			addedCount: accepted.length,
			overLimitCount: annotated.length - withinLimit.length,
			errors: this.#resolveErrors(setLevelErrors, policy),
		};
	}

	async addDiskFiles(params: AddDiskFilesParams): Promise<AddDiskFilesResult>
	{
		const { files, dialogId } = params;
		const policy = resolveFileUploadPolicy(dialogId);

		const diskFiles: DiskFileRaw[] = Object.values(files ?? {});

		const normalized = diskFiles.map((file: DiskFileRaw) => ({
			name: file.name ?? '',
			size: Number(file.sizeInt ?? file.size ?? 0),
			original: file,
		}));

		const { annotated, errors } = validateFileList(normalized, [], policy);
		const acceptedFiles: DiskFileRaw[] = annotated.map((item) => item.file.original);

		const { uploaderId, uploaderFiles, loadAllComplete, uploadAllComplete } = await this.#getUploadingService()
			.addFilesFromDisk({ files: acceptedFiles, dialogId });

		await loadAllComplete;

		this.#annotateValidationErrors([uploaderId], annotated, policy);
		this.#annotateDiskLoadErrors(uploaderId);

		const setLevelErrors = errors.filter((error: ValidationError) => SET_LEVEL_ERROR_CODES.has(error.code));

		return {
			uploadingId: Utils.text.getUuidV4(),
			uploaderIds: Type.isArrayFilled(uploaderFiles) ? [uploaderId] : [],
			sourceFilesCount: diskFiles.length,
			loadAllComplete: Promise.resolve(),
			uploadAllComplete,
			errors: this.#resolveErrors(setLevelErrors, policy),
		};
	}

	/**
	 * Raw chunked upload without policy validation.
	 * Use for re-uploading already-validated files (e.g. send from preview popup).
	 */
	async upload(params: UploadParams): Promise<MultiUploadingResult>
	{
		const { files, dialogId, autoUpload = false, sendAsFile = false, maxFilesCount } = params;

		const chunks = makeChunks({ files, maxFilesCount });

		const addFilesResults: Array<AddFilesResult> = await Promise.all(
			chunks.map((chunk: Array<File | Blob | Object>) => {
				return this.#getUploadingService().addFiles({
					files: (chunk as File[]),
					maxParallelLoads: getMaxParallelLoads(chunks),
					maxParallelUploads: MAX_PARALLEL_UPLOADS,
					dialogId,
					autoUpload,
					sendAsFile,
				});
			}),
		);

		const uploaderIds: Array<string> = [];
		const loadCompletePromises: Array<Promise<any>> = [];
		const uploadCompletePromises: Array<Promise<any>> = [];

		addFilesResults.forEach(({ uploaderId, uploaderFiles, loadAllComplete, uploadAllComplete }) => {
			if (Type.isArrayFilled(uploaderFiles))
			{
				uploaderIds.push(uploaderId);
				loadCompletePromises.push(loadAllComplete);
				uploadCompletePromises.push(uploadAllComplete);
			}
		});

		return {
			uploadingId: Utils.text.getUuidV4(),
			uploaderIds,
			sourceFilesCount: files.length,
			loadAllComplete: Promise.all(loadCompletePromises),
			uploadAllComplete: Promise.all(uploadCompletePromises),
		};
	}

	#annotateValidationErrors(
		uploaderIds: string[],
		annotated: AnnotatedFile<FileLike>[],
		policy: FileUploadPolicy | null,
	): void
	{
		const errorByKey: Record<string, ValueOf<typeof FileValidationError>> = {};
		annotated.forEach((item) => {
			if (item.code)
			{
				errorByKey[this.#getFileKey(item.file)] = item.code;
			}
		});

		if (Object.keys(errorByKey).length === 0)
		{
			return;
		}

		const uploadingService = this.#getUploadingService();
		uploaderIds.forEach((uploaderId: string) => {
			uploadingService.getFiles(uploaderId).forEach((uploaderFile: UploaderFile) => {
				const key = `${uploaderFile.getName?.() ?? ''}:${Number(uploaderFile.getSize?.() ?? 0)}`;
				const code = errorByKey[key];
				if (code)
				{
					this.#setValidationError(uploaderFile.getId(), this.#resolveErrorText(code, policy));
				}
			});
		});
	}

	#annotateDiskLoadErrors(uploaderId: string): void
	{
		const uploadingService = this.#getUploadingService();
		uploadingService.getFiles(uploaderId).forEach((uploaderFile: UploaderFile) => {
			const fileModel = Core.getStore().getters['files/get'](uploaderFile.getId());
			const alreadyFlagged = Boolean(fileModel?.validationError);
			if (!alreadyFlagged && uploaderFile.getStatus?.() === FileStatus.LOAD_FAILED)
			{
				this.#setValidationError(uploaderFile.getId(), Loc.getMessage('ERROR_CHAT_FILE_METADATA_UNAVAILABLE') ?? '');
			}
		});
	}

	#setValidationError(fileId: string | number, text: string): void
	{
		void Core.getStore().dispatch('files/update', {
			id: fileId,
			fields: { validationError: text },
		});
	}

	#resolveErrors(errors: ValidationError[], policy: FileUploadPolicy | null): ResolvedValidationError[]
	{
		const seenCodes: Set<ValueOf<typeof FileValidationError>> = new Set();
		const resolved: ResolvedValidationError[] = [];

		errors.forEach((error: ValidationError) => {
			if (seenCodes.has(error.code))
			{
				return;
			}

			seenCodes.add(error.code);
			resolved.push({ code: error.code, text: this.#resolveErrorText(error.code, policy) });
		});

		return resolved;
	}

	#resolveErrorText(code: ValueOf<typeof FileValidationError>, policy: FileUploadPolicy | null): string
	{
		const messageId = `ERROR_CHAT_${code}`;

		if (code === FileValidationError.FILE_TOO_LARGE)
		{
			const maxFileSize = policy?.maxFileSize ?? 0;
			const sizeMb = maxFileSize > 0 ? Math.max(1, Math.round(maxFileSize / BYTES_IN_MB)) : 0;

			return Loc.getMessage(messageId, { '#SIZE_MB#': String(sizeMb) }) ?? '';
		}

		if (code === FileValidationError.TOO_MANY_FILES)
		{
			const count = policy?.maxFilesPerMessage ?? 0;

			return Loc.getMessagePlural(messageId, count, { '#COUNT#': String(count) }) ?? '';
		}

		return Loc.getMessage(messageId) ?? '';
	}

	#getFileKey(file: FileLike): string
	{
		return `${file.name}:${Number(file.size)}`;
	}
}
