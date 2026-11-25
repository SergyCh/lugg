import { Loc } from 'main.core';

import { Core } from 'im.v2.application.core';
import { ChatType, type ChatTypeItem } from 'im.v2.const';
import { Utils } from 'im.v2.lib.utils';

export type FileUploadPolicy = {
	allowedExtensions: string[],
	maxFileSize: number,
	maxFilesPerMessage: number,
};

type PolicyHint = {
	limitsText: string,
	formatsText: string,
};

function getCopilotPolicy(): FileUploadPolicy | null
{
	return Core.getApplicationData().copilot?.fileUploadPolicy ?? null;
}

export function getFileUploadPolicy(chatType: ChatTypeItem | null): FileUploadPolicy | null
{
	switch (chatType)
	{
		case ChatType.copilot:
			return getCopilotPolicy();
		default:
			return null;
	}
}

export function buildPolicyHint(policy: FileUploadPolicy): PolicyHint
{
	const limitsText = Loc.getMessagePlural('IM_TEXTAREA_UPLOAD_POLICY_HINT_LIMITS', policy.maxFilesPerMessage, {
		'#COUNT#': String(policy.maxFilesPerMessage),
		'#SIZE#': Utils.file.formatFileSize(policy.maxFileSize),
	});

	const formatsText = Loc.getMessage('IM_TEXTAREA_UPLOAD_POLICY_HINT_FORMATS', {
		'#FORMATS#': policy.allowedExtensions.map((extension) => extension.toUpperCase()).join(', '),
	});

	return { limitsText, formatsText };
}
