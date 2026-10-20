import { documentHeaderService } from '../../infrastructure/service/document-header/document-header';
import { mapCompositionDtoToModel } from '../../infrastructure/service/document-header/mappers';
import { type HeaderServiceError } from '../../infrastructure/service/document-header/types';
import { useCompositionStore } from '../../model/composition/composition';

export type LoadCompositionResult =
	| { success: true }
	| { success: false, error: HeaderServiceError }
;

/**
 * The composition of the header for the opened object. The store knows nothing about the network and
 * the service knows nothing about the store, so the two are put together here; a refusal is handed
 * over to the caller, which decides that the header simply does not appear.
 */
export async function loadComposition(documentSessionHash: string): Promise<LoadCompositionResult>
{
	const result = await documentHeaderService.getComposition(documentSessionHash);
	if (!result.success)
	{
		return { success: false, error: result.error };
	}

	useCompositionStore().setComposition(result.data);

	return { success: true };
}

/**
 * The composition the page handed over together with itself. It is described by the very same service
 * the action of the controller answers with, so nothing is decided here beyond «is this a description
 * at all»: an answer which describes no opening is refused exactly the way a fetched one is.
 *
 * @returns `false` when the page carried no usable description - the caller then asks for it.
 */
export function applyComposition(response: unknown): boolean
{
	const composition = mapCompositionDtoToModel(response);
	if (composition === null)
	{
		return false;
	}

	useCompositionStore().setComposition(composition);

	return true;
}
