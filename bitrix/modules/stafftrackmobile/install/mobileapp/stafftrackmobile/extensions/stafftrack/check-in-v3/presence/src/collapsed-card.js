/**
 * @module stafftrack/check-in-v3/presence/src/collapsed-card
 */
jn.define('stafftrack/check-in-v3/presence/src/collapsed-card', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Indent, Component } = require('tokens');
	const { Line } = require('utils/skeleton');
	const { withCurrentDomain } = require('utils/url');
	const { AvatarStackClass } = require('ui-system/blocks/avatar-stack');
	const { ChipButtonSize } = require('ui-system/blocks/chips/chip-button');
	const { Button, ButtonSize, ButtonDesign } = require('ui-system/form/buttons/button');
	const { VISIBLE_AVATAR_COUNT } = require('stafftrack/check-in-v3/presence/src/presence-summary');
	const { PresenceAha, lastOnboardingRunResult } = require('stafftrack/check-in-v3/presence/src/presence-aha');

	// The card stands in one row with the pill of the working day, a chip of the design system of the size L
	// (timeman/workday-pill/src/ui/pill-view.js), and takes its height, its text and the size of a face on it from that
	// chip (AC-015).
	const PILL_SIZE = ChipButtonSize.L;
	const CARD_HEIGHT = PILL_SIZE.getHeight();
	const CardText = PILL_SIZE.getTypography();
	// The pill keeps the rounding of a chip, the accent corner of the design system: more than half of any chip, so
	// the chip is rounded off completely. The shadow is handed the radius the eye sees, as the screen does for its own
	// round buttons.
	const CARD_RADIUS = Math.min(Component.elementAccentCorner.toNumber(), CARD_HEIGHT / 2);
	const AVATAR_SIZE = PILL_SIZE.getAvatar().size;
	const CARD_SHADOW_RADIUS = 2;
	// Where no card of a list was laid out yet, as for the repeat of the first failure, the shimmer is as wide as the
	// card of a team mostly is: a title of a number of two digits and three faces.
	const TYPICAL_CARD_WIDTH = 160;

	// A refresh keeps the answer of the same key, so the card does not blink; a new key has none to draw, and a shimmer
	// holds the place of the card drawn before it until its answer.
	const DRAWN_STATES = new Set(['ready', 'loading']);

	/**
	 * The stack of the design system over the visible faces alone: the stack takes its `+N` from the number of
	 * its children and draws none past the visible ones, so each of the rest stands there as an empty place
	 * instead of an avatar nobody sees.
	 */
	class FaceStack extends AvatarStackClass
	{
		renderEntities()
		{
			return [...super.renderEntities(), ...Array.from({ length: this.props.restCount ?? 0 }, () => null)];
		}
	}

	/**
	 * The presence list rolled up over the map, in one row: the title and, where there is anyone, the faces of the
	 * people the map has nothing to show for. A list on its way with nothing in hand is a shimmer in the place of the
	 * card or of the failure drawn before it, and nothing where nothing was drawn.
	 *
	 * @param {object} props
	 * @param {'idle'|'loading'|'ready'|'error'|'off'} props.state the state of the store of the list
	 * @param {{title: ?string, avatarUserIds: number[], restCount: number, hasAvatars: boolean}} props.summary
	 * @param {Array<{id: number, name: ?string, lastName: ?string, fullName: ?string, workPosition: ?string,
	 *   avatarSize100: ?string}>} [props.users] the people of the same answer, cut down to what a row of the list
	 *   draws
	 * @param {boolean} [props.holdsPlace] the card or its failure was drawn last, and a list on its way keeps the place
	 * @param {?number} [props.shimmerWidth] the width of the card drawn last, for the shimmer to take
	 * @param {Function} [props.onWidth] takes the width the card of a list is laid out at
	 * @param {Function} [props.onExpand]
	 * @param {Function} [props.onRetry]
	 * @param {Function} [props.anchorRef] the element of the card, for the aha moment to point at
	 * @param {Function} [props.canOfferAha] whether the aha moment may be offered right now
	 * @param {string} [props.testId]
	 * @return {?View}
	 */
	const CollapsedCard = ({
		state,
		summary,
		users,
		holdsPlace,
		shimmerWidth,
		onWidth,
		onExpand,
		onRetry,
		anchorRef,
		canOfferAha,
		testId = 'presence-card',
	}) => {
		if (holdsPlace && isLoadingAnew(state, summary))
		{
			return renderShimmer({ width: shimmerWidth, testId });
		}

		const content = contentOf({ state, summary, users, onExpand, onRetry, testId });

		if (content.length === 0)
		{
			return null;
		}

		let cardRef = null;
		// a failure holds a button of its own, and two tap targets over each other read as one
		const isFailure = state === 'error';
		// a text keeps further off the rounded end than a face, round and deep in it, or a plain button, which keeps a
		// margin of its own around its text
		const endsInText = !isFailure && !summary.hasAvatars;

		return CardShadow(
			{
				// as wide as what it says, like the pill beside it, and no wider than the place the screen leaves it:
				// there the title gives way
				alignSelf: 'flex-start',
				maxWidth: '100%',
			},
			View(
				{
					testId,
					ref: (ref) => {
						cardRef = ref;
						anchorRef?.(ref);
					},
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						height: CARD_HEIGHT,
						borderRadius: CARD_RADIUS,
						paddingLeft: Indent.M.toNumber(),
						paddingRight: (endsInText ? Indent.M : Indent.S).toNumber(),
						backgroundColor: Color.bgContentPrimary.toHex(),
					},
					// null and not left out on a failure: it is drawn on the element of the card before it, and a prop
					// left out of a draw may keep the one of the draw before on the device
					onClick: isFailure ? null : () => onExpand?.(),
					// the card is one tap, and the screen reader stops at it: it says the title and whose faces follow it
					accessibilityLabel: isFailure ? null : accessibilityLabelOf(summary),
					// a popup shown over a failure would be marked as seen with no list to tell about; the width of the card of
					// a list goes to the shimmer of the next date
					onLayout: isFailure ? null : (layout) => {
						if (layout?.width > 0)
						{
							onWidth?.(layout.width);
						}

						offerTheAhaMoment(cardRef, canOfferAha);
					},
				},
				...content,
			),
		);
	};

	/**
	 * A list on its way with nothing in hand: the first one, the one of another date or composition, or the repeat of a
	 * failure. A refresh of the same date keeps its answer until the next one (presence-store.js).
	 *
	 * @param {string} state
	 * @param {?object} summary
	 * @return {boolean}
	 */
	const isLoadingAnew = (state, summary) => state === 'loading' && !summary?.title;

	/**
	 * A shimmer of the design system in the place of the card, as the pill beside it has one while the screen loads
	 * (layout/check-in-v3/tabs/shifts/stub): as tall, as rounded and as shadowed as the card, and as wide as the card of
	 * a list drawn last, so the row with the pill does not move. It takes no tap and hands no element out: the aha moment
	 * points at the card of a list alone.
	 *
	 * It is an element of another kind than the card. The platform draws an element of the same kind in the same place
	 * on the element drawn there before and never hands it the ref of the later draw
	 * (layout/check-in-v3/form/src/ui/loading-view.js), so the card of the answer would never reach the aha moment.
	 *
	 * @param {object} props
	 * @param {?number} [props.width]
	 * @param {string} props.testId
	 * @return {View}
	 */
	const renderShimmer = ({ width, testId }) => View(
		{
			testId: `${testId}-shimmer`,
			style: {
				alignSelf: 'flex-start',
				width: width > 0 ? width : TYPICAL_CARD_WIDTH,
				maxWidth: '100%',
			},
		},
		CardShadow({}, Line('100%', CARD_HEIGHT, 0, 0, CARD_RADIUS)),
	);

	/**
	 * The shadow of the card, the shimmer in its place included.
	 *
	 * @param {object} style
	 * @param {...object} children
	 * @return {object}
	 */
	const CardShadow = (style, ...children) => Shadow(
		{
			radius: CARD_SHADOW_RADIUS,
			color: Color.base7.toHex(),
			offset: { y: 1 },
			style: {
				borderRadius: CARD_RADIUS,
				...style,
			},
		},
		...children,
	);

	/**
	 * The faces have no caption on the screen, so the card tells the screen reader whose they are after its title.
	 *
	 * @param {{title: string, hasAvatars: boolean}} summary
	 * @return {string}
	 */
	const accessibilityLabelOf = ({ title, hasAvatars }) => (hasAvatars
		? `${title} ${Loc.getMessage('M_STAFFTRACK_PRESENCE_NO_CHECKINS_LABEL')}`
		: title
	);

	/**
	 * The popup decides for itself whether it is owed; nothing of the card waits for it. Where the screen is
	 * not open it is not offered at all, and the popup asks the screen again right before the show, so nothing
	 * is marked as seen over a screen that closed while the answer about the popup was on its way.
	 *
	 * @param {?object} cardRef
	 * @param {Function} [canOfferAha]
	 */
	const offerTheAhaMoment = (cardRef, canOfferAha) => {
		if (canOfferAha?.() === false)
		{
			return;
		}

		void PresenceAha.showIfNeeded(cardRef, lastOnboardingRunResult(), canOfferAha);
	};

	/**
	 * @return {Array} what the row of the card holds, empty where the card has nothing to stand for
	 */
	const contentOf = ({ state, summary, users, onExpand, onRetry, testId }) => {
		if (state === 'error')
		{
			return renderFailure({ onRetry, testId });
		}

		if (!DRAWN_STATES.has(state) || !summary?.title)
		{
			return [];
		}

		return [
			renderTitle({ title: summary.title, testId }),
			summary.hasAvatars && renderAvatars({ summary, users, onExpand, testId }),
		].filter(Boolean);
	};

	// The number is what the title is for: where the row is too narrow for the title (a long number, a long language,
	// the narrowest screen), the title goes onto a second line of the same card instead of losing the number.
	const renderTitle = ({ title, testId }) => CardText({
		testId: `${testId}-title`,
		text: title,
		color: Color.base1,
		numberOfLines: 2,
		ellipsize: 'end',
		style: { flexShrink: 1 },
	});

	/**
	 * The faces right after the title, whole on any screen: the title gives way to them. They have no caption on the
	 * screen, so the screen reader is told who they are, and finds them as one element rather than face by face.
	 */
	const renderAvatars = ({ summary, users, onExpand, testId }) => View(
		{
			testId: `${testId}-no-checkins`,
			accessible: true,
			accessibilityLabel: Loc.getMessage('M_STAFFTRACK_PRESENCE_NO_CHECKINS_LABEL'),
			style: {
				marginLeft: Indent.XS.toNumber(),
				flexShrink: 0,
			},
		},
		new FaceStack({
			testId: `${testId}-avatars`,
			entities: entitiesOf(summary.avatarUserIds.slice(0, VISIBLE_AVATAR_COUNT), users),
			restCount: summary.restCount,
			visibleEntityCount: VISIBLE_AVATAR_COUNT,
			size: AVATAR_SIZE,
			// the ring around a face is cut down to the card the stack lies on
			backgroundColor: Color.bgContentPrimary,
			// the people of the list are mostly unknown to the store of the screen: faces come from the answer
			withRedux: false,
			// every face takes the tap for itself, so it never reaches the card
			onClick: () => onExpand?.(),
		}),
	);

	/**
	 * The failure of the sheet, in the same two strings, in the same row. The button is the smallest of the design
	 * system, its text of the size of the title, and it is never squeezed: the title gives way, onto a second line
	 * and then under the ellipsis.
	 */
	const renderFailure = ({ onRetry, testId }) => [
		CardText({
			testId: `${testId}-error-title`,
			text: Loc.getMessage('M_STAFFTRACK_PRESENCE_ERROR_TITLE'),
			color: Color.base1,
			numberOfLines: 2,
			ellipsize: 'end',
			style: { flexShrink: 1 },
		}),
		Button({
			testId: `${testId}-retry`,
			text: Loc.getMessage('M_STAFFTRACK_PRESENCE_ERROR_RETRY'),
			size: ButtonSize.XS,
			design: ButtonDesign.PLAIN,
			style: {
				marginLeft: Indent.XS.toNumber(),
				flexShrink: 0,
			},
			onClick: () => onRetry?.(),
		}),
	];

	/**
	 * @param {number[]} userIds
	 * @param {Array} [users]
	 * @return {Array<{id: number, name: string, uri: string}>}
	 */
	const entitiesOf = (userIds, users) => {
		const byId = new Map((users ?? []).map((user) => [Number(user?.id), user]));

		return userIds.map((userId) => {
			const user = byId.get(userId);

			return {
				id: userId,
				name: user?.fullName || [user?.name, user?.lastName].filter(Boolean).join(' '),
				uri: user?.avatarSize100 ? withCurrentDomain(user.avatarSize100) : '',
			};
		});
	};

	module.exports = { CollapsedCard, offerTheAhaMoment };
});
