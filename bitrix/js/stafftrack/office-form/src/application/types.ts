import { type MapView } from '../component/map-picker/map-picker';
import { type EditableOffice } from '../feature/save-office/save-office';
import { type OfficeFormValues } from '../model/office-form/types';

export type OfficeFormSource = {
	sourceCode: string,
	sourceParams: Record<string, unknown>,
	languageId: string,
	sourceLanguageId: string,
};

export type OfficeFormMapView = MapView;

type OfficeFormCommonOptions = {
	source: OfficeFormSource,
	mapView: OfficeFormMapView,
	isPhotoUploadAvailable: boolean,
};

export type OfficeFormOptions =
	| OfficeFormCommonOptions & { mode: 'create', initialValues: OfficeFormValues | null }
	| OfficeFormCommonOptions & { mode: 'edit', office: EditableOffice }
;
