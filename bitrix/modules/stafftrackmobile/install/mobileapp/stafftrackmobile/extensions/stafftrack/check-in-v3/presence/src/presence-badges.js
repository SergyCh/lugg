/**
 * @module stafftrack/check-in-v3/presence/src/presence-badges
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-badges', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Indent, Component } = require('tokens');
	const { Text6 } = require('ui-system/typography/text');
	const { ChipStatus, ChipStatusDesign, ChipStatusMode } = require('ui-system/blocks/chips/chip-status');
	const { Moment } = require('utils/date');
	const { date: cultureDateFormat } = require('utils/date/formats');

	/**
	 * The badges of the state of a row of `presence.list.v2`.
	 *
	 * @type {{VACATION: string, SICK_LEAVE: string, TIME_OFF: string, PAUSE: string, CHECKINS: string}}
	 */
	const PresenceBadgeKind = Object.freeze({
		VACATION: 'vacation',
		SICK_LEAVE: 'sick_leave',
		TIME_OFF: 'time_off',
		PAUSE: 'pause',
		CHECKINS: 'checkins',
	});

	/**
	 * The forms of the phrase of the mark of a consent not given.
	 *
	 * @type {{M: string, F: string}}
	 */
	const NoConsentForm = Object.freeze({
		M: 'M',
		F: 'F',
	});

	// The compact chip of a status of the design system (`ChipStatusSize.SMALL` of `ui-system/blocks/chips/chip-status`)
	// is a line of 19 pt set in Text6. The mark is drawn in a layout of its own and stands next to such chips, so it
	// takes their line and their typography. The size of the chip is internal to it, and a module of another extension
	// may not require it (JaNative, rule 3): the two are repeated here once, and presence-badges.test.js holds them to
	// the chip the design system draws. Its corner and its insets are tokens and are taken as tokens.
	const CHIP_LINE_HEIGHT = 19;
	const ChipTypography = Text6;

	// The pause is a solid chip of the purple accent of the design system with white words (the owner, 01.10.2026: the
	// tinted yellow was too dark and ran into the orange of the time off). The days of «Рабочие дни» have no pause to
	// take its colour from, and the chip of a status has no purple design, so the pause has a design of its own, made
	// of tokens as the designs of the chip are. White reads on the purple among the best of the solid chips beside it:
	// 3.6:1 in the light themes and 4.5:1 in the dark ones, theirs 1.8-4.2:1 and 2.1-4.5:1.
	const PAUSE_DESIGN = new ChipStatusDesign('PURPLE', {
		[ChipStatusMode.SOLID]: {
			backgroundColor: Color.accentExtraPurple.toHex(),
			color: Color.baseWhiteFixed,
		},
	});

	// Every badge of the state is the compact solid chip of a status with white words. The absences repeat the statuses
	// of the days of «Рабочие дни» (`timeman/work-days`) in text and colour (AC-035б).
	const CHIP_LOOK = new Map([
		[PresenceBadgeKind.VACATION, { design: ChipStatusDesign.PRIMARY, mode: ChipStatusMode.SOLID }],
		[PresenceBadgeKind.SICK_LEAVE, { design: ChipStatusDesign.ALERT, mode: ChipStatusMode.SOLID }],
		[PresenceBadgeKind.TIME_OFF, { design: ChipStatusDesign.WARNING, mode: ChipStatusMode.SOLID }],
		[PresenceBadgeKind.PAUSE, { design: PAUSE_DESIGN, mode: ChipStatusMode.SOLID }],
		[PresenceBadgeKind.CHECKINS, { design: ChipStatusDesign.SUCCESS, mode: ChipStatusMode.SOLID }],
	]);

	const ABSENCE_PHRASE = new Map([
		[PresenceBadgeKind.SICK_LEAVE, 'M_STAFFTRACK_PRESENCE_BADGE_SICK_LEAVE'],
		[PresenceBadgeKind.TIME_OFF, 'M_STAFFTRACK_PRESENCE_BADGE_TIME_OFF'],
	]);

	const NO_CONSENT_PHRASE = new Map([
		[NoConsentForm.M, 'M_STAFFTRACK_PRESENCE_BADGE_NO_CONSENT_M'],
		[NoConsentForm.F, 'M_STAFFTRACK_PRESENCE_BADGE_NO_CONSENT_F'],
	]);

	const DAY_OF_CALENDAR = /^(\d{4})-(\d{2})-(\d{2})$/;
	// A date format prints no time, and midday is never an hour a zone skips or repeats: the day of the calendar the
	// answer names stays that day on a phone in any zone, as `DateHelper.dayMomentInZone` places a day.
	const MIDDAY_HOUR = 12;

	/**
	 * The badges of the state of the person of a row, in the order of AC-035а: an absence or the pause first - the pause
	 * when there are both (Q11) - and the visits of the day after it. The server marks a pause today and among those at
	 * work only (AC-036в), so the row trusts the flag. A vacation is drawn with its last day only, and a row whose badges
	 * say nothing draws no line of them.
	 *
	 * @param {{isPaused: ?boolean, checkInCount: ?number,
	 *   absence: ?{kind: string, dateTo: string}}} item a row of `presence.list.v2`
	 * @return {Array<{kind: string, text: string}>}
	 */
	const stateBadgesOf = (item) => [
		isPaused(item) ? pauseBadge() : absenceBadgeOf(item?.absence),
		checkInsBadgeOf(item?.checkInCount),
	].filter(Boolean);

	/**
	 * Whether the row has badges of its state - whether `stateBadgesOf()` gives any - on the conditions of the badges,
	 * the last day of a vacation read included, and with no phrase and no date built: the type of a row asks it for
	 * every row handed to the native list (presence-row.js).
	 *
	 * @param {{isPaused: ?boolean, checkInCount: ?number,
	 *   absence: ?{kind: string, dateTo: string}}} item a row of `presence.list.v2`
	 * @return {boolean}
	 */
	const hasStateBadges = (item) => isPaused(item)
		|| hasAbsenceBadge(item?.absence)
		|| hasCheckIns(item?.checkInCount)
	;

	const isPaused = (item) => item?.isPaused === true;

	const pauseBadge = () => ({
		kind: PresenceBadgeKind.PAUSE,
		text: Loc.getMessage('M_STAFFTRACK_PRESENCE_BADGE_PAUSE'),
	});

	// A vacation is drawn with its last day only, a sick leave and a time off as they are, and no other absence.
	const hasAbsenceBadge = (absence) => (
		absence?.kind === PresenceBadgeKind.VACATION
			? lastDateOf(absence.dateTo) !== null
			: ABSENCE_PHRASE.has(absence?.kind)
	);

	const absenceBadgeOf = (absence) => {
		if (!hasAbsenceBadge(absence))
		{
			return null;
		}

		const { kind, dateTo } = absence;

		return kind === PresenceBadgeKind.VACATION
			? { kind, text: Loc.getMessage('M_STAFFTRACK_PRESENCE_BADGE_VACATION', { '#DATE#': lastDayOf(dateTo) }) }
			: { kind, text: Loc.getMessage(ABSENCE_PHRASE.get(kind)) };
	};

	// AC-035г: the number of the visits of the day, as the feed of the day counts them; none says nothing.
	const hasCheckIns = (checkInCount) => Number.isInteger(checkInCount) && checkInCount >= 1;

	const checkInsBadgeOf = (checkInCount) => {
		if (!hasCheckIns(checkInCount))
		{
			return null;
		}

		return {
			kind: PresenceBadgeKind.CHECKINS,
			text: Loc.getMessage('M_STAFFTRACK_PRESENCE_BADGE_CHECKINS', { '#COUNT#': checkInCount }),
		};
	};

	/**
	 * The last day of an absence (`YYYY-MM-DD` of the answer) as a date of the device at its midday, null for a day
	 * that is not one of the calendar.
	 *
	 * @param {*} dateTo
	 * @return {?Date}
	 */
	const lastDateOf = (dateTo) => {
		const parts = typeof dateTo === 'string' ? DAY_OF_CALENDAR.exec(dateTo) : null;

		if (!parts)
		{
			return null;
		}

		const [year, month, day] = parts.slice(1).map(Number);
		const date = new Date(year, month - 1, day, MIDDAY_HOUR);
		const isThatDay = date.getFullYear() === year
			&& date.getMonth() === month - 1
			&& date.getDate() === day
		;

		return isThatDay ? date : null;
	};

	/**
	 * The last day of an absence, a day of the calendar (`lastDateOf`), in the date format of the culture of the
	 * portal - the format the status «В отпуске до …» of the profile of the user prints the same day in.
	 *
	 * @param {string} dateTo
	 * @return {string}
	 */
	const lastDayOf = (dateTo) => new Moment(lastDateOf(dateTo)).format(cultureDateFormat());

	/**
	 * The badges of the state in one line of the row, with no wrap: what does not fit is the end of the last badge,
	 * which ends in an ellipsis (Q12), and the badges before it keep their width. Each badge is the compact solid chip
	 * of a status with white words, the pause purple; no badge carries an icon, and the words of each are read out by
	 * the screen reader. No badges, no line.
	 *
	 * @param {object} props
	 * @param {Array<{kind: string, text: string}>} props.badges what `stateBadgesOf()` gave
	 * @param {string} props.testId
	 * @param {object} [props.style] where the line stands in the row
	 * @return {?View}
	 */
	const BadgeRow = ({ badges, testId, style = {} }) => {
		if (!Array.isArray(badges) || badges.length === 0)
		{
			return null;
		}

		const lastIndex = badges.length - 1;

		return View(
			{
				testId,
				style: {
					flexDirection: 'row',
					flexWrap: 'no-wrap',
					alignItems: 'center',
					...style,
				},
			},
			...badges.map((badge, index) => renderBadge({
				badge,
				testId: `${testId}-${badge.kind}`,
				style: {
					flexShrink: index === lastIndex ? 1 : 0,
					marginLeft: index === 0 ? 0 : Indent.S.toNumber(),
				},
			})),
		);
	};

	// A cell of the native list goes over to another row of its type, and the type does not tell the first badges of
	// two rows apart. The chip of every kind is drawn in the same views with the same keys of style, and each view
	// rounds its corner, or does not, whichever badge it draws: a key a draw leaves out may keep on the device the
	// value of the draw before, and a view whose corner goes from round to square keeps the rounded clip of the draw
	// before, of the width of that draw (JNLStylableView). The outer view of the chip is square, and only the line of
	// the words is round.
	const renderBadge = ({ badge, testId, style }) => ChipStatus({
		testId,
		text: badge.text,
		compact: true,
		...CHIP_LOOK.get(badge.kind),
		style,
	});

	/**
	 * The mark of a consent to the auto check-ins not given: the whole phrase in the form of the gender of the person
	 * (`noConsentFormOf`), as many lines as it takes (AC-023г), in the colours of the neutral solid chip of a status -
	 * the grey fill and the white words (AC-023б). A chip of the design system holds one line, so the mark is a layout
	 * of its own on the line, typography and insets of the compact chip. One line of it is the chip; more lines keep
	 * the rounding of one line (Q7).
	 *
	 * @param {object} props
	 * @param {?string} props.personalGender `users[].personalGender` of the answer
	 * @param {string} props.testId
	 * @param {object} [props.style] where the mark stands in the row
	 * @return {View}
	 */
	const NoConsentMark = ({ personalGender, testId, style = {} }) => {
		const { color, ...fill } = ChipStatusDesign.NEUTRAL.getStyle(ChipStatusMode.SOLID);

		return View(
			{
				testId,
				style: {
					alignSelf: 'flex-start',
					justifyContent: 'center',
					minHeight: CHIP_LINE_HEIGHT,
					borderRadius: Math.min(Component.elementAccentCorner.toNumber(), CHIP_LINE_HEIGHT / 2),
					paddingHorizontal: Indent.L.toNumber(),
					...fill,
					...style,
				},
			},
			ChipTypography({
				testId: `${testId}-text`,
				text: noConsentPhraseOf(personalGender),
				color,
			}),
		);
	};

	/**
	 * The form of the mark by the gender of the person: `F` has the female form, and anything else - `M`, an empty or
	 * an unknown value, the field missing - takes the male one (the owner, 30.09.2026: no form that fits both).
	 *
	 * @param {?string} personalGender
	 * @return {string} one of NoConsentForm
	 */
	const noConsentFormOf = (personalGender) => (
		personalGender === NoConsentForm.F ? NoConsentForm.F : NoConsentForm.M
	);

	/**
	 * @param {?string} personalGender
	 * @return {string}
	 */
	const noConsentPhraseOf = (personalGender) => Loc.getMessage(NO_CONSENT_PHRASE.get(noConsentFormOf(personalGender)));

	module.exports = {
		BadgeRow,
		NoConsentForm,
		NoConsentMark,
		PresenceBadgeKind,
		hasStateBadges,
		noConsentFormOf,
		noConsentPhraseOf,
		stateBadgesOf,
	};
});
