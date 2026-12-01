/**
 * @module stafftrack/geo-access/src/access-row
 */
jn.define('stafftrack/geo-access/src/access-row', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color } = require('tokens');
	const { Card } = require('ui-system/layout/card');
	const { SettingSelector, SettingMode } = require('ui-system/blocks/setting-selector');
	const { createTestIdGenerator } = require('utils/test');

	const SUBTITLE_MAX_LINES = 3;

	/**
	 * Row of the geo access in the block of the personal settings. The calm state carries neither
	 * a chevron nor a handler: there is nothing to press it for, and the access is revoked in the
	 * settings of the phone and not here.
	 *
	 * @param {Object} props
	 * @param {GeoAccessState} props.state
	 * @param {function} [props.onGrant]
	 * @param {string} [props.testIdPrefix]
	 * @returns {Object}
	 */
	function AccessRow({ state, onGrant, testIdPrefix = 'check-in-settings' })
	{
		const hasAccess = state?.hasAccess === true;
		const getTestId = createTestIdGenerator({ prefix: `${testIdPrefix}-geo-access` });

		return Card(
			{
				border: true,
				testId: getTestId('container'),
			},
			SettingSelector({
				testId: getTestId(),
				title: Loc.getMessage('STAFFTRACK_GEO_ACCESS_ROW_TITLE'),
				// One and the same in both states: the subtitle says what the auto check-ins do, and
				// which of the two states the employee is in is said by the value on the right.
				subtitle: Loc.getMessage('STAFFTRACK_GEO_ACCESS_ROW_SUBTITLE'),
				// PRD section 5: three lines and no more. The block allows five by default, so a phrase that
				// grows - here or in a translation - would push the rows below it down the screen.
				numberOfLinesSubtitle: SUBTITLE_MAX_LINES,
				mode: SettingMode.PARAMETER,
				modeParams: {
					text: Loc.getMessage(
						hasAccess
							? 'STAFFTRACK_GEO_ACCESS_ROW_VALUE_GRANTED'
							: 'STAFFTRACK_GEO_ACCESS_ROW_VALUE_GRANT',
					),
					color: hasAccess ? Color.base4 : Color.accentMainPrimary,
					chevron: !hasAccess,
				},
				onClick: hasAccess ? undefined : onGrant,
			}),
		);
	}

	module.exports = { AccessRow };
});
