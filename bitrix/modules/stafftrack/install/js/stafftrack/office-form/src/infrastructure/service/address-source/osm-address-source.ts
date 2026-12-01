import { Type } from 'main.core';
import { LocationType, Point } from 'location.core';

import { type MapPoint } from '../../../model/office-form/types';

import { type AddressSource } from './address-source';
import { type OsmSource, type SourceLocation, type Suggestion } from './types';

// The building level of Nominatim reverse geocoding
const RESOLVE_ZOOM = 18;

function isLocation(value: unknown): value is SourceLocation
{
	return Type.isObject(value) && Type.isStringFilled((value as SourceLocation).name);
}

function toSuggestion(location: SourceLocation): Suggestion | null
{
	const latitude = Number.parseFloat(location.latitude);
	const longitude = Number.parseFloat(location.longitude);
	if (!Number.isFinite(latitude) || !Number.isFinite(longitude))
	{
		return null;
	}

	const clarification = location.getFieldValue(LocationType.TMP_TYPE_CLARIFICATION);
	const text = Type.isStringFilled(clarification) ? `${location.name}, ${clarification}` : location.name;

	return { text, point: { latitude, longitude } };
}

export class OsmAddressSource implements AddressSource
{
	#source: OsmSource;

	constructor(source: OsmSource)
	{
		this.#source = source;
	}

	async suggest(query: string): Promise<Suggestion[]>
	{
		try
		{
			const locations = await this.#source.autocompleteService.autocomplete(query, { biasPoint: null });
			if (!Type.isArray(locations))
			{
				return [];
			}

			return locations
				.filter((location) => isLocation(location))
				.map((location) => toSuggestion(location))
				.filter((suggestion) => suggestion !== null)
			;
		}
		catch
		{
			return [];
		}
	}

	async resolvePoint(point: MapPoint): Promise<string | null>
	{
		try
		{
			const answer = await this.#source.geocodingService.reverse(
				new Point(String(point.latitude), String(point.longitude)),
				RESOLVE_ZOOM,
			);
			const location = Type.isArray(answer) ? answer[0] : answer;

			return isLocation(location) ? location.name : null;
		}
		catch
		{
			return null;
		}
	}
}
