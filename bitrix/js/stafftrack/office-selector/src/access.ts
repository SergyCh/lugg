import { ajax, Type } from 'main.core';

import { OFFICE_SELECTOR_NETWORK_ERROR, OfficeSelectorAccessError } from './office-selector-access-error';

const PERMISSIONS_ACTION = 'stafftrack.Office.getPermissions';

export type OfficeSelectorPermissions = {
	canCreate: boolean,
};

type ActionFailure = {
	errors?: Array<{ code?: string }>,
};

export async function checkOfficeSelectorAccess(): Promise<OfficeSelectorPermissions>
{
	const response = await ajax.runAction(PERMISSIONS_ACTION).catch((failure: unknown) => {
		throw new OfficeSelectorAccessError(extractErrorCode(failure));
	});

	return { canCreate: response?.data?.canCreate === true };
}

function extractErrorCode(failure: unknown): string
{
	const errors = Type.isPlainObject(failure) ? (failure as ActionFailure).errors : null;
	const code = errors?.[0]?.code;

	return Type.isStringFilled(code) ? code : OFFICE_SELECTOR_NETWORK_ERROR;
}
