/**
 * @module stafftrack/check-in-v3/timeline/src/gap-duration
 */
jn.define('stafftrack/check-in-v3/timeline/src/gap-duration', (require, exports, module) => {
	const { formatTimeOffset } = require('stafftrack/check-in-v3/timeline/src/time-helper');
	const { SIGNIFICANT_SILENCE_SEC } = require('stafftrack/check-in-v3/significant-events');

	// The dashed rail keeps its own five-minute threshold on the server side; the label is a second,
	// coarser threshold that marks only the gaps big enough to change how the day reads. A row can be
	// dashed and unlabelled at the same time, and that is intended.
	//
	// The route model asks the very same question of a silence - it refuses to fold two rows into one across
	// one this long - so the number is defined once, over there, and read from there. It cannot live here
	// instead: this file rides in the timeline bundle, which already depends on significant-events, and a
	// require running the other way would close an extension cycle.
	const VISIBLE_FROM_SEC = SIGNIFICANT_SILENCE_SEC;
	const HOUR_SEC = 3600;
	const STEP_UNDER_HOUR_MIN = 5;
	const STEP_FROM_HOUR_MIN = 10;

	const isVisibleGap = (sec) => Number.isFinite(sec) && sec >= VISIBLE_FROM_SEC;

	// Rounding is a display concern only: the threshold above is compared with the real length, so a
	// 27-minute gap never rounds its way into a label.
	const roundGapMinutes = (sec) => {
		const minutes = Math.floor(sec / 60);
		const step = sec < HOUR_SEC ? STEP_UNDER_HOUR_MIN : STEP_FROM_HOUR_MIN;

		return Math.round(minutes / step) * step;
	};

	// A length as the label spells it. A length that never arrived, or one rounding down to no minutes at
	// all, reads as no label rather than as an empty one: what the row shows is built from whether the
	// label is there.
	const spellDuration = (sec) => {
		if (!Number.isFinite(sec) || sec <= 0)
		{
			return null;
		}

		const label = formatTimeOffset(roundGapMinutes(sec));

		return label === '' ? null : label;
	};

	/**
	 * The label of a gap: a rounded duration when the gap is long enough to matter, null when the
	 * timeline leaves it silent.
	 *
	 * The threshold is always asked of the gap, while the length written onto it can be another one - a
	 * break covering the gap is named in place of the gap itself, and a break is shorter than what it
	 * covers by nature. Held to the threshold of a gap, such a label would go missing from a silence that
	 * has every right to be named.
	 *
	 * @param {number} gapSec how long the silence really was - the length the threshold is asked of
	 * @param {number} [labelSec] the length to spell out, the gap itself unless said otherwise
	 * @returns {?string}
	 */
	const formatGapDuration = (gapSec, labelSec = gapSec) => (isVisibleGap(gapSec) ? spellDuration(labelSec) : null);

	module.exports = { isVisibleGap, roundGapMinutes, formatGapDuration };
});
