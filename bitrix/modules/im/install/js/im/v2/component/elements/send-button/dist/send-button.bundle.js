/* eslint-disable */
this.BX = this.BX || {};
this.BX.Messenger = this.BX.Messenger || {};
this.BX.Messenger.v2 = this.BX.Messenger.v2 || {};
this.BX.Messenger.v2.Component = this.BX.Messenger.v2.Component || {};
(function (exports, im_v2_const, im_v2_lib_feature, im_v2_lib_utils) {
	'use strict';

	// @vue/component
	const SendButton = {
		props: {
			dialogId: {
				type: String,
				default: ''
			},
			editMode: {
				type: Boolean,
				default: false
			},
			isDisabled: {
				type: Boolean,
				default: false
			},
			isStopGenerationState: {
				type: Boolean,
				default: false
			}
		},
		// `click` is a semantic "send" emit (not the native DOM click event):
		// handleClick routes to `stop` while generating, otherwise emits `click`
		emits: ['click', 'stop'],
		computed: {
			dialog() {
				return this.$store.getters['chats/get'](this.dialogId, true);
			},
			dialogTypeClass() {
				return `--${this.dialog.type}`;
			},
			hasCopilot2026Styles() {
				return this.dialog.type === im_v2_const.ChatType.copilot && im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isBitrixGptV2Available);
			},
			buttonHint() {
				if (this.isStopGenerationState) {
					return this.loc('IM_ELEMENTS_SEND_BUTTON_STOP_GENERATION');
				}
				const sendByEnter = this.$store.getters['application/settings/get'](im_v2_const.Settings.hotkey.sendByEnter);
				const ctrlKey = im_v2_lib_utils.Utils.platform.isMac() ? 'Cmd' : 'Ctrl';
				const sendCombination = sendByEnter ? 'Enter' : `${ctrlKey} + Enter`;
				return this.loc('IM_TEXTAREA_ICON_SEND_TEXT', {
					'#SEND_MESSAGE_COMBINATION#': sendCombination
				});
			}
		},
		methods: {
			handleClick(event) {
				if (this.isStopGenerationState) {
					this.$emit('stop');
					return;
				}
				if (this.isDisabled) {
					return;
				}
				this.$emit('click', event);
			},
			loc(phraseCode, replacements = {}) {
				return this.$Bitrix.Loc.getMessage(phraseCode, replacements);
			}
		},
		template: `
		<div
			:title="buttonHint"
			:aria-label="buttonHint"
			:data-testid="isStopGenerationState ? 'copilot-generation-stop-btn' : 'im-elements-send-btn'"
			class="bx-im-elements-send-button"
			:class="[{
				'--edit': editMode,
				'--disabled': isDisabled && !isStopGenerationState,
				'--copilot-2026': hasCopilot2026Styles,
				'--stop': isStopGenerationState,
			}, dialogTypeClass]"
			@click="handleClick"
		></div>
	`
	};

	exports.SendButton = SendButton;

})(this.BX.Messenger.v2.Component.Elements = this.BX.Messenger.v2.Component.Elements || {}, BX.Messenger.v2.Const, BX.Messenger.v2.Lib, BX.Messenger.v2.Lib);
//# sourceMappingURL=send-button.bundle.js.map
