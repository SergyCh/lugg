import { Outline as OutlineIcons } from 'ui.icon-set.api.core';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';

import { UploadManager } from 'im.v2.lib.uploading';

// @vue/component
export const AddMoreButton = {
	name: 'AddMoreButton',
	components: { UiButton },
	props: {
		dialogId: {
			type: String,
			required: true,
		},
	},
	emits: ['filesSelected'],
	computed:
	{
		OutlineIcons: () => OutlineIcons,
		ButtonSize: () => ButtonSize,
		AirButtonStyle: () => AirButtonStyle,
		acceptAttribute(): string | null
		{
			return this.uploadManager.getAcceptAttribute(this.dialogId);
		},
	},
	created()
	{
		this.uploadManager = new UploadManager();
	},
	methods:
	{
		selectFiles()
		{
			this.$refs.fileInput.click();
		},
		// the popup owns the add path of the batch, the button only hands the selection over
		onFileSelect(event: Event)
		{
			const input = event.target;
			const files: File[] = Object.values(input.files);
			// without the reset picking the same file again fires no change event
			input.value = '';

			this.$emit('filesSelected', files);
		},
		loc(phraseCode: string): string
		{
			return this.$Bitrix.Loc.getMessage(phraseCode);
		},
	},
	template: `
		<div class="bx-im-upload-preview__add-more">
			<UiButton
				:text="loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_ADD_MORE')"
				:leftIcon="OutlineIcons.ATTACH"
				:size="ButtonSize.SMALL"
				:style="AirButtonStyle.OUTLINE_NO_ACCENT"
				:dataset="{ testid: 'im-upload-preview-add-more-btn' }"
				@click="selectFiles"
			/>
			<input
				ref="fileInput"
				type="file"
				multiple
				class="bx-im-upload-preview__add-more-input"
				data-testid="im-upload-preview-add-more-input"
				:accept="acceptAttribute || undefined"
				@change="onFileSelect"
			>
		</div>
	`,
};
