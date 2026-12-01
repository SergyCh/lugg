/**
 * @module stafftrack/layout/check-in-v3/ui/marker
 */
jn.define('stafftrack/layout/check-in-v3/ui/marker', (require, exports, module) => {
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Color } = require('tokens');
	const {
		CheckInColor,
		MARKER_SIZE,
		CHECK_IN_DOT_SIZE,
		CHECK_IN_DOT_HOLE_SIZE,
	} = require('stafftrack/layout/check-in-v3/ui/const');

	// The five things a row of the day can be. MANUAL and AUTO carry the map's own two drawings - a filled
	// dot and the same dot with a hole - so a check-in reads the same in the list as it does on the map.
	// NUMBER is gone with the number: neither surface spells out which event of the day this was any more.
	const MarkerVariant = Object.freeze({
		MANUAL: 'manual',
		AUTO: 'auto',
		START: 'start',
		FINISH: 'finish',
		LIVE: 'live',
	});

	const LIVE_CORE_RATIO = 0.45;

	// The volume the map's discs have (check-in-map.css, the background-image on .ci-line-dot): lit from
	// the top-left as if one light stood there, and darker at the far edge, which is what turns a lit
	// circle into a sphere. The list copies it so a check-in reads the same in both places.
	//
	// Drawn as inline SVG through Image, because the native layer has no gradient of its own and a stack
	// of translucent circles cannot make a smooth falloff across 14 points - the banding shows.
	//
	// Two things about this renderer were measured rather than assumed, and both shape the markup below.
	// It ignores `stop-opacity`: a white-to-transparent gradient came out at +1.5 luminance against the
	// map's +45, i.e. all but invisible. And it mishandles `objectBoundingBox` units: a red-to-blue probe
	// in fractions of the box arrived blue almost edge to edge. So the geometry is `userSpaceOnUse`
	// against the 100x100 viewBox, and the light is carried by OPAQUE stops - the disc's own colour
	// pulled towards white at the lit pole and towards black at the far edge - rather than by alpha.
	// Which is also why the gloss needs the colour: it paints the whole disc, not a veil over it.
	const GLOSS_HIGHLIGHT_MIX = 0.95;
	const GLOSS_SHADE_MIX = 0.34;
	// How far the ramp reaches in the viewBox - and it deliberately overshoots the disc, which is only
	// 100 across. Not derived, measured, and the two numbers do different jobs: the reach sets how SOFT
	// the light is (the disc shows only the first part of a long ramp, so a longer reach spreads the
	// falloff), while the mixes set how STRONG it is. At a reach of 95 the mixes needed to be so high
	// that the lit part read as a hard crescent rather than a sheen; stretching the ramp and easing the
	// mixes gave the same strength with a gradual falloff. Calibrated against the map's own +45 of
	// luminance between the lit and the shaded quadrant of a disc: this lands at +39 to +41. Do not
	// "correct" any of the three by arithmetic - measure the dot instead.
	const GLOSS_REACH = 150;
	// The shape of the light, and this is what the stylesheet does that a two-stop ramp cannot: the map's
	// highlight is a LOCAL spot that has faded out by 62% of its ray, over a fill that is otherwise flat,
	// with the shade a separate spot opposite it. A single ramp from lit to shaded across the whole disc
	// reads harder than that - the light never stops falling. So the ramp gets a long tail (still lit,
	// but a fraction of it) and then comes back to the disc's own colour well before the edge, leaving
	// the middle flat and the shade to the rim. Offsets are shares of GLOSS_REACH, and the disc only
	// covers the first ~0.55 of it, so these three all land inside the dot.
	const GLOSS_TAIL_STOP = 0.2;
	const GLOSS_TAIL_SHARE = 0.5;
	const GLOSS_FLAT_STOP = 0.46;

	const parseGlossHex = (hex) => {
		const value = String(hex).replace('#', '');

		return [0, 2, 4].map((at) => Number.parseInt(value.slice(at, at + 2), 16) || 0);
	};

	const mixGlossHex = (fromHex, toHex, ratio) => {
		const from = parseGlossHex(fromHex);
		const to = parseGlossHex(toHex);
		const byte = (index) => Math.round(from[index] + ((to[index] - from[index]) * ratio))
			.toString(16)
			.padStart(2, '0');

		return `#${byte(0)}${byte(1)}${byte(2)}`;
	};

	const glossContent = (color) => {
		const lit = mixGlossHex(color, '#FFFFFF', GLOSS_HIGHLIGHT_MIX);
		const shaded = mixGlossHex(color, '#000000', GLOSS_SHADE_MIX);

		const tail = mixGlossHex(color, '#FFFFFF', GLOSS_HIGHLIGHT_MIX * GLOSS_TAIL_SHARE);
		// The disc's own colour, passed through the same mix at nothing: the markup is built as a string,
		// and every colour written into it leaves as a #rrggbb rebuilt from its bytes, this one included.
		const flat = mixGlossHex(color, color, 0);

		return '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">'
			+ '<defs>'
			+ `<radialGradient id="ci-gloss" gradientUnits="userSpaceOnUse" cx="30" cy="24" r="${GLOSS_REACH}">`
			+ `<stop offset="0" stop-color="${lit}"/>`
			+ `<stop offset="${GLOSS_TAIL_STOP}" stop-color="${tail}"/>`
			+ `<stop offset="${GLOSS_FLAT_STOP}" stop-color="${flat}"/>`
			+ `<stop offset="1" stop-color="${shaded}"/>`
			+ '</radialGradient>'
			+ '</defs>'
			+ '<circle cx="50" cy="50" r="50" fill="url(#ci-gloss)"/>'
			+ '</svg>';
	};

	/**
	 * The lit surface of a disc of the given diameter. Absolute, so it neither takes part in the centring
	 * of whatever the disc holds (the hole of an automatic check-in, the play glyph of a start) nor grows
	 * the box; and drawn before those children, so they stay on top of it - the hole of the map's own
	 * automatic dot is flat too, because a hole is not a surface to catch a light. The flat colour stays
	 * underneath as the backgroundColor of the disc, so a disc whose svg fails to load is still a disc.
	 *
	 * @param {number} diameter of the disc's fill, ring excluded
	 * @param {string} color the disc is painted in
	 * @returns {object}
	 */
	const renderGloss = (diameter, color) => Image({
		svg: { content: glossContent(color) },
		resizeMode: 'stretch',
		style: {
			position: 'absolute',
			left: 0,
			top: 0,
			width: diameter,
			height: diameter,
			borderRadius: diameter / 2,
		},
	});

	// The tick the map draws on the finish of a closed day, mirrored BY HAND from location.check-in
	// marker-icon-factory (FINISH_GLYPH_PATH on ENDPOINT_VIEW_BOX): this bundle cannot load the page bundle,
	// and a finish that reads one way in the list and another way on the map makes the reader do the
	// translating. The chequered flag that stood here was the map's own finish until the design swapped it for
	// this tick, and the list was left behind with the flag. checkin-token-mirrors.test.js reads both copies out
	// of the sources and holds them equal, together with the colours of the disc and of the glyph.
	//
	// The whole canvas maps onto the disc, as it does on the map: there the canvas is the disc's content box,
	// which IS its fill because the ring is drawn outside it, and the list's disc has no ring at all.
	const FINISH_GLYPH_VIEW_BOX = '0 0 24 24';
	const FINISH_GLYPH_PATH = 'M16.0786 8.31637C16.3405 8.10258 16.727 8.11778 16.9712 8.36194C17.2151 8.60599 17.2302 8.99206 17.0168 9.25387L16.9712 9.30465L11.1652 15.11C10.9212 15.354 10.5351 15.3697 10.2733 15.1562L10.2225 15.11L7.58383 12.4713L7.53826 12.4205C7.32469 12.1587 7.33975 11.7727 7.58383 11.5286C7.82791 11.2845 8.21391 11.2695 8.47576 11.483L8.52654 11.5286L10.6939 13.6959L16.0285 8.36194L16.0786 8.31637Z';

	const finishGlyphContent = (color) => '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" '
		+ `viewBox="${FINISH_GLYPH_VIEW_BOX}">`
		+ `<path d="${FINISH_GLYPH_PATH}" fill="${mixGlossHex(color, color, 0)}"/>`
		+ '</svg>';

	/**
	 * The tick of the finish over a disc of the given diameter. Absolute and drawn after the light, like the
	 * glyph of the map, which is a child of the very disc its light is painted on.
	 *
	 * @param {number} diameter of the disc's fill
	 * @returns {object}
	 */
	const renderFinishGlyph = (diameter) => Image({
		svg: { content: finishGlyphContent(CheckInColor.GLYPH) },
		resizeMode: 'stretch',
		style: {
			position: 'absolute',
			left: 0,
			top: 0,
			width: diameter,
			height: diameter,
		},
	});

	function Marker(props = {})
	{
		const {
			variant,
			color = CheckInColor.BLUE,
			size = MARKER_SIZE,
			// The map's dots wear a kant that separates them from the line they stand on; `ring` is the
			// list's copy of it - the same 4 around the same 14 of fill, painted in the sheet's own
			// background so the rail behind the dot reads as interrupted, exactly like the map.
			ring = false,
			testId,
			style = {},
		} = props;

		const base = {
			width: size,
			height: size,
			borderRadius: size / 2,
			alignItems: 'center',
			justifyContent: 'center',
			...style,
		};

		// A check-in is smaller than the day's ends, at the map's own numbers - see CHECK_IN_DOT_SIZE. The
		// caller's `style` still wins, because it is what positions the dot in its row. The ring grows
		// the box outwards (border is drawn inside the box), so the fill keeps its 14.
		const ringWidth = ring ? 4 : 0;
		const dotBase = {
			...base,
			width: CHECK_IN_DOT_SIZE + (ringWidth * 2),
			height: CHECK_IN_DOT_SIZE + (ringWidth * 2),
			borderRadius: (CHECK_IN_DOT_SIZE / 2) + ringWidth,
			...(ring ? { borderWidth: ringWidth, borderColor: Color.bgPrimary.toHex() } : {}),
			...style,
		};

		// A check-in the app recorded by itself: the same dot as a manual one with its middle punched out.
		// The hole is painted in the sheet's own background rather than left transparent, because the rail
		// runs behind the dot and would otherwise show through the hole as a line crossing it.
		if (variant === MarkerVariant.AUTO)
		{
			return View(
				{ testId, style: { ...dotBase, backgroundColor: color } },
				renderGloss(CHECK_IN_DOT_SIZE, color),
				View({
					style: {
						width: CHECK_IN_DOT_HOLE_SIZE,
						height: CHECK_IN_DOT_HOLE_SIZE,
						borderRadius: CHECK_IN_DOT_HOLE_SIZE / 2,
						backgroundColor: Color.bgPrimary.toHex(),
					},
				}),
			);
		}

		// One the employee made: filled.
		if (variant === MarkerVariant.MANUAL)
		{
			return View(
				{ testId, style: { ...dotBase, backgroundColor: color } },
				renderGloss(CHECK_IN_DOT_SIZE, color),
			);
		}

		if (variant === MarkerVariant.LIVE)
		{
			// A ring with a filled core inside it: the timeline reads down as one column of dots, and where
			// you are now has to be the one that is not a stop. Fixed white in both themes, so the gap between
			// ring and core does not go dark next to it.
			return View(
				{
					testId,
					style: {
						...base,
						backgroundColor: Color.baseWhiteFixed.toHex(),
						borderWidth: 3,
						borderColor: color,
					},
				},
				View({
					style: {
						width: Math.round(size * LIVE_CORE_RATIO),
						height: Math.round(size * LIVE_CORE_RATIO),
						borderRadius: Math.round(size * LIVE_CORE_RATIO) / 2,
						backgroundColor: color,
					},
				}),
			);
		}

		if (variant === MarkerVariant.START)
		{
			return View(
				{ testId, style: { ...base, backgroundColor: CheckInColor.GREEN } },
				renderGloss(size, CheckInColor.GREEN),
				IconView({
					icon: Icon.SOLID_PLAY,
					color: Color.baseWhiteFixed,
					size: Math.round(size * 0.55),
				}),
			);
		}

		// The day's last disc, drawn as the map draws it: the start's own green disc and light, with the map's
		// tick where the start carries its play glyph - on the map the two ends differ by the glyph alone.
		if (variant === MarkerVariant.FINISH)
		{
			return View(
				{ testId, style: { ...base, backgroundColor: CheckInColor.GREEN } },
				renderGloss(size, CheckInColor.GREEN),
				renderFinishGlyph(size),
			);
		}

		// An unknown variant draws nothing rather than guessing: every caller passes one of the five above,
		// and a stray disc in a rail is harder to notice than a missing one.
		return null;
	}

	module.exports = { Marker, MarkerVariant };
});
