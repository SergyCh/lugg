/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/working-hours-line
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/working-hours-line', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Text4 } = require('ui-system/typography/text');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Color, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { Type } = require('type');
	const { createTestIdGenerator } = require('utils/test');
	const {
		WorkingHoursKind,
		formatTimeOfDay,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/working-hours');

	const STATUS_PLACEHOLDER = '#STATUS#';
	const DOT_SIZE = 6;
	const CHEVRON_SIZE = 20;

	const WorkingHoursLineVariant = Object.freeze({
		card: 'card',
		sheet: 'sheet',
	});

	const STATUS_PHRASES = {
		[WorkingHoursKind.open]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_STATUS_OPEN',
		[WorkingHoursKind.closed]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_STATUS_CLOSED',
		[WorkingHoursKind.allDay]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_STATUS_ALL_DAY',
	};

	const OPEN_PHRASES = {
		[WorkingHoursLineVariant.card]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_OPEN_UNTIL',
		[WorkingHoursLineVariant.sheet]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_OPEN_FROM_TO',
	};

	const OPEN_NEXT_DAY_PHRASES = {
		[WorkingHoursLineVariant.card]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_OPEN_UNTIL_NEXT_DAY',
		[WorkingHoursLineVariant.sheet]: 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_OPEN_FROM_TO_NEXT_DAY',
	};

	/**
	 * @param {{ kind: string, endsTomorrow?: boolean }} status
	 * @param {string} variant
	 * @return {?string}
	 */
	function getTemplatePhrase(status, variant)
	{
		const { kind, endsTomorrow } = status;

		if (kind === WorkingHoursKind.open)
		{
			const phrases = endsTomorrow === true ? OPEN_NEXT_DAY_PHRASES : OPEN_PHRASES;

			return phrases[variant === WorkingHoursLineVariant.sheet
				? WorkingHoursLineVariant.sheet
				: WorkingHoursLineVariant.card];
		}

		if (kind === WorkingHoursKind.closed)
		{
			return 'M_STAFFTRACK_OFFICE_DETAIL_HOURS_CLOSED_OPENS_AT';
		}

		return null;
	}

	/**
	 * @param {{ kind: string, from: string, to: string, endsTomorrow?: boolean }} status
	 * @param {string} variant
	 * @return {{ before: string, statusText: string, after: string, color: Color }}
	 */
	function getWorkingHoursLineParts(status, variant)
	{
		const statusText = Loc.getMessage(STATUS_PHRASES[status.kind]);
		const color = status.kind === WorkingHoursKind.closed ? Color.accentMainAlert : Color.accentMainSuccess;
		const templatePhrase = getTemplatePhrase(status, variant);
		if (!templatePhrase)
		{
			return { before: '', statusText, after: '', color };
		}

		const template = Loc.getMessage(templatePhrase, {
			'#FROM#': formatTimeOfDay(status.from),
			'#TO#': formatTimeOfDay(status.to),
		});
		const placeholderIndex = template.indexOf(STATUS_PLACEHOLDER);
		if (placeholderIndex === -1)
		{
			return { before: '', statusText, after: ` ${template}`, color };
		}

		return {
			before: template.slice(0, placeholderIndex),
			statusText,
			after: template.slice(placeholderIndex + STATUS_PLACEHOLDER.length),
			color,
		};
	}

	class WorkingHoursLine extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				context: this,
			});
		}

		render()
		{
			const { status, variant, onClick } = this.props;
			const { before, statusText, after, color } = getWorkingHoursLineParts(status, variant);

			return View(
				{
					testId: this.getTestId(),
					style: {
						flexDirection: 'row',
						alignItems: 'center',
					},
					onClick,
				},
				View({
					testId: this.getTestId('dot'),
					style: {
						width: DOT_SIZE,
						height: DOT_SIZE,
						borderRadius: DOT_SIZE / 2,
						backgroundColor: color.toHex(),
						marginRight: Indent.XS.toNumber(),
					},
				}),
				this.#renderText(before),
				Text4({
					testId: this.getTestId('status'),
					text: statusText,
					color,
				}),
				this.#renderText(after, this.getTestId('rest')),
				this.#renderChevron(),
			);
		}

		#renderText(text, testId)
		{
			if (!Type.isStringFilled(text))
			{
				return null;
			}

			return Text4({
				testId,
				text,
				color: Color.base3,
				style: {
					flexShrink: 1,
				},
			});
		}

		#renderChevron()
		{
			if (!Type.isFunction(this.props.onClick))
			{
				return null;
			}

			return IconView({
				testId: this.getTestId('chevron'),
				icon: Icon.CHEVRON_TO_THE_RIGHT,
				color: Color.base4,
				size: CHEVRON_SIZE,
			});
		}
	}

	module.exports = {
		WorkingHoursLine,
		WorkingHoursLineVariant,
		getWorkingHoursLineParts,
	};
});
