/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-palette
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/employee-palette', (require, exports, module) => {
	// Colours of the team route lines and of their discs, held only here. The empty avatars of the map
	// are painted from another palette - the app-wide one, mirrored by location.check-in checkin-tokens.js -
	// and the first slots of the two differ by a product decision.
	const EMPLOYEE_PALETTE = Object.freeze([
		'#e4002b',
		'#00a0a8',
		'#7a3cff',
		'#4ba5c3',
		'#3e99ce',
		'#8474c8',
		'#1eb4aa',
		'#f76187',
		'#58cc47',
		'#ab7761',
		'#29619b',
		'#728f7a',
		'#ba9c7b',
		'#e8a441',
		'#556574',
		'#909090',
		'#5e5f5e',
	]);

	const pickUnusedColor = (usedColors = []) => {
		const used = [...usedColors];
		const freeColor = EMPLOYEE_PALETTE.find((color) => !used.includes(color));

		return freeColor ?? EMPLOYEE_PALETTE[used.length % EMPLOYEE_PALETTE.length];
	};

	module.exports = {
		EMPLOYEE_PALETTE,
		pickUnusedColor,
	};
});
