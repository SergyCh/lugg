import { Type } from 'main.core';

/** Three product states of saving plus the neutral one, as the header of the document knows them. */
export type SaveState = 'neutral' | 'saving' | 'saved' | 'failed';

export type SaveStatus = {
	state: SaveState,
	// filled in only for 'failed'; the text is shown to the user
	errorMessage: ?string,
};

/**
 * Starts the save the editor runs on its own. OnlyOffice keeps saving entirely inside the document
 * server: the editor saves by itself and by its own button, and its public interface for the page
 * offers no save among its methods - a forced save is a call between the servers. So the shell has
 * nothing to pass here and the header renders no retry, which costs the user nothing: the editor
 * repeats a refused save on its own, and the repetition reaches the header as the next state of the
 * document. A request appears the day a save of this document becomes reachable from the page.
 */
export type SaveRequest = () => void;

export type SaveAdapterOptions = {
	requestSave: ?SaveRequest,
};

/** `onDocumentStateChange` of the editor: `data` is true while the changes are not collected yet. */
type DocumentStateChangeEvent = {
	data: ?boolean,
};

/** Payload of `onError` of the editor. */
type EditorError = {
	errorCode: ?number,
	errorDescription: ?string,
};

/**
 * State of saving of a document opened in OnlyOffice, told to the header in the three product states
 * of the editor adapter contract. The editor reports the beginning of a change and the moment it has
 * handed every change over to the document server - that moment is the save the header shows, the
 * same one the own indicator of the editor works by. The channel of the document confirms the write
 * to Disk afterwards and only repeats the state the header is already in.
 */
export default class SaveAdapter
{
	#listeners: Set<Function> = new Set();
	#status: ?SaveStatus = null;
	#requestSave: ?SaveRequest = null;

	constructor(options: SaveAdapterOptions = {})
	{
		if (Type.isFunction(options.requestSave))
		{
			this.#requestSave = options.requestSave;
		}
	}

	subscribeToSaveStatus(listener: Function): Function
	{
		if (!Type.isFunction(listener))
		{
			return () => {};
		}

		this.#listeners.add(listener);

		// a header mounted after the editor has already reported something starts from the truth
		if (this.#status !== null)
		{
			listener(this.#status);
		}

		return () => {
			this.#listeners.delete(listener);
		};
	}

	canRetrySave(): boolean
	{
		return this.#requestSave !== null;
	}

	async retrySave(): Promise<void>
	{
		if (this.#requestSave === null)
		{
			return;
		}

		this.#publish({ state: 'saving' });

		try
		{
			// the request is only started here: its result comes back as the next status, not as a resolution
			this.#requestSave();
		}
		catch
		{
			// the attempt could not even be started, so the refusal has no explanation of its own
			this.#publish({ state: 'failed' });
		}
	}

	/**
	 * A document with changes the editing service has not collected yet is a document being saved, and
	 * a document whose changes it has collected is a saved one. This is the only source of the status
	 * inside the session: the channel of the document reports the save which ends the session, not the
	 * saves inside it, so waiting for it would leave the header in saving until the very end.
	 */
	handleDocumentStateChange(event: DocumentStateChangeEvent): void
	{
		if (event?.data === true)
		{
			this.#publish({ state: 'saving' });

			return;
		}

		if (event?.data === false && this.#hasUnconfirmedChanges())
		{
			this.#publish({ state: 'saved' });
		}
	}

	/** The channel of the document carries the write to Disk of the save which ended the session. */
	handleSaveConfirmed(): void
	{
		this.#publish({ state: 'saved' });
	}

	/**
	 * The session ended on a save which never reached Disk. The channel tells the outcome of the whole
	 * session, so the refusal is published whatever the header shows now: the editor of this page may
	 * have handed its changes over long ago and be sitting in saved, and that is exactly the claim
	 * being taken back. The reason belongs to the editor which failed and does not travel the channel.
	 */
	handleSaveRejected(): void
	{
		this.#publish({ state: 'failed' });
	}

	/**
	 * Errors of opening arrive the same way as errors of saving, so a refusal is reported only while
	 * there are changes no save has confirmed yet.
	 */
	handleEditorError(error: EditorError): void
	{
		if (!this.#hasUnconfirmedChanges())
		{
			return;
		}

		this.#publish({
			state: 'failed',
			errorMessage: Type.isStringFilled(error?.errorDescription) ? error.errorDescription : undefined,
		});
	}

	#hasUnconfirmedChanges(): boolean
	{
		return this.#status?.state === 'saving' || this.#status?.state === 'failed';
	}

	#publish(status: SaveStatus): void
	{
		if (this.#status?.state === status.state && this.#status?.errorMessage === status.errorMessage)
		{
			return;
		}

		this.#status = status;
		this.#listeners.forEach((listener) => listener(status));
	}
}
