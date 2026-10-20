/**
 * @module more-menu/block/company/users-floating-banner
 */
jn.define('more-menu/block/company/users-floating-banner', (require, exports, module) => {
	const { AnalyticsEvent } = require('analytics');
	const { Loc } = require('loc');
	const { showErrorToast } = require('toast');
	const { Color, Indent } = require('tokens');

	const { FloatingPromo } = require('layout/ui/floating-promo');
	const { Card, CardDesign, CardCorner } = require('ui-system/layout/card');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Text3, Text5 } = require('ui-system/typography/text');

	const { PureComponent } = require('layout/pure-component');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');

	const {
		CollapsedInviteButton,
		COLLAPSED_BUTTON_SIZE,
	} = require('more-menu/block/company/users-floating-banner/src/collapsed-button');

	const ANALYTICS_SECTION = 'ava_menu';
	const ICON_SIZE = 28;

	/**
	 * @extends {PureComponent<UsersFloatingBannerProps>}
	 */
	class UsersFloatingBannerComponent extends PureComponent
	{
		/**
		 * @param {UsersFloatingBannerProps} props
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({ context: this });
			this.openInvite = this.openInvite.bind(this);
			// the whole opening while it is on its way, see openInvite
			this.openRequest = null;
		}

		render()
		{
			const { testId, onLayout } = this.props;

			return FloatingPromo({
				testId,
				onLayout,
				collapsedSize: { width: COLLAPSED_BUTTON_SIZE, height: COLLAPSED_BUTTON_SIZE },
				expanded: ({ collapse }) => this.#renderExpanded(collapse),
				collapsed: () => this.#renderCollapsed(),
			});
		}

		/**
		 * @param {function(): void} collapse
		 * @returns {object}
		 */
		#renderExpanded(collapse)
		{
			return Card(
				{
					testId: this.getTestId('expanded'),
					design: CardDesign.ACCENT,
					corner: CardCorner.XL,
					hideCross: false,
					// follows the shrinking frame of the floating layer instead of keeping its own height
					style: { flex: 1 },
					onClick: () => {
						void this.#openInviteAndCollapse(collapse);
					},
					onClose: collapse,
				},
				View(
					{
						style: {
							flexDirection: 'row',
							alignItems: 'center',
						},
					},
					IconView({
						testId: this.getTestId('expanded-icon'),
						icon: Icon.ADD_PERSON,
						size: ICON_SIZE,
						color: Color.accentMainPrimary,
					}),
					View(
						{
							style: {
								flex: 1,
								marginLeft: Indent.M.toNumber(),
								// keeps the text clear of the cross the card draws over its top right corner
								marginRight: Indent.XL.toNumber(),
							},
						},
						Text3({
							testId: this.getTestId('expanded-title'),
							text: Loc.getMessage('MORE_MENU_COMPANY_USERS_FLOATING_BANNER_TITLE'),
							color: Color.base1,
						}),
						Text5({
							testId: this.getTestId('expanded-description'),
							text: Loc.getMessage('MORE_MENU_COMPANY_USERS_FLOATING_BANNER_DESCRIPTION'),
							color: Color.base2,
							style: {
								marginTop: Indent.XS2.toNumber(),
							},
						}),
					),
				),
			);
		}

		/**
		 * @returns {object}
		 */
		#renderCollapsed()
		{
			return CollapsedInviteButton({
				testId: this.getTestId('collapsed'),
				onClick: this.openInvite,
			});
		}

		/**
		 * Single entry point of the invite flow: both states call it.
		 *
		 * One opening at a time, the whole of it and not only its import: the two states share the entry
		 * point, and a hurried double tap would otherwise walk past the import twice and raise two widgets.
		 * The finished request is let go, so the next tap opens the flow anew.
		 * @returns {Promise<boolean>} whether the invite widget has been opened
		 */
		openInvite()
		{
			if (!this.openRequest)
			{
				this.openRequest = this.#requestInvite().finally(() => {
					this.openRequest = null;
				});
			}

			return this.openRequest;
		}

		/**
		 * @returns {Promise<boolean>} whether the invite widget has been opened
		 */
		async #requestInvite()
		{
			const { layout } = this.props;
			const { openIntranetInviteWidget } = await requireLazy('intranet:invite-opener-new') || {};

			if (!openIntranetInviteWidget)
			{
				console.error('Invite opener not found');
				showErrorToast(
					{ message: Loc.getMessage('MORE_MENU_COMPANY_USERS_FLOATING_BANNER_INVITE_ERROR') },
					layout,
				);

				return false;
			}

			openIntranetInviteWidget({
				analytics: new AnalyticsEvent().setSection(ANALYTICS_SECTION),
				parentLayout: layout,
			});

			return true;
		}

		/**
		 * Collapsing is a reaction to a successful action, and the transition is one way: a card collapsed
		 * on a failed open would trade the promo for nothing, with no way back to the expanded state.
		 *
		 * @param {function(): void} collapse
		 * @returns {Promise<void>}
		 */
		async #openInviteAndCollapse(collapse)
		{
			if (await this.openInvite())
			{
				collapse();
			}
		}
	}

	UsersFloatingBannerComponent.propTypes = {
		testId: PropTypes.string.isRequired,
		layout: PropTypes.object.isRequired,
		onLayout: PropTypes.func,
	};

	module.exports = {
		/**
		 * @param {UsersFloatingBannerProps} props
		 * @returns {UsersFloatingBannerComponent}
		 */
		UsersFloatingBanner: (props) => new UsersFloatingBannerComponent(props),
	};
});
