import { Event, Loc } from 'main.core';
import { AirButtonStyle, Button, ButtonSize, type ButtonOptions } from 'ui.buttons';
import { Outline } from 'ui.icon-set.api.core';
import 'ui.icon-set.outline';

const EDIT_BUTTON_TEST_ID = 'stafftrack-offices-detail-edit';

export function createOfficeEditButton(onClick: () => void): HTMLElement
{
	const buttonOptions: Partial<ButtonOptions> = {
		useAirDesign: true,
		text: Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_EDIT') ?? '',
		icon: Outline.EDIT_M,
		style: AirButtonStyle.FILLED_WHITE,
		size: ButtonSize.EXTRA_SMALL,
		dataset: { testid: EDIT_BUTTON_TEST_ID },
	};

	// A collapsed button keeps its text as the accessible name and shows it as a tooltip
	const button = new Button(buttonOptions as ButtonOptions).setCollapsed(true);

	Event.bind(button.getContainer(), 'click', onClick);

	return button.render();
}
