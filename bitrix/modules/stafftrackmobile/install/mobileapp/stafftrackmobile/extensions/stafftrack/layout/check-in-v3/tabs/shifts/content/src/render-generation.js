/**
 * @module stafftrack/layout/check-in-v3/tabs/shifts/content/src/render-generation
 */
jn.define('stafftrack/layout/check-in-v3/tabs/shifts/content/src/render-generation', (require, exports, module) => {
	// A monotonic render-generation counter. A render pass takes a fresh token via next() on entry;
	// isStale(token) then reports whether a newer pass has started since, so a late-resolving await from
	// an older pass drops its frame instead of overwriting the current one. Pure and standalone: it holds
	// only the counter, with no reference to the map, DOM or the orchestrator.
	function createRenderGeneration()
	{
		let current = 0;

		return {
			// Starts a new generation and returns its token, strictly greater than every prior token.
			next()
			{
				current += 1;

				return current;
			},
			// The token of the generation already in force, without starting a new one. For an update that
			// rides an existing pass instead of owning one (a live refresh, an incremental add): it has to
			// be dropped once a newer pass starts, but must not itself invalidate the pass it rides - which
			// is exactly what taking a fresh token would do to a render still awaiting its data.
			current()
			{
				return current;
			},
			// True once a newer generation has started, i.e. a later next() has run since this token was
			// taken. Tokens are monotonic, so only a strictly older token is stale; the latest is not.
			isStale(token)
			{
				return token < current;
			},
		};
	}

	module.exports = { createRenderGeneration };
});
