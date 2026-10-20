import { type UploaderFile } from 'ui.uploader.core';
import { mapState } from 'ui.vue3.vuex';

import { Spinner } from 'im.v2.component.elements.loader';
import { MessengerAirPopup } from 'im.v2.component.elements.air-popup';
import { Utils } from 'im.v2.lib.utils';
import { type ImModelFile } from 'im.v2.model';
import { UploadingService } from 'im.v2.provider.service.uploading';

import { UploadPreviewContent } from './upload-preview-content';

import '../../css/upload-preview/upload-preview-popup.css';

const POPUP_ID = 'im-chat-upload-preview-popup';
const POPUP_WIDTH = 400;

// @vue/component
export const UploadPreviewPopup = {
	name: 'UploadPreviewPopup',
	components: { MessengerAirPopup, UploadPreviewContent, Spinner },
	props:
	{
		dialogId: {
			type: String,
			required: true,
		},
		sessionId: {
			type: String,
			required: true,
		},
		textareaValue: {
			type: String,
			required: false,
			default: '',
		},
		draftKey: {
			type: String,
			required: true,
		},
		mentionReplacementMap: {
			/** @type MentionReplacementMap | null */
			type: Object,
			default: null,
		},
		withCopilot: {
			type: Boolean,
			default: true,
		},
	},
	emits: ['close', 'sendFiles'],
	data()
	{
		return {
			isContentReady: false,
			// a shared DOM id would collide the teleport targets of two mounted textareas
			popupId: `${POPUP_ID}-${Utils.text.getUuidV4()}`,
		};
	},
	computed:
	{
		POPUP_ID: () => POPUP_ID,
		POPUP_WIDTH: () => POPUP_WIDTH,
		// the session keeps its files outside Vue reactivity, so the store keys are what
		// makes the batch composition reactive: a file joining it adds a key here
		...mapState({
			storeFileIds: (state) => Object.keys(state.files.collection),
		}),
		files(): Array<ImModelFile>
		{
			const knownFileIds: Set<string> = new Set(this.storeFileIds);

			return this.getUploadingService().getPreviewSessionFiles(this.sessionId)
				.filter((file: UploaderFile) => knownFileIds.has(file.getId()))
				.map((file: UploaderFile) => this.$store.getters['files/get'](file.getId()));
		},
		title(): string
		{
			return this.$Bitrix.Loc.getMessage(
				'IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_COMPUTED_TITLE',
				{ '#COUNT#': this.files.length },
			);
		},
		isReady(): boolean
		{
			return this.files.every((file: ImModelFile) => {
				return file.image !== null;
			});
		},
	},
	watch:
	{
		isReady(isReady: boolean)
		{
			if (isReady)
			{
				this.isContentReady = true;
			}
		},
	},
	created()
	{
		// once shown, the content stays: a file joining the batch later must not swap it
		// back to the spinner and reset the composition being edited
		this.isContentReady = this.isReady;
	},
	methods:
	{
		onSendFiles(event)
		{
			this.$emit('sendFiles', event);
			this.$emit('close');
		},
		getUploadingService(): UploadingService
		{
			return UploadingService.getInstance();
		},
	},
	template: `
		<MessengerAirPopup
			:id="popupId"
			:testId="POPUP_ID"
			:title="title"
			:width="POPUP_WIDTH"
			className="bx-im-upload-preview__scope"
			hasOverlay
			:hasHorizontalPadding="false"
			:hasVerticalPadding="false"
			:closeByEsc="false"
			@close="$emit('close')"
		>
			<UploadPreviewContent
				v-if="isContentReady"
				:dialogId="dialogId"
				:sessionId="sessionId"
				:textareaValue="textareaValue"
				:draftKey="draftKey"
				:mentionReplacementMap="mentionReplacementMap"
				:withCopilot="withCopilot"
				@close="$emit('close')"
				@sendFiles="onSendFiles"
			/>
			<div v-else class="bx-im-upload-preview-popup-preparing" data-testid="im-upload-preview-preparing">
				<Spinner></Spinner>
			</div>
		</MessengerAirPopup>
	`,
};
