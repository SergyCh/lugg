/**
 * @module stafftrack/layout/check-in-v3/uploaded-files
 */
jn.define('stafftrack/layout/check-in-v3/uploaded-files', (require, exports, module) => {
	const POSTER_ROLE = 'poster';

	/**
	 * @param {CheckInAttachedFile[]} files
	 * @return {CheckInUploadedFile[]}
	 */
	const buildUploadedFiles = (files) => {
		const attachments = (files ?? []).filter((file) => file?.token);

		return [
			...attachments.map((file) => file.token),
			...attachments
				.filter((file) => file.posterToken)
				.map((file) => ({
					token: file.posterToken,
					role: POSTER_ROLE,
					posterFor: file.token,
				})),
		];
	};

	module.exports = { buildUploadedFiles };
});
