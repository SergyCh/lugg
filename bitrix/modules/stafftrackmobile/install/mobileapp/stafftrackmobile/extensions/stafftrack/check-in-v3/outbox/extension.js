/**
 * @module stafftrack/check-in-v3/outbox
 */
jn.define('stafftrack/check-in-v3/outbox', (require, exports, module) => {
	const { SHARED_STORAGE_KEY, OUTBOX_KEY } = require('stafftrack/check-in-v3/auto-check-in/const');

	// The tracker lives in the context of the background component and the map in the one of the tabs
	// widget: no object of the queue is shared by the two, so what tells the map the queue moved is
	// this notice. The payload carries the size and nothing besides - a queue of a thousand points
	// travelling through a component event is exactly what the rules of the platform forbid, while the
	// size is what tells a queue that grew from one that lost points, and it is read off the payload
	// rather than paid for with a parse of the whole queue. What the notice never says is what changed.
	const OUTBOX_CHANGED_EVENT = 'stafftrack.check-in-v3.outbox:changed';

	// The queue is re-read on every build of the own lane, and a day of it is a megabyte of JSON: what
	// costs there is the parsing and not the reading of the record - the storage hands back a string it
	// already holds. So the parsed queue is kept beside the very string it came from, and a record that
	// has not moved is answered with it. The string is the whole of the test on purpose: it is written
	// by another JS context, and nothing else this one can see says whether that context wrote.
	//
	// The array is shared by every caller of one unchanged record and is therefore read-only to them -
	// frozen rather than declared so, because a sort or a splice done on it in place would spoil the
	// projection of every reader that comes after, and nothing about the record itself would say so.
	let parsedRecord = null;
	let parsedOutbox = [];
	let hasParsed = false;

	/**
	 * The points still waiting to be sent, as the sender left them in the storage. Reading is all this
	 * module does: the queue has one owner - CheckInSender - and a second writer would take points out
	 * from under a send already in flight.
	 * @returns {OutboxPoint[]} an empty queue when the record is absent, unreadable or not a list
	 */
	function readOutbox()
	{
		try
		{
			// the native storage is read synchronously and can fail on its own, so the read is under
			// the same guard as the parsing of what it returns
			const stored = Application.sharedStorage(SHARED_STORAGE_KEY).get(OUTBOX_KEY);

			if (hasParsed && stored === parsedRecord)
			{
				return parsedOutbox;
			}

			const outbox = stored ? JSON.parse(stored) : null;

			parsedRecord = stored;
			parsedOutbox = Object.freeze(Array.isArray(outbox) ? outbox : []);
			hasParsed = true;

			return parsedOutbox;
		}
		catch
		{
			// Content that cannot be read is an empty queue and not a failure: what the consumer loses
			// is the points that have not left the device yet, and what it still draws is everything
			// the server confirmed. A read that threw would take the whole drawing down with it.
			return [];
		}
	}

	module.exports = { readOutbox, OUTBOX_CHANGED_EVENT };
});
