import { FieldErrorKey } from '../../const/field-error';
import { type OfficeFormField, type OfficeFormValues } from '../../model/office-form/types';

export function validateOffice(values: OfficeFormValues): Partial<Record<OfficeFormField, string>>
{
	const errorKeys: Partial<Record<OfficeFormField, string>> = {};

	if (values.title.trim() === '')
	{
		errorKeys.title = FieldErrorKey.Title;
	}

	if (values.point === null)
	{
		errorKeys.address = FieldErrorKey.Point;
	}

	if ((values.workTimeFrom === null) !== (values.workTimeTo === null))
	{
		errorKeys.workTime = FieldErrorKey.WorkTime;
	}

	return errorKeys;
}
