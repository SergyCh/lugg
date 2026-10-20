export type FileCommitParams = {
	temporaryFileId: string,
	tempMessageId: string,
	chatId: number,
	realFileId: number,
	fromDisk: boolean,
	sendAsFile: boolean,
	messageText: string,
	replyId?: number,
}

export type UploadFilesParams = {
	files: File[],
	dialogId: string,
	autoUpload: boolean,
	sendAsFile: boolean,
	maxParallelLoads: number,
	maxParallelUploads: number,
}

export type AddFilesResult = {
	uploaderFiles: Array<Object>,
	uploaderId: string,
	loadAllComplete: Promise<any>,
	uploadAllComplete: Promise<any>,
}

export type PreviewSessionOrigin = 'local' | 'disk';

export type PreviewSession = {
	uploaderId: string,
	origin: PreviewSessionOrigin,
}

export type CreatePreviewSessionParams = {
	dialogId: string,
	origin?: PreviewSessionOrigin,
}

export type AddFilesToPreviewSessionParams = {
	sessionId: string,
	files: File[],
	sendAsFile?: boolean,
}

export type RemoveFileFromPreviewSessionParams = {
	sessionId: string,
	fileId: string,
}
