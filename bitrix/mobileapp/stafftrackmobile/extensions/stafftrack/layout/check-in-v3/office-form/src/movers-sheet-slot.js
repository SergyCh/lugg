/**
 * @module stafftrack/layout/check-in-v3/office-form/src/movers-sheet-slot
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/movers-sheet-slot', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');

	/**
	 * A part of the movers sheet drawn again on its own: a drawing of the whole sheet hands the full
	 * data to the native list in the middle of its own updates, and the list loses the heights of its rows.
	 *
	 * @extends {LayoutComponent<MoversSheetSlotProps, { revision: number }>}
	 */
	class MoversSheetSlot extends PureComponent
	{
		/**
		 * @param {MoversSheetSlotProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = { revision: 0 };
		}

		redraw()
		{
			this.setState({ revision: this.state.revision + 1 });
		}

		render()
		{
			return View({}, this.props.renderContent());
		}
	}

	module.exports = { MoversSheetSlot };
});
