/**
 * @module stafftrack/layout/check-in-v3/office-form/src/work-hours-field
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/work-hours-field', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { Color, Component, Indent } = require('tokens');
	const { PureComponent } = require('layout/pure-component');
	const { Text7 } = require('ui-system/typography/text');
	const { DateTimeInput } = require('ui-system/form/inputs/datetime');
	const { shortTime } = require('utils/date/formats');
	const { createTestIdGenerator } = require('utils/test');

	const MINUTES_IN_HOUR = 60;
	const MINUTES_IN_DAY = 24 * MINUTES_IN_HOUR;
	const MILLISECONDS_IN_SECOND = 1000;

	// The mode the picker is opened in. DatePickerType of the core field names date and datetime only,
	// while the picker itself takes the mode as a string (precedent: bizprocmobile time property).
	const TIME_PICKER_TYPE = 'time';

	const END_FROM = 'from';
	const END_TO = 'to';

	/**
	 * The field speaks moments in time, an office states a time of day: the day of the moment is today
	 * and carries no meaning of its own.
	 *
	 * @param {?number} minutes
	 * @return {?number}
	 */
	const minutesToTimestamp = (minutes) => {
		if (!Type.isInteger(minutes) || minutes < 0 || minutes >= MINUTES_IN_DAY)
		{
			return null;
		}

		const moment = new Date();
		moment.setHours(Math.floor(minutes / MINUTES_IN_HOUR), minutes % MINUTES_IN_HOUR, 0, 0);

		return Math.floor(moment.getTime() / MILLISECONDS_IN_SECOND);
	};

	/**
	 * @param {?number} timestamp
	 * @return {?number}
	 */
	const timestampToMinutes = (timestamp) => {
		if (!Type.isInteger(timestamp))
		{
			return null;
		}

		const moment = new Date(timestamp * MILLISECONDS_IN_SECOND);

		if (Number.isNaN(moment.getTime()))
		{
			return null;
		}

		return moment.getHours() * MINUTES_IN_HOUR + moment.getMinutes();
	};

	class WorkHoursField extends PureComponent
	{
		/**
		 * @param {WorkHoursFieldProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'work-hours',
				context: this,
			});
		}

		render()
		{
			const { style } = this.props;

			return View(
				{
					testId: this.getTestId(),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL.toNumber(),
						...style,
					},
				},
				Text7({
					testId: this.getTestId('title'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_WORK_TIME_TITLE'),
					color: Color.base3,
					accent: true,
				}),
				View(
					{
						style: {
							flexDirection: 'row',
							marginTop: Indent.XS.toNumber(),
						},
					},
					this.#renderEnd(END_FROM),
					this.#renderEnd(END_TO),
				),
				this.#renderNextDay(),
				this.#renderError(),
			);
		}

		/**
		 * An end earlier than the start falls on the next day, and the field says so under that end.
		 *
		 * @return {?object}
		 */
		#renderNextDay()
		{
			if (!this.props.isNextDay)
			{
				return null;
			}

			return View(
				{
					style: {
						flexDirection: 'row',
						marginTop: Indent.XS.toNumber(),
					},
				},
				View({ style: { flex: 1, marginRight: Indent.M.toNumber() } }),
				Text7({
					testId: this.getTestId('next-day'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_WORK_TIME_NEXT_DAY'),
					color: Color.base3,
					style: { flex: 1 },
				}),
			);
		}

		/**
		 * The refusal belongs to the pair, so it is told once under both ends and takes the whole width.
		 *
		 * @return {?object}
		 */
		#renderError()
		{
			const { error } = this.props;

			if (!Type.isStringFilled(error))
			{
				return null;
			}

			return Text7({
				testId: this.getTestId('error'),
				text: error,
				color: Color.accentMainAlert,
				style: {
					marginTop: Indent.XS.toNumber(),
				},
			});
		}

		#renderEnd(end)
		{
			const { disabled } = this.props;
			const value = minutesToTimestamp(this.props[end]);
			const isFrom = end === END_FROM;

			return DateTimeInput({
				testId: this.getTestId(end),
				value,
				disabled: Boolean(disabled),
				datePickerType: TIME_PICKER_TYPE,
				dateFormat: shortTime(),
				defaultListTitle: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_WORK_TIME_TITLE'),
				emptyEditableValue: Loc.getMessage(
					isFrom
						? 'M_STAFFTRACK_OFFICE_FORM_WORK_TIME_FROM'
						: 'M_STAFFTRACK_OFFICE_FORM_WORK_TIME_TO',
				),
				erase: value !== null,
				error: this.#isErrorEnd(end),
				errorText: null,
				onChange: (timestamp) => this.#handleChange(end, timestampToMinutes(timestamp)),
				onErase: () => this.#handleChange(end, null),
				style: {
					flex: 1,
					marginRight: isFrom ? Indent.M.toNumber() : 0,
				},
			});
		}

		/**
		 * Equal ends are both wrong, while an unfinished pair is mended at the end that is missing: that is
		 * the one the employee either fills or clears to make the pair whole again.
		 *
		 * @param {string} end
		 * @return {boolean}
		 */
		#isErrorEnd(end)
		{
			const { from, to, error } = this.props;

			if (!Type.isStringFilled(error))
			{
				return false;
			}

			const hasFrom = Type.isInteger(from);
			if (hasFrom && Type.isInteger(to))
			{
				return true;
			}

			return end === (hasFrom ? END_TO : END_FROM);
		}

		#handleChange(end, minutes)
		{
			const { from, to, onChange } = this.props;

			onChange?.({ from, to, [end]: minutes });
		}
	}

	module.exports = { WorkHoursField, minutesToTimestamp, timestampToMinutes };
});
