/* eslint-disable */
type OfficeFormOptions = OfficeFormCommonOptions & {
	mode: 'create';
	initialValues: OfficeFormValues | null;
} | OfficeFormCommonOptions & {
	mode: 'edit';
	office: EditableOffice;
};

type OfficeFormCommonOptions = {
	source: OfficeFormSource;
	mapView: OfficeFormMapView;
	isPhotoUploadAvailable: boolean;
};

type OfficeFormSource = {
	sourceCode: string;
	sourceParams: Record<string, unknown>;
	languageId: string;
	sourceLanguageId: string;
};

type OfficeFormMapView = MapView;

type MapView = {
	center: MapPoint;
	zoom: number | null;
};

type MapPoint = {
	latitude: number;
	longitude: number;
};

type OfficeFormValues = {
	title: string;
	point: MapPoint | null;
	addressText: string;
	geoRadius: GeoRadius;
	workTimeFrom: number | null;
	workTimeTo: number | null;
};

type GeoRadius = 30 | 50 | 100 | 300;

type EditableOffice = Office & {
	address: {
		value: string | null;
		latitude: number;
		longitude: number;
	};
	geoZoneRadius: number;
	workingHours: {
		from: string;
		to: string;
	} | null;
	photos: ExistingPhoto[];
	version: string;
	canEdit: boolean;
	assignedCount: number;
};

type Office = BX.JsonObject & {
	id: number;
	title: string;
};

type ExistingPhoto = {
	id: number;
	url: string;
	previewUrl: string;
};

declare namespace BX.Stafftrack {
	class OfficeForm {
		static renderToSlider(slider: BX.SidePanel.Slider, options: OfficeFormOptions): Promise<HTMLElement>;
	}
}
