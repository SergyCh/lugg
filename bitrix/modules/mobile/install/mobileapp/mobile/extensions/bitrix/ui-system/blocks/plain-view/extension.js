/**
 * @module ui-system/blocks/plain-view
 */
jn.define('ui-system/blocks/plain-view', (require, exports, module) => {
	const { PropTypes } = require('utils/validation');
	const { mergeImmutable } = require('utils/object');
	const { Indent, Color } = require('tokens');
	const { Text } = require('ui-system/typography/text');

	/**
	 * @function PlainView
	 * @params {object} props
	 * @params {string} [props.text]
	 * @params {boolean} [props.accent]
	 * @params {number} [props.textSize]
	 * @params {object} [props.after]
	 * @params {object} [props.before]
	 * @params {function} [props.onClick]
	 * @params {Indent} [props.indent]
	 * @params {Color} [props.color]
	 * @params {string} [props.uri]
	 *
	 * @return PlainView
	 */
	const PlainView = (props) => {
		const {
			text = '',
			color = Color.base2,
			accent = false,
			textSize = 4,
			after = null,
			before = null,
			indent = Indent.XS,
			typography,
			...restProps
		} = props;

		if (!text && !after && !before)
		{
			return null;
		}

		const isText = Boolean(text.trim());
		const marginHorizontal = Indent.resolve(indent).toNumber();

		let marginLeft = 0;
		let marginRight = 0;

		if (after)
		{
			marginLeft = marginHorizontal;
		}

		if (before)
		{
			marginRight = marginHorizontal;
		}

		const mergedProps = mergeImmutable(
			{
				style: {
					flexDirection: 'row',
					alignItems: 'center',
					flexShrink: 2,
				},
			},
			restProps,
		);

		return View(
			mergedProps,
			after,
			isText && Text({
				style: {
					color: color?.toHex(),
					marginLeft,
					marginRight,
					flexShrink: 2,
				},
				accent,
				size: textSize,
				text,
				typography,
				numberOfLines: 1,
				ellipsize: 'end',
			}),
			before,
		);
	};

	PlainView.defaultProps = {
		text: '',
		after: null,
		before: null,
		accent: false,
		textSize: 16,
		color: Color.base1,
		indent: Indent.XS,
	};

	PlainView.propTypes = {
		text: PropTypes.string,
		accent: PropTypes.bool,
		textSize: PropTypes.number,
		after: PropTypes.object,
		before: PropTypes.object,
		indent: PropTypes.string,
	};

	module.exports = { PlainView };
});
