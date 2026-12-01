import { type MapPoint } from '../../../model/office-form/types';

import { type Suggestion } from './types';

// Every answer without an address, a source error included, comes out as [] or null
export interface AddressSource
{
	suggest(query: string): Promise<Suggestion[]>;
	resolvePoint(point: MapPoint): Promise<string | null>;
}
