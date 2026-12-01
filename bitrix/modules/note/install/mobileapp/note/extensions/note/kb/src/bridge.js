/**
 * @module note/kb/src/bridge
 */
jn.define('note/kb/src/bridge', (require, exports, module) => {
	const { Type } = require('type');
	const { NoteKbEvent } = require('note/kb/src/const');

	// Only what the page is allowed to say. The names the shell sends back are deliberately out: an
	// event of the app coming from the web is not part of the contract.
	const INCOMING_EVENTS = Object.freeze([
		NoteKbEvent.PAGE_READY,
		NoteKbEvent.NAVIGATION_STATE,
		NoteKbEvent.LINK_OPEN,
		NoteKbEvent.FILE_OPEN,
		NoteKbEvent.FILE_PICK,
		NoteKbEvent.FILE_TEXT_PICK,
		NoteKbEvent.FILE_UPLOAD_CANCEL,
	]);

	function readNameFrom(source)
	{
		if (!Type.isPlainObject(source))
		{
			return '';
		}

		const name = source.eventType || source.type || source.name;

		return Type.isStringFilled(name) ? name : '';
	}

	function readEventName(event)
	{
		return readNameFrom(event) || readNameFrom(event.data) || readNameFrom(event.params);
	}

	function readEventData(event)
	{
		if (Type.isPlainObject(event.data))
		{
			return event.data;
		}

		if (Type.isPlainObject(event.params))
		{
			return event.params;
		}

		return {};
	}

	function readText(value)
	{
		return Type.isStringFilled(value) ? value : '';
	}

	function readCount(value)
	{
		return Type.isNumber(value) && Number.isFinite(value) ? value : 0;
	}

	function validateFor(name, data)
	{
		switch (name)
		{
			case NoteKbEvent.PAGE_READY:
				return { url: readText(data.url) };

			case NoteKbEvent.NAVIGATION_STATE:
				return {
					hasLayer: data.hasLayer === true,
					canGoBack: data.canGoBack === true,
					// A press the page answers carries its number back; a state of its own carries none,
					// and a number that is not one is the same as none.
					ackId: Type.isNumber(data.ackId) && Number.isFinite(data.ackId) ? data.ackId : null,
				};

			case NoteKbEvent.LINK_OPEN:
				return Type.isStringFilled(data.url) ? { url: data.url } : null;

			case NoteKbEvent.FILE_OPEN:
				return Type.isStringFilled(data.url)
					? { url: data.url, name: readText(data.name) }
					: null;

			case NoteKbEvent.FILE_PICK:
				return Type.isStringFilled(data.pickId)
					? {
						pickId: data.pickId,
						documentId: readCount(data.documentId),
						collectionId: readCount(data.collectionId),
						multiple: data.multiple === true,
					}
					: null;

			// A text file is read whole and given to the page as a string, so there is nothing to say
			// about it beyond which ask it answers.
			case NoteKbEvent.FILE_TEXT_PICK:
				return Type.isStringFilled(data.pickId) ? { pickId: data.pickId } : null;

			case NoteKbEvent.FILE_UPLOAD_CANCEL:
				return Type.isStringFilled(data.uploadId) ? { uploadId: data.uploadId } : null;

			default:
				return null;
		}
	}

	/**
	 * @param {*} event as the web view hands it over, in any of the forms the page sends it
	 * @return {?NoteKbIncomingEvent} null when the event is outside the contract
	 */
	function parseIncoming(event)
	{
		if (!Type.isPlainObject(event))
		{
			return null;
		}

		const name = readEventName(event);
		if (!INCOMING_EVENTS.includes(name))
		{
			return null;
		}

		const payload = validateFor(name, readEventData(event));

		return payload === null ? null : { name, payload };
	}

	module.exports = { parseIncoming };
});
