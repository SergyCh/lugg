/**
 * @module stafftrack/geo-access/src/access-state
 */
jn.define('stafftrack/geo-access/src/access-state', (require, exports, module) => {
	const { Tourist } = require('tourist');
	const { Geo } = require('utils/geo');

	/**
	 * The consent of the employee to the collection: given in the drawer or with the row, taken back
	 * only by turning the drawer down.
	 * @param {string} grantedMarker
	 * @returns {Promise<boolean>}
	 */
	const isGrantRemembered = async (grantedMarker) => {
		try
		{
			await Tourist.ready();

			return !Tourist.firstTime(grantedMarker);
		}
		catch (error)
		{
			console.error(error);

			return false;
		}
	};

	/**
	 * The permission of the phone, told apart from a build that cannot answer about it at all:
	 * `getLocationStatus()` gives back nothing where the feature of the status is off.
	 *
	 * @returns {Promise<boolean|null>} null where the state of the permission is unknown
	 */
	const readPermission = async () => {
		try
		{
			const status = await Geo.getLocationStatus();

			// A native call that answered - even with a refusal - is an answer; only the absence of
			// one is unknown. An error below is a failed read and not a build without the status,
			// so it does not take the row off the screen.
			if (status === null || status === undefined)
			{
				return null;
			}

			return Geo.isLocationPermissionGranted(status);
		}
		catch (error)
		{
			console.error(error);

			return false;
		}
	};

	/**
	 * State of the geo access for the auto check-ins. The access is the consent alone: a permission
	 * the phone does not give is asked for again by the drawer on the next start. Nothing is cached,
	 * so every call reads both halves anew.
	 *
	 * Answered with null where the permission of the phone is unknown: the tracker of such a build
	 * refuses to start whatever the marker says, so the row is not drawn at all.
	 *
	 * @param {{ grantedMarker: string }} params
	 * @returns {Promise<GeoAccessState|null>}
	 */
	async function readAccessState({ grantedMarker })
	{
		const [isRemembered, isGranted] = await Promise.all([
			isGrantRemembered(grantedMarker),
			readPermission(),
		]);

		if (isGranted === null)
		{
			return null;
		}

		return {
			isRemembered,
			isPermissionGranted: isGranted,
			hasAccess: isRemembered,
		};
	}

	module.exports = { readAccessState };
});
