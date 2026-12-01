/**
 * @module stafftrack/layout/check-in-v3/office-form/src/address-edited
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/address-edited', (require, exports, module) => {
	const { Type } = require('type');
	const { AddressValueConverter } = require('layout/ui/fields/address');

	const COORDS_PRECISION = 7;

	/**
	 * @param {?OfficeAddressValue} value
	 * @return {{ text: string, point: string }}
	 */
	const readAddress = (value) => {
		const { text, coords } = AddressValueConverter.convertFromValue(value);
		const point = (Array.isArray(coords) ? coords : []).map((part) => Number(part).toFixed(COORDS_PRECISION));

		return {
			text: Type.isString(text) ? text.trim() : '',
			point: point.join(','),
		};
	};

	/**
	 * @param {?OfficeAddressValue} previousValue
	 * @param {?OfficeAddressValue} nextValue
	 * @param {boolean} wasEdited
	 * @return {boolean}
	 */
	const nextAddressEdited = (previousValue, nextValue, wasEdited) => {
		const previous = readAddress(previousValue);
		const next = readAddress(nextValue);

		if (next.text === '' || previous.point !== next.point)
		{
			return false;
		}

		if (previous.text !== next.text)
		{
			return true;
		}

		return wasEdited;
	};

	/**
	 * @param {?OfficeAddressValue} ownValue
	 * @param {?OfficeAddressValue} mergedValue
	 * @param {boolean} wasEdited
	 * @return {boolean}
	 */
	const keepAddressEditedAfterMerge = (ownValue, mergedValue, wasEdited) => {
		const own = readAddress(ownValue);
		const merged = readAddress(mergedValue);

		return wasEdited && own.text === merged.text && own.point === merged.point;
	};

	module.exports = {
		keepAddressEditedAfterMerge,
		nextAddressEdited,
	};
});
