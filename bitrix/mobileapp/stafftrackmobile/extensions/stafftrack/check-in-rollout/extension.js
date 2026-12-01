/**
 * @module stafftrack/check-in-rollout
 */
jn.define('stafftrack/check-in-rollout', (require, exports, module) => {
	const { RunActionExecutor } = require('rest/run-action-executor');
	const { NO_RESULT, createCancellationToken, withDeadline } = require('stafftrack/check-in-v3/deadline');

	const BACKGROUND_RETRY_DELAYS_MS = [5000, 10000, 20000, 40000, 60000, 120000, 240000, 300000];
	// Stretches each pause by up to a quarter, so clients do not come back in step after an outage.
	const BACKGROUND_RETRY_JITTER_RATIO = 0.25;
	const BACKGROUND_MIN_WAKE_INTERVAL_MS = BACKGROUND_RETRY_DELAYS_MS[0];

	const SCREEN_ATTEMPTS = 2;
	const SCREEN_ATTEMPT_TIMEOUT_MS = 4000;
	const SCREEN_RETRY_DELAYS_MS = [1000];

	const FEATURE_ACTION = 'stafftrackmobile.v2.Feature.isNewCheckInFeatureEnabled';
	const MEMORY_STORAGE_ID = 'stafftrack.check-in-rollout';
	const LEGACY_MEMORY_KEY_PREFIX = 'stafftrack:check-in-feature-state:';

	const RolloutVerdict = Object.freeze({
		ENABLED: 'enabled',
		DISABLED: 'disabled',
		UNKNOWN: 'unknown',
	});

	const FeatureStateSource = Object.freeze({
		SERVER: 'server',
		MEMORY: 'memory',
	});

	/**
	 * Watches the requests handed to it, each exactly once, and tells every listener when one of them
	 * finishes. Retries that share it share the reactions on a request too, so a request that never
	 * answers holds a fixed number of reactions however many retries and attempts wait for it.
	 *
	 * @returns {{
	 *     watch: function(Promise): { isFinished: boolean, isFulfilled: boolean, answer: * },
	 *     listen: function(function(Promise, Object): void): function(): void,
	 * }}
	 */
	function createAnswerWatcher()
	{
		const records = new WeakMap();
		const listeners = new Set();

		const watch = (pending) => {
			if (records.has(pending))
			{
				return records.get(pending);
			}

			const record = { isFinished: false, isFulfilled: false, answer: undefined };
			records.set(pending, record);

			const finish = () => {
				record.isFinished = true;
				listeners.forEach((listener) => listener(pending, record));
			};
			pending.then(
				(answer) => {
					record.isFulfilled = true;
					record.answer = answer;
					finish();
				},
				finish,
			);

			return record;
		};

		const listen = (listener) => {
			listeners.add(listener);

			return () => listeners.delete(listener);
		};

		return { watch, listen };
	}

	/**
	 * Repeats a request until one of its answers is confirmed. An attempt that lapsed its bound is not
	 * abandoned: whichever issued request is the first to answer with a confirmed result decides.
	 * A request handed out again while unfinished (see joinUnfinished) is subscribed to only once, so
	 * a request that never answers holds a fixed number of reactions however many attempts wait for it.
	 * Retries given one watcher subscribe to a shared request once between them.
	 *
	 * @template T
	 * @param {function(): Promise<T>} request
	 * @param {{
	 *     isConfirmed: function(T): boolean,
	 *     attemptTimeoutMs: number,
	 *     delaysMs: number[],
	 *     maxAttempts?: number,
	 *     wakeEvents?: string[],
	 *     jitterRatio?: number,
	 *     minWakeIntervalMs?: number,
	 *     watcher?: ReturnType<typeof createAnswerWatcher>,
	 * }} options
	 * @returns {{ promise: Promise<T|Symbol>, stop: function(): void }} NO_RESULT once the attempts
	 *     are spent or the retries are stopped
	 */
	function retryUntilConfirmed(request, options)
	{
		const {
			isConfirmed,
			attemptTimeoutMs,
			delaysMs,
			maxAttempts = Infinity,
			wakeEvents = [],
			jitterRatio = 0,
			minWakeIntervalMs = 0,
			watcher = createAnswerWatcher(),
		} = options;

		let isSettled = false;
		let attempts = 0;
		let attemptsInFlight = 0;
		let lastAttemptStartedAt = 0;
		let pauseTimer = null;
		let resolvePromise = null;
		let wakeSubscriptions = [];
		const issuedRequests = new WeakSet();
		const answerWaiters = new Set();

		const promise = new Promise((resolve) => {
			resolvePromise = resolve;
		});

		const acceptIfConfirmed = (answer) => {
			if (isSettled)
			{
				return;
			}

			let confirmed = false;
			try
			{
				confirmed = isConfirmed(answer) === true;
			}
			catch
			{
				confirmed = false;
			}

			if (confirmed)
			{
				settle(answer);
			}
		};

		const stopListening = watcher.listen((pending, record) => {
			if (!issuedRequests.has(pending))
			{
				return;
			}

			if (record.isFulfilled)
			{
				acceptIfConfirmed(record.answer);
			}
			answerWaiters.forEach((waiter) => waiter(pending));
		});

		const settle = (result) => {
			if (isSettled)
			{
				return;
			}

			isSettled = true;
			clearTimeout(pauseTimer);
			pauseTimer = null;
			stopListening();
			answerWaiters.clear();
			wakeSubscriptions.forEach(({ event, handler }) => BX.removeCustomEvent(event, handler));
			wakeSubscriptions = [];
			resolvePromise(result);
		};

		const issueRequest = () => {
			try
			{
				return Promise.resolve(request());
			}
			catch (error)
			{
				return Promise.reject(error);
			}
		};

		// Resolves when the request finishes. The waiter is dropped by the caller once the bounded wait
		// is over, so a lapsed attempt leaves nothing behind on a request that never answers.
		const waitForAnswer = (pending, record) => {
			let waiter = null;
			const answered = record.isFinished
				? Promise.resolve()
				: new Promise((resolve) => {
					waiter = (finished) => {
						if (finished === pending)
						{
							resolve();
						}
					};
					answerWaiters.add(waiter);
				});

			return {
				answered,
				release: () => answerWaiters.delete(waiter),
			};
		};

		const scheduleNextAttempt = () => {
			if (attempts >= maxAttempts)
			{
				settle(NO_RESULT);

				return;
			}

			const scheduledDelay = delaysMs.length > 0 ? delaysMs[Math.min(attempts - 1, delaysMs.length - 1)] : 0;
			const delay = scheduledDelay * (1 + Math.random() * jitterRatio);
			// eslint-disable-next-line no-use-before-define
			pauseTimer = setTimeout(attempt, delay);
		};

		const attempt = async () => {
			if (isSettled || attempts >= maxAttempts)
			{
				return;
			}

			clearTimeout(pauseTimer);
			pauseTimer = null;
			attempts += 1;
			attemptsInFlight += 1;
			lastAttemptStartedAt = Date.now();

			const pending = issueRequest();
			issuedRequests.add(pending);
			// watched before the bounded wait, so a confirmed answer settles ahead of the wait ending
			const record = watcher.watch(pending);
			if (record.isFulfilled)
			{
				acceptIfConfirmed(record.answer);
			}
			const { answered, release } = waitForAnswer(pending, record);

			try
			{
				await withDeadline(answered, attemptTimeoutMs, createCancellationToken());
			}
			finally
			{
				release();
			}

			attemptsInFlight -= 1;

			// a parallel attempt started by a wake event owns the schedule from here
			if (isSettled || attemptsInFlight > 0)
			{
				return;
			}

			scheduleNextAttempt();
		};

		wakeEvents.forEach((event) => {
			const handler = () => {
				if (!isSettled && Date.now() - lastAttemptStartedAt >= minWakeIntervalMs)
				{
					void attempt();
				}
			};
			BX.addCustomEvent(event, handler);
			wakeSubscriptions.push({ event, handler });
		});

		void attempt();

		return {
			promise,
			stop: () => settle(NO_RESULT),
		};
	}

	/**
	 * Shares one unfinished request between the callers instead of issuing another one. A request the
	 * transport lost stays pending in the executor, and every executor that joins it polls the storage
	 * of requests until it finishes, so a caller that asks repeatedly would pile such pollers up.
	 *
	 * @template T
	 * @param {function(): Promise<T>} request
	 * @returns {function(): Promise<T>}
	 */
	function joinUnfinished(request)
	{
		let unfinished = null;

		return () => {
			if (unfinished)
			{
				return unfinished;
			}

			let issued = null;
			try
			{
				issued = Promise.resolve(request());
			}
			catch (error)
			{
				return Promise.reject(error);
			}

			const release = () => {
				if (unfinished === issued)
				{
					unfinished = null;
				}
			};
			unfinished = issued;
			issued.then(release, release);

			return issued;
		};
	}

	// One request for the feature state in flight for the whole context: a repeated attempt or another
	// screen asking while it is unanswered waits for that request instead of starting another executor,
	// and the reactions on it do not grow with the callers.
	const requestFeatureState = joinUnfinished(
		() => new RunActionExecutor(FEATURE_ACTION).setSkipDuplicateRequests().call(),
	);
	const featureStateAnswers = createAnswerWatcher();

	const getMemoryUserId = () => Number(env.userId) || 0;

	/**
	 * @returns {false|{ isEnabled: boolean, isCheckInRolloutEnabled: boolean, isOfficesTabEnabled?: boolean }|null}
	 */
	const recallFeatureState = () => {
		if (getMemoryUserId() === 0)
		{
			return null;
		}

		try
		{
			const record = Application.storageById(MEMORY_STORAGE_ID)
				.getObject(`${getMemoryUserId()}-${currentDomain}`, null);

			if (record && record.state !== undefined && record.state !== null)
			{
				return record.state;
			}

			return Application.storage.getObject(`${LEGACY_MEMORY_KEY_PREFIX}${env.userId}-${currentDomain}`, null)
				?.state ?? null;
		}
		catch
		{
			return null;
		}
	};

	const rememberFeatureState = (state) => {
		if (getMemoryUserId() === 0 || state === null)
		{
			return;
		}

		try
		{
			Application.storageById(MEMORY_STORAGE_ID)
				.setObject(`${getMemoryUserId()}-${currentDomain}`, { state, confirmedAt: Date.now() });
		}
		catch
		{
			// the memory only speeds up a later answer without a server
		}
	};

	// Every request of the feature state passes the watcher once, so a success is remembered when it
	// arrives, even after the screens asking for it gave up waiting, with no extra reaction on the request.
	featureStateAnswers.listen((pending, record) => {
		if (record.isFulfilled && record.answer?.status === 'success')
		{
			rememberFeatureState(record.answer.data ?? null);
		}
	});

	/**
	 * The state of the check-in feature confirmed by the server, or the one it confirmed last.
	 * With a remembered state the first failed attempt answers it, without a pause or a second attempt.
	 * Never rejects.
	 *
	 * @returns {Promise<{
	 *     source: 'server'|'memory'|null,
	 *     state: false|{ isEnabled: boolean, isCheckInRolloutEnabled: boolean, isOfficesTabEnabled?: boolean }|null,
	 * }>}
	 */
	async function readCheckInFeatureState()
	{
		const remembered = recallFeatureState();

		try
		{
			const response = await retryUntilConfirmed(
				requestFeatureState,
				{
					isConfirmed: (answer) => answer?.status === 'success',
					attemptTimeoutMs: SCREEN_ATTEMPT_TIMEOUT_MS,
					delaysMs: SCREEN_RETRY_DELAYS_MS,
					maxAttempts: remembered === null ? SCREEN_ATTEMPTS : 1,
					watcher: featureStateAnswers,
				},
			).promise;

			if (response !== NO_RESULT)
			{
				return { source: FeatureStateSource.SERVER, state: response.data ?? null };
			}
		}
		catch
		{
			// falls through to the memory
		}

		return remembered === null
			? { source: null, state: null }
			: { source: FeatureStateSource.MEMORY, state: remembered };
	}

	/**
	 * @param {false|{ isEnabled?: boolean, isCheckInRolloutEnabled?: boolean }|null} state
	 * @returns {string} one of RolloutVerdict
	 */
	function toRolloutVerdict(state)
	{
		if (state === null || state === undefined)
		{
			return RolloutVerdict.UNKNOWN;
		}

		if (state === false || state.isEnabled !== true)
		{
			return RolloutVerdict.DISABLED;
		}

		return state.isCheckInRolloutEnabled === true ? RolloutVerdict.ENABLED : RolloutVerdict.DISABLED;
	}

	module.exports = {
		NO_RESULT,
		BACKGROUND_RETRY_DELAYS_MS,
		BACKGROUND_RETRY_JITTER_RATIO,
		BACKGROUND_MIN_WAKE_INTERVAL_MS,
		SCREEN_ATTEMPTS,
		SCREEN_ATTEMPT_TIMEOUT_MS,
		SCREEN_RETRY_DELAYS_MS,
		RolloutVerdict,
		FeatureStateSource,
		createAnswerWatcher,
		retryUntilConfirmed,
		joinUnfinished,
		readCheckInFeatureState,
		toRolloutVerdict,
	};
});
