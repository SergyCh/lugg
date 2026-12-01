/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/description-block
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/description-block', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Text4 } = require('ui-system/typography/text');
	const { Color, Component, Indent } = require('tokens');
	const { Ellipsize } = require('utils/enums/style');
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { createTestIdGenerator } = require('utils/test');
	const { DescriptionText } = require('stafftrack/layout/check-in-v3/office-detail/src/description-text');

	const COLLAPSED_LINES = 3;
	const HEIGHT_TOLERANCE = 1;

	/**
	 * The description folded to three lines drawn on the width of the card. Whether the text is longer is told by a
	 * hidden copy of the whole text of the same width: the counting of letters would not know the width of a line.
	 * `onFirstLineLayout({ bottom })` tells where the first folded line ends, counted from the top of the margin of the
	 * block; a hidden copy of one line measures it.
	 */
	class DescriptionBlock extends PureComponent
	{
		#visibleHeight = 0;
		#fullHeight = 0;

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'description',
				context: this,
			});

			this.state = {
				isOverflowing: false,
			};
		}

		render()
		{
			const { description, isExpanded } = this.props;

			if (!Type.isStringFilled(description) || description.trim() === '')
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId(),
					style: {
						marginHorizontal: Component.paddingLr.toNumber(),
						marginTop: this.#getMarginTop(),
					},
				},
				isExpanded ? this.#renderExpanded(description) : this.#renderCollapsed(description),
			);
		}

		#renderExpanded(description)
		{
			return DescriptionText({
				testId: this.getTestId('text'),
				text: description,
			});
		}

		#renderCollapsed(description)
		{
			return View(
				{},
				View(
					{},
					DescriptionText({
						testId: this.getTestId('text'),
						text: description,
						numberOfLines: COLLAPSED_LINES,
						ellipsize: Ellipsize.END.toString(),
						onLayout: this.#handleVisibleLayout,
					}),
					// Transparent and without a testId: the screen reader and the tests know the visible text alone
					View(
						{
							style: {
								position: 'absolute',
								top: 0,
								left: 0,
								right: 0,
								opacity: 0,
							},
						},
						DescriptionText({
							text: description,
							onLayout: this.#handleFullLayout,
						}),
						this.props.onFirstLineLayout ? DescriptionText({
							text: description,
							numberOfLines: 1,
							onLayout: this.#handleFirstLineLayout,
						}) : null,
					),
				),
				this.state.isOverflowing ? this.#renderMoreButton() : null,
			);
		}

		#getMarginTop()
		{
			return Indent.XL.toNumber();
		}

		#renderMoreButton()
		{
			return View(
				{
					style: {
						alignSelf: 'flex-start',
						paddingTop: Indent.XS.toNumber(),
					},
					onClick: this.#expand,
				},
				Text4({
					testId: this.getTestId('more'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DESCRIPTION_MORE'),
					color: Color.accentMainLink,
				}),
			);
		}

		#handleVisibleLayout = ({ height }) => {
			this.#visibleHeight = height;
			this.#actualizeOverflow();
		};

		#handleFullLayout = ({ height }) => {
			this.#fullHeight = height;
			this.#actualizeOverflow();
		};

		#handleFirstLineLayout = ({ height }) => {
			if (height > 0)
			{
				this.props.onFirstLineLayout?.({ bottom: this.#getMarginTop() + height });
			}
		};

		#actualizeOverflow()
		{
			if (this.#visibleHeight <= 0 || this.#fullHeight <= 0)
			{
				return;
			}

			const isOverflowing = this.#fullHeight - this.#visibleHeight > HEIGHT_TOLERANCE;

			if (isOverflowing !== this.state.isOverflowing)
			{
				this.setState({ isOverflowing });
			}
		}

		#expand = () => {
			this.props.onExpand?.();
		};
	}

	module.exports = { DescriptionBlock };
});
