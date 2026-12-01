import { SidePanel, type Slider } from 'main.sidepanel';

import { type Office } from './api/office-api';
import { type MapPoint } from './map-engine/map-engine';

const OFFICE_FORM_EXTENSION = 'stafftrack.office-form';
const OFFICE_FORM_SLIDER_URL = 'stafftrack:office-form';
const OFFICE_FORM_SLIDER_WIDTH = 800;

export type OfficeFormSource = {
	sourceCode: string,
	sourceParams: Record<string, unknown>,
	languageId: string,
	sourceLanguageId: string,
};

export type OfficeFormMapView = {
	center: MapPoint,
	zoom: number | null,
};

export type OfficeFormOpenOptions = {
	source: OfficeFormSource,
	mapView: OfficeFormMapView,
	isPhotoUploadAvailable: boolean,
};

export type OfficeFormEditOptions = OfficeFormOpenOptions & {
	office: Office,
	onClose: () => void,
};

type OfficeFormOptions =
	| OfficeFormOpenOptions & { mode: 'create', initialValues: null }
	| OfficeFormOpenOptions & { mode: 'edit', office: Office }
;

type OfficeFormSliderEvents = {
	onCloseComplete?: () => void,
};

type OfficeFormExports = {
	OfficeForm: {
		renderToSlider(slider: Slider, options: OfficeFormOptions): Promise<HTMLElement>,
	},
};

type TopWindow = Window & {
	BX: {
		Runtime: {
			loadExtension(extension: string): Promise<OfficeFormExports>,
		},
	},
};

function openFormSlider(options: OfficeFormOptions, events?: OfficeFormSliderEvents): void
{
	SidePanel.Instance.open(OFFICE_FORM_SLIDER_URL, {
		width: OFFICE_FORM_SLIDER_WIDTH,
		cacheable: false,
		allowChangeHistory: false,
		events,
		contentCallback: async (slider: Slider): Promise<HTMLElement> => {
			// The form must live in the top window, never in the offices page frame
			const { OfficeForm } = await (window.top as TopWindow).BX.Runtime.loadExtension(OFFICE_FORM_EXTENSION);

			return OfficeForm.renderToSlider(slider, options);
		},
	});
}

export class OfficeFormOpener
{
	static openCreate(options: OfficeFormOpenOptions): void
	{
		openFormSlider({ ...options, mode: 'create', initialValues: null });
	}

	static openEdit(options: OfficeFormEditOptions): void
	{
		const { onClose, ...formOptions } = options;

		openFormSlider({ ...formOptions, mode: 'edit' }, { onCloseComplete: onClose });
	}
}
