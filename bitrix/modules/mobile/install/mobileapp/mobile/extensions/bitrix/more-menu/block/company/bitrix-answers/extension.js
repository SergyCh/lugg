/**
 * @module more-menu/block/company/bitrix-answers
 */
jn.define('more-menu/block/company/bitrix-answers', (require, exports, module) => {
	const { makeLibraryImagePath } = require('asset-manager');
	const { PureComponent } = require('layout/pure-component');
	const { Loc } = require('loc');
	const { Color, Indent } = require('tokens');
	const { Card, CardCorner } = require('ui-system/layout/card');
	const { Text2, Text5 } = require('ui-system/typography/text');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');

	const CARD_MIN_HEIGHT = 92;

	// box repeats the mascot asset aspect ratio (348x289): `contain` centers the graphic, so in a taller
	// box the letterbox would lift it off the card edges instead of keeping it flush with them
	const MASCOT_WIDTH = 116;
	const MASCOT_HEIGHT = 96;

	// caption right inset from the mockup; the mascot box starts 6px earlier, but is transparent there
	const TEXT_MASCOT_INSET = 96;

	/**
	 * @extends {PureComponent<BitrixAnswersProps>}
	 */
	class BitrixAnswers extends PureComponent
	{
		/**
		 * @param {BitrixAnswersProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ prefix: props.testId });
		}

		render()
		{
			return Card(
				{
					testId: this.getTestId(),
					corner: CardCorner.L,
					// no-op on purpose: the target scenario arrives separately. No pressed state either -
					// `withPressed` only repaints `backgroundColor`, and the gradient is painted over it
					onClick: () => {},
					style: {
						minHeight: CARD_MIN_HEIGHT,
						// the mascot is taller than the card: clip it by the card edge and by the rounded corner
						overflow: 'hidden',
						// the mockup axis runs from the top left corner to the bottom right one. The native
						// angle starts from the x axis (0 points right), 90 behind the css one, so the
						// 135deg of the mockup becomes 45 here
						backgroundColorGradient: {
							start: Color.accentSoftBlue2.toHex(),
							end: Color.accentSoftBlue1.toHex(),
							angle: 45,
						},
					},
				},
				// out of the flow and pinned to the card edges past its paddings, so the card height comes
				// from the captions alone; rendered first to stay underneath them
				Image({
					testId: this.getTestId('image'),
					style: {
						position: 'absolute',
						right: 0,
						bottom: 0,
						width: MASCOT_WIDTH,
						height: MASCOT_HEIGHT,
					},
					resizeMode: 'contain',
					uri: makeLibraryImagePath('zephyr-answers.png', 'more-menu'),
				}),
				// the inset belongs to the wrapper: typography components pass `paddingRight` down to the
				// native text, where it does not narrow the line box, so the caption would run under the
				// mascot. The wrapper only carries the padding, so the card height still comes from the text
				View(
					{
						testId: this.getTestId('texts'),
						style: {
							paddingRight: TEXT_MASCOT_INSET,
						},
					},
					Text2({
						testId: this.getTestId('title'),
						text: Loc.getMessage('MORE_MENU_COMPANY_BITRIX_ANSWERS_TITLE'),
						color: Color.base1,
						accent: true,
					}),
					Text5({
						testId: this.getTestId('subtitle'),
						text: Loc.getMessage('MORE_MENU_COMPANY_BITRIX_ANSWERS_SUBTITLE'),
						color: Color.base2,
						style: {
							marginTop: Indent.XS.toNumber(),
						},
					}),
				),
			);
		}
	}

	BitrixAnswers.propTypes = {
		testId: PropTypes.string.isRequired,
	};

	module.exports = { BitrixAnswers };
});
