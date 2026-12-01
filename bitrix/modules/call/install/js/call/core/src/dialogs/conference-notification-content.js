import { Dom, Text, Type, Loc } from 'main.core';

import { DesktopApi } from 'im.v2.lib.desktop-api';
import { Utils } from 'im.v2.lib.utils';

import { Events } from './conference-notification-events';

// accessible name source for the incoming conference dialog (aria-labelledby in owner popup)
export const DialogTitleId = 'bx-call-conference-dialog-title';

export class NotificationConferenceContent
{
	constructor(config)
	{
		this.callerAvatar = config.callerAvatar || '';
		this.callerName = config.callerName || Loc.getMessage('IM_CL_USER');
		this.callerColor = config.callerColor || '#525252';

		this.elements = {
			root: null,
			avatar: null,
		};

		this.callbacks = {
			onClose: Type.isFunction(config.onClose) ? config.onClose : BX.DoNothing,
			onDestroy: Type.isFunction(config.onDestroy) ? config.onDestroy : BX.DoNothing,
			onButtonClick: Type.isFunction(config.onButtonClick) ? config.onButtonClick : BX.DoNothing,
		};
	}

	render()
	{
		const { avatarImageStyles, avatarImageText } = this.#getAvatarView();

		this.elements.root = Dom.create('div', {
			props: { className: `bx-messenger-call-window${DesktopApi.isDesktop() ? ' desktop' : ''}` },
			attrs: { 'data-testid': 'call-conference-window' },
			children: [
				Dom.create('div', {
					props: { className: 'bx-messenger-call-window-body' },
					children: [
						Dom.create('div', {
							props: { className: 'bx-messenger-call-window-top center' },
							children: [
								Dom.create('div', {
									props: { className: 'bx-messenger-call-window-title' },
									attrs: { id: DialogTitleId, 'data-testid': 'call-conference-title' },
									children: [
										Dom.create('div', {
											props: { className: 'bx-messenger-call-overlay-title-caller-prefix' },
											children: [
												Dom.create('div', {
													props: { className: 'bx-messenger-call-overlay-title-caller-prefix-icon' },
												}),
												Dom.create('div', {
													props: { className: 'bx-messenger-call-overlay-title-caller-prefix-text' },
													text: Loc.getMessage('IM_M_VIDEO_CALL_FROM_MSGVER_1'),
												}),
											],
										}),
										Dom.create('div', {
											text: Text.decode(this.callerName),
											props: { className: 'bx-messenger-call-overlay-title-caller' },
										}),
									],
								}),
								Dom.create('div', {
									props: { className: 'bx-messenger-call-window-photo bx-messenger-videocall-incoming-call-avatar-pulse' },
									children: [
										Dom.create('div', {
											props: { className: 'bx-messenger-videocall-incoming-call-pulse-element' },
										}),
										Dom.create('div', {
											props: { className: 'bx-messenger-videocall-incoming-call-pulse-element' },
										}),
										Dom.create('div', {
											props: {
												className: 'bx-messenger-call-window-photo-left',
											},
											children: [
												this.elements.avatar = Dom.create('div', {
													props: { className: 'bx-messenger-call-window-photo-block' },
													style: avatarImageStyles,
													text: avatarImageText,
												}),
											],
										}),
									],
								}),
							],
						}),
						Dom.create('div', {
							props: { className: 'bx-messenger-call-window-bottom' },
							children: [
								Dom.create('div', {
									props: { className: 'bx-messenger-call-window-buttons' },
									children: [
										this.elements.buttonsBlock = Dom.create('div', {
											props: { className: 'bx-messenger-call-window-buttons-block' },
											children: [],
										}),
									],
								}),
							],
						}),
					],
				}),
			],
		});

		this.elements.buttonsBlock.append(...this.#renderActionButtons());

		return this.elements.root;
	}

	#getAvatarView()
	{
		if (this.callerAvatar)
		{
			return {
				avatarImageStyles: {
					backgroundImage: `url('${this.callerAvatar}')`,
					backgroundSize: 'cover',
				},
				avatarImageText: '',
			};
		}

		return {
			avatarImageStyles: {
				backgroundImage: 'none',
				backgroundColor: this.callerColor,
				backgroundSize: '80px',
				backgroundRepeat: 'no-repeat',
				backgroundPosition: 'center center',
			},
			avatarImageText: Utils.text.getFirstLetters(this.callerName).toUpperCase(),
		};
	}

	#renderActionButtons()
	{
		const skipButton = Dom.create('button', {
			props: { className: 'bx-messenger-call-window-button-container' },
			attrs: {
				type: 'button',
				'aria-label': Loc.getMessage('CALL_CONFERENCE_SKIP_ARIA'),
				'data-testid': 'call-conference-skip-btn',
			},
			children: [
				Dom.create('div', {
					props: { className: 'bx-messenger-call-window-button bx-messenger-call-window-button-danger' },
					children: [
						Dom.create('div', {
							props: {
								className: 'bx-messenger-call-window-button-icon bx-messenger-call-window-button-icon-phone-down',
							},
							attrs: { 'aria-hidden': 'true' },
						}),
					],
				}),
			],
			events: { click: this.#onSkipConferenceButtonClick.bind(this) },
		});

		const answerButton = Dom.create('button', {
			props: { className: 'bx-messenger-call-window-button-container' },
			attrs: {
				type: 'button',
				'aria-label': Loc.getMessage('CALL_CONFERENCE_ANSWER_ARIA'),
				'data-testid': 'call-conference-answer-btn',
			},
			children: [
				Dom.create('div', {
					props: { className: 'bx-messenger-call-window-button' },
					children: [
						Dom.create('div', {
							props: {
								className: 'bx-messenger-call-window-button-icon bx-messenger-call-window-button-icon-phone-up',
							},
							attrs: { 'aria-hidden': 'true' },
						}),
					],
				}),
			],
			events: { click: this.#onAnswerConferenceButtonClick.bind(this) },
		});

		return [skipButton, answerButton];
	}

	showInDesktop()
	{
		const width = 352;
		const height = 495;
		this.render();
		Dom.append(this.elements.root, document.body);
		DesktopApi.setWindowPosition({
			x: STP_CENTER,
			y: STP_VCENTER,
			width,
			height,
		});
	}

	#onAnswerConferenceButtonClick()
	{
		if (DesktopApi.isDesktop())
		{
			DesktopApi.closeWindow();
			DesktopApi.emitToMainWindow(Events.onButtonClick, [{
				button: 'answerConference',
			}]);
		}
		else
		{
			this.callbacks.onButtonClick({
				button: 'answerConference',
			});
		}
	}

	#onSkipConferenceButtonClick()
	{
		if (DesktopApi.isDesktop())
		{
			DesktopApi.closeWindow();
			DesktopApi.emitToMainWindow(Events.onButtonClick, [{
				button: 'skipConference',
			}]);
		}
		else
		{
			this.callbacks.onButtonClick({
				button: 'skipConference',
			});
		}
	}
}
