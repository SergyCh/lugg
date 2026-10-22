import { Core } from 'im.v2.application.core';
import { RestMethod } from 'im.v2.const';
import { Logger } from 'im.v2.lib.logger';
import { Notifier } from 'im.v2.lib.notifier';
import { runAction } from 'im.v2.lib.rest';

type AiTaskContext = {
	chatId: number,
	anchorMessageId: number,
	messageCount?: number,
};

export class AiTaskService
{
	createForMessage(messageId: number, context: { chatId: number }): Promise
	{
		return this.createForMessages([messageId], {
			chatId: context.chatId,
			anchorMessageId: messageId,
			messageCount: 1,
		});
	}

	createForMessages(messageIds: number[], context: AiTaskContext): Promise
	{
		const { chatId, anchorMessageId } = context;
		const messageCount = context.messageCount ?? messageIds.length;

		return runAction(RestMethod.imV2ChatTaskCreateByAi, {
			data: { ids: messageIds },
		})
			.then(() => {
				void Core.getStore().dispatch('aiTask/start', { chatId, anchorMessageId, messageCount });
			})
			.catch(([error]) => {
				Logger.error('AiTaskService: create task error', error);
				Notifier.message.onAiTaskCreateError();
			});
	}
}
