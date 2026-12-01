/**
 * @module stafftrack/check-in-v3/presence/src/presence-row
 */
jn.define('stafftrack/check-in-v3/presence/src/presence-row', (require, exports, module) => {
	const { Color, Indent, Component, Typography } = require('tokens');
	const { withCurrentDomain } = require('utils/url');
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Text2, Text4 } = require('ui-system/typography/text');
	const { DateHelper } = require('stafftrack/date-helper');
	const {
		BadgeRow,
		NoConsentForm,
		NoConsentMark,
		hasStateBadges,
		noConsentFormOf,
		stateBadgesOf,
	} = require('stafftrack/check-in-v3/presence/src/presence-badges');

	const WORKING_STATES = new Set(['working_no_checkins', 'working_with_checkins']);
	const FINISHED_STATE = 'finished';

	const AVATAR_SIZE = 40;
	// The time is not of a fixed width: its right edge is shared, it grows leftwards and the name gives way. Sixty is
	// the floor a lone start time stands on (SPEC, «Строка человека»).
	const TIME_MIN_WIDTH = 60;
	const DAY_BOUNDS_DASH = '–';
	// A name that does not fit its line takes a second one, and what does not fit the two ends in an ellipsis.
	const NAME_MAX_LINES = 2;

	// The least width each character of a name is drawn in at the typography of the name (Text2, 17 pt), in points: the
	// narrower of SF, the system font of iOS 26, and of Roboto, the system font of Android, less 3 %, for the letters of
	// the languages of the widget; any other character counts as the narrowest. Measured on 30.09.2026 over 2268 names,
	// kerning included, the sum of the characters of a name is at most 94 % of the width SF draws it in and 96 % of the
	// width of Roboto, so a name the sum finds too wide for its line is too wide on either phone.
	const NARROWEST_CHARACTER_WIDTH = 2.5;
	const NAME_CHARACTER_WIDTHS = [
		[NARROWEST_CHARACTER_WIDTH, "'’"],
		[3, 'ijlıії,.'],
		[3.9, ' IłІЇ'],
		[4.7, 'frt()-‐'],
		[6.9, 'гґғ'],
		[7.7, 'ksvxyzктухьўүұ'],
		[8.2, 'aceJLäавезсчяёқңә'],
		[8.7, 'bdghnopquEFßöüбдийлнопрцъэєһөЁГЕЗЯҐҒ'],
		[9.7, 'ABKPRSTVXYZÄЎАБВКРТУХЬҚҮҰ'],
		[10.6, 'CDGOQUÖÜЄЛОСЧЭҢҺӨ'],
		[11.4, 'HNмфыДИЙНПФЦӘ'],
		[12.2, 'wжшщюЪЫ'],
		[13.9, 'mMWЖМШЩЮ'],
	];
	const NAME_CHARACTER_WIDTH = new Map(
		NAME_CHARACTER_WIDTHS.flatMap(([width, characters]) => [...characters].map((character) => [character, width])),
	);
	const WIDEST_CHARACTER_WIDTH = Math.max(...NAME_CHARACTER_WIDTHS.map(([width]) => width));

	// The least width each character of a time is drawn in at the typography of the time (Text4, 15 pt), in points, the
	// same way: the narrower of SF and of Roboto, less 3 %, for the digits, the separators and the letters of AM and PM
	// the clocks of the cultures print; any other character counts as the narrowest. The time does not give way to the
	// name, so what the name has beside it is the line less the least width of the time of the row itself.
	const NARROWEST_TIME_CHARACTER_WIDTH = 3.4;
	const TIME_CHARACTER_WIDTHS = [
		[NARROWEST_TIME_CHARACTER_WIDTH, ':'],
		[3.6, ' '],
		[6.5, '1'],
		[8, '7'],
		[8.1, '02345689'],
		[8.2, DAY_BOUNDS_DASH],
		[9, 'P'],
		[9.4, 'A'],
		[12.4, 'M'],
	];
	const TIME_CHARACTER_WIDTH = new Map(
		TIME_CHARACTER_WIDTHS.flatMap(([width, characters]) => [...characters].map((character) => [character, width])),
	);

	const TYPE_PREFIX = 'presence-row';
	const TWO_LINE_NAME_TYPE = 'two-line-name';
	const MARK_TYPE = new Map([
		[NoConsentForm.M, 'mark-m'],
		[NoConsentForm.F, 'mark-f'],
	]);
	const NO_MARK_TYPE = 'mark-none';

	/**
	 * One person of the presence list of `presence.list.v2`, in the geometry of the list of the cluster
	 * (`check-in-v3/cluster-employees`, `#renderItem`). The avatar carries nothing and stands at the top of the row.
	 * Beside it: (1) the name in one line or two (`nameLinesOf`) and the time on the right of its first line, with no
	 * pause icon; (2) the position in one line; (3) the badges of the state in one line; (4) the mark of a consent not
	 * given, as many lines as its phrase takes. The levels under the name stand at the whole width of the column of
	 * the texts, under the time too, and a level with nothing to say is not drawn. The first badge - the line of the
	 * badges, or the mark in a row without them - stands as far below the text over it as the position stands below
	 * the name, the space of the lines of the fonts counted. The mark under the line of the badges stands as far below
	 * it as two badges of the line stand apart (the owner, 01.10.2026). The whole row is one tap (AC-031).
	 *
	 * The height of the row is a function of `presenceRowTypeOf()` at a given width and language (ADR, «Строка и её
	 * высота»): a name of two lines keeps the room of two whatever its words, everything else takes one line, and what
	 * does not fit ends in an ellipsis.
	 *
	 * @param {object} props
	 * @param {{userId: number, state: string, startTs: ?number, endTs: ?number, zoneOffsetSec: ?number,
	 *   isPaused: boolean, noConsent: boolean, checkInCount: number,
	 *   absence: ?{kind: string, dateTo: string}}} props.item a row of `presence.list.v2`
	 * @param {?{id: number, name: ?string, lastName: ?string, fullName: ?string, workPosition: ?string,
	 *   avatarSize100: ?string, personalGender: ?string}} props.user the person of the row from the `users` of the answer
	 * @param {Function} [props.onClick] gets the id of the person
	 * @param {string} [props.testId]
	 * @return {View}
	 */
	const PresenceRow = ({ item, user, onClick, testId = 'presence-row' }) => {
		const name = nameOf(user);
		const time = timeOf(item);
		const nameLines = nameLinesOf(name, time);
		const position = positionOf(user);
		const badges = stateBadgesOf(item);
		const levelStyle = { marginTop: Indent.XS.toNumber() };
		const firstBadgeStyle = { marginTop: Indent.M.toNumber() };
		// the mark stands under the line of the badges as far as two badges of the line stand apart (`BadgeRow`)
		const markUnderBadgesStyle = { marginTop: Indent.S.toNumber() };

		return View(
			{
				testId,
				style: {
					flexDirection: 'row',
					alignItems: 'flex-start',
					paddingHorizontal: Component.paddingLr.toNumber(),
				},
				onClick: () => onClick?.(item?.userId),
			},
			Avatar({
				testId: `${testId}-avatar`,
				// the letters of a face with no photo take the colour of the person, as the faces of the card do
				id: item?.userId,
				uri: avatarOf(user),
				name,
				entityType: AvatarEntityType.USER,
				size: AVATAR_SIZE,
				withRedux: false,
				style: {
					marginVertical: Indent.XL2.toNumber(),
					marginRight: Indent.M.toNumber(),
				},
			}),
			View(
				{
					style: {
						flex: 1,
						alignSelf: 'stretch',
						justifyContent: 'center',
						paddingVertical: Indent.XL2.toNumber(),
						borderBottomWidth: 1,
						borderBottomColor: Color.bgSeparatorSecondary.toHex(),
					},
				},
				View(
					{
						style: {
							flexDirection: 'row',
							alignItems: 'flex-start',
						},
					},
					nameLines === 1
						? Text2({
							testId: `${testId}-name`,
							text: name,
							numberOfLines: 1,
							ellipsize: 'end',
							style: { flex: 1 },
						})
						// The room of two lines is kept by a box and not by the text: iOS draws the lines of a text
						// in the middle of its frame, and the first line of the name stands level with the avatar.
						: View(
							{
								testId: `${testId}-name-room`,
								style: {
									flex: 1,
									minHeight: nameLines * Typography.text2.getDigitHeight(),
								},
							},
							Text2({
								testId: `${testId}-name`,
								text: name,
								numberOfLines: nameLines,
								ellipsize: 'end',
							}),
						),
					time
						? Text4({
							testId: `${testId}-time`,
							text: time,
							color: Color.base3,
							numberOfLines: 1,
							style: {
								flexShrink: 0,
								minWidth: TIME_MIN_WIDTH,
								// in the middle of the first line of the name
								marginTop: (Typography.text2.getDigitHeight() - Typography.text4.getDigitHeight()) / 2,
								marginLeft: Indent.M.toNumber(),
								textAlign: 'right',
							},
						})
						: null,
				),
				position
					? Text4({
						testId: `${testId}-position`,
						text: position,
						color: Color.base3,
						numberOfLines: 1,
						ellipsize: 'end',
						style: levelStyle,
					})
					: null,
				BadgeRow({
					badges,
					testId: `${testId}-badges`,
					style: firstBadgeStyle,
				}),
				hasMark(item)
					? NoConsentMark({
						personalGender: user?.personalGender,
						testId: `${testId}-mark`,
						style: badges.length > 0 ? markUnderBadgesStyle : firstBadgeStyle,
					})
					: null,
			),
		);
	};

	/**
	 * The type the native list keeps a row under: it measures a cell once per type and hands it over to another row of
	 * the same type only. The type is what changes the height of a row - whether the name takes two lines, whether the
	 * row has a position, whether it has a line of badges, and the form of the phrase of its mark, whose lines depend
	 * on the words - so there are twenty-four of them at most. The time, the words of the position and what the badges
	 * say take one line each and are not in the type, a name of two lines takes the room of two whatever its words, and
	 * the person is not in the type either: a type of one's own would keep the cells from being reused. The list types
	 * every row it hands to the native list, so the type asks whether the row has badges and builds none of them, and
	 * weighs the name by its characters against the characters of the time of the row.
	 *
	 * The heights of the types, measured by the story cases check-in-presence-sheet-rows-mixed-320 and -rows-mixed-de on
	 * 01.10.2026 with the avatar at the top, the first badge 8 pt under the text over it, the mark after the badges 6 pt
	 * under them and names of two lines: TestApp 5.6.40 (409.740), simulator iPhone 17 (iPhone18,3, iOS 26.3.1), accio
	 * 3.7.1. TestApp draws the texts of every typography in lines of 14 pt, and a name of two lines keeps its room of two
	 * lines of Text2, 44 pt, so a phone gives other heights. The native list of iOS lays its cells out at the width of
	 * the screen, so the rows were 402 pt wide in a list of 320 pt; Russian and German gave the same heights, the mark in
	 * one line, its forms alike within the point the frames are rounded to (pt, a name of one line / of two): position,
	 * badges and mark - 113-114 / 143; badges and mark - 96 / 124-125; position and mark - 88-89 / 118; position and
	 * badges - 89 / 118; the mark alone - 70-71 / 100; the badges alone - 70 / 100; the position alone - 67 / 91; the
	 * name alone - 68 / 73. The mark 6 pt under the badges and not 4 (the owner, 01.10.2026) made the types with both
	 * 2 pt taller than on 30.09.2026; the name of two lines alone, 72 pt then, differs within the point of the rounding.
	 * Every row was as tall as the first row of its type down the list and back, on another tab, in a search and after
	 * an answer that changed the type of the same key. By the frames the avatar stood 14 pt under the top of the row,
	 * level with the name - in a row no taller than the avatar with its insets the texts stood in its middle - the
	 * position 4 pt under the name, the first badge 8 pt under the text over it and the mark after the badges 6 pt under
	 * them, as far as two badges of the line stand apart; on the screenshots of 30.09.2026 the eye saw 11 pt from the
	 * name to the position and from the position to the first badge, 12 pt from the name to the first badge right under
	 * it. 320 pt was not measured; by the width of its phrase in one line (222 pt of Text6 against 216 pt of room) the
	 * German mark takes two lines there.
	 *
	 * @param {object} item a row of `presence.list.v2`
	 * @param {?object} user the person of the row
	 * @return {string}
	 */
	const presenceRowTypeOf = (item, user) => [
		TYPE_PREFIX,
		nameLinesOf(nameOf(user), timeOf(item)) === 1 ? null : TWO_LINE_NAME_TYPE,
		positionOf(user) ? 'position' : 'no-position',
		hasStateBadges(item) ? 'badges' : 'no-badges',
		hasMark(item) ? MARK_TYPE.get(noConsentFormOf(user?.personalGender)) : NO_MARK_TYPE,
	].filter(Boolean).join('-');

	const hasMark = (item) => item?.noConsent === true;

	/**
	 * The lines the name of a row takes: two when the name is wider than its line in the system fonts of iOS and of
	 * Android alike - the least width of its characters (NAME_CHARACTER_WIDTHS) over the room beside the avatar and the
	 * least width of the time of the row (TIME_CHARACTER_WIDTHS) - and one otherwise, a name a little too wide ending in
	 * an ellipsis. A name of two lines keeps the room of two, so that the height stays a function of the type
	 * (`presenceRowTypeOf`). The room is taken on the width of the screen held upright, the narrower side of it, so that
	 * the row is drawn in the lines it was typed in whichever way the phone turns in between; a screen of no known size
	 * leaves every name one line.
	 *
	 * @param {string} name
	 * @param {string} time the time the row shows (`timeOf`), empty for none
	 * @return {number}
	 */
	const nameLinesOf = (name, time) => {
		const room = nameRoomOf(time);

		return room !== null && isWiderThan(name, room) ? NAME_MAX_LINES : 1;
	};

	// The width of the first line of the name: the row less its insets, the avatar and its gap, and the least the time
	// takes beside the name - its own characters at their least width, and no less than the floor of the time.
	const nameRoomOf = (time) => {
		const screenWidth = uprightScreenWidth();

		if (screenWidth === null)
		{
			return null;
		}

		const timeWidth = time ? Indent.M.toNumber() + Math.max(TIME_MIN_WIDTH, leastTimeWidthOf(time)) : 0;

		return screenWidth - 2 * Component.paddingLr.toNumber() - AVATAR_SIZE - Indent.M.toNumber() - timeWidth;
	};

	const leastTimeWidthOf = (time) => [...time].reduce(
		(width, character) => width + (TIME_CHARACTER_WIDTH.get(character) ?? NARROWEST_TIME_CHARACTER_WIDTH),
		0,
	);

	// The narrower side of the screen, read once it is known: turning the phone does not change it, and every read of
	// the screen of the framework goes over the bridge to the native side and builds its answer anew.
	let knownScreenWidth = null;
	const uprightScreenWidth = () => {
		if (knownScreenWidth === null)
		{
			const screen = (typeof device === 'undefined' ? null : device)?.screen;
			const width = Math.min(screen?.width, screen?.height);

			knownScreenWidth = Number.isFinite(width) && width > 0 ? width : null;
		}

		return knownScreenWidth;
	};

	// Whether the least width of the characters of a name is over the room. The list asks it of every row it types, and a
	// name too short to be over the room even in its widest characters is not weighed character by character.
	const isWiderThan = (name, room) => {
		if (name.length * WIDEST_CHARACTER_WIDTH <= room)
		{
			return false;
		}

		let width = 0;

		for (const character of name)
		{
			width += NAME_CHARACTER_WIDTH.get(character) ?? NARROWEST_CHARACTER_WIDTH;

			if (width > room)
			{
				return true;
			}
		}

		return false;
	};

	/**
	 * The bounds of the working day drawn by the clock of the zone the answer names for the employee - the one the panel
	 * of his route prints the same day by; an answer that names no zone leaves the clock of the device. Those at work
	 * show the start of the day, those who finished it the start and the end - a day of a past date left open has no
	 * end and shows its start - and those who have not started show nothing (AC-035).
	 *
	 * @param {object} item
	 * @return {string}
	 */
	const timeOf = (item) => {
		if (!hasTime(item))
		{
			return '';
		}

		const start = DateHelper.formatTimeInZone(item.startTs, item.zoneOffsetSec);

		if (item.state !== FINISHED_STATE)
		{
			return start;
		}

		const end = DateHelper.formatTimeInZone(item.endTs, item.zoneOffsetSec);

		return end ? `${start}${DAY_BOUNDS_DASH}${end}` : start;
	};

	const hasTime = (item) => (WORKING_STATES.has(item?.state) || item?.state === FINISHED_STATE)
		&& Number.isFinite(item?.startTs)
	;

	const nameOf = (user) => user?.fullName || [user?.name, user?.lastName].filter(Boolean).join(' ');

	const positionOf = (user) => (typeof user?.workPosition === 'string' ? user.workPosition.trim() : '');

	const avatarOf = (user) => (user?.avatarSize100 ? withCurrentDomain(user.avatarSize100) : '');

	module.exports = {
		PresenceRow,
		presenceRowTypeOf,
	};
});
