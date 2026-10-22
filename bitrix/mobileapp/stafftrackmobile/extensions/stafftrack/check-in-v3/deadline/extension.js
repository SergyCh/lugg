/**
 * @module stafftrack/check-in-v3/deadline
 */
jn.define('stafftrack/check-in-v3/deadline', (require, exports, module) => {
	/**
	 * A lapsed wait is a failed attempt, not its result: nothing is read out of it and nothing is
	 * written from it. A late answer to a wait that has already lapsed is dropped for the same reason.
	 */
	const NO_RESULT = Symbol('check-in-v3:no-result');

	const CancelReason = Object.freeze({
		DEADLINE: 'deadline',
		STOPPED: 'stopped',
	});

	/**
	 * @param {?number} generation the iteration the token belongs to, for callers that have one
	 * @returns {{ generation: ?number, cancelled: boolean, reason: ?string, cancel: function }}
	 */
	function createCancellationToken(generation = null)
	{
		return {
			generation,
			cancelled: false,
			reason: null,
			cancel(reason = CancelReason.STOPPED)
			{
				if (this.cancelled)
				{
					return;
				}

				this.cancelled = true;
				this.reason = reason;
			},
		};
	}

	/**
	 * Bounds an external wait in time. An expired deadline is a failure of the current
	 * iteration, not its result: the iteration is marked cancelled and a late answer
	 * of an already cancelled iteration is dropped instead of being acted upon.
	 * @param {Promise} promise
	 * @param {number} ms
	 * @param {{ cancelled: boolean, cancel: function }} token
	 * @returns {Promise<*|Symbol>} NO_RESULT when the deadline expired or the iteration was cancelled
	 */
	async function withDeadline(promise, ms, token)
	{
		let timer = null;
		const deadline = new Promise((resolve) => {
			timer = setTimeout(() => resolve(NO_RESULT), ms);
		});

		// the abandoned promise may still reject long after the race is over
		Promise.resolve(promise).catch(() => {});

		try
		{
			const result = await Promise.race([promise, deadline]);

			if (result === NO_RESULT)
			{
				token.cancel(CancelReason.DEADLINE);

				return NO_RESULT;
			}

			return token.cancelled ? NO_RESULT : result;
		}
		finally
		{
			clearTimeout(timer);
		}
	}

	module.exports = {
		NO_RESULT,
		CancelReason,
		createCancellationToken,
		withDeadline,
	};
});
