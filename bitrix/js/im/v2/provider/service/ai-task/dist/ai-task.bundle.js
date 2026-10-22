/* eslint-disable */
this.BX = this.BX || {};
this.BX.Messenger = this.BX.Messenger || {};
this.BX.Messenger.v2 = this.BX.Messenger.v2 || {};
(function (exports, im_v2_application_core, im_v2_const, im_v2_lib_logger, im_v2_lib_notifier, im_v2_lib_rest) {
	'use strict';

	class AiTaskService {
		createForMessage(messageId, context) {
			return this.createForMessages([messageId], {
				chatId: context.chatId,
				anchorMessageId: messageId,
				messageCount: 1
			});
		}
		createForMessages(messageIds, context) {
			const {
				chatId,
				anchorMessageId
			} = context;
			const messageCount = context.messageCount ?? messageIds.length;
			return im_v2_lib_rest.runAction(im_v2_const.RestMethod.imV2ChatTaskCreateByAi, {
				data: {
					ids: messageIds
				}
			}).then(() => {
				void im_v2_application_core.Core.getStore().dispatch('aiTask/start', {
					chatId,
					anchorMessageId,
					messageCount
				});
			}).catch(([error]) => {
				im_v2_lib_logger.Logger.error('AiTaskService: create task error', error);
				im_v2_lib_notifier.Notifier.message.onAiTaskCreateError();
			});
		}
	}

	exports.AiTaskService = AiTaskService;

})(this.BX.Messenger.v2.Service = this.BX.Messenger.v2.Service || {}, BX.Messenger.v2.Application, BX.Messenger.v2.Const, BX.Messenger.v2.Lib, BX.Messenger.v2.Lib, BX.Messenger.v2.Lib);
//# sourceMappingURL=ai-task.bundle.js.map
