import { Type } from 'main.core';

export const Events = {
	onClose: 'onClose',
	onDestroy: 'onDestroy',
	onButtonClick: 'onButtonClick',
};

export const InternalEvents = {
	setHasCamera: 'CallNotification::setHasCamera',
	contentReady: 'CallNotification::contentReady',
	onButtonClick: 'CallNotification::onButtonClick',
};

export function subscribeEvents(emitter, config)
{
	for (const eventName of Object.keys(Events))
	{
		if (Type.isFunction(config[eventName]))
		{
			emitter.subscribe(Events[eventName], config[eventName]);
		}
	}
}
