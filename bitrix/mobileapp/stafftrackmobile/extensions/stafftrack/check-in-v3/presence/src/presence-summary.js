/**
 * @module stafftrack/check-in-v3/presence/src/presence-summary
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-summary', (require, exports, module) => {
	const { Loc } = require('loc');

	// The rest of the faces is collapsed into `+N` by the avatar stack itself.
	const VISIBLE_AVATAR_COUNT = 3;

	const NO_CHECKINS_TAB = 'no_checkins';

	/**
	 * What the collapsed card says about the day, off the first portion of the tab without check-ins
	 * (`presence.list.v2`, ADR «Карточка»).
	 *
	 * The number of the title is the number of a tab of the server: the working today, the ones on a pause included;
	 * those who finished a past day, the days left open among them; those who have not started a day to come (Q8).
	 *
	 * The faces are the rows of the portion, the people the map has nothing to show for: the working without check-ins
	 * today, those who finished a past day without them. The rest of the tab is `+N`, and a day to come has no faces.
	 * The faces stand right after the title, and the title that leads to them ends with a colon.
	 *
	 * @param {?object} data a portion of `presence.list.v2` of the tab without check-ins
	 * @return {{title: ?string, avatarUserIds: number[], restCount: number, hasAvatars: boolean}}
	 */
	const buildSummary = (data) => {
		const avatarUserIds = faceUserIdsOf(data);
		const hasAvatars = avatarUserIds.length > 0;

		return {
			title: titleOf(data, hasAvatars),
			avatarUserIds,
			restCount: Math.max(0, countOf(data, NO_CHECKINS_TAB) - VISIBLE_AVATAR_COUNT),
			hasAvatars,
		};
	};

	/**
	 * @param {?object} data
	 * @param {boolean} hasAvatars
	 * @return {?string}
	 */
	const titleOf = (data, hasAvatars) => {
		if (!data)
		{
			return null;
		}

		if (data.dateKind === 'future')
		{
			return Loc.getMessage('M_STAFFTRACK_PRESENCE_NOT_STARTED', { '#COUNT#': countOf(data, 'not_started') });
		}

		if (data.dateKind === 'past')
		{
			const finishedCount = countOf(data, 'finished');

			return hasAvatars
				? Loc.getMessage('M_STAFFTRACK_PRESENCE_WORKING_CLOSED_WITH_AVATARS', { '#COUNT#': finishedCount })
				: Loc.getMessage('M_STAFFTRACK_PRESENCE_WORKING_CLOSED', { '#COUNT#': finishedCount })
			;
		}

		const workingCount = countOf(data, 'working');

		return hasAvatars
			? Loc.getMessage('M_STAFFTRACK_PRESENCE_WORKING_WITH_AVATARS', { '#COUNT#': workingCount })
			: Loc.getMessage('M_STAFFTRACK_PRESENCE_WORKING', { '#COUNT#': workingCount })
		;
	};

	/**
	 * @param {?object} data
	 * @return {number[]}
	 */
	const faceUserIdsOf = (data) => {
		if (!data || data.dateKind === 'future')
		{
			return [];
		}

		return data.items.map((item) => item.userId);
	};

	/**
	 * @param {?object} data
	 * @param {string} tabCode
	 * @return {number} the number the server gives the tab, zero for a tab the date does not have
	 */
	const countOf = (data, tabCode) => (data?.tabs ?? []).find((tab) => tab.code === tabCode)?.count ?? 0;

	module.exports = { buildSummary, VISIBLE_AVATAR_COUNT };
});
