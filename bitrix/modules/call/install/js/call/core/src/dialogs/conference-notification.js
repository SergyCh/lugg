import { Type, Event } from 'main.core';
import { Popup } from 'main.popup';

import { DesktopApi } from 'im.v2.lib.desktop-api';

import Util from '../util';

import { DialogTitleId, NotificationConferenceContent } from './conference-notification-content';
import { Events } from './conference-notification-events';

/**
 *
 * @param {Object} config
 * @param {string} config.callerName
 * @param {string} config.callerAvatar
 * @param {number} config.zIndex
 * @param {function} config.onClose
 * @param {function} config.onDestroy
 * @param {function} config.onButtonClick
 * @constructor
 */
export class ConferenceNotifications
{
	#onContentButtonClickHandler;

	constructor(config)
	{
		this.popup = null;
		this.window = null;

		this.callerAvatar = Type.isStringFilled(config.callerAvatar) ? config.callerAvatar : '';
		this.zIndex = config.zIndex;
		if (Util.isAvatarBlank(this.callerAvatar))
		{
			this.callerAvatar = '';
		}

		this.callerName = config.callerName;
		this.callerColor = config.callerColor;

		this.callbacks = {
			onClose: Type.isFunction(config.onClose) ? config.onClose : BX.DoNothing,
			onDestroy: Type.isFunction(config.onDestroy) ? config.onDestroy : BX.DoNothing,
			onButtonClick: Type.isFunction(config.onButtonClick) ? config.onButtonClick : BX.DoNothing,
		};

		// stable reference so Event.unbind detaches the same resize handler
		this.resizeHandler = this.onResize.bind(this);
		this.#onContentButtonClickHandler = this.#onContentButtonClick.bind(this);
		if (DesktopApi.isDesktop())
		{
			DesktopApi.subscribe(Events.onButtonClick, this.#onContentButtonClickHandler);
		}
	}

	show()
	{
		if (DesktopApi.isChatWindow())
		{
			const params = {
				callerAvatar: this.callerAvatar,
				callerName: this.callerName,
				callerColor: this.callerColor,
			};

			if (this.window)
			{
				this.window.BXDesktopWindow.ExecuteCommand('show');
			}
			else
			{
				const js = `
					window.conferenceNotification = new BX.Call.NotificationConferenceContent(${JSON.stringify(params)});
					window.conferenceNotification.showInDesktop();
				`;
				const html = DesktopApi.prepareHtml('', js);
				this.window = DesktopApi.createTopmostWindow(html);
			}
		}
		else
		{
			this.content = new NotificationConferenceContent({
				callerAvatar: this.callerAvatar,
				callerName: this.callerName,
				callerColor: this.callerColor,
				onClose: this.callbacks.onClose,
				onDestroy: this.callbacks.onDestroy,
				onButtonClick: this.callbacks.onButtonClick,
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
			targetContainer: document.body,
			content,
			closeIcon: false,
			noAllPaddings: true,
			zIndex: this.zIndex,
			offsetLeft: 0,
			offsetTop: 0,
			closeByEsc: false,
			draggable: { restrict: false },
			borderRadius: '25px',
			disableScroll: true,
			maxHeight: document.body.clientHeight,
			overlay: { backgroundColor: 'black', opacity: 30 },
			focusTrap: true,
			ariaLabelledBy: DialogTitleId,
			events: {
				onPopupClose: () => {
					Event.unbind(window, 'resize', this.resizeHandler);
					this.callbacks.onClose();
				},
				onPopupDestroy: () => {
					this.popup = null;
				},
			},
		});
	}

	close()
	{
		if (this.popup)
		{
			this.popup.close();
		}

		if (this.window)
		{
			this.window.BXDesktopWindow.ExecuteCommand('hide');
		}
		this.callbacks.onClose();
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

		if (DesktopApi.isDesktop())
		{
			DesktopApi.unsubscribe(Events.onButtonClick, this.#onContentButtonClickHandler);
		}
		this.callbacks.onDestroy();
	}

	#onContentButtonClick(e)
	{
		this.callbacks.onButtonClick(e);
	}
}
