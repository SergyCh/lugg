/**
 * Service zones of a pool: the strip above the lanes and the strip below them, in model pixels.
 * The model carries no lane geometry at all, so both are stated here and repeat the layout - a pool
 * whose title wraps to a second line raises the real top zone above this constant.
 */

// container border 1 + header padding 6 + title floor 28 (--ui-size-2xl) + header padding 6
// + header margin-bottom 1
export const CHROME_TOP = 42;

// content padding-bottom 6 + container border 1
export const CHROME_BOTTOM = 7;

/** The floor of one lane: under it the caption and the actions inside stop being readable. */
export const LANE_MIN = 124;

/**
 * The floor of the resize for a pool with one lane and nothing below it. Follows the lane floor: the
 * height of a pool is the sum of the heights of its lanes and its service zones, so a floor of its
 * own would either contradict the lane one or never be reached. Stays under the 288 a new pool is
 * born with (`NodeSettings` of the poolnode description), so an oversized one can be squeezed back.
 */
export const POOL_MIN_HEIGHT = CHROME_TOP + CHROME_BOTTOM + LANE_MIN;

/** The ceiling of the lanes: at it the menu items that add one are not offered at all. */
export const MAX_POOL_LANES = 5;

/**
 * How long the lane an insert added stays marked, in milliseconds. The timer that drops the mark and
 * the animation that shows it are the same number: the component writes it into a custom property.
 */
export const LANE_HIGHLIGHT_DURATION = 1200;
