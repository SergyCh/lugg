import 'main.polyfill.intersectionobserver';
import 'ui.system.typography';
// Selection mode reuses the ui-checkbox visual (markup is hand-written; the imperative class is not used)
import 'ui.system.checkbox';
// Bulk-actions bar renders Outline glyphs — declare the icon set here so chef records the dependency
// (previously resolved only transitively through note.sidebar).
import 'ui.icon-set.outline';
// ListSection renders its collapse chevron from the Actions set - declare that one too
// (previously resolved only transitively through main.sidepanel).
import 'ui.icon-set.actions';
import './styles/document-list.css';
// The look of the plaque that opens nesting - shared by the header of a section of a list and the
// header of the block of documents nested in a document.
import './styles/nesting-strip.css';
import './styles/document-section.css';
import './styles/document-path.css';
import './styles/bulk-actions-bar.css';
import './styles/list-section.css';

export { DocumentList } from './components/document-list';
export { DocumentListItem } from './components/document-list-item';
export { DocumentSection } from './components/document-section';
export { DocumentPath } from './components/document-path';
export { BulkActionsBar } from './components/bulk-actions-bar';
export { createSelection, KIND_COLLECTION, KIND_DOCUMENT } from './composables/use-selection';
export { createLevelLoader } from './composables/use-level-loader';
export { collectVisibleNodes, isWhollyShown } from './composables/visible-nodes';
export { normalizeSection, normalizeNode, normalizeLevel, normalizePreloadedLevels, normalizePathSegment } from './dto/content-list';
