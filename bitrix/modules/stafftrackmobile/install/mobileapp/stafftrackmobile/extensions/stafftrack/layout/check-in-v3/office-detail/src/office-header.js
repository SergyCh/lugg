/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/office-header
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/office-header', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { H3 } = require('ui-system/typography/heading');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Color, Component, Corner, Indent } = require('tokens');
	const { Ellipsize } = require('utils/enums/style');
	const { createTestIdGenerator } = require('utils/test');
	const {
		getDayMinutes,
		getWorkingHoursStatus,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/working-hours');
	const {
		WorkingHoursLine,
		WorkingHoursLineVariant,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/working-hours-line');

	const TILE_SIZE = 48;
	const TILE_ICON_SIZE = 28;
	const MORE_BUTTON_WIDTH = 32;
	const SECONDS_IN_MINUTE = 60;
	const MILLISECONDS_IN_SECOND = 1000;

	class OfficeHeader extends PureComponent
	{
		#statusTimer = null;

		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'header',
				context: this,
			});

			this.state = this.#getStatusState();
		}

		componentDidMount()
		{
			this.#scheduleStatusCheck();
		}

		componentWillUnmount()
		{
			clearTimeout(this.#statusTimer);
			this.#statusTimer = null;
		}

		#scheduleStatusCheck()
		{
			const secondsToNextMinute = SECONDS_IN_MINUTE - this.#getNow().getSeconds();

			this.#statusTimer = setTimeout(() => {
				this.setState(this.#getStatusState());
				this.#scheduleStatusCheck();
			}, secondsToNextMinute * MILLISECONDS_IN_SECOND);
		}

		#getNow()
		{
			return this.props.getNow?.() ?? new Date();
		}

		#getStatus()
		{
			return getWorkingHoursStatus(this.props.workingHours, getDayMinutes(this.#getNow()));
		}

		#getStatusState()
		{
			const status = this.#getStatus();

			return {
				statusKind: status?.kind ?? null,
				endsTomorrow: status?.endsTomorrow ?? false,
			};
		}

		render()
		{
			return View(
				{
					testId: this.getTestId(),
					style: {
						paddingHorizontal: Component.paddingLr.toNumber(),
						paddingTop: Indent.XL.toNumber(),
					},
				},
				...(this.props.hasPhotos === false ? [this.#renderTileRow()] : this.#renderTitleAndHours()),
			);
		}

		#renderTileRow()
		{
			return View(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'center',
					},
				},
				this.#renderTile(),
				View(
					{
						style: {
							flex: 1,
							marginLeft: Indent.L.toNumber(),
							paddingRight: this.props.hasMenu ? MORE_BUTTON_WIDTH + Indent.S.toNumber() : 0,
						},
					},
					...this.#renderTitleAndHours(),
				),
			);
		}

		#renderTile()
		{
			return View(
				{
					testId: this.getTestId('tile'),
					style: {
						width: TILE_SIZE,
						height: TILE_SIZE,
						borderRadius: Corner.M.toNumber(),
						backgroundColor: Color.bgContentSecondary.toHex(),
						alignItems: 'center',
						justifyContent: 'center',
					},
				},
				IconView({
					icon: Icon.COMPANY,
					size: TILE_ICON_SIZE,
					color: Color.base3,
				}),
			);
		}

		#renderTitleAndHours()
		{
			return [
				H3({
					testId: this.getTestId('title'),
					text: this.props.title,
					numberOfLines: 2,
					ellipsize: Ellipsize.END.toString(),
				}),
				this.#renderWorkingHours(),
			];
		}

		#renderWorkingHours()
		{
			const { onWorkingHoursClick } = this.props;
			const status = this.#getStatus();

			if (!status)
			{
				return null;
			}

			return View(
				{
					style: {
						marginTop: Indent.XS.toNumber(),
					},
				},
				new WorkingHoursLine({
					testId: this.getTestId('working-hours'),
					status,
					variant: WorkingHoursLineVariant.card,
					onClick: () => onWorkingHoursClick?.(this.#getStatus() ?? status),
				}),
			);
		}
	}

	module.exports = { OfficeHeader };
});
