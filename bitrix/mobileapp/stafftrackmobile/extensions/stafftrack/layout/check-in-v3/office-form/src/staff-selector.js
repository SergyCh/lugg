/**
 * @module stafftrack/layout/check-in-v3/office-form/src/staff-selector
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/staff-selector', (require, exports, module) => {
	const { Loc } = require('loc');
	const { requireLazy } = require('require-lazy');
	const { PerfPoint } = require('debug/prism');
	const { showErrorToast } = require('toast');
	const { toInitSelectedIds } = require('stafftrack/layout/check-in-v3/office-form/src/staff');

	const SELECTOR_EXTENSION = 'selector/widget/entity/tree-selectors/nested-department-selector';

	const SELECTOR_LOAD_PERF_POINT = 'Selector Load';
	const SELECTOR_SHOW_PERF_POINT = 'Selector Show';
	const LOADED_PERF_STATUS = 'loaded';
	const LOAD_FAILED_PERF_STATUS = 'failed';

	/**
	 * The options are the same for every role: the whole structure is offered, and what may be
	 * taken is decided by the server alone. The tabs are left to the selector, which gives the recent
	 * elements and the departments without teams and groups.
	 *
	 * The promise settles once the selector is shown or has failed to show, and never rejects:
	 * a failure is named by a toast over the form.
	 *
	 * @param {StaffSelectorOptions} options
	 * @return {Promise<void>}
	 */
	const openStaffSelector = async ({ selection, parentWidget, onClose }) => {
		const point = new PerfPoint('StaffTrack Office Staff Selector Open', `${selection.length} selected`).start();
		let isShown = false;

		try
		{
			const NestedDepartmentSelector = await loadSelector(point);
			if (NestedDepartmentSelector)
			{
				point.startPoint(SELECTOR_SHOW_PERF_POINT);
				try
				{
					await showSelector(NestedDepartmentSelector, selection, parentWidget, onClose);
					isShown = true;
				}
				finally
				{
					point.endPoint(SELECTOR_SHOW_PERF_POINT);
				}
			}
		}
		catch (error)
		{
			console.error(error);
		}
		finally
		{
			point.end();
		}

		if (!isShown)
		{
			showErrorToast(
				{ message: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SELECTOR_ERROR') },
				parentWidget,
			);
		}
	};

	const loadSelector = async (point) => {
		let NestedDepartmentSelector = null;

		point.startPoint(SELECTOR_LOAD_PERF_POINT);
		try
		{
			({ NestedDepartmentSelector } = await requireLazy(SELECTOR_EXTENSION, false) ?? {});
		}
		finally
		{
			point.endPoint(SELECTOR_LOAD_PERF_POINT, {
				status: NestedDepartmentSelector ? LOADED_PERF_STATUS : LOAD_FAILED_PERF_STATUS,
			});
		}

		return NestedDepartmentSelector;
	};

	const showSelector = (NestedDepartmentSelector, selection, parentWidget, onClose) => {
		return new NestedDepartmentSelector({
			initSelectedIds: toInitSelectedIds(selection),
			widgetParams: {
				testId: 'stafftrack-office-form-staff-selector',
				title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SELECTOR_TITLE'),
				backdrop: {
					mediumPositionPercent: 70,
					horizontalSwipeAllowed: false,
				},
			},
			allowMultipleSelection: true,
			closeOnSelect: false,
			events: {
				onClose,
			},
			createOptions: { enableCreation: false },
			selectOptions: {
				canUnselectLast: true,
				singleEntityByType: false,
			},
			canUseRecent: true,
			provider: {
				context: 'stafftrack-office-form-staff-selector',
				options: {
					useLettersForEmptyAvatar: true,
					allowFlatDepartments: true,
					allowSelectRootDepartment: false,
					userOptions: {
						emailUsers: false,
						intranetUsersOnly: true,
					},
				},
			},
		})
			.getSelector()
			.show({}, parentWidget)
		;
	};

	module.exports = { openStaffSelector };
});
