import 'ui.viewer';
import 'color_picker';

export { NoteEditorApp, DocumentEditorComponent, NoteDocumentPageComponent, NoteDocumentEmbedComponent } from './app';
// Reading of the public document content without an editor - the public description surface needs it.
export {
	extractDocumentContent,
	extractDocumentText,
	isUnreadableContent,
	UNREADABLE_CONTENT,
} from './utils/document-text';
// The description of a knowledge base owns its files without owning a document - see resolveFileNodes.
export { DESCRIPTION_SOURCE } from './utils/content-source';
