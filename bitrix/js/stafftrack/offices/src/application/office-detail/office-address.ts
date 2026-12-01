import { Tag, Text, Type } from 'main.core';
import { Icon, Solid } from 'ui.icon-set.api.core';
import 'ui.icon-set.solid';

import { type OfficeAddress } from '../../lib/api/office-api';

const ADDRESS_TEST_ID = 'stafftrack-offices-detail-address';
const ICON_SIZE = 16;
const ICON_COLOR = 'var(--ui-color-base-white-fixed)';

export function createOfficeAddress(address: OfficeAddress, routeButton: HTMLElement): HTMLElement
{
	const value = Type.isStringFilled(address.value)
		? Tag.render`<div class="stafftrack-offices-detail__address-value">${Text.encode(address.value)}</div>`
		: null
	;

	return Tag.render`
		<div class="stafftrack-offices-detail__address" data-testid="${ADDRESS_TEST_ID}">
			<div class="stafftrack-offices-detail__address-row">
				<div class="stafftrack-offices-detail__address-icon">
					${new Icon({ icon: Solid.LOCATION, size: ICON_SIZE, color: ICON_COLOR }).render()}
				</div>
				${value}
			</div>
			${routeButton}
		</div>
	`;
}
