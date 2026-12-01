/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/presence-chip
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/presence-chip', (require, exports, module) => {
	const { ChipStatusDesign } = require('ui-system/blocks/chips/chip-status');
	const { Loc } = require('loc');

	const OfficePresence = {
		PRESENT: 'present',
		ABSENT: 'absent',
		UNKNOWN: 'unknown',
	};

	/**
	 * @param {string} presence
	 * @return {{ design: ChipStatusDesign, text: string } | null}
	 */
	function getPresenceChip(presence)
	{
		if (presence === OfficePresence.PRESENT)
		{
			return {
				design: ChipStatusDesign.SUCCESS,
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_PRESENCE_PRESENT'),
			};
		}

		if (presence === OfficePresence.ABSENT)
		{
			return {
				design: ChipStatusDesign.NEUTRAL,
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_PRESENCE_ABSENT'),
			};
		}

		if (presence === OfficePresence.UNKNOWN)
		{
			return {
				design: ChipStatusDesign.NEUTRAL,
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_PRESENCE_UNKNOWN'),
			};
		}

		return null;
	}

	module.exports = { getPresenceChip, OfficePresence };
});
