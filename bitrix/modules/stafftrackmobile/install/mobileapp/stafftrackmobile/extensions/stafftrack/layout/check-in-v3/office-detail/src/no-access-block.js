/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/no-access-block
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/no-access-block', (require, exports, module) => {
	const { PureComponent } = require('layout/pure-component');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { makeLibraryImagePath } = require('asset-manager');
	const { Text3, Text4 } = require('ui-system/typography/text');
	const { H3 } = require('ui-system/typography/heading');
	const { Color, Component, Indent } = require('tokens');
	const { Loc } = require('loc');
	const { createTestIdGenerator } = require('utils/test');

	const ILLUSTRATION_SIZE = 96;

	const AccessRequestStatus = {
		none: 'none',
		pending: 'pending',
		rejected: 'rejected',
	};

	const STATUS_PHRASES = {
		[AccessRequestStatus.pending]: 'M_STAFFTRACK_OFFICE_DETAIL_ACCESS_PENDING',
		[AccessRequestStatus.rejected]: 'M_STAFFTRACK_OFFICE_DETAIL_ACCESS_REJECTED',
	};

	class NoAccessBlock extends PureComponent
	{
		constructor(props)
		{
			super(props);

			this.getTestId = createTestIdGenerator({
				prefix: 'no-access',
				context: this,
			});
		}

		render()
		{
			return View(
				{
					testId: this.getTestId(),
					style: {
						flexGrow: 1,
						justifyContent: 'center',
						alignItems: 'center',
						paddingHorizontal: Component.paddingLrMore.toNumber(),
						paddingVertical: Indent.XL3.toNumber(),
					},
				},
				Image({
					style: {
						width: ILLUSTRATION_SIZE,
						height: ILLUSTRATION_SIZE,
					},
					uri: makeLibraryImagePath('unavailable-tool.png', 'graphic', 'stafftrack'),
				}),
				H3({
					testId: this.getTestId('title'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_NO_ACCESS_TITLE'),
					accent: true,
					color: Color.base1,
					style: {
						marginTop: Indent.XL3.toNumber(),
						textAlign: 'center',
					},
				}),
				Text3({
					testId: this.getTestId('description'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_NO_ACCESS_DESCRIPTION'),
					color: Color.base2,
					style: {
						marginTop: Indent.L.toNumber(),
						textAlign: 'center',
					},
				}),
				this.#renderStatus(),
				this.#renderButton(),
			);
		}

		#getRequestStatus()
		{
			const { requestStatus } = this.props;

			return Object.values(AccessRequestStatus).includes(requestStatus)
				? requestStatus
				: AccessRequestStatus.none
			;
		}

		#renderStatus()
		{
			const phrase = STATUS_PHRASES[this.#getRequestStatus()];

			if (!phrase)
			{
				return null;
			}

			return Text4({
				testId: this.getTestId('status'),
				text: Loc.getMessage(phrase),
				color: Color.base3,
				style: {
					marginTop: Indent.XL3.toNumber(),
					textAlign: 'center',
				},
			});
		}

		#renderButton()
		{
			const requestStatus = this.#getRequestStatus();

			if (requestStatus === AccessRequestStatus.pending)
			{
				return null;
			}

			return Button({
				testId: this.getTestId('button'),
				text: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_NO_ACCESS_BUTTON'),
				size: ButtonSize.M,
				design: ButtonDesign.OUTLINE,
				loading: this.props.isSending === true,
				onClick: this.#handleRequest,
				style: {
					marginTop: requestStatus === AccessRequestStatus.rejected
						? Indent.L.toNumber()
						: Indent.XL3.toNumber(),
				},
			});
		}

		#handleRequest = () => {
			if (this.props.isSending === true)
			{
				return;
			}

			this.props.onRequest?.();
		};
	}

	module.exports = { NoAccessBlock };
});
