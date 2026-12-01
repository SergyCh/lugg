/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/raw-fix-verdict
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-verdict', (require, exports, module) => {
	/**
	 * What the production pipeline did with a raw fix of the receiver. The two refusals are kept apart
	 * because they name different defects: SKIPPED is a fix handed over too late to judge anything by,
	 * DROPPED is a displacement no movement could produce. The values are the outcomes the tracker
	 * records for TelemetryStage.FIX_REJECTED, so a session read beside the journal speaks its words.
	 */
	const RawFixVerdict = Object.freeze({
		ACCEPTED: 'accepted',
		SKIPPED: 'skipped',
		DROPPED: 'dropped',
	});

	// Fed straight into the map engine, which takes CSS colours and knows nothing of design tokens.
	// Green / grey / red, so the three verdicts stay apart on a screenshot sent to a developer.
	const RAW_FIX_VERDICT_COLORS = Object.freeze({
		accepted: '#1fa14d',
		skipped: '#a8adb4',
		dropped: '#f5504a',
	});

	// Inline ru, following the label style the tool already uses (telemetry-view): a verdict written by
	// another build keeps its raw code instead of dropping out of the legend.
	const RAW_FIX_VERDICT_LABELS = Object.freeze({
		accepted: 'принят',
		skipped: 'устаревший',
		dropped: 'скачок',
	});

	module.exports = { RawFixVerdict, RAW_FIX_VERDICT_COLORS, RAW_FIX_VERDICT_LABELS };
});
