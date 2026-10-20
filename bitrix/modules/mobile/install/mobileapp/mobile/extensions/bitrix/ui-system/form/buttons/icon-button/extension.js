/**
 * @module ui-system/form/buttons/icon-button
 */
jn.define('ui-system/form/buttons/icon-button', (require, exports, module) => {
	const { PropTypes } = require('utils/validation');
	const { Color } = require('tokens');
	const { IconView, iconTypes } = require('ui-system/blocks/icon');
	const { Button, ButtonSize, ButtonDesign } = require('ui-system/form/buttons/button');
	const { IconButtonSize } = require('ui-system/form/buttons/icon-button/src/size-enum');

	/**
	 * @function IconButton
	 * @param {object} props
	 * @param {string} props.text
	 * @param {IconButtonSize} props.size
	 * @param {ButtonDesign} props.design
	 * @param {Color} props.color
	 * @param {boolean} props.stretched
	 * @param {boolean} props.rounded
	 * @param {boolean} props.disabled
	 * @param {string} props.leftIcon
	 * @param {Color} props.leftIconColor
	 * @param {string} props.rightIcon
	 * @param {Color} props.rightIconColor
	 * @param {string} props.backgroundColor
	 * @param {object} props.style
	 * @return {IconButton}
	 */
	const IconButton = (props) => {
		const {
			text,
			size,
			color,
			stretched,
			disabled,
			leftIcon,
			leftIconColor,
			rightIcon,
			rightIconColor,
			design,
			style = {},
			...restProps
		} = props;

		const iconButton = IconButtonSize.getIconButton(size, ButtonSize.M);
		const iconSize = iconButton.getIconSize();

		let after = null;
		let before = null;
		let mainColor = color;
		let buttonStretched = stretched;

		if (design)
		{
			const { color: designColor } = ButtonDesign.resolve(design, ButtonDesign.FILLED).getStyle();
			mainColor = designColor;
		}

		const getIconColor = (iconColor) => Color.resolve(iconColor, mainColor);
		const horizontalPadding = iconButton.getInternalIndents();

		if (leftIcon)
		{
			after = IconView({
				icon: leftIcon,
				color: getIconColor(leftIconColor),
				size: iconSize,
				disabled,
			});

			style.paddingLeft = horizontalPadding;
		}

		if (rightIcon)
		{
			before = IconView({
				icon: rightIcon,
				color: getIconColor(rightIconColor),
				size: iconSize,
				disabled,
			});

			style.paddingRight = horizontalPadding;
		}

		const isSquared = (leftIcon || rightIcon) && !text;

		if (isSquared)
		{
			const paddingHorizontal = iconButton.getSquaredIndents();
			style.paddingLeft = paddingHorizontal;
			style.paddingRight = paddingHorizontal;
			buttonStretched = false;
		}

		return Button({
			design,
			size,
			after,
			before,
			text,
			style,
			color,
			disabled,
			stretched: buttonStretched,
			...restProps,
		});
	};

	IconButton.propTypes = {
		size: PropTypes.object,
		design: PropTypes.object,
		leftIcon: PropTypes.string,
		leftIconColor: PropTypes.string,
		rightIcon: PropTypes.string,
		rightIconColor: PropTypes.string,
	};

	module.exports = {
		IconButton,
		iconTypes,
		ButtonSize,
		ButtonDesign,
	};
});
