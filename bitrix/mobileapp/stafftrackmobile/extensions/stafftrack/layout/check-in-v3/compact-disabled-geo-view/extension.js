/**
 * @module stafftrack/layout/check-in-v3/compact-disabled-geo-view
 */
jn.define('stafftrack/layout/check-in-v3/compact-disabled-geo-view', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Card, CardCorner, CardDesign } = require('ui-system/layout/card');
	const { Color, Indent } = require('tokens');
	const { Icon } = require('assets/icons');
	const { Loc } = require('loc');
	const { Text5 } = require('ui-system/typography/text');
	const { createTestIdGenerator } = require('utils/test');

	// Mirrors the map snapshot height of form/src/ui/check-in-view: the block must keep
	// its geometry while switching between the stub and the snapshot.
	const MAP_SNAPSHOT_HEIGHT = 136;

	const CompactDisabledGeoViewReason = Object.freeze({
		NO_GEO_PERMISSION: 'no-geo-permission',
		POSITION_UNAVAILABLE: 'position-unavailable',
		MAP_UNAVAILABLE: 'map-unavailable',
		LOCATION_SERVICE_DISABLED: 'location-service-disabled',
	});

	const DESCRIPTION_PHRASE = {
		[CompactDisabledGeoViewReason.NO_GEO_PERMISSION]: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_DESCRIPTION',
		[CompactDisabledGeoViewReason.POSITION_UNAVAILABLE]: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_POSITION_UNAVAILABLE',
		[CompactDisabledGeoViewReason.MAP_UNAVAILABLE]: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_MAP_UNAVAILABLE',
		[CompactDisabledGeoViewReason.LOCATION_SERVICE_DISABLED]: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_LOCATION_SERVICE_DISABLED',
	};

	// A reason missing here is shown without a button: the same request would end the same way.
	const BUTTON = {
		[CompactDisabledGeoViewReason.NO_GEO_PERMISSION]: {
			phrase: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_BUTTON',
			icon: Icon.LOCATION,
		},
		[CompactDisabledGeoViewReason.POSITION_UNAVAILABLE]: {
			phrase: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_BUTTON_RETRY',
			icon: Icon.REFRESH,
		},
		[CompactDisabledGeoViewReason.LOCATION_SERVICE_DISABLED]: {
			phrase: 'STAFFTRACK_COMPACT_DISABLED_GEO_VIEW_BUTTON_ENABLE_LOCATION',
			icon: Icon.SETTINGS,
		},
	};

	/**
	 * Stub shown in place of the map snapshot the block has no data for. The text follows what the
	 * employee is left with: asking for the geo permission where it is the one missing, offering a
	 * repeat where the position simply never arrived, pointing at the device settings where the
	 * location service itself is off, and saying nothing to tap where the map data is to blame.
	 * The consumer performs the same request behind every button, and the branching between the
	 * never-asked and the previously-denied permission belongs to that request.
	 * @extends {PureComponent<CompactDisabledGeoViewProps>}
	 */
	class CompactDisabledGeoView extends PureComponent
	{
		/**
		 * @param {CompactDisabledGeoViewProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'compact-disabled-geo-view',
				context: this,
			});
		}

		render()
		{
			const reason = this.#getReason();

			return Card(
				{
					testId: this.getTestId(),
					design: CardDesign.SECONDARY,
					corner: CardCorner.XL,
					style: {
						height: MAP_SNAPSHOT_HEIGHT,
						alignItems: 'center',
						justifyContent: 'center',
					},
				},
				Text5({
					testId: this.getTestId(`description-${reason}`),
					text: Loc.getMessage(DESCRIPTION_PHRASE[reason]),
					color: Color.base3,
					style: {
						textAlign: 'center',
					},
				}),
				this.#renderButton(reason),
			);
		}

		/**
		 * @return {CompactDisabledGeoViewReasonValue} the prop, falling back to the reason an
		 * employee can act upon when it carries nothing known
		 */
		#getReason()
		{
			const { reason } = this.props;

			return DESCRIPTION_PHRASE[reason] ? reason : CompactDisabledGeoViewReason.NO_GEO_PERMISSION;
		}

		/**
		 * @param {CompactDisabledGeoViewReasonValue} reason
		 */
		#renderButton(reason)
		{
			const button = BUTTON[reason];

			if (!button)
			{
				return null;
			}

			const { onRequestGeoAccess } = this.props;

			return Button({
				testId: this.getTestId('request-button'),
				text: Loc.getMessage(button.phrase),
				leftIcon: button.icon,
				design: ButtonDesign.TINTED,
				size: ButtonSize.M,
				onClick: onRequestGeoAccess,
				style: {
					marginTop: Indent.M.toNumber(),
				},
			});
		}
	}

	module.exports = { CompactDisabledGeoView, CompactDisabledGeoViewReason };
});
