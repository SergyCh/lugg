/**
 * @module stafftrack/layout/check-in-v3/tabs/offices/content/src/marker-ids
 */
jn.define('stafftrack/layout/check-in-v3/tabs/offices/content/src/marker-ids', (require, exports, module) => {
	const OFFICE_MARKER_PREFIX = 'office-';

	const getOfficeMarkerId = (officeId) => `${OFFICE_MARKER_PREFIX}${officeId}`;

	const getOfficeIdFromMarker = (markerId) => {
		if (typeof markerId !== 'string' || !markerId.startsWith(OFFICE_MARKER_PREFIX))
		{
			return null;
		}

		const officeId = Number.parseInt(markerId.slice(OFFICE_MARKER_PREFIX.length), 10);

		return Number.isNaN(officeId) ? null : officeId;
	};

	module.exports = { getOfficeMarkerId, getOfficeIdFromMarker };
});
