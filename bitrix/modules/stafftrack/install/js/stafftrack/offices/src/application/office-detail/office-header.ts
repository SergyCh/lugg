import { Loc, Tag, Text, Type } from 'main.core';

import { type Office, type OfficeWorkingHours } from '../../lib/api/office-api';

const HEADER_TEST_ID = 'stafftrack-offices-detail-header';
const TITLE_TEST_ID = 'stafftrack-offices-detail-title';
const WORKING_HOURS_TEST_ID = 'stafftrack-offices-detail-working-hours';

function renderWorkingHours(workingHours: OfficeWorkingHours | null): HTMLElement | null
{
	if (!workingHours || !Type.isStringFilled(workingHours.from) || !Type.isStringFilled(workingHours.to))
	{
		return null;
	}

	const label = Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_WORKING_HOURS', {
		'#FROM#': Text.encode(workingHours.from),
		'#TO#': Text.encode(workingHours.to),
	}) ?? '';

	return Tag.render`
		<div class="stafftrack-offices-detail__working-hours" data-testid="${WORKING_HOURS_TEST_ID}">
			${label}
		</div>
	`;
}

export function createOfficeHeader(office: Office): HTMLElement
{
	return Tag.render`
		<div class="stafftrack-offices-detail__header" data-testid="${HEADER_TEST_ID}">
			<div class="stafftrack-offices-detail__title" data-testid="${TITLE_TEST_ID}">
				${Text.encode(office.title)}
			</div>
			${renderWorkingHours(office.workingHours)}
		</div>
	`;
}
