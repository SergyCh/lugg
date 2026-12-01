/**
 * @module stafftrack/layout/check-in-v3/description-limit
 */
jn.define('stafftrack/layout/check-in-v3/description-limit', (require, exports, module) => {
	const MAX_DESCRIPTION_STORAGE_LENGTH = 255;
	const SERVER_ENCODED_EMOJI_LENGTH = 10;

	const getDescriptionStorageLength = (description) => {
		return [...String(description ?? '')].reduce((length, symbol) => {
			return length + (symbol.codePointAt(0) > 0xFFFF ? SERVER_ENCODED_EMOJI_LENGTH : symbol.length);
		}, 0);
	};

	const getDescriptionStorageRemainder = (description) => {
		return MAX_DESCRIPTION_STORAGE_LENGTH - getDescriptionStorageLength(description);
	};

	const isDescriptionStorageLengthExceeded = (description) => {
		return getDescriptionStorageRemainder(description) < 0;
	};

	module.exports = {
		MAX_DESCRIPTION_STORAGE_LENGTH,
		getDescriptionStorageLength,
		getDescriptionStorageRemainder,
		isDescriptionStorageLengthExceeded,
	};
});
