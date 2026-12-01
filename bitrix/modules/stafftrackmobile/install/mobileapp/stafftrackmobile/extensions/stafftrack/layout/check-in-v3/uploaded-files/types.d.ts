declare type CheckInAttachedFile = {
	token?: string,
	posterToken?: string,
};

declare type CheckInUploadedFile = string | {
	token: string,
	role: 'poster',
	posterFor: string,
};
