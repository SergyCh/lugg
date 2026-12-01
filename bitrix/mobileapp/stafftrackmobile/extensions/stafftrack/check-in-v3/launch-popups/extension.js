/**
 * @module stafftrack/check-in-v3/launch-popups
 */
jn.define('stafftrack/check-in-v3/launch-popups', (require, exports, module) => {
	const { MemoryStorage } = require('native/memorystore');

	// The popups are put up by the background of the application and by the screen of the check-in, which are
	// different contexts, so what was shown is kept in the shared store: it serves every context of one start of the
	// application and is gone with it.
	const LAUNCH_POPUPS_STORAGE_ID = 'stafftrack.check-in-v3-launch-popups';

	/**
	 * The popups of the check-in that give way to one another within one start of the application.
	 *
	 * @type {{
	 *   GEO_PERMISSION_DRAWER: 'geo_permission_drawer',
	 *   AUTO_CHECK_INS_ENABLED: 'auto_check_ins_enabled',
	 *   ACCESS_HINT: 'access_hint',
	 *   PRESENCE_AHA: 'presence_aha',
	 * }}
	 */
	const LaunchPopup = Object.freeze({
		// the drawer about the geo permission, put up by the background
		GEO_PERMISSION_DRAWER: 'geo_permission_drawer',
		// the popup put up by the background once the permission is granted from that drawer
		AUTO_CHECK_INS_ENABLED: 'auto_check_ins_enabled',
		// the hint by the button of three dots about where the geo access is granted
		ACCESS_HINT: 'access_hint',
		// the popup about the presence list on the card over the map
		PRESENCE_AHA: 'presence_aha',
	});

	// An employee signed in anew within the same run of the application starts with nothing shown.
	const storageOfTheUser = () => new MemoryStorage(`${LAUNCH_POPUPS_STORAGE_ID}.${Number(env.userId) || 0}`);

	/**
	 * Called once the popup is on the screen. A store that refused the write leaves the popups that give way to this
	 * one as they were before it.
	 *
	 * @param {string} popup one of LaunchPopup
	 * @return {Promise<void>}
	 */
	const markShownInThisLaunch = async (popup) => {
		try
		{
			await storageOfTheUser().set(popup, true);
		}
		catch (error)
		{
			console.error(error);
		}
	};

	/**
	 * @param {...string} popups of LaunchPopup
	 * @return {boolean} whether any of them was shown in this start of the application; false where the store cannot
	 *   be read, so the popups keep the order they had without it
	 */
	const wasShownInThisLaunch = (...popups) => {
		try
		{
			const storage = storageOfTheUser();

			return popups.some((popup) => storage.getSync(popup) === true);
		}
		catch (error)
		{
			console.error(error);

			return false;
		}
	};

	module.exports = {
		LaunchPopup,
		markShownInThisLaunch,
		wasShownInThisLaunch,
	};
});
