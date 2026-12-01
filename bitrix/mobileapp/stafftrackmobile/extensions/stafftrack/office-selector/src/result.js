/**
 * @module stafftrack/office-selector/src/result
 */
jn.define('stafftrack/office-selector/src/result', (require, exports, module) => {
	const OFFICE_ENTITY_ID = 'stafftrack-office';

	/**
	 * @typedef {{ id: number, title: string }} OfficeSelectorItem
	 */

	/**
	 * @param {object[]} entityItems
	 * @param {boolean} allowMultipleSelection
	 * @return {OfficeSelectorItem[]}
	 */
	const toOfficeSelectorItems = (entityItems, allowMultipleSelection) => {
		const offices = (Array.isArray(entityItems) ? entityItems : [])
			.filter((item) => item?.entityId === OFFICE_ENTITY_ID)
			.map((item) => ({
				id: Number(item.id),
				title: typeof item.title === 'string' ? item.title : '',
			}))
			.filter((office) => Number.isInteger(office.id) && office.id > 0);

		return allowMultipleSelection ? offices : offices.slice(0, 1);
	};

	/**
	 * @param {{ id: number, title: string, avatar?: string }} office
	 * @return {object}
	 */
	const toSelectorItem = (office) => ({
		id: String(office.id),
		entityId: OFFICE_ENTITY_ID,
		title: office.title,
		...(office.avatar ? { avatar: office.avatar } : {}),
	});

	module.exports = {
		OFFICE_ENTITY_ID,
		toOfficeSelectorItems,
		toSelectorItem,
	};
});
