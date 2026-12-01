/**
 * @module stafftrack/geo-access/hint-marks
 */
jn.define('stafftrack/geo-access/hint-marks', (require, exports, module) => {
	const { Tourist } = require('tourist');

	/**
	 * The employee closed the drawer about the auto check-ins without granting the access, so the
	 * hint about where the access is granted is owed to them. Written on the closing and read on
	 * the tab of the check-in, which is a different screen and often a different session.
	 *
	 * The marks live apart from the rest of the geo access: the debt is written by the background
	 * of the application, which starts for every employee and is kept light on purpose, and the
	 * row, the popup and the request of a position have no business being loaded there.
	 */
	const ACCESS_HINT_DUE = 'stafftrack_check_in_access_hint_due';

	/**
	 * The single show the hint ever gets. Written by the show and by nothing else, so a refusal
	 * that repeats does not bring the hint back (AC-013).
	 */
	const ACCESS_HINT_SHOWN = 'stafftrack_check_in_access_hint_shown';

	/**
	 * @returns {Promise<boolean>} false when the storage of the marks is unreachable
	 */
	const readMarks = async () => {
		try
		{
			await Tourist.ready();

			return true;
		}
		catch (error)
		{
			console.error(error);

			return false;
		}
	};

	/**
	 * Puts the hint in the queue. A hint already shown is never queued again: the employee gets it
	 * once for good, and a second refusal must not bring it back (AC-013).
	 *
	 * @returns {Promise<boolean>} whether the mark of the debt now stands
	 */
	async function rememberAccessHintDue()
	{
		if (!await readMarks())
		{
			return false;
		}

		if (!Tourist.firstTime(ACCESS_HINT_SHOWN))
		{
			return false;
		}

		if (!Tourist.firstTime(ACCESS_HINT_DUE))
		{
			return true;
		}

		await Tourist.remember(ACCESS_HINT_DUE);

		return true;
	}

	/**
	 * @returns {Promise<boolean>}
	 */
	async function isAccessHintDue()
	{
		if (!await readMarks())
		{
			return false;
		}

		return !Tourist.firstTime(ACCESS_HINT_DUE) && Tourist.firstTime(ACCESS_HINT_SHOWN);
	}

	/**
	 * Takes the debt off without spending the single show on it: the question the debt was written
	 * for has been answered by other means.
	 *
	 * @returns {Promise<void>}
	 */
	async function forgetAccessHintDue()
	{
		await Tourist.forget(ACCESS_HINT_DUE);
	}

	/**
	 * Closes the hint for good: the single show is recorded and the debt is taken off, so neither
	 * mark can raise the popup a second time.
	 *
	 * @returns {Promise<void>}
	 */
	async function markAccessHintShown()
	{
		await Tourist.remember(ACCESS_HINT_SHOWN);
		await forgetAccessHintDue();
	}

	module.exports = {
		ACCESS_HINT_DUE,
		ACCESS_HINT_SHOWN,
		rememberAccessHintDue,
		isAccessHintDue,
		forgetAccessHintDue,
		markAccessHintShown,
	};
});
