// BInput neither exposes its control nor forwards attributes to it
export function getFieldControl(field: HTMLElement): HTMLInputElement
{
	return field.querySelector('input') as HTMLInputElement;
}

export function describeFieldControl(control: HTMLElement, isInvalid: boolean, describedByIds: string[]): void
{
	if (isInvalid)
	{
		control.setAttribute('aria-invalid', 'true');
	}
	else
	{
		control.removeAttribute('aria-invalid');
	}

	if (describedByIds.length > 0)
	{
		control.setAttribute('aria-describedby', describedByIds.join(' '));
	}
	else
	{
		control.removeAttribute('aria-describedby');
	}
}
