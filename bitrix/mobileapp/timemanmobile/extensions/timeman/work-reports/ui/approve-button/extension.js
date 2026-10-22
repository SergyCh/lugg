/**
 * @module timeman/work-reports/ui/approve-button
 */
jn.define('timeman/work-reports/ui/approve-button', (require, exports, module) => {
	const { Icon } = require('assets/icons');
	const { Color } = require('tokens');
	const { IconView } = require('ui-system/blocks/icon');
	const { createTestIdGenerator } = require('utils/test');
	const { showToast } = require('toast');
	const { Loc } = require('timeman/work-reports/loc');

	/**
	 * @param {ApproveButtonProps} props
	 */
	const ApproveButton = ({ testId, size = 24, isApproved, onClick, userId }) => {
		if (!userId)
		{
			return null;
		}

		const getTestId = createTestIdGenerator({ prefix: testId });
		const baseProps = {
			testId: getTestId(isApproved ? 'approved' : 'unapproved'),
			icon: isApproved ? Icon.SOLID_LIKE : Icon.LIKE,
			size,
		};

		const isAuthorView = Number(userId) === Number(env.userId);
		if (isAuthorView)
		{
			return IconView({
				...baseProps,
				disabled: true,
				onClick: () => {
					showToast({ message: Loc.getMessage('M_TIMEMAN_WORK_REPORTS_APPROVE_SELF_TOAST') });
				},
			});
		}

		return IconView({
			...baseProps,
			color: isApproved ? Color.accentMainPrimary : Color.base3,
			onClick,
		});
	};

	module.exports = { ApproveButton };
});
