/**
 * @module more-menu/block/company/specialists
 */
jn.define('more-menu/block/company/specialists', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Indent, Color, Corner } = require('tokens');

	const { Text2, Text5 } = require('ui-system/typography/text');
	const { IconView, Icon } = require('ui-system/blocks/icon');
	const { Button, ButtonSize, ButtonDesign } = require('ui-system/form/buttons/button');
	const { Card, CardDesign } = require('ui-system/layout/card');
	const { AvatarStack } = require('ui-system/blocks/avatar-stack');

	const { PropTypes } = require('utils/validation');
	const { createTestIdGenerator } = require('utils/test');
	const { PureComponent } = require('layout/pure-component');

	const { SpecialistsInviteBox } = require('more-menu/block/company/specialists/src/invite-box');
	const { SpecialistsList } = require('more-menu/block/company/specialists/src/specialists-list');

	const VISIBLE_ENTITY_COUNT = 4;

	/**
	 * @class ImplementationSpecialists
	 */
	class ImplementationSpecialists extends PureComponent
	{
		/**
		 * @param props
		 * @param {object} props.section implementationSpecialists section, null when unavailable
		 * @param {boolean} props.section.canView
		 * @param {boolean} props.section.canInvite
		 * @param {boolean} props.section.canInviteMore
		 * @param {boolean} props.section.canInviteNew server-side availability of a brand-new invitation
		 * @param {boolean} props.section.isRenamed
		 * @param {number} props.section.totalCount
		 * @param {Array<{id: number}>} props.section.users preview, not longer than the license limit
		 * @param {object} props.layout
		 * @param {string} props.testId
		 * @param {Function} [props.onRefresh] reloads the menu after a successful invite
		 */
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: props.testId,
			});

			this.openList = this.openList.bind(this);
			this.openInvite = this.openInvite.bind(this);
			this.handleInviteSuccess = this.handleInviteSuccess.bind(this);
		}

		render()
		{
			const { section } = this.props;
			if (!section)
			{
				return View({ style: { height: 0 } });
			}

			// JaNative keeps the previously rendered native views when a mounted component re-renders
			// into null, so the card would stay on screen until the app restarts. An empty View gives
			// the reconciliation something to replace - same reason as in SpecialistsList slots.
			return (this.isPromoState() ? this.renderPromo() : this.renderSpecialists()) ?? View({ style: { height: 0 } });
		}

		isPromoState()
		{
			const { canView, totalCount } = this.props.section;

			return !canView || totalCount === 0;
		}

		renderPromo()
		{
			if (!this.shouldShowInviteButton())
			{
				return null;
			}

			return Card(
				{
					testId: this.getTestId('promo'),
					onClick: this.openInvite,
					style: {
						flexDirection: 'row',
						flexGrow: 2,
						borderRadius: Corner.XL.toNumber(),
						backgroundColor: Color.bgContentSecondaryInvert.toHex(),
					},
					design: CardDesign.PRIMARY,
					border: false,
				},
				View(
					{
						testId: this.getTestId('promo-icon-wrapper'),
						style: {
							width: 36,
							height: 36,
							borderRadius: 18,
							alignItems: 'center',
							justifyContent: 'center',
							marginRight: Indent.S.toNumber(),
							backgroundColorGradient: {
								angle: 135,
								start: Color.accentSoftGreen3.toHex(),
								end: Color.accentSoftGreen1.toHex(),
							},
						},
					},
					IconView({
						testId: this.getTestId('promo-icon'),
						icon: Icon.ADD_PERSON,
						color: Color.accentExtraGrass,
						size: 24,
					}),
				),
				View(
					{
						style: {
							flexShrink: 2,
						},
					},
					Text2({
						testId: this.getTestId('promo-title'),
						text: this.getPromoTitle(),
						color: Color.base1,
						accent: true,
						numberOfLines: 2,
						ellipsize: 'end',
					}),
					Text5({
						testId: this.getTestId('promo-subtitle'),
						text: Loc.getMessage('MORE_MENU_COMPANY_SPECIALISTS_PROMO_SUBTITLE'),
						color: Color.base3,
						numberOfLines: 2,
						ellipsize: 'end',
						style: {
							marginTop: Indent.XS2.toNumber(),
						},
					}),
				),
			);
		}

		renderSpecialists()
		{
			return Card(
				{
					testId: this.getTestId('card'),
					style: {
						flexDirection: 'column',
						flexGrow: 2,
						borderRadius: Corner.XL.toNumber(),
						backgroundColor: Color.bgContentSecondaryInvert.toHex(),
					},
					design: CardDesign.PRIMARY,
					border: false,
					onClick: this.openList,
				},
				View(
					{
						style: {
							flexDirection: 'row',
							alignItems: 'center',
						},
					},
					Text2({
						testId: this.getTestId('title'),
						text: this.getTitle(),
						color: Color.base1,
						accent: true,
						numberOfLines: 1,
						ellipsize: 'end',
						style: {
							flexShrink: 2,
						},
					}),
				),
				View(
					{
						style: {
							flexDirection: 'row',
							alignItems: 'center',
							marginTop: Indent.M.toNumber(),
						},
					},
					AvatarStack({
						testId: this.getTestId('avatar-stack'),
						entities: this.getEntities(),
						size: 24,
						withRedux: true,
						visibleEntityCount: VISIBLE_ENTITY_COUNT,
						onClick: this.openList,
					}),
					View({
						style: {
							flexGrow: 2,
						},
					}),
					this.shouldShowInviteButton() && this.renderInviteButton(),
				),
			);
		}

		renderInviteButton()
		{
			return Button({
				testId: this.getTestId('invite-button'),
				size: ButtonSize.S,
				leftIcon: Icon.PLUS,
				design: ButtonDesign.OUTLINE_ACCENT_2,
				text: Loc.getMessage('MORE_MENU_COMPANY_SPECIALISTS_INVITE'),
				style: {
					marginLeft: Indent.S.toNumber(),
				},
				onClick: this.openInvite,
			});
		}

		shouldShowInviteButton()
		{
			return Boolean(this.props.section.canInviteNew);
		}

		getEntities()
		{
			const { users = [], totalCount = 0 } = this.props.section;
			const entities = users.map((user) => user.id);

			if (totalCount > entities.length && entities.length >= VISIBLE_ENTITY_COUNT)
			{
				const restCount = totalCount - entities.length;
				entities.push(...Array.from({ length: restCount }).fill(env.userId));
			}

			return entities;
		}

		getTitle()
		{
			const { isRenamed } = this.props.section;

			return isRenamed
				? Loc.getMessage('MORE_MENU_COMPANY_SPECIALISTS_TITLE_RENAMED')
				: Loc.getMessage('MORE_MENU_COMPANY_SPECIALISTS_TITLE');
		}

		getPromoTitle()
		{
			const { isRenamed } = this.props.section;

			return isRenamed
				? Loc.getMessage('MORE_MENU_COMPANY_SPECIALISTS_PROMO_TITLE_RENAMED')
				: Loc.getMessage('MORE_MENU_COMPANY_SPECIALISTS_PROMO_TITLE');
		}

		openList()
		{
			const { section, layout, onRefresh } = this.props;

			SpecialistsList.open({ section, layout, onRefresh });
		}

		openInvite()
		{
			const { layout, section } = this.props;

			SpecialistsInviteBox.open({
				layout,
				isRenamed: Boolean(section && section.isRenamed),
				onSuccess: this.handleInviteSuccess,
			});
		}

		handleInviteSuccess()
		{
			const { onRefresh } = this.props;

			if (onRefresh)
			{
				onRefresh();
			}
		}
	}

	ImplementationSpecialists.propTypes = {
		section: PropTypes.shape({
			canView: PropTypes.bool,
			canInvite: PropTypes.bool,
			canInviteMore: PropTypes.bool,
			canInviteNew: PropTypes.bool,
			isRenamed: PropTypes.bool,
			totalCount: PropTypes.number,
			users: PropTypes.array,
		}),
		layout: PropTypes.object.isRequired,
		testId: PropTypes.string.isRequired,
		onRefresh: PropTypes.func,
	};

	module.exports = { ImplementationSpecialists };
});
