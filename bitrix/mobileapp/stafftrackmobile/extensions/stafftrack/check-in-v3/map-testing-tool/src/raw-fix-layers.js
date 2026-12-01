/**
 * @module stafftrack/check-in-v3/map-testing-tool/src/raw-fix-layers
 */
jn.define('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-layers', (require, exports, module) => {
	const {
		RawFixVerdict,
		RAW_FIX_VERDICT_COLORS,
		RAW_FIX_VERDICT_LABELS,
	} = require('stafftrack/check-in-v3/map-testing-tool/src/raw-fix-verdict');
	const { MarkerType } = require('stafftrack/layout/check-in-v3/marker-type');

	const MARKER_ID_PREFIX = 'raw-fix';

	/**
	 * How many of the newest fixes are drawn. The ceiling is the map engine and not the session: every
	 * fix costs a pin and two circles, and a whole session of two thousand would be some six thousand
	 * objects in the web view. What is not drawn is still recorded, and still leaves in the JSON.
	 */
	const RENDER_LIMIT = 300;

	// The dot standing on the fix itself, in metres because the engine draws circles in metres. Small
	// enough to sit inside the accuracy ring of an open sky, and the pin above it carries the number
	// once the view is zoomed out past it.
	const DOT_RADIUS_METERS = 2;

	// The chronological thread. Neutral on purpose: the colour of this line would compete with the
	// verdicts, and what it shows is the ORDER of the raw series and not its quality.
	const PATH_COLOR = '#7d8794';

	const NO_VALUE = '—';

	const pad = (value) => String(value).padStart(2, '0');

	const formatTime = (timeSec) => {
		const date = new Date(timeSec * 1000);

		return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
	};

	const verdictColor = (verdict) => RAW_FIX_VERDICT_COLORS[verdict] ?? RAW_FIX_VERDICT_COLORS.skipped;

	const verdictLabel = (verdict) => RAW_FIX_VERDICT_LABELS[verdict] ?? String(verdict);

	const isDrawable = (fix) => Boolean(fix)
		&& Number.isFinite(fix.latitude)
		&& Number.isFinite(fix.longitude);

	/**
	 * The tally the panel puts over the session, counted over the WHOLE session and not over the drawn
	 * part of it: a tester reads it to know whether the fixes are being rejected at all.
	 * @param {Array<object>} fixes
	 * @returns {{ total: number, accepted: number, skipped: number, dropped: number }}
	 */
	const countRawFixVerdicts = (fixes) => {
		const entries = Array.isArray(fixes) ? fixes : [];
		const counts = {
			total: entries.length,
			[RawFixVerdict.ACCEPTED]: 0,
			[RawFixVerdict.SKIPPED]: 0,
			[RawFixVerdict.DROPPED]: 0,
		};

		// Counted by the three verdicts of this build and by nothing else: a verdict written by another
		// build is still drawn on the map, but it must not be added onto the total or onto a tally of
		// its own that no row of the legend would ever show.
		entries.forEach((fix) => {
			const verdict = fix?.verdict;

			if (verdict === RawFixVerdict.ACCEPTED
				|| verdict === RawFixVerdict.SKIPPED
				|| verdict === RawFixVerdict.DROPPED)
			{
				counts[verdict] += 1;
			}
		});

		return counts;
	};

	/**
	 * The line a tap on a fix opens. Everything a raw fix is judged by and nothing derived: the moment
	 * the receiver dated it, the error it declared and the verdict the production checks reached.
	 * @param {object} fix
	 * @param {number} number - the place of the fix in the session, counted from one
	 * @returns {string}
	 */
	const buildRawFixCallout = (fix, number) => {
		const accuracy = Number.isFinite(fix?.accuracyMeters)
			? `${Math.round(fix.accuracyMeters)} м`
			: NO_VALUE;
		const parts = [
			`Фикс №${number}`,
			formatTime(fix?.timeSec ?? 0),
			`точность ${accuracy}`,
			verdictLabel(fix?.verdict),
		];

		if (Number.isFinite(fix?.speed))
		{
			parts.push(`скорость ${fix.speed.toFixed(1)} м/с`);
		}

		return parts.join(' · ');
	};

	/**
	 * The recorded session as the map engine takes it: a numbered pin per fix (which is what a tap
	 * arrives on), a disc in the colour of the verdict under it, a ring of the declared accuracy around
	 * it, and one line through them all in the order they were received.
	 *
	 * Numbering follows the place of the fix in the WHOLE session, so a drawn tail carries the numbers
	 * it has there rather than starting over at one.
	 * @param {Array<object>} fixes - the session, oldest first
	 * @param {{ renderLimit?: number }} [options]
	 * @returns {{
	 *     markers: Array<object>,
	 *     layers: Array<object>,
	 *     bounds: Array<Array<number>>,
	 *     renderedCount: number,
	 *     totalCount: number,
	 * }}
	 */
	const buildRawFixLayers = (fixes, options = {}) => {
		const { renderLimit = RENDER_LIMIT } = options;
		const entries = (Array.isArray(fixes) ? fixes : []).filter((fix) => isDrawable(fix));
		const firstDrawn = Math.max(0, entries.length - renderLimit);
		const drawn = entries.slice(firstDrawn);

		const markers = [];
		const layers = [];
		const bounds = [];

		drawn.forEach((fix, index) => {
			const number = firstDrawn + index + 1;
			const coords = [fix.latitude, fix.longitude];
			const color = verdictColor(fix.verdict);

			bounds.push(coords);

			if (Number.isFinite(fix.accuracyMeters) && fix.accuracyMeters > 0)
			{
				layers.push({
					id: `${MARKER_ID_PREFIX}-accuracy-${number}`,
					config: {
						type: 'circle',
						points: coords,
						options: {
							radius: fix.accuracyMeters,
							color,
							weight: 1,
							opacity: 0.5,
							fillColor: color,
							fillOpacity: 0.08,
						},
					},
				});
			}

			layers.push({
				id: `${MARKER_ID_PREFIX}-dot-${number}`,
				config: {
					type: 'circle',
					points: coords,
					options: {
						radius: DOT_RADIUS_METERS,
						color,
						weight: 1,
						opacity: 1,
						fillColor: color,
						fillOpacity: 1,
					},
				},
			});

			markers.push({
				id: `${MARKER_ID_PREFIX}-${number}`,
				config: {
					coords,
					markerIcon: {
						type: MarkerType.NUM_PIN,
						// The engine knows two states and there are three verdicts, so the muted one carries
						// "not accepted" and the colour of the disc below tells the two refusals apart.
						data: { num: number, stale: fix.verdict !== RawFixVerdict.ACCEPTED },
					},
				},
			});
		});

		if (bounds.length > 1)
		{
			// Under the pins on purpose: the thread is context for the series, never the thing read off it.
			layers.unshift({
				id: `${MARKER_ID_PREFIX}-path`,
				config: {
					type: 'polyline',
					points: bounds.map((coords) => [...coords]),
					options: {
						color: PATH_COLOR,
						weight: 2,
						opacity: 0.7,
						lineCap: 'round',
						lineJoin: 'round',
					},
				},
			});
		}

		return {
			markers,
			layers,
			bounds,
			renderedCount: drawn.length,
			totalCount: entries.length,
		};
	};

	/**
	 * @param {string} markerId
	 * @returns {?number} the place of the fix in the session, counted from one
	 */
	const parseRawFixNumber = (markerId) => {
		const match = /^raw-fix-(\d+)$/.exec(String(markerId));

		return match ? Number(match[1]) : null;
	};

	/**
	 * The fix a pin stands for. Numbering runs over the DRAWABLE fixes, so a session holding one with no
	 * usable coordinate is counted here exactly as it was counted when the pins were built - read off
	 * the raw session instead, every pin after such a fix would open the label of its neighbour.
	 * @param {Array<object>} fixes - the session, oldest first
	 * @param {number} number - the number carried by the pin, counted from one
	 * @returns {?object}
	 */
	const findRawFixByNumber = (fixes, number) => {
		const entries = (Array.isArray(fixes) ? fixes : []).filter((fix) => isDrawable(fix));

		return entries[number - 1] ?? null;
	};

	module.exports = {
		buildRawFixLayers,
		buildRawFixCallout,
		countRawFixVerdicts,
		parseRawFixNumber,
		findRawFixByNumber,
		RENDER_LIMIT,
	};
});
