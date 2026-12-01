/**
 * @module stafftrack/check-in-v3/analytics/src/enum/checkin-sent-element
 */
jn.define('stafftrack/check-in-v3/analytics/src/enum/checkin-sent-element', (require, exports, module) => {
	const { BaseEnum } = require('utils/enums/base');

	/**
	 * @class CheckinSentElementEnum
	 */
	class CheckinSentElementEnum extends BaseEnum
	{
		static WORKDAY_WIDGET = new CheckinSentElementEnum('WORKDAY_WIDGET', 'workday_widget');
		static CHECKIN_SECTION = new CheckinSentElementEnum('CHECKIN_SECTION', 'checkin_section');
		static START_DAY_POPUP = new CheckinSentElementEnum('START_DAY_POPUP', 'start_day_popup');
		static CHAT = new CheckinSentElementEnum('CHAT', 'chat');
		// every entry point outside the documented four
		static OTHER = new CheckinSentElementEnum('OTHER', 'other');

		/**
		 * Resolves the plain analytics value the source travels as (e.g. 'chat') into the member holding
		 * it. The source crosses a module border as a string, so anything the vocabulary does not know -
		 * a renamed value, an older module, no value at all - resolves into OTHER.
		 *
		 * @param {any} [value]
		 * @return {CheckinSentElementEnum}
		 */
		static fromValue(value)
		{
			return this.getEnums().find((item) => item.getValue() === value) ?? this.OTHER;
		}
	}

	module.exports = { CheckinSentElementEnum };
});
