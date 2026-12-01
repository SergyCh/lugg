import type { DocumentData } from 'note.editor';

export type RouteDocumentContext = {
	status: 'idle' | 'loading' | 'ready' | 'not_found' | 'error',
	docId: number,
	document: DocumentData | null,
	ancestors: DocumentData[],
	openContext: Object | null,
	errorMessage: string,
};

export type ResolveResult = {
	status: 'ready' | 'not_found' | 'error',
	document: DocumentData | null,
	ancestors: DocumentData[],
	openContext: Object | null,
	errorMessage: string,
};

// What the mobile header collapse decides on, and what it decides. Kept as a pair of plain shapes so
// the rule itself is a pure function of the scroll position and testable without a scrolling page.
export type HeaderCollapseInput = {
	scrollY: number,
	maxScroll: number,
	anchorY: number,
	compact: boolean,
};

export type HeaderCollapseState = {
	compact: boolean,
	anchorY: number,
};
