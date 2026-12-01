/**
 * @module stafftrack/layout/check-in-v3/office-form/src/staff-field
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/staff-field', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { Color, Component, Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { Text7 } = require('ui-system/typography/text');
	const { Link5, LinkDesign, LinkMode } = require('ui-system/blocks/link');
	const {
		ChipButton,
		ChipButtonDesign,
		ChipButtonMode,
		ChipButtonSize,
		Icon,
	} = require('ui-system/blocks/chips/chip-button');
	const { createTestIdGenerator } = require('utils/test');

	const EDIT_MODE = 'edit';
	const CHANGES_SEPARATOR = ' · ';
	const EMPTY_SUMMARY = { count: 0, added: 0, removed: 0, moved: 0 };

	const CHANGE_PHRASES = [
		['added', 'M_STAFFTRACK_OFFICE_FORM_STAFF_EDIT_ADDED'],
		['removed', 'M_STAFFTRACK_OFFICE_FORM_STAFF_EDIT_REMOVED'],
		['moved', 'M_STAFFTRACK_OFFICE_FORM_STAFF_EDIT_MOVED'],
	];

	/**
	 * A new office picks its staff right in the field; an edited one opens the staff screen from it
	 * and names the changes the save will make.
	 *
	 * @extends {LayoutComponent<StaffFieldProps>}
	 */
	class StaffField extends PureComponent
	{
		/**
		 * @param {StaffFieldProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'staff',
				context: this,
			});
		}

		render()
		{
			const { style, title } = this.props;
			const content = this.#isEditMode()
				? [this.#renderEditChip(), this.#renderChanges(), this.#renderLockedNote()]
				: [this.#renderChip(), this.#renderMoversLink()];

			return View(
				{
					testId: this.getTestId(),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL.toNumber(),
						alignItems: 'flex-start',
						...style,
					},
				},
				Text7({
					testId: this.getTestId('title'),
					text: Type.isStringFilled(title) ? title : Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_TITLE'),
					color: Color.base3,
					accent: true,
				}),
				...content,
				this.#renderError(),
			);
		}

		/**
		 * @return {boolean}
		 */
		#isEditMode()
		{
			return this.props.mode === EDIT_MODE;
		}

		/**
		 * @return {EditStaffSummary}
		 */
		#getSummary()
		{
			return this.props.summary ?? EMPTY_SUMMARY;
		}

		#renderChip()
		{
			const { selectedCount, isLoading, disabled, onOpenSelector } = this.props;
			const isEmpty = selectedCount === 0;

			return ChipButton({
				testId: this.getTestId('chip'),
				text: isEmpty ? Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_ADD') : this.#getCountText(),
				icon: isEmpty ? Icon.PLUS : Icon.THREE_PERSONS,
				design: isEmpty ? ChipButtonDesign.PRIMARY : ChipButtonDesign.BLACK,
				mode: ChipButtonMode.OUTLINE,
				size: ChipButtonSize.M,
				loading: isLoading,
				disabled: Boolean(disabled),
				onClick: onOpenSelector,
				style: {
					marginTop: Indent.XS.toNumber(),
				},
			});
		}

		#renderEditChip()
		{
			const { isLoading, disabled, onOpen } = this.props;

			return ChipButton({
				testId: this.getTestId('chip'),
				text: this.#formatCount(this.#getSummary().count),
				icon: Icon.THREE_PERSONS,
				design: ChipButtonDesign.BLACK,
				mode: ChipButtonMode.OUTLINE,
				size: ChipButtonSize.M,
				loading: isLoading,
				disabled: Boolean(disabled),
				onClick: onOpen,
				style: {
					marginTop: Indent.XS.toNumber(),
				},
			});
		}

		/**
		 * Until the server has counted the employees, the chip names what was picked in the selector.
		 *
		 * @return {string}
		 */
		#getCountText()
		{
			const { selectedCount, count } = this.props;

			if (Type.isNumber(count))
			{
				return this.#formatCount(count);
			}

			return Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_SELECTED', { '#COUNT#': String(selectedCount) });
		}

		/**
		 * @param {number} count
		 * @return {string}
		 */
		#formatCount(count)
		{
			return Loc.getMessagePlural('M_STAFFTRACK_OFFICE_FORM_STAFF_COUNT', count, {
				'#COUNT#': String(count),
			});
		}

		#renderMoversLink()
		{
			const { moversCount, disabled, onOpenMovers } = this.props;

			if (moversCount <= 0)
			{
				return null;
			}

			return Link5({
				testId: this.getTestId('movers-link'),
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_MOVERS', { '#COUNT#': String(moversCount) }),
				design: LinkDesign.PRIMARY,
				mode: LinkMode.DASH,
				onClick: disabled ? null : onOpenMovers,
				style: {
					marginTop: Indent.S.toNumber(),
				},
			});
		}

		#renderChanges()
		{
			const summary = this.#getSummary();
			const parts = CHANGE_PHRASES
				.filter(([part]) => summary[part] > 0)
				.map(([part, code]) => Loc.getMessage(code, { '#COUNT#': String(summary[part]) }))
			;

			if (parts.length === 0)
			{
				return null;
			}

			return Text7({
				testId: this.getTestId('changes'),
				text: parts.join(CHANGES_SEPARATOR),
				color: Color.base3,
				style: {
					marginTop: Indent.S.toNumber(),
				},
			});
		}

		#renderLockedNote()
		{
			if (!this.props.isLocked)
			{
				return null;
			}

			return Text7({
				testId: this.getTestId('locked'),
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_STAFF_EDIT_LOCKED'),
				color: Color.base3,
				style: {
					marginTop: Indent.XS.toNumber(),
				},
			});
		}

		#renderError()
		{
			const { error, onRetry } = this.props;

			if (!Type.isStringFilled(error))
			{
				return null;
			}

			return View(
				{
					testId: this.getTestId('error'),
					onClick: onRetry,
					style: {
						marginTop: Indent.XS.toNumber(),
					},
				},
				Text7({
					testId: this.getTestId('error-text'),
					text: error,
					color: Color.accentMainAlert,
				}),
			);
		}
	}

	module.exports = { StaffField };
});
