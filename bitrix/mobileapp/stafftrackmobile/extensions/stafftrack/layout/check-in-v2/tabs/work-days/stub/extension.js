/**
 * @module stafftrack/layout/check-in-v2/tabs/work-days/stub
 */
jn.define('stafftrack/layout/check-in-v2/tabs/work-days/stub', (require, exports, module) => {
	const { Line } = require('utils/skeleton');

	class Stub extends LayoutComponent
	{
		render()
		{
			return View(
				{},
				Line(device.screen.width, device.screen.height, 0, 0, 0),
			);
		}
	}

	module.exports = { Stub };
});
