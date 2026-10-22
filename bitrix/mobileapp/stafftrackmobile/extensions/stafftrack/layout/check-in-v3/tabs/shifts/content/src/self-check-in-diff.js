/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/self-check-in-diff
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/self-check-in-diff', (require, exports, module) => {
	/**
	 * Picks the current user's own check-ins out of a slice diff batch. A check-in is own when its
	 * numeric userId matches selfId, or when it is an optimistic manual entity (temp_ id) created
	 * on this device. Other users' check-ins are left for the pull handler, so this never causes a
	 * double render.
	 * @param {Array<object>} addedCheckIns
	 * @param {number|string} selfId
	 * @return {Array<object>}
	 */
	const selectSelfAddedCheckIns = (addedCheckIns, selfId) => {
		if (!Array.isArray(addedCheckIns))
		{
			return [];
		}

		const numericSelfId = Number(selfId);

		return addedCheckIns.filter((checkIn) => {
			if (!checkIn)
			{
				return false;
			}

			if (String(checkIn.id).startsWith('temp_'))
			{
				return true;
			}

			return Number(checkIn.userId) === numericSelfId;
		});
	};

	module.exports = {
		selectSelfAddedCheckIns,
	};
});
