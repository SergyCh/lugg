/**
 * Keys the wrapper of the application puts the context of the opening under. Everything here belongs
 * to the concrete opening and not to the composition, so the components take it by injection instead
 * of carrying it through props of the components which do not use it.
 */
export const SaveStatusInjectionKey = 'diskDocumentHeaderSaveStatus';
export const EditorAdapterInjectionKey = 'diskDocumentHeaderEditorAdapter';
export const EditUrlInjectionKey = 'diskDocumentHeaderEditUrl';
export const ShowPromoImmediatelyInjectionKey = 'diskDocumentHeaderShowPromoImmediately';
