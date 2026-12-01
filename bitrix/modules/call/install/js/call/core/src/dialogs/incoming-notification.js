import { Dom, Type, Event } from 'main.core';
import { EventEmitter } from 'main.core.events';
import { Popup } from 'main.popup';

import { DesktopApi } from 'im.v2.lib.desktop-api';

import Util from '../util';

import { DialogTitleId, IncomingNotificationContent } from './incoming-notification-content';
import { Events, InternalEvents, subscribeEvents } from './incoming-notification-events';

const FirstDesktopVersionWithChrome = 76;

const BroadcastChannelName = 'IncomingNotification';

export class IncomingNotification extends EventEmitter
{
	static Events = Events;

	constructor(config)
	{
		super();
		this.setEventNamespace('BX.Call.IncomingNotification');

		this.popup = null;
		this.window = null;

		this.callerAvatar = Type.isStringFilled(config.callerAvatar) ? config.callerAvatar : '';
		if (Util.isAvatarBlank(this.callerAvatar))
		{
			this.callerAvatar = '';
		}

		this.callerName = config.callerName;
		this.callerType = config.callerType;
		this.callerColor = config.callerColor;
		this.video = config.video;
		this.hasCamera = config.hasCamera === true;
		this.zIndex = config.zIndex;
		this.isMessengerOpen = config.isMessengerOpen;
		this.contentReady = false;
		this.postponedEvents = [];
		this.microphoneState = config.microphoneState;
		this.cameraState = config.cameraState;
		// stable reference so Event.unbind detaches the same resize handler
		this.resizeHandler = this.onResize.bind(this);

		subscribeEvents(this, config);
		if (DesktopApi.isDesktop())
		{
			this.onButtonClickHandler = this.#onButtonClick.bind(this);
			this.onContentReadyHandler = this.#onContentReady.bind(this);
			DesktopApi.subscribe(InternalEvents.onButtonClick, this.onButtonClickHandler);
			DesktopApi.subscribe(InternalEvents.contentReady, this.onContentReadyHandler);
		}

		const broadcastChannel = new BroadcastChannel(BroadcastChannelName);
		broadcastChannel.onmessage = (event) => {
			if (event.data.desktopWindowIsReady)
			{
				this.#showInDesktop();
			}
		};
	}

	#showInDesktop()
	{
		if (!this.window)
		{
			return;
		}

		// Workaround to prevent incoming call window from hanging.
		// Without it, there is a possible scenario, when BXDesktopWindow.ExecuteCommand("close") is executed too early
		// (if invite window is closed before appearing), which leads to hanging of the window
		if (this.window.opener.BXIM?.callController && !this.window.opener.BXIM.callController.callNotification)
		{
			console.log('Workaround to prevent incoming call window from hanging');
			this.window.BXDesktopWindow.ExecuteCommand('close');

			return;
		}

		const width = 352;
		const height = 495;

		Dom.append(this.content.render(), this.window.document.body);
		this.window.BXDesktopWindow?.SetProperty(
			'position',
			{ X: 'STP_CENTER', Y: 'STP_VCENTER', Width: width, Height: height },
		);
	}

	show()
	{
		console.log('incoming notification : SHOW');

		const params = {
			video: this.video,
			hasCamera: this.hasCamera,
			callerAvatar: this.callerAvatar,
			callerName: this.callerName,
			callerType: this.callerType,
			callerColor: this.callerColor,
			microphoneState: this.microphoneState,
			cameraState: this.cameraState,
			isMessengerOpen: this.isMessengerOpen,
		};

		if (DesktopApi.isChatWindow())
		{
			console.log('incoming notification : ISDESKTOP');
			if (this.window)
			{
				this.window.BXDesktopWindow.ExecuteCommand('show');
			}
			else
			{
				this.content = new IncomingNotificationContent({
					...params,
				});

				const js = `
					const broadcastChannel = new BroadcastChannel('${BroadcastChannelName}');
					broadcastChannel.postMessage({ desktopWindowIsReady: true });
				`;
				const htmlContent = DesktopApi.prepareHtml('', js);
				this.window = DesktopApi.createTopmostWindow(htmlContent);
			}
		}
		else
		{
			console.log('incoming notification : ISNOTDESKTOP');
			this.content = new IncomingNotificationContent({
				...params,
				onClose: () => this.emit(Events.onClose),
				onDestroy: () => this.emit(Events.onDestroy),
				onButtonClick: (e) => this.emit(Events.onButtonClick, { ...e.data }),
			});
			this.createPopup(this.content.render());
			this.popup.show();

			Event.bind(window, 'resize', this.resizeHandler);
		}
	}

	onResize()
	{
		if (this.popup)
		{
			this.popup.setMaxHeight(document.body.clientHeight);
		}
	}

	createPopup(content)
	{
		this.popup = new Popup({
			id: 'bx-messenger-call-notify',
			bindElement: null,
			targetContainer: document.body,
			content,
			closeIcon: false,
			noAllPaddings: true,
			zIndex: this.zIndex,
			disableScroll: true,
			maxHeight: document.body.clientHeight,
			offsetLeft: 0,
			offsetTop: 0,
			closeByEsc: false,
			draggable: { restrict: false },
			borderRadius: '25px',
			overlay: { backgroundColor: 'black', opacity: 30 },
			focusTrap: true,
			ariaLabelledBy: DialogTitleId,
			events: {
				onPopupClose: () => {
					Event.unbind(window, 'resize', this.resizeHandler);
					this.emit(Events.onClose);
				},
				onPopupDestroy: () => {
					this.popup = null;
				},
			},
		});
	}

	setHasCamera(hasCamera)
	{
		if (this.window)
		{
			// desktop; send event to the window
			if (this.contentReady)
			{
				DesktopApi.emit(InternalEvents.setHasCamera, [hasCamera]);
			}
			else
			{
				this.postponedEvents.push({
					name: InternalEvents.setHasCamera,
					params: [hasCamera],
				});
			}
		}
		else if (this.content)
		{
			this.content.setHasCamera(hasCamera);
		}
	}

	sendPostponedEvents()
	{
		this.postponedEvents.forEach((event) => {
			DesktopApi.emit(event.name, event.params);
		});
		this.postponedEvents = [];
	}

	close()
	{
		if (this.popup)
		{
			this.popup.close();
		}

		if (this.window)
		{
			const desktopVersion = window.BXDesktopSystem?.ApiVersion?.();
			this.window.BXDesktopWindow.ExecuteCommand('hide');

			if (desktopVersion >= FirstDesktopVersionWithChrome)
			{
				this.window.BXDesktopWindow.ExecuteCommand('close');
				this.window = null;
			}
		}
		this.emit(Events.onClose);
	}

	destroy()
	{
		if (this.popup)
		{
			this.popup.destroy();
			this.popup = null;
		}

		if (this.window)
		{
			this.window.BXDesktopWindow.ExecuteCommand('close');
			this.window = null;
		}

		if (this.content)
		{
			this.content.destroy();
			this.content = null;
		}

		if (DesktopApi.isDesktop())
		{
			DesktopApi.unsubscribe(InternalEvents.onButtonClick, this.onButtonClickHandler);
			DesktopApi.unsubscribe(InternalEvents.contentReady, this.onContentReadyHandler);
		}
		this.emit(Events.onDestroy);

		this.unsubscribeAll(Events.onButtonClick);
		this.unsubscribeAll(Events.onDestroy);
	}

	#onButtonClick(event)
	{
		this.emit(Events.onButtonClick, event);
	}

	#onContentReady()
	{
		this.contentReady = true;
		this.sendPostponedEvents();
	}
}
