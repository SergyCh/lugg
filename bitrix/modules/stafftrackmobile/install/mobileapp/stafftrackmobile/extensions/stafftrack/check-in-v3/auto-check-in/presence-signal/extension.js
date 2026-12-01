/**
 * @module stafftrack/check-in-v3/auto-check-in/presence-signal
 */
jn.define('stafftrack/check-in-v3/auto-check-in/presence-signal', (require, exports, module) => {
	const { runAction } = require('rest/transport');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');
	const { roundSentCoord } = require('stafftrack/check-in-v3/auto-check-in/const');
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');

	const ACTION = 'stafftrackmobile.v2.CheckIn.confirmPresence';

	// The same bound the sender of points waits under: wide, because it insures against a hang and not
	// against a slow link. A signal cut off by it is simply gone until the next interval - there is
	// no queue here to hand it back to.
	const SEND_TIMEOUT_MS = 60000;

	// Declared here rather than taken from the sender of points: this module knows nothing of the
	// queue, and a require of the sender would pull the whole of it in for one string.
	const NETWORK_ERROR = 'NETWORK_ERROR';

	/**
	 * A refusal of the server is told from a failure that never reached one by the shape the transport
	 * gives it: the status of an error and the errors of the command, the code not being NETWORK_ERROR.
	 * The transport rejects with both shapes, so the rule is read off a rejection - and off an answer
	 * alike, should one ever resolve carrying that status.
	 * @param {*} result - whatever the send settled with
	 * @returns {boolean}
	 */
	function isRefusalOfServer(result)
	{
		return result?.status === 'error'
			&& Array.isArray(result?.errors)
			&& result.errors[0]?.code !== NETWORK_ERROR;
	}

	/**
	 * The deadline only stops the waiting: a request the link keeps open would outlive it, and by the
	 * next interval there would be two of them. Whatever the cut-off request settles with is dropped by
	 * the deadline already; a failure of the cut-off itself is dropped here the same way.
	 * @param {?{ abort: function(): void }} request - what the transport handed over on creation, if anything
	 */
	function abortRequest(request)
	{
		try
		{
			request?.abort?.();
		}
		catch
		{
			// the request is given up on either way
		}
	}

	/**
	 * @param {*} result - the answer of the transport, NO_RESULT of a lapsed wait, or what it rejected with
	 * @returns {string} a TelemetryOutcome value
	 */
	function toOutcome(result)
	{
		if (result === NO_RESULT)
		{
			return TelemetryOutcome.TIMED_OUT;
		}

		if (result?.status === 'success')
		{
			return TelemetryOutcome.OK;
		}

		return isRefusalOfServer(result) ? TelemetryOutcome.DROPPED : TelemetryOutcome.FAILED;
	}

	/**
	 * One call of the presence confirmation for a confirmed stay: no cache, no queue, no repeat. Whatever
	 * the server or the link answers, the caller is told the outcome and never handed a rejection - a
	 * refused or lost signal is a lost interval, not a stopped cycle.
	 */
	class PresenceSignal
	{
		/**
		 * @param {{ telemetry: ?{ record: function(string, string): void } }} props
		 */
		constructor({ telemetry })
		{
			this.telemetry = telemetry ?? null;
		}

		/**
		 * @param {{ lat: number, lon: number, time: number }} anchor - the anchor of the stay, time in ms
		 * @returns {Promise<string>} a TelemetryOutcome value: OK, DROPPED, FAILED or TIMED_OUT
		 */
		async send({ lat, lon, time })
		{
			const outcome = toOutcome(await this.#call({
				latitude: roundSentCoord(lat),
				longitude: roundSentCoord(lon),
				timestamp: Math.floor(time / 1000),
			}));

			// stage and outcome only: neither the coordinates nor the code of the refusal reach the journal
			this.telemetry?.record(TelemetryStage.PRESENCE_SIGNAL, outcome);

			return outcome;
		}

		/**
		 * A single reading point of the bound, the way the sender of points has one.
		 * @returns {number} milliseconds
		 */
		getSendTimeout()
		{
			return SEND_TIMEOUT_MS;
		}

		/**
		 * @param {{ latitude: number, longitude: number, timestamp: number }} payload
		 * @returns {Promise<*>} the answer, NO_RESULT of a lapsed wait, or what the transport rejected with
		 * or threw - never a rejection
		 */
		async #call(payload)
		{
			let request = null;
			const keepRequest = (xhr) => {
				request = xhr;
			};

			try
			{
				const result = await withDeadline(
					runAction(ACTION, { data: payload, onCreate: keepRequest }),
					this.getSendTimeout(),
					createCancellationToken(),
				);

				if (result === NO_RESULT)
				{
					abortRequest(request);
				}

				return result;
			}
			catch (rejection)
			{
				return rejection;
			}
		}
	}

	module.exports = { PresenceSignal };
});
