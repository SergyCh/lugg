(() => {
	const frame = window.frameElement;
	const container = frame?.closest('.side-panel-content-container');

	const showLoadingPlaceholder = () => {
		if (frame && container)
		{
			container.style.backgroundColor = '#fff';
			frame.style.visibility = 'hidden';
		}
	};

	const hideLoadingPlaceholder = () => {
		if (frame && container)
		{
			frame.style.removeProperty('visibility');
			container.style.removeProperty('background-color');
		}
	};

	const applyDesignSystemContext = () => {
		const contextClasses = [
			'--ui-context-edge-dark',
			'--ui-context-edge-light',
			'--ui-context-content-dark',
			'--ui-context-content-light',
		];

		document.body.classList.remove(...contextClasses);
		document.body.classList.add(
			'biconnector-workspace-analytic-page',
			'--ui-context-content-light',
		);

		hideLoadingPlaceholder();
	};

	window.addEventListener(
		'beforeunload',
		showLoadingPlaceholder,
		{ once: true },
	);

	if (document.readyState === 'loading')
	{
		document.addEventListener(
			'DOMContentLoaded',
			applyDesignSystemContext,
			{ once: true },
		);
	}
	else
	{
		applyDesignSystemContext();
	}
})();