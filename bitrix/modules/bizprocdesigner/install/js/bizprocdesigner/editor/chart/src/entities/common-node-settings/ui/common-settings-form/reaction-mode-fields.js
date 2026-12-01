import { REACTION_MODE_ACTIVITY_TYPES } from '../../../../shared/constants';

// FieldName of the "changed fields" control shared by CrmEntityFieldChangedTrigger
// (required) and CrmEntityEditTrigger (optional superset, backend TPL-01). The
// settings form wraps it in <div id="row_Fields">.
export const FIELDS_FIELD_NAME: string = 'Fields';
export const FIELDS_ROW_ID: string = `row_${FIELDS_FIELD_NAME}`;
export const FIELDS_REQUIRED_ERROR_CLASS: string = 'node-settings-fields-required-error';

// The field block is meaningful only in "changed fields" mode; "any change" mode
// hides it and does not require a value.
export function isFieldsChangedMode(activityType: string): boolean
{
	return activityType === REACTION_MODE_ACTIVITY_TYPES.FIELDS_CHANGED;
}

export function isFieldsValueEmpty(value: mixed): boolean
{
	if (Array.isArray(value))
	{
		return value.every((item) => String(item).trim() === '');
	}

	return String(value ?? '').trim() === '';
}
