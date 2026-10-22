(() => {
	const require = jn.require;

	const { isModuleInstalled } = require('module');

	if (isModuleInstalled('timeman'))
	{
		const { AutoCheckIn } = require('stafftrack/check-in-v2/auto-check-in');

		if (AutoCheckIn)
		{
			new AutoCheckIn();
		}
	}
})();
