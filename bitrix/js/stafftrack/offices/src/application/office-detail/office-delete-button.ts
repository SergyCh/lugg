import { Event, Loc } from 'main.core';
import { AirButtonStyle, Button, ButtonSize, type ButtonOptions } from 'ui.buttons';
import { Outline } from 'ui.icon-set.api.core';
import 'ui.icon-set.outline';

const DELETE_BUTTON_TEST_ID = 'stafftrack-offices-detail-delete';

export function createOfficeDeleteButton(onClick: () => void): HTMLElement
{
	const buttonOptions: Partial<ButtonOptions> = {
		useAirDesign: true,
		text: Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_DELETE') ?? '',
		icon: Outline.TRASHCAN,
		style: AirButtonStyle.FILLED_WHITE,
		size: ButtonSize.EXTRA_SMALL,
		dataset: { testid: DELETE_BUTTON_TEST_ID },
	};

	// A collapsed button keeps its text as the accessible name and shows it as a tooltip
	const button = new Button(buttonOptions as ButtonOptions).setCollapsed(true);

	Event.bind(button.getContainer(), 'click', onClick);

	return button.render();
}
