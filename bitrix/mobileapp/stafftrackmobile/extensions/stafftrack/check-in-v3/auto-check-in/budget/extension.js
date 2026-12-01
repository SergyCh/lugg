/**
 * @module stafftrack/check-in-v3/auto-check-in/budget
 */
jn.define('stafftrack/check-in-v3/auto-check-in/budget', (require, exports, module) => {
	const { TelemetryStage, TelemetryOutcome } = require('stafftrack/check-in-v3/auto-check-in/telemetry');

	// The event a released point of movement carries. Held here instead of taken from the state machine:
	// the budget declares one dependency and one only, and a require of the machine would pull its whole
	// closure in for a single code. The suite guards the pair against a rename on either side.
	const MOVING_POINT_EVENT = 'MOVING_POINT';

	const BUDGET_LIMITS = Object.freeze({
		// Strictly below the server quota AUTO_POINT_DAILY_QUOTA of stafftrack, so the client thins its
		// own stream before the server starts refusing points.
		DAILY_BUDGET_POINTS: 3000,
		// up to this share of the budget the geometric thresholds stay the base ones
		SOFT_START_RATIO: 0.7,
		MAX_COARSENING: 4,
	});

	/**
	 * The daily budget of automatic points: once spent, the track loses detail instead of being cut off.
	 * Everything it needs arrives in props - a require of the work time slice from here would raise before
	 * the try/catch of the tracker and take the extension down instead of degrading it to a null export.
	 * @class DailyPointBudget
	 */
	class DailyPointBudget
	{
		/**
		 * @param {DailyPointBudgetProps} [props]
		 */
		constructor(props = {})
		{
			this.readLocalDate = props.readLocalDate ?? (() => null);
			this.readWorkDayRecordId = props.readWorkDayRecordId ?? (() => null);
			this.markDirty = props.markDirty ?? (() => {});
			this.telemetry = props.telemetry ?? null;
			this.spentToday = 0;
			this.storedScope = null;
		}

		/**
		 * The entry of the tracker, read by the stage of simplification on every fix.
		 * @returns {number} the multiplier of the geometric thresholds, 1 while the budget holds
		 */
		coarsening()
		{
			this.#refreshScope();

			return this.#coarseningRaw();
		}

		/**
		 * The second entry, on the release of a point. The events of a stay are never suppressed by the
		 * budget and never spend it: there are few of them and they carry the meaning of the day.
		 * @param {string} event - a GeoEvent value
		 */
		onPointReleased(event)
		{
			this.#refreshScope();

			if (event !== MOVING_POINT_EVENT)
			{
				return;
			}

			// The scope has just been refreshed, so both steps are counted by the raw calculation: a second
			// refresh would compare the pair against itself on every step.
			const previousStep = Math.floor(this.#coarseningRaw());
			this.spentToday += 1;
			this.markDirty();
			const currentStep = Math.floor(this.#coarseningRaw());

			if (currentStep !== previousStep)
			{
				// The step goes into the journal as `count`: a record carries two scalars and no third one
				// is worth a fold of the repeats, so the label of the stage is what names the quantity.
				this.telemetry?.record(TelemetryStage.BUDGET, TelemetryOutcome.OK, { count: currentStep });
			}
		}

		/**
		 * @returns {DailyPointBudgetState} the fields to be added to the snapshot of the tracker
		 */
		getState()
		{
			return {
				budgetScope: this.storedScope,
				budgetSpentToday: this.spentToday,
			};
		}

		/**
		 * A counter below zero, which only a corrupted snapshot of the shared storage carries, is held at
		 * zero: read as it is, it would silently switch the budget off for the rest of the day.
		 * @param {?DailyPointBudgetState} cached - the snapshot of the tracker as it came out of the storage
		 */
		setState(cached)
		{
			this.storedScope = cached?.budgetScope ?? null;
			this.spentToday = Math.max(0, Number(cached?.budgetSpentToday) || 0);
		}

		/**
		 * The reset goes by a change of the pair "local date plus work day record id", not by the opening of
		 * a day: the flag of an opened day turns true on a resume after a lunch break too, so a reset by it
		 * would hand out a fresh budget every break. A missing id means "not loaded yet" and is skipped.
		 */
		#refreshScope()
		{
			const recordId = this.readWorkDayRecordId();

			if (recordId === null || recordId === undefined)
			{
				return;
			}

			const scope = `${this.readLocalDate()}:${recordId}`;

			if (scope === this.storedScope)
			{
				return;
			}

			this.storedScope = scope;
			this.spentToday = 0;
			this.markDirty();
		}

		/**
		 * @returns {number} the multiplier by the counter alone, the scope taken as it is
		 */
		#coarseningRaw()
		{
			const ratio = this.spentToday / BUDGET_LIMITS.DAILY_BUDGET_POINTS;

			if (ratio <= BUDGET_LIMITS.SOFT_START_RATIO)
			{
				return 1;
			}

			if (ratio >= 1)
			{
				return BUDGET_LIMITS.MAX_COARSENING;
			}

			const k = (ratio - BUDGET_LIMITS.SOFT_START_RATIO) / (1 - BUDGET_LIMITS.SOFT_START_RATIO);

			return 1 + (k * (BUDGET_LIMITS.MAX_COARSENING - 1));
		}
	}

	module.exports = { DailyPointBudget, BUDGET_LIMITS };
});
