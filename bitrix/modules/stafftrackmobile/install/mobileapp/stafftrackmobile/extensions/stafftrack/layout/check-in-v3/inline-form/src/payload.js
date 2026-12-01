/**
 * @module stafftrack/layout/check-in-v3/inline-form/src/payload
 */
jn.define('stafftrack/layout/check-in-v3/inline-form/src/payload', (require, exports, module) => {
	const { CheckInTypeEnum } = require('stafftrack/check-in-v3/enums');
	const { buildUploadedFiles } = require('stafftrack/layout/check-in-v3/uploaded-files');
	const { withCurrentDomain } = require('utils/url');

	/**
	 * Payload of the manual check-in sent from the inline block. It repeats the payload of the
	 * full form with a single difference: the work day is already opened by the hosting box, so
	 * `skipWorkDayStart` is always set and the check-in write path must not open the day again.
	 *
	 * `snapshotUrl` goes through the same `withCurrentDomain(...)` as the preview of the view:
	 * on a relative url the transport and the picture would otherwise disagree.
	 *
	 * The description is trimmed because that is the form both the button of the editor and the
	 * confirmation of the closing judge by: whitespace alone counts as no message anywhere else.
	 * @param {InlineCheckInPayloadParams} params
	 * @return {InlineCheckInPayload}
	 */
	const buildCheckInPayload = ({ formData, draft }) => {
		const files = draft.files ?? [];

		return {
			entityType: CheckInTypeEnum.MANUAL.getValue(),
			latitude: formData.latitude,
			longitude: formData.longitude,
			address: formData.address?.address,
			description: draft.description?.trim() ?? '',
			files,
			uploadedFiles: buildUploadedFiles(files),
			fileIds: files.filter((file) => file.isDiskFile && file.id).map((file) => file.id),
			dialogIds: [draft.dialogId],
			snapshotUrl: withCurrentDomain(formData.snapshot?.imageUrl),
			locationExternalId: formData.address?.locationExternalId,
			locationSourceCode: formData.address?.locationSourceCode,
			skipWorkDayStart: true,
		};
	};

	module.exports = { buildCheckInPayload };
});
