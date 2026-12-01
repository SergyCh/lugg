/**
 * @module stafftrack/layout/check-in-v3/inline-form/src/draft
 */
jn.define('stafftrack/layout/check-in-v3/inline-form/src/draft', (require, exports, module) => {
	const { Type } = require('type');

	const isUploading = (file) => file.isUploading === true;

	/**
	 * An attachment is matched by the id its upload task got from the file field; an attachment
	 * without an id has nothing to be matched with.
	 * @param {InlineCheckInFile[]} files
	 * @param {InlineCheckInFile} target
	 * @return {?InlineCheckInFile}
	 */
	const findSameFile = (files, target) => {
		if (Type.isNil(target.id))
		{
			return null;
		}

		return files.find((file) => file.id === target.id) ?? null;
	};

	/**
	 * @param {InlineCheckInFile} file
	 * @param {InlineCheckInFile} knownFile
	 * @return {InlineCheckInFile}
	 */
	const takePosterTokenFrom = (file, knownFile) => (
		!file.posterToken && knownFile.posterToken
			? { ...file, posterToken: knownFile.posterToken }
			: file
	);

	/**
	 * The composition of the attachments comes from `files`, the state of every one of them - from
	 * whichever of the two versions is further along. An upload of an attachment runs in the
	 * background context and reports back after the editor that started it is closed, so any
	 * snapshot of the attachments may be older than what the block already knows.
	 * @param {InlineCheckInFile[]} files
	 * @param {InlineCheckInFile[]} knownFiles
	 * @return {InlineCheckInFile[]}
	 */
	const mergeFiles = (files, knownFiles) => files.map((file) => {
		const knownFile = findSameFile(knownFiles, file);

		if (!knownFile)
		{
			return file;
		}

		if (isUploading(file))
		{
			return isUploading(knownFile) ? file : takePosterTokenFrom(knownFile, file);
		}

		return takePosterTokenFrom(file, knownFile);
	});

	/**
	 * @param {InlineCheckInFile[]} files
	 * @return {boolean}
	 */
	const hasUploadingFiles = (files) => files.some((file) => isUploading(file));

	/**
	 * The draft the editor returns on closing. The flag of the editor is taken on top of the state
	 * of the attachments themselves: the file field reports an upload it has just started before
	 * that attachment reaches the draft.
	 * @param {InlineCheckInDraft} draft
	 * @param {InlineCheckInDraft} returnedDraft
	 * @return {InlineCheckInDraft}
	 */
	const applyReturnedDraft = (draft, returnedDraft) => {
		const files = mergeFiles(returnedDraft.files ?? [], draft.files);

		return {
			...draft,
			...returnedDraft,
			files,
			hasUploadingFiles: returnedDraft.hasUploadingFiles === true || hasUploadingFiles(files),
		};
	};

	/**
	 * The result of an upload that finished after the editor was closed. Only the state of the
	 * attachments the draft already holds is taken from it: what is attached to the check-in stays
	 * decided by the editor, and an editor opened again over a running upload reports the
	 * attachments of its own session only.
	 * @param {InlineCheckInDraft} draft
	 * @param {InlineCheckInFile[]} files
	 * @return {InlineCheckInDraft}
	 */
	const applyFilesUpdate = (draft, files) => {
		// A failed attachment leaves the draft: it never gets a token and would silently fall out
		// of the payload of the check-in, holding the sending back for as long as it stays there.
		const mergedFiles = mergeFiles(draft.files, files).filter((file) => file.hasError !== true);

		return {
			...draft,
			files: mergedFiles,
			hasUploadingFiles: hasUploadingFiles(mergedFiles),
		};
	};

	/**
	 * @param {InlineCheckInDraft} draft
	 * @param {InlineCheckInFile[]} files
	 * @param {Set<string>} knownFileIds
	 * @return {InlineCheckInDraft}
	 */
	const applyAddedFiles = (draft, files, knownFileIds) => {
		const updatedDraft = applyFilesUpdate(draft, files);
		const addedFiles = files.filter((file) => (
			!Type.isNil(file.id)
			&& !knownFileIds.has(file.id)
			&& file.hasError !== true
			&& !findSameFile(updatedDraft.files, file)
		));
		const mergedFiles = [...updatedDraft.files, ...addedFiles];

		return {
			...updatedDraft,
			files: mergedFiles,
			hasUploadingFiles: hasUploadingFiles(mergedFiles),
		};
	};

	module.exports = { applyReturnedDraft, applyFilesUpdate, applyAddedFiles };
});
