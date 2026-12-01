/**
 * @module stafftrack/geo-access
 */
jn.define('stafftrack/geo-access', (require, exports, module) => {
	const { CheckInV3Analytics } = require('stafftrack/check-in-v3/analytics');
	const { readAccessState } = require('stafftrack/geo-access/src/access-state');
	const { grantAccess, GrantOutcome } = require('stafftrack/geo-access/src/grant');
	const { AccessRow } = require('stafftrack/geo-access/src/access-row');
	const { AccessHintResult, showAccessHintIfDue } = require('stafftrack/geo-access/src/hint');

	/**
	 * The row of the geo access was put in front of the employee. The screen reports the fact of
	 * the opening and its state, and nothing else: which fields that turns into is the business of
	 * the markup and not of two copies of a screen.
	 *
	 * A state that is not there is a row that is not there either - the build cannot say whether
	 * the permission is granted - and a show of nothing is not reported.
	 *
	 * @param {?GeoAccessState} state
	 */
	function reportAccessRowShown(state)
	{
		if (!state)
		{
			return;
		}

		CheckInV3Analytics.sendAccessAlertShow(state.hasAccess === true);
	}

	module.exports = {
		readAccessState,
		grantAccess,
		GrantOutcome,
		AccessRow,
		reportAccessRowShown,
		AccessHintResult,
		showAccessHintIfDue,
	};
});
