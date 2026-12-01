/**
 * @module stafftrack/layout/check-in-v3/office-form/src/staff
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/staff', (require, exports, module) => {
	const { Type } = require('type');

	// The server takes no more codes of the selector per request.
	const SELECTION_LIMIT = 50;
	const USER_ENTITY = 'user';

	/**
	 * The rows "all employees with subdepartments" and "only department employees" of the selector
	 * are titled by the row caption; the department name is kept in the short title of their source.
	 *
	 * @param {StaffSelectorItem} selectorItem
	 * @return {string}
	 */
	const getSelectorItemTitle = ({ title, customData }) => {
		const shortTitle = customData?.sourceEntity?.shortTitle;
		if (Type.isStringFilled(shortTitle))
		{
			return shortTitle;
		}

		return Type.isString(title) ? title : '';
	};

	/**
	 * The type and the id stay as the selector gave them: a department id such as '5:F' is read by
	 * the server alone.
	 *
	 * @param {?StaffSelectorItem[]} selectorItems
	 * @return {StaffItem[]}
	 */
	const toSelection = (selectorItems) => {
		if (!Array.isArray(selectorItems))
		{
			return [];
		}

		return selectorItems
			.filter((item) => Type.isStringFilled(item?.entityId) && (Type.isNumber(item.id) || Type.isStringFilled(item.id)))
			.map((item) => ({
				type: item.entityId,
				id: item.id,
				title: getSelectorItemTitle(item),
				imageUrl: Type.isStringFilled(item.imageUrl) ? item.imageUrl : null,
			}))
		;
	};

	/**
	 * @param {StaffItem[]} selection
	 * @return {StaffEntity[]}
	 */
	const toEntities = (selection) => selection.map(({ type, id }) => ({ type, id }));

	/**
	 * @param {StaffItem[]} selection
	 * @return {StaffSelectedId[]}
	 */
	const toInitSelectedIds = (selection) => selection.map(({ type, id }) => [type, id]);

	/**
	 * The exclusions are movers of this preview: `adoptPreview` takes them from the echo of the server.
	 *
	 * @param {?StaffPreview} preview
	 * @param {number[]} excludedUserIds
	 * @return {DerivedStaff}
	 */
	const deriveStaff = (preview, excludedUserIds) => {
		if (!preview)
		{
			return { count: null, excluded: [], moversCount: 0 };
		}

		return {
			count: preview.total - excludedUserIds.length,
			excluded: excludedUserIds,
			moversCount: preview.moversCount - excludedUserIds.length,
		};
	};

	/**
	 * A light preview or the plan of a refused save replaces the preview of the form, and the server
	 * has kept only the exclusions that are still movers.
	 *
	 * @param {StaffPreview} header
	 * @return {AdoptedPreview}
	 */
	const adoptPreview = (header) => ({
		preview: header,
		excludedUserIds: [...header.excludedUserIds],
	});

	/**
	 * @param {number[]} userIds
	 * @return {number[]}
	 */
	const sortUserIds = (userIds) => [...userIds].sort((first, second) => first - second);

	/**
	 * A new object on every call: the list writes into the params it is given. Without an office the
	 * params stay the ones of a new office.
	 *
	 * @param {StaffItem[]} selection
	 * @param {number[]} excludedUserIds
	 * @param {StaffEditParams} [edit]
	 * @return {MoversActionParams}
	 */
	const buildMoversActionParams = (selection, excludedUserIds, { officeId = 0, removedUserIds = [] } = {}) => {
		const params = {
			entities: toEntities(selection),
			excludedUserIds: sortUserIds(excludedUserIds),
		};

		if (officeId > 0)
		{
			params.officeId = officeId;
			params.removedUserIds = sortUserIds(removedUserIds);
		}

		return params;
	};

	/**
	 * Of the ids sent with a preview only those the server echoed stay, while the marks set or taken
	 * off after the request are left as the employee put them.
	 *
	 * @param {number[]} sentIds
	 * @param {number[]} currentIds
	 * @param {number[]} echoIds
	 * @return {number[]}
	 */
	const reconcileEcho = (sentIds, currentIds, echoIds) => {
		const sent = new Set(sentIds);
		const echoed = new Set(echoIds);

		return currentIds.filter((userId) => !sent.has(userId) || echoed.has(userId));
	};

	/**
	 * @param {StaffItem[]} selection
	 * @return {Set<number>}
	 */
	const readNamedUserIds = (selection) => new Set(
		selection.filter(({ type }) => type === USER_ENTITY).map(({ id }) => Number(id)),
	);

	/**
	 * A person named in the selector after being taken off stays on the staff; a selection closed
	 * without changes takes nobody back, and a department never does.
	 *
	 * @param {number[]} removedUserIds
	 * @param {StaffItem[]} previousSelection
	 * @param {StaffItem[]} nextSelection
	 * @return {number[]}
	 */
	const releaseReselected = (removedUserIds, previousSelection, nextSelection) => {
		const namedBefore = readNamedUserIds(previousSelection);
		const named = readNamedUserIds(nextSelection);

		return removedUserIds.filter((userId) => !named.has(userId) || namedBefore.has(userId));
	};

	/**
	 * The office keeps its assigned staff; the preview of an edit counts only those who join it.
	 *
	 * @param {number} assignedCount
	 * @param {?StaffPreview} preview
	 * @param {number[]} excludedUserIds
	 * @param {number[]} removedUserIds
	 * @return {EditStaffSummary}
	 */
	const deriveEditStaff = (assignedCount, preview, excludedUserIds, removedUserIds) => {
		const added = preview ? preview.addedCount - excludedUserIds.length : 0;
		const removed = removedUserIds.length;

		return {
			count: Math.max(0, assignedCount - removed + added),
			added,
			removed,
			moved: preview ? preview.moversCount - excludedUserIds.length : 0,
		};
	};

	module.exports = {
		SELECTION_LIMIT,
		toSelection,
		toEntities,
		toInitSelectedIds,
		deriveStaff,
		adoptPreview,
		buildMoversActionParams,
		reconcileEcho,
		releaseReselected,
		deriveEditStaff,
	};
});
