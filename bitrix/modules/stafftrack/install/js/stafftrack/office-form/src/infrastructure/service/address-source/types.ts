import { type Point } from 'location.core';

import { type MapPoint } from '../../../model/office-form/types';

export type Suggestion = {
	text: string,
	point: MapPoint,
};

// The part of a location.source instance the address source reads; answers come in any shape
export type OsmSource = {
	autocompleteService: {
		autocomplete(text: string, params: { biasPoint: Point | null }): Promise<unknown>,
	},
	geocodingService: {
		reverse(point: Point, zoom: number): Promise<unknown>,
	},
};

export type SourceLocation = {
	name: string,
	latitude: string,
	longitude: string,
	getFieldValue(type: number): string | null,
};
