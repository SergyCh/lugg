/**
 * @module stafftrack/check-in/availability
 */
jn.define('stafftrack/check-in/availability', (require, exports, module) => {
	const CheckInAvailability = {
		AVAILABLE: 'available',
		DISABLED_BY_SETTINGS: 'disabledBySettings',
		UNAVAILABLE_BY_REGION: 'unavailableByRegion',
	};

	/**
	 * The region verdict wins over the portal setting: where geo features are closed by region,
	 * nobody can turn check-in on, so the "ask your manager"/"go to settings" screen would be a dead end.
	 * An absent region flag means available: an older server does not send it and must not close the screen.
	 *
	 * @param {{ enabledBySettings: boolean, availableByRegion: boolean }} state
	 * @returns {string} one of the CheckInAvailability values
	 */
	const resolveAvailability = ({ enabledBySettings, availableByRegion }) => {
		if (availableByRegion === false)
		{
			return CheckInAvailability.UNAVAILABLE_BY_REGION;
		}

		return enabledBySettings === false
			? CheckInAvailability.DISABLED_BY_SETTINGS
			: CheckInAvailability.AVAILABLE;
	};

	module.exports = { CheckInAvailability, resolveAvailability };
});
