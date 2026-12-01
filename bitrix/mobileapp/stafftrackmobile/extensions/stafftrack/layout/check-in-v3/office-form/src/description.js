/**
 * @module stafftrack/layout/check-in-v3/office-form/src/description
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/description', (require, exports, module) => {
	// The limit of the server, counted in code points as it counts them: the stock counters of the inputs
	// count UTF-16 units, and an emoji would take two characters of the limit there.
	const DESCRIPTION_MAX_LENGTH = 1000;
	const DESCRIPTION_COUNTER_FROM = 900;

	/**
	 * @param {string} text
	 * @return {number} code points, a line break is one of them
	 */
	const countCharacters = (text) => [...text].length;

	/**
	 * @param {string} text
	 * @param {number} limit code points
	 * @return {string} the text without a surrogate pair cut in two
	 */
	const truncateCharacters = (text, limit) => [...text].slice(0, Math.max(0, limit)).join('');

	/**
	 * The edit is found as the part of the new text between the beginning and the end it shares with the old one.
	 *
	 * @param {string[]} previous code points
	 * @param {string[]} next code points
	 * @return {{ head: number, tail: number }} the code points of the shared beginning and end
	 */
	const findSharedEdges = (previous, next) => {
		const shortest = Math.min(previous.length, next.length);

		let head = 0;
		while (head < shortest && previous[head] === next[head])
		{
			head++;
		}

		let tail = 0;
		while (
			tail < shortest - head
			&& previous[previous.length - 1 - tail] === next[next.length - 1 - tail]
		)
		{
			tail++;
		}

		return { head, tail };
	};

	/**
	 * A change that keeps the description within the limit is taken as it is. Over the limit, a character typed
	 * is refused, and a pasted text is cut to the room left with the text around it kept; a change that only
	 * takes characters off is taken as it is, even when the description is still too long.
	 *
	 * @param {string} previous
	 * @param {string} next
	 * @return {{ value: string, truncated: boolean }} `truncated` when a pasted text was cut
	 */
	const applyDescriptionInput = (previous, next) => {
		const nextCharacters = [...next];
		if (nextCharacters.length <= DESCRIPTION_MAX_LENGTH)
		{
			return { value: next, truncated: false };
		}

		const previousCharacters = [...previous];
		const { head, tail } = findSharedEdges(previousCharacters, nextCharacters);
		const inserted = nextCharacters.slice(head, nextCharacters.length - tail);

		if (inserted.length === 0)
		{
			return { value: next, truncated: false };
		}

		if (inserted.length === 1)
		{
			return { value: previous, truncated: false };
		}

		const room = Math.max(0, DESCRIPTION_MAX_LENGTH - head - tail);
		const value = [
			...nextCharacters.slice(0, head),
			...inserted.slice(0, room),
			...nextCharacters.slice(nextCharacters.length - tail),
		].join('');

		return { value, truncated: true };
	};

	module.exports = {
		DESCRIPTION_MAX_LENGTH,
		DESCRIPTION_COUNTER_FROM,
		countCharacters,
		truncateCharacters,
		applyDescriptionInput,
	};
});
