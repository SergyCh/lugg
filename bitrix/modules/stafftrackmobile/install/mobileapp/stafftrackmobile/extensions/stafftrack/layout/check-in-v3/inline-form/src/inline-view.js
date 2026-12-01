/**
 * @module stafftrack/layout/check-in-v3/inline-form/src/inline-view
 */
jn.define('stafftrack/layout/check-in-v3/inline-form/src/inline-view', (require, exports, module) => {
	const { Avatar, AvatarEntityType } = require('ui-system/blocks/avatar');
	const { Card, CardCorner, CardDesign } = require('ui-system/layout/card');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { ChipStatus, ChipStatusDesign, ChipStatusMode } = require('ui-system/blocks/chips/chip-status');
	const { Color, Component, Indent } = require('tokens');
	const { Ellipsize } = require('utils/enums/style');
	const { Loc } = require('loc');
	const { ShimmerView } = require('layout/polyfill');
	const { makeLibraryImagePath } = require('asset-manager');
	const { Text4, Text5, Text6 } = require('ui-system/typography/text');
	const { Type } = require('type');
	const { withCurrentDomain } = require('utils/url');
	const {
		CompactDisabledGeoView,
		CompactDisabledGeoViewReason,
	} = require('stafftrack/layout/check-in-v3/compact-disabled-geo-view');
	const {
		InlineFormState,
		InlineFormStubReason,
	} = require('stafftrack/layout/check-in-v3/inline-form/src/geo-controller');

	// Geometry of the map snapshot repeats the one of the full form (form/src/ui/check-in-view),
	// so the block keeps its place while switching between the stub, the skeleton and the snapshot.
	const MAP_SNAPSHOT_HEIGHT = 136;
	const MAP_SNAPSHOT_PADDING_HORIZONTAL = 18;
	const MAP_SNAPSHOT_CORNER = Component.cardCornerXL.toNumber();
	const AVATAR_SIZE = 48;

	// The mock draws the loading state as the map graphic under a shimmer, not as a plain skeleton
	// block: the snapshot arrives into the same frame, so the placeholder already reads as a map.
	// The asset comes in both themes and `makeLibraryImagePath` picks the one of the current theme.
	const MAP_SHIMMER_URI = makeLibraryImagePath('map-shimmer-small.png', 'graphic', 'stafftrack');

	// The shimmer is a layer ABOVE the graphic, not a wrapper around it: ShimmerView animates its
	// highlight across a filled view and leaves an Image alone, so wrapping the graphic gave a still
	// picture with no shimmer at all (measured on the simulator - the frames of that variant were
	// identical). The layer itself is what carries the transparency: its fill stays opaque, so the
	// highlight keeps the strength it has over a regular skeleton, and the graphic reads through the
	// layer. The value is a deliberately loud one - the shimmer is meant to be noticed.
	const MAP_SHIMMER_OVERLAY_OPACITY = 0.8;

	// The preview grows with the message and stops at three lines with an ellipsis, as the mock
	// does. One line of Text4 is the 20 the typography token reports for that size
	// (tokens/src/enums/typography-enum.js), the padding around it belongs to the card itself:
	// `excludePaddingSide` is not used, because the card writes its own vertical padding over the
	// style it is given (ui-system/layout/card/extension.js:41-44, :118-121). A single line is what
	// the block reserves before the layout reports the real height: the draft is always empty at
	// the moment of the mount.
	const DESCRIPTION_PREVIEW_MAX_LINES = 3;
	const DESCRIPTION_PREVIEW_LINE_HEIGHT = 20;
	const PREVIEW_ACTION_ICON_SIZE = 20;
	const PREVIEW_ACTIONS_MARGIN_TOP = Indent.XS.toNumber();
	const PREVIEW_ACTION_TOUCH_HEIGHT = 36;
	const PREVIEW_ACTION_TOUCH_INSET_V = (PREVIEW_ACTION_TOUCH_HEIGHT - PREVIEW_ACTION_ICON_SIZE) / 2;
	const PREVIEW_ACTION_TOUCH_INSET_H = Indent.L.toNumber() / 2;
	const DESCRIPTION_PREVIEW_MIN_HEIGHT = DESCRIPTION_PREVIEW_LINE_HEIGHT
		+ PREVIEW_ACTIONS_MARGIN_TOP
		+ PREVIEW_ACTION_ICON_SIZE
		+ Component.cardPaddingT.toNumber()
		+ Component.cardPaddingB.toNumber();
	const DESCRIPTION_PREVIEW_MARGIN_TOP = Indent.XL.toNumber();

	// The stub lives in an extension of its own, so the reason of the controller is translated
	// into its vocabulary here instead of travelling across the boundary as is. An unknown reason
	// leaves the prop out and lets the stub fall back to the one an employee can act upon.
	const VIEW_STUB_REASON = {
		[InlineFormStubReason.NO_GEO_PERMISSION]: CompactDisabledGeoViewReason.NO_GEO_PERMISSION,
		[InlineFormStubReason.POSITION_UNAVAILABLE]: CompactDisabledGeoViewReason.POSITION_UNAVAILABLE,
		[InlineFormStubReason.MAP_UNAVAILABLE]: CompactDisabledGeoViewReason.MAP_UNAVAILABLE,
		[InlineFormStubReason.LOCATION_SERVICE_DISABLED]: CompactDisabledGeoViewReason.LOCATION_SERVICE_DISABLED,
	};

	const CONTENT_HEIGHT = {
		[InlineFormState.HIDDEN]: 0,
		[InlineFormState.STUB]: MAP_SNAPSHOT_HEIGHT,
		[InlineFormState.LOADING]: MAP_SNAPSHOT_HEIGHT,
		[InlineFormState.READY]: MAP_SNAPSHOT_HEIGHT
			+ DESCRIPTION_PREVIEW_MARGIN_TOP
			+ DESCRIPTION_PREVIEW_MIN_HEIGHT,
	};

	/**
	 * Height the block occupies in the given state. Kept next to the layout on purpose: the
	 * hosting box resizes its sheet by this number, and a divergence from the render is a bug
	 * visible only as a clipped or half-empty sheet.
	 *
	 * The ready state is the only one whose height the layout alone knows: the preview holds one
	 * to three lines of the message. Called without a measured preview it answers with the single
	 * line the block reserves for the first frame.
	 * @param {InlineFormStateValue} state
	 * @param {number} [previewHeight] height the layout reported for the description preview
	 * @return {number} 0 for an unknown state, as for the hidden one
	 */
	const getInlineViewHeight = (state, previewHeight) => {
		if (state !== InlineFormState.READY)
		{
			return CONTENT_HEIGHT[state] ?? 0;
		}

		const preview = Type.isNumber(previewHeight) && previewHeight > 0
			? previewHeight
			: DESCRIPTION_PREVIEW_MIN_HEIGHT;

		return MAP_SNAPSHOT_HEIGHT + DESCRIPTION_PREVIEW_MARGIN_TOP + preview;
	};

	/**
	 * Badge of the auto check-in the mock puts over the snapshot. It is laid out absolutely on
	 * purpose: the height of the block is a contract with the hosting box, and a badge in the flow
	 * would change it. Kept quieter than the address pill, which owns the accent of the snapshot.
	 * @param {InlineViewProps} props
	 */
	const renderAutoCheckInBadge = ({ testId }) => ChipStatus({
		testId: testId('auto-check-in-badge'),
		text: Loc.getMessage('M_STAFFTRACK_INLINE_CHECK_IN_AUTO_CHECK_IN_BADGE'),
		mode: ChipStatusMode.TINTED,
		design: ChipStatusDesign.NEUTRAL,
		compact: true,
		style: {
			position: 'absolute',
			top: Indent.XL.toNumber(),
			left: Indent.XL.toNumber(),
			zIndex: 2,
		},
	});

	/**
	 * @param {InlineViewProps} props
	 */
	const renderMapSnapshot = (props) => {
		const { testId, snapshotUrl, address, isAutoCheckInEnabled } = props;

		return View(
			{
				testId: testId('snapshot'),
				style: {
					width: '100%',
					height: MAP_SNAPSHOT_HEIGHT,
					alignItems: 'center',
					justifyContent: 'center',
					borderRadius: MAP_SNAPSHOT_CORNER,
					backgroundImage: withCurrentDomain(snapshotUrl),
					backgroundResizeMode: 'cover',
					paddingHorizontal: MAP_SNAPSHOT_PADDING_HORIZONTAL,
				},
			},
			isAutoCheckInEnabled === true ? renderAutoCheckInBadge(props) : null,
			Avatar({
				testId: testId(`avatar-${env.userId}`),
				id: env.userId,
				size: AVATAR_SIZE,
				withRedux: true,
			}),
			ChipStatus({
				testId: testId('address-chip'),
				text: address,
				ellipsize: Ellipsize.MIDDLE,
				mode: ChipStatusMode.TINTED,
				design: ChipStatusDesign.PRIMARY,
				compact: false,
				style: {
					marginTop: Indent.XL.toNumber(),
				},
			}),
		);
	};

	/**
	 * @param {InlinePreviewActionProps} props
	 */
	const InlinePreviewAction = ({
		testId,
		icon,
		isActive,
		onClick,
		counter = null,
		avatarUri = null,
	}) => {
		const color = isActive ? Color.accentMainPrimary : Color.base4;

		return View(
			{
				testId,
				onClick,
				style: {
					flexDirection: 'row',
					alignItems: 'center',
					height: PREVIEW_ACTION_TOUCH_HEIGHT,
					marginVertical: -PREVIEW_ACTION_TOUCH_INSET_V,
					paddingHorizontal: PREVIEW_ACTION_TOUCH_INSET_H,
				},
			},
			Type.isStringFilled(avatarUri)
				? Avatar({
					testId: `${testId}-avatar`,
					uri: withCurrentDomain(avatarUri),
					entityType: AvatarEntityType.GROUP,
					size: PREVIEW_ACTION_ICON_SIZE,
					withRedux: false,
				})
				: IconView({
					icon,
					color,
					size: PREVIEW_ACTION_ICON_SIZE,
				}),
			counter === null ? null : Text6({
				testId: `${testId}-counter`,
				text: String(counter),
				color,
				style: {
					marginLeft: Indent.XS2.toNumber(),
				},
			}),
		);
	};

	/**
	 * @param {InlineViewProps} props
	 */
	const renderChatAction = ({ testId, dialogName, chatAvatarUri, onChatClick }) => {
		const hasChat = Type.isStringFilled(dialogName);

		return InlinePreviewAction({
			testId: testId(`chat-button-${hasChat ? 'selected' : 'empty'}`),
			icon: Icon.MESSAGES,
			isActive: hasChat,
			avatarUri: hasChat ? chatAvatarUri : null,
			onClick: onChatClick,
		});
	};

	/**
	 * @param {InlineViewProps} props
	 */
	const renderPreviewActions = (props) => View(
		{
			testId: props.testId('preview-actions'),
			style: {
				flexDirection: 'row',
				justifyContent: 'flex-end',
				alignItems: 'center',
				height: PREVIEW_ACTION_ICON_SIZE,
				marginTop: PREVIEW_ACTIONS_MARGIN_TOP,
				marginRight: -PREVIEW_ACTION_TOUCH_INSET_H,
			},
		},
		props.filesButton ?? null,
		renderChatAction(props),
	);

	/**
	 * Tapping the preview is the only way into the description editor: the block itself has
	 * neither an input nor a send button.
	 *
	 * The card has no height of its own - it grows with the message up to the three lines the text
	 * is cut at. The wrapper reports the height the layout gave it, because the hosting box sizes
	 * its sheet by a number nobody can compute before the text is measured.
	 * @param {InlineViewProps} props
	 */
	const renderDescriptionPreview = (props) => {
		const { testId, description, onDescriptionClick, onPreviewHeightChange } = props;
		const hasDescription = Type.isStringFilled(description);

		return View(
			{
				style: {
					marginTop: DESCRIPTION_PREVIEW_MARGIN_TOP,
				},
				onLayout: ({ height }) => onPreviewHeightChange?.(height),
			},
			Card(
				{
					testId: testId(`description-${hasDescription ? 'filled' : 'empty'}`),
					design: CardDesign.SECONDARY,
					corner: CardCorner.M,
					onClick: onDescriptionClick,
				},
				Text4({
					testId: testId('description-text'),
					text: hasDescription
						? description
						: Loc.getMessage('M_STAFFTRACK_INLINE_CHECK_IN_DESCRIPTION_PLACEHOLDER'),
					color: hasDescription ? Color.base1 : Color.base4,
					numberOfLines: DESCRIPTION_PREVIEW_MAX_LINES,
					ellipsize: Ellipsize.END,
				}),
				renderPreviewActions(props),
			),
		);
	};

	/**
	 * What the skeleton of the automatic repeat says. The first request says nothing - the block is
	 * simply loading, as it always has - and the phrase belongs to the wait an employee would
	 * otherwise have already been given the stub for.
	 *
	 * It is a layer of its own over the shimmer rather than a node in the flow: the height of the
	 * block is a contract with the hosting box, and a phrase taking place of its own would make the
	 * sheet of the box jump.
	 * @param {InlineViewProps} props
	 */
	const renderRetryLabel = ({ testId }) => View(
		{
			testId: testId('retry-label'),
			style: {
				position: 'absolute',
				top: 0,
				left: 0,
				right: 0,
				bottom: 0,
				alignItems: 'center',
				justifyContent: 'center',
				paddingHorizontal: MAP_SNAPSHOT_PADDING_HORIZONTAL,
			},
		},
		Text5({
			testId: testId('retry-label-text'),
			text: Loc.getMessage('M_STAFFTRACK_INLINE_CHECK_IN_POSITION_RETRY'),
			color: Color.base3,
			style: {
				textAlign: 'center',
			},
		}),
	);

	/**
	 * Placeholder of the snapshot while the position and the map are on their way: the map graphic
	 * with a shimmer running over it. The graphic keeps the geometry of the snapshot it replaces, and
	 * the corner is cut by the wrapper, because the graphic is wider than the block and is cropped to
	 * it. The shimmer lives in a layer of its own above the graphic - see MAP_SHIMMER_OVERLAY_OPACITY
	 * for why it cannot simply wrap it.
	 * @param {InlineViewProps} props
	 */
	const renderLoadingSnapshot = (props) => View(
		{
			// Deliberately not a `snapshot-*` id: the story case asserts the absence of
			// `inline-check-in-snapshot` in this very state, and a prefix of it would read as present.
			testId: props.testId('map-skeleton'),
			style: {
				width: '100%',
				height: MAP_SNAPSHOT_HEIGHT,
				borderRadius: MAP_SNAPSHOT_CORNER,
				overflow: 'hidden',
			},
		},
		Image({
			style: {
				width: '100%',
				height: MAP_SNAPSHOT_HEIGHT,
			},
			uri: MAP_SHIMMER_URI,
			resizeMode: 'cover',
		}),
		View(
			{
				style: {
					position: 'absolute',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					opacity: MAP_SHIMMER_OVERLAY_OPACITY,
				},
			},
			ShimmerView(
				{ animating: true },
				View({
					style: {
						width: '100%',
						height: MAP_SNAPSHOT_HEIGHT,
						backgroundColor: Color.base6.toHex(),
					},
				}),
			),
		),
		props.isRetryingPosition === true ? renderRetryLabel(props) : null,
	);

	/**
	 * @param {InlineViewProps} props
	 * @return {Array}
	 */
	const renderStateContent = (props) => {
		const { state, testId, stubReason, onRequestGeoAccess } = props;

		if (state === InlineFormState.STUB)
		{
			return [new CompactDisabledGeoView({
				testId: testId(),
				reason: VIEW_STUB_REASON[stubReason],
				onRequestGeoAccess,
			})];
		}

		if (state === InlineFormState.LOADING)
		{
			return [renderLoadingSnapshot(props)];
		}

		return [
			renderMapSnapshot(props),
			renderDescriptionPreview(props),
		];
	};

	/**
	 * @param {InlineViewProps} props
	 */
	const InlineView = (props) => {
		const { state, testId } = props;

		// The block always starts hidden, and a first frame rendered as `null` leaves the component
		// without a native view: the platform never creates one afterwards, so every later state
		// would repaint into nothing. The node is empty and of zero height, which keeps it in line
		// with getInlineViewHeight(HIDDEN).
		if (state === InlineFormState.HIDDEN)
		{
			return View({
				testId: testId(`block-${state}`),
				clickable: false,
				style: {
					height: 0,
				},
			});
		}

		return View(
			{
				testId: testId(`block-${state}`),
				style: {
					width: '100%',
				},
			},
			...renderStateContent(props),
		);
	};

	module.exports = {
		InlineView,
		InlinePreviewAction,
		getInlineViewHeight,
	};
});
