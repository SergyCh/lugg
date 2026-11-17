/**
 * @module timeman/work-reports/ui/approve-button
 */
jn.define('timeman/work-reports/ui/approve-button', (require, exports, module) => {
	const { Icon } = require('assets/icons');
	const { Color } = require('tokens');
	const { IconView } = require('ui-system/blocks/icon');

	/**
	 * @param {ApproveButtonProps} props
	 */
	const ApproveButton = ({ testId, size = 24, isApproved, onClick, userId }) => {
		if (!userId || Number(userId) === Number(env.userId))
		{
			return null;
		}

		return IconView({
			testId,
			icon: isApproved
				? Icon.SOLID_LIKE
				: Icon.LIKE,
			size,
			color: isApproved
				? Color.accentMainPrimary
				: Color.base3,
			onClick,
		});
	};

	module.exports = { ApproveButton };
});
