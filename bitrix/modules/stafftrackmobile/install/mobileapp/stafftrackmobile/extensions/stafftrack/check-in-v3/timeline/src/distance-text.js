/**
 * @module stafftrack/check-in-v3/timeline/src/distance-text
 */
jn.define('stafftrack/check-in-v3/timeline/src/distance-text', (require, exports, module) => {
	const { Loc } = require('loc');

	const METERS_IN_KM = 1000;

	// The app has no locale-aware number formatter: Intl is only trusted on iOS (see utils/string
	// IntlCollator) and money formats come per currency from the server. So the decimal separator is
	// picked by the interface language; the comma list follows currency's own per-area separators.
	const COMMA_DECIMAL_LANGUAGES = new Set(['ru', 'ua', 'by', 'kz', 'de', 'fr', 'it', 'pl', 'tr', 'br', 'vn', 'id']);

	const applyDecimalSeparator = (value) => (
		COMMA_DECIMAL_LANGUAGES.has(env?.languageId)
			? String(value).replace('.', ',')
			: String(value)
	);

	/**
	 * Renders a distance as "8,4 km" when >= 1 km (one decimal in the locale separator), "840 m" below.
	 *
	 * @param {number} distanceMeters
	 * @returns {string}
	 */
	const formatDistance = (distanceMeters) => {
		const meters = Math.max(0, Math.round(distanceMeters || 0));
		if (meters >= METERS_IN_KM)
		{
			const km = Math.round(meters / 100) / 10;

			return Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_DISTANCE_KM', {
				'#VALUE#': applyDecimalSeparator(km),
			});
		}

		return Loc.getMessage('M_STAFFTRACK_CHECK_IN_NEW_TIMELINE_DISTANCE_M', { '#VALUE#': meters });
	};

	module.exports = { formatDistance };
});
