export interface NoteKbOpenOptions {
	/** Widget of the component the shell is shown in: the navigation bar of the screen belongs to it. */
	layout: LayoutWidget,
	/** Path inside the knowledge base, relative to /note; empty string opens the home of the base. */
	entryPath?: string,
}

export interface NoteKbScreenProps {
	/** Widget the screen builds its navigation bar in. */
	layout: LayoutWidget,
	/** Address of the page of the knowledge base, ready for the web view. */
	url: string,
	/** Title the shell opens with. */
	title: string,
}

export interface NoteKbScreenState {
	/**
	 * Whether the page has shown itself. It answers one question and answers it once: the placeholder
	 * covers the web view until the page reports itself ready AND the pause that follows that report
	 * has run out (`src/screen.js`, `PAGE_READY_DELAY`), and never comes back after that.
	 */
	pageReady: boolean,
}

/**
 * Data of an event of the page, one shape per name of the contract. The names themselves stay in
 * `src/const.js`, in the single copy this half of the bridge is allowed to hold, so the shapes stand
 * here on their own: `parseIncoming()` is what ties a name to its shape.
 */
export type NoteKbIncomingPayload =
	| { url: string }
	| { url: string, name: string }
	| { hasLayer: boolean, canGoBack: boolean, ackId: number | null }
	| { pickId: string, documentId: number, collectionId: number, multiple: boolean }
	| { uploadId: string };

export interface NoteKbIncomingEvent {
	/** Name of the event, one of those the page is allowed to send. */
	name: string,
	/** Payload already checked against the contract of that name. */
	payload: NoteKbIncomingPayload,
}
