import { Dom, Text, Loc } from 'main.core';
import { EventEmitter } from 'main.core.events';
// also registers the <visually-hidden> custom element
import { LiveAnnouncer } from 'ui.a11y';

import { DesktopApi } from 'im.v2.lib.desktop-api';
import { Utils } from 'im.v2.lib.utils';

import { Events, InternalEvents, subscribeEvents } from './incoming-notification-events';

// accessible name source for the incoming call dialog (aria-labelledby in owner popup)
export const DialogTitleId = 'bx-call-incoming-dialog-title';

// sr-only reason announced for the disabled camera toggle (aria-describedby)
const CameraHintId = 'bx-call-incoming-camera-hint';

function checkAndEncodeURI(uri)
{
	return decodeURI(uri) === uri ? encodeURI(uri) : uri;
}

export class IncomingNotificationContent extends EventEmitter
{
	constructor(config)
	{
		super();
		this.setEventNamespace('BX.Call.IncomingNotificationContent');

		this.video = Boolean(config.video);
		this.hasCamera = Boolean(config.hasCamera);
		this.callerAvatar = config.callerAvatar || '';
		this.callerName = config.callerName || Loc.getMessage('IM_M_CALL_VIDEO_HD');
		this.callerType = config.callerType || 'chat';
		this.callerColor = config.callerColor || '';
		this.microphoneState = config.microphoneState;
		this.cameraState = config.cameraState;
		this.isMessengerOpen = config.isMessengerOpen;

		this.elements = {
			root: null,
			avatar: null,
			buttons: {},
		};

		subscribeEvents(this, config);
		if (DesktopApi.isDesktop())
		{
			DesktopApi.emitToMainWindow(InternalEvents.contentReady, []);
		}
	}

	render()
	{
		const callerPrefix = Loc.getMessage('IM_M_VIDEO_CALL_FROM_MSGVER_1');
		const { avatarClass, avatarImageStyles, avatarImageText } = this.#getAvatarView();

		this.elements.root = Dom.create('div', {
			props: { className: `bx-messenger-call-window${DesktopApi.isDesktop() ? ' desktop' : ''}` },
			attrs: { 'data-testid': 'call-incoming-window' },
			children: [
				Dom.create('div', {
					props: { className: 'bx-messenger-call-window-body' },
					children: [
						Dom.create('div', {
							props: { className: 'bx-messenger-call-window-top' },
							children: [
								Dom.create('div', {
									props: { className: 'bx-messenger-call-window-title' },
									attrs: { id: DialogTitleId, 'data-testid': 'call-incoming-title' },
									children: [
										Dom.create('div', {
											props: { className: 'bx-messenger-call-overlay-title-caller-prefix' },
											children: [
												Dom.create('div', {
													props: { className: 'bx-messenger-call-overlay-title-caller-prefix-icon' },
												}),
												Dom.create('div', {
													props: { className: 'bx-messenger-call-overlay-title-caller-prefix-text' },
													text: callerPrefix,
												}),
											],
										}),
										Dom.create('div', {
											props: { className: 'bx-messenger-call-overlay-title-caller' },
											text: Text.decode(this.callerName),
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
												className: `bx-messenger-call-window-photo-left ${avatarClass}`,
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
						this.elements.windowBottom = Dom.create('div', {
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

		this.elements.windowBottom.prepend(this.#renderSettingsButtons());

		this.elements.buttonsBlock.append(...this.#renderActionButtons());

		return this.elements.root;
	}

	#getAvatarView()
	{
		if (this.callerAvatar)
		{
			return {
				avatarClass: '',
				avatarImageStyles: {
					backgroundImage: `url('${checkAndEncodeURI(this.callerAvatar)}')`,
					backgroundSize: 'cover',
				},
				avatarImageText: '',
			};
		}

		const callerType = this.callerType === 'private' ? 'user' : this.callerType;

		return {
			avatarClass: `bx-messenger-panel-avatar-${callerType}`,
			avatarImageStyles: {
				backgroundColor: this.callerColor || '#525252',
				backgroundSize: '40px',
				backgroundPosition: 'center center',
			},
			avatarImageText: Utils.text.getFirstLetters(this.callerName).toUpperCase(),
		};
	}

	#renderSettingsButtons()
	{
		this.elements.buttons.toggleMicrophoneIcon = Dom.create('div', {
			props: { className: `bx-messenger-call-window-settings-icon microphone-${this.microphoneState ? 'on' : 'off'}` },
			attrs: { 'aria-hidden': 'true' },
		});
		this.elements.buttons.toggleCameraIcon = Dom.create('div', {
			props: {
				className: `bx-messenger-call-window-settings-icon camera-${this.cameraState && this.hasCamera ? 'on' : 'off'}`,
			},
			attrs: { 'aria-hidden': 'true' },
		});

		this.elements.buttons.microphone = Dom.create('button', {
			props: { className: 'bx-messenger-call-window-settings-button' },
			attrs: {
				type: 'button',
				role: 'switch',
				'aria-checked': this.microphoneState ? 'true' : 'false',
				'data-testid': 'call-incoming-mic-btn',
			},
			children: [
				this.elements.buttons.toggleMicrophoneIcon,
				Dom.create('div', {
					props: { className: 'bx-messenger-call-window-settings-text microphone' },
					text: Loc.getMessage('IM_M_CALL_BTN_MIC'),
				}),
			],
			events: { click: this.#onMicrophoneSettingClick.bind(this) },
		});

		const cameraDisabledClass = this.hasCamera ? '' : ' bx-messenger-call-window-button-disabled';

		this.elements.buttons.camera = Dom.create('button', {
			props: {
				className: `bx-messenger-call-window-settings-button${cameraDisabledClass}`,
			},
			attrs: {
				type: 'button',
				role: 'switch',
				'aria-checked': this.cameraState && this.hasCamera ? 'true' : 'false',
				'data-testid': 'call-incoming-camera-btn',
				// aria-disabled instead of native disabled keeps the button reachable for screen readers
				...(this.hasCamera ? {} : { 'aria-disabled': 'true', 'aria-describedby': CameraHintId }),
			},
			children: [
				this.elements.buttons.toggleCameraIcon,
				Dom.create('div', {
					props: { className: 'bx-messenger-call-window-settings-text camera' },
					text: Loc.getMessage('IM_M_CALL_BTN_CAMERA'),
				}),
			],
			events: { click: this.#onCameraSettingClick.bind(this) },
		});

		return Dom.create('div', {
			props: { className: 'bx-messenger-call-window-settings-buttons-block' },
			children: [
				this.elements.buttons.microphone,
				this.elements.buttons.camera,
				Dom.create('visually-hidden', {
					// aria-hidden hides the always-rendered hint from the browse-mode
					// virtual cursor; aria-describedby still resolves its text
					attrs: { id: CameraHintId, 'aria-hidden': 'true' },
					text: Loc.getMessage('CALL_INCOMING_CAMERA_UNAVAILABLE_ARIA'),
				}),
			],
		});
	}

	#renderActionButtons()
	{
		const declineButton = Dom.create('button', {
			props: { className: 'bx-messenger-call-window-button-container' },
			attrs: {
				type: 'button',
				'aria-label': Loc.getMessage('CALL_INCOMING_DECLINE_ARIA'),
				'data-testid': 'call-incoming-decline-btn',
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
			events: { click: this.#onDeclineButtonClick.bind(this) },
		});

		this.elements.buttons.answer = Dom.create('button', {
			props: {
				className: 'bx-messenger-call-window-button-container',
			},
			attrs: {
				type: 'button',
				'aria-label': Loc.getMessage('CALL_INCOMING_ANSWER_ARIA'),
				'data-testid': 'call-incoming-answer-btn',
			},
			children: [
				Dom.create('div', {
					props: {
						className: 'bx-messenger-call-window-button',
					},
					children: [
						Dom.create('div', {
							props: { className: 'bx-messenger-call-window-button-icon bx-messenger-call-window-button-icon-phone-up' },
							attrs: { 'aria-hidden': 'true' },
						}),
					],
				}),
			],
			events: { click: this.#onAnswerButtonClick.bind(this) },
		});

		return [declineButton, this.elements.buttons.answer];
	}

	setHasCamera(hasCamera)
	{
		const nextHasCamera = Boolean(hasCamera);
		if (nextHasCamera === this.hasCamera)
		{
			return;
		}

		this.hasCamera = nextHasCamera;
		this.#updateCameraButtonView();
	}

	#updateCameraButtonView()
	{
		const button = this.elements.buttons.camera;
		if (!button)
		{
			return;
		}

		const cameraOn = this.cameraState && this.hasCamera;
		const icon = this.elements.buttons.toggleCameraIcon;
		Dom.addClass(icon, cameraOn ? 'camera-on' : 'camera-off');
		Dom.removeClass(icon, cameraOn ? 'camera-off' : 'camera-on');
		Dom.attr(button, 'aria-checked', cameraOn ? 'true' : 'false');

		if (this.hasCamera)
		{
			Dom.removeClass(button, 'bx-messenger-call-window-button-disabled');
			Dom.attr(button, 'aria-disabled', null);
			Dom.attr(button, 'aria-describedby', null);
		}
		else
		{
			Dom.addClass(button, 'bx-messenger-call-window-button-disabled');
			Dom.attr(button, 'aria-disabled', 'true');
			Dom.attr(button, 'aria-describedby', CameraHintId);
			// reached only on the hasCamera true -> false transition (deduped in setHasCamera),
			// so the dynamic camera loss is announced without repeating the initial render state.
			// Announce only while the dialog is on screen: a closed cacheable popup keeps its DOM
			// attached but hidden (offsetParent === null), so a late async update must stay silent.
			if (this.elements.root?.offsetParent)
			{
				// the platform default; spelled out so every announcement of the call window names its mode
				LiveAnnouncer.announce(Loc.getMessage('CALL_INCOMING_CAMERA_UNAVAILABLE_ARIA'), 'polite');
			}
		}
	}

	#onMicrophoneSettingClick()
	{
		this.microphoneState = !this.microphoneState;

		const icon = this.elements.buttons.toggleMicrophoneIcon;
		Dom.addClass(icon, this.microphoneState ? 'microphone-on' : 'microphone-off');
		Dom.removeClass(icon, this.microphoneState ? 'microphone-off' : 'microphone-on');

		Dom.attr(this.elements.buttons.microphone, 'aria-checked', this.microphoneState ? 'true' : 'false');
	}

	#onCameraSettingClick()
	{
		if (!this.hasCamera)
		{
			return;
		}

		this.cameraState = !this.cameraState;

		const icon = this.elements.buttons.toggleCameraIcon;
		Dom.addClass(icon, this.cameraState ? 'camera-on' : 'camera-off');
		Dom.removeClass(icon, this.cameraState ? 'camera-off' : 'camera-on');

		Dom.attr(this.elements.buttons.camera, 'aria-checked', this.cameraState ? 'true' : 'false');
	}

	#onAnswerButtonClick()
	{
		if (!this.hasCamera)
		{
			this.cameraState = false;
		}

		if (DesktopApi.isDesktop())
		{
			DesktopApi.closeWindow();
			DesktopApi.emitToMainWindow(InternalEvents.onButtonClick, [{
				button: 'answer',
				mediaParams: {
					audio: this.microphoneState,
					video: this.cameraState,
				},
			}]);
		}
		else
		{
			this.emit(Events.onButtonClick, {
				button: 'answer',
				mediaParams: {
					audio: this.microphoneState,
					video: this.cameraState,
				},
			});
		}
	}

	#onDeclineButtonClick()
	{
		if (DesktopApi.isDesktop())
		{
			DesktopApi.closeWindow();
			DesktopApi.emitToMainWindow(InternalEvents.onButtonClick, [{
				button: 'decline',
			}]);
		}
		else
		{
			this.emit(Events.onButtonClick, {
				button: 'decline',
			});
		}
	}

	destroy()
	{
		this.unsubscribeAll(Events.onButtonClick);
		this.unsubscribeAll(Events.onDestroy);
	}
}
