import { Type } from 'main.core';
import { NoteBridgeEvent, NoteMobileBridge, NoteMobileBridgeContext } from 'note.ui.mobile-bridge';
import { toPositiveInt } from '../utils/normalize';

const pendingPicks: Map<string, (items: Array<Object>) => void> = new Map();
const pendingTextPicks: Map<string, (data: Object) => void> = new Map();
let unsubscribe = null;
let unsubscribeText = null;
// The editors this service is open for. A page may hold more than one at a time (a document and the
// description of a collection), and the one that closes first must not take the subscription of the
// other with it.
let openEditors = 0;

// The refusals the shell can answer a read with. Each value is the code of the same failure on the
// page, so a caller reading a file has one set of failures however the file was chosen.
export const NativeFileErrorCode = Object.freeze({
	UNREADABLE: 'UNREADABLE',
	INVALID_EXTENSION: 'INVALID_EXTENSION',
});

// What the shell puts in the `error` field of its answer, and the failure each stands for here. A
// code the shell does not name falls back to the unreadable one.
const SHELL_TEXT_ERRORS = Object.freeze({
	'wrong-type': NativeFileErrorCode.INVALID_EXTENSION,
	unreadable: NativeFileErrorCode.UNREADABLE,
});

export class NativeFileError extends Error
{
	code: string;

	constructor(code: string)
	{
		super(code);
		this.name = 'NativeFileError';
		this.code = code;
	}
}

function createPickId(): string
{
	return `pick-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function handlePicked(data: Object): void
{
	const pickId = Type.isPlainObject(data) && Type.isStringFilled(data.pickId) ? data.pickId : '';
	const handler = pendingPicks.get(pickId);
	// A label nobody here asked with belongs to somebody else: the reader is free to press the button
	// twice, and each press is answered under its own label or not at all.
	if (!handler)
	{
		return;
	}

	pendingPicks.delete(pickId);
	handler(Type.isArrayFilled(data.items) ? data.items : []);
}

function handleTextPicked(data: Object): void
{
	const pickId = Type.isPlainObject(data) && Type.isStringFilled(data.pickId) ? data.pickId : '';
	const handler = pendingTextPicks.get(pickId);
	if (!handler)
	{
		return;
	}

	pendingTextPicks.delete(pickId);
	handler(data);
}

/**
 * Ids of the objects of Disk among what the reader chose. An element of Disk is told from a file of
 * the device by carrying one, and it arrives as a string.
 */
export function readDiskObjectIds(items: mixed): Array<number>
{
	if (!Type.isArrayFilled(items))
	{
		return [];
	}

	return items
		.map((item: mixed) => (Type.isPlainObject(item) ? toPositiveInt(item.diskObjectId) : null))
		.filter((objectId) => objectId !== null)
	;
}

/**
 * Files of the device among what the reader chose. A file of the device is told from an element of
 * Disk by carrying a label of upload instead of an identifier of an object: the file itself stays on
 * the device, and the shell uploads it under that very label.
 */
export function readDeviceFiles(items: mixed): Array<Object>
{
	if (!Type.isArrayFilled(items))
	{
		return [];
	}

	return items.filter(
		(item: mixed) => Type.isPlainObject(item) && Type.isStringFilled(item.uploadId),
	);
}

/**
 * The one entry point of a file inside the native shell: the page asks the app to show its own
 * picker and is told, later, what the reader chose.
 *
 * Asking is not a request with an answer. The picker of the app has two callbacks of its own, they
 * come in no fixed order and may stand seconds apart, and closing the list means it left the screen —
 * not that the reader is done. So a choice arrives as a notification, and a cancel arrives as no
 * notification at all: there is nothing to wait for and nothing to time out. Any delay hung on the
 * close would be a guess, and a guess eats a file that was chosen.
 *
 * Which is why the subscription lives as long as an editor is open, and not as long as a request is
 * standing.
 */
export const NativeFileService = {
	/**
	 * Whether the shell has announced its bridge. Asked at the moment of the click rather than
	 * remembered: the announcement comes after the first frame, and a document may well be open
	 * before it.
	 */
	isDeclared(): boolean
	{
		return NoteMobileBridgeContext.get();
	},

	start(): void
	{
		openEditors += 1;
		if (unsubscribe)
		{
			return;
		}

		unsubscribe = NoteMobileBridge.subscribe(NoteBridgeEvent.FILE_PICKED, handlePicked);
		unsubscribeText = NoteMobileBridge.subscribe(NoteBridgeEvent.FILE_TEXT_PICKED, handleTextPicked);
	},

	stop(): void
	{
		openEditors = Math.max(0, openEditors - 1);
		if (openEditors > 0)
		{
			return;
		}

		unsubscribe?.();
		unsubscribe = null;
		unsubscribeText?.();
		unsubscribeText = null;
		pendingPicks.clear();
		pendingTextPicks.clear();
	},

	/**
	 * Asks the app for a file. Answers whether the ask reached the shell — and nothing about what the
	 * reader will do with the picker, which is not this call's to know.
	 *
	 * @param onPicked receives the elements of the choice under this very label, once and never again.
	 */
	requestPick({ documentId, collectionId, multiple = true, onPicked }: {
		documentId?: number | null,
		collectionId?: number | null,
		multiple?: boolean,
		onPicked: (items: Array<Object>) => void,
	}): boolean
	{
		if (!Type.isFunction(onPicked))
		{
			return false;
		}

		const pickId = createPickId();
		const sent = NoteMobileBridge.send(NoteBridgeEvent.FILE_PICK, {
			pickId,
			documentId: toPositiveInt(documentId) ?? 0,
			collectionId: toPositiveInt(collectionId) ?? 0,
			multiple: multiple !== false,
		});

		if (sent)
		{
			pendingPicks.set(pickId, onPicked);
		}

		return sent;
	},

	/**
	 * Asks the app for a file the page reads rather than attaches, and answers with it in the shape a
	 * chosen file has in a browser: the body of the file and its name, and nothing of the device.
	 *
	 * A cancel is the answer that never comes, the same as with a choice of files — so the promise of a
	 * cancelled pick is never settled, and there is nothing waiting on it.
	 *
	 * @return the file, or null when the shell is not there to ask.
	 */
	requestTextFile({ type = 'text/plain' }: { type?: string } = {}): Promise<File | null>
	{
		return new Promise((resolve, reject) => {
			const pickId = createPickId();
			const sent = NoteMobileBridge.send(NoteBridgeEvent.FILE_TEXT_PICK, { pickId });
			if (!sent)
			{
				resolve(null);

				return;
			}

			pendingTextPicks.set(pickId, (data: Object) => {
				const name = Type.isStringFilled(data?.name) ? data.name : '';
				const text = Type.isString(data?.text) ? data.text : '';
				// A file that could not be read must never reach the caller as an empty one: an import
				// replaces the whole body, and an empty body would wipe the document instead of failing.
				if (Type.isStringFilled(data?.error) || name === '')
				{
					reject(new NativeFileError(
						SHELL_TEXT_ERRORS[data?.error] ?? NativeFileErrorCode.UNREADABLE,
					));

					return;
				}

				resolve(new File([text], name, { type }));
			});
		});
	},
};
