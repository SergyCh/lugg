import { Loc, Text as TextUtils } from 'main.core';
import { type BaseEvent } from 'main.core.events';
import { defineComponent, markRaw } from 'ui.vue3';
import { mapActions, mapState } from 'ui.vue3.pinia';
import { TextMd } from 'ui.system.typography.vue';
import {
	FileStatus,
	UploaderEvent,
	type UploaderFile,
	type UploaderFileInfo,
	type UploaderFileOptions,
} from 'ui.uploader.core';
import { TileWidgetComponent } from 'ui.uploader.tile-widget';
import { VueUploaderAdapter } from 'ui.uploader.vue';

import { EditMessageKey } from '../../const/form-mode';
import { MAX_PHOTO_COUNT, useOfficeFormStore } from '../../model/office-form/office-form';
import { type ExistingPhoto, type OfficeFormPhoto } from '../../model/office-form/types';

import './photo-field.css';

export const PHOTO_UPLOAD_CONTROLLER = 'stafftrack.Internal.Integration.Disk.Office.UploadController';

const EXISTING_PHOTO_SIZE = 640;

type TileCustomData = { existingPhotoId?: number };

// Existing photos are always shown, even above the limit; only new ones are refused then
function getPhotoLimit(shownPhotoCount: number): number
{
	return Math.max(MAX_PHOTO_COUNT, shownPhotoCount);
}

// A filled name makes the uploader take the file as already loaded, with no request to the upload controller
function toExistingFiles(shownPhotos: ExistingPhoto[], tiledPhotoIds: number[]): UploaderFileOptions[]
{
	return shownPhotos.flatMap((photo: ExistingPhoto, index: number) => {
		if (tiledPhotoIds.includes(photo.id))
		{
			return [];
		}

		const name = Loc.getMessage(EditMessageKey.ExistingPhotoName, { '#NUMBER#': String(index + 1) });

		return [{
			serverFileId: `office-photo-${photo.id}`,
			name: `${name}.jpg`,
			type: 'image/jpeg',
			width: EXISTING_PHOTO_SIZE,
			height: EXISTING_PHOTO_SIZE,
			serverPreviewUrl: photo.previewUrl,
			serverPreviewWidth: EXISTING_PHOTO_SIZE,
			serverPreviewHeight: EXISTING_PHOTO_SIZE,
			downloadUrl: photo.url,
			customData: { existingPhotoId: photo.id },
		}];
	});
}

function getExistingPhotoId(customData: TileCustomData): number | undefined
{
	return customData.existingPhotoId;
}

function toPhoto(item: UploaderFileInfo): OfficeFormPhoto
{
	if (item.status === FileStatus.COMPLETE)
	{
		return { id: item.id, status: 'complete', token: String(item.serverFileId) };
	}

	return item.failed ? { id: item.id, status: 'failed' } : { id: item.id, status: 'uploading' };
}

export const PhotoField = defineComponent({
	name: 'StafftrackOfficeFormPhotoField',
	components: {
		TextMd,
		TileWidgetComponent,
	},
	setup(): { adapter: VueUploaderAdapter, items: UploaderFileInfo[], labelId: string }
	{
		const { shownPhotos } = useOfficeFormStore();
		// The adapter stays out of the reactive state: Vue proxies break its private fields
		const adapter = markRaw(new VueUploaderAdapter({
			controller: PHOTO_UPLOAD_CONTROLLER,
			multiple: true,
			acceptOnlyImages: true,
			maxFileCount: getPhotoLimit(shownPhotos.length),
			files: toExistingFiles(shownPhotos, []),
		}));

		return {
			adapter,
			items: adapter.getReactiveItems(),
			labelId: `stafftrack-office-form-photos-${TextUtils.getRandom(8).toLowerCase()}`,
		};
	},
	computed: {
		...mapState(useOfficeFormStore, ['initialPhotos', 'shownPhotos', 'droppedPhotoIds']),
	},
	watch: {
		items: {
			handler(items: UploaderFileInfo[]): void
			{
				const newItems = items.filter((item) => getExistingPhotoId(item.customData) === undefined);
				this.setPhotos(newItems.map((item) => toPhoto(item)));
			},
			deep: true,
		},
		initialPhotos(): void
		{
			this.syncWithMergedPhotos();
		},
		shownPhotos(shownPhotos: ExistingPhoto[]): void
		{
			this.adapter.getUploader().setMaxFileCount(getPhotoLimit(shownPhotos.length));
		},
	},
	created(): void
	{
		this.adapter.getUploader().subscribe(UploaderEvent.FILE_REMOVE, this.handleFileRemove);
	},
	beforeUnmount(): void
	{
		// Destroying the uploader removes every tile, which is not a removal of the office photos
		this.adapter.getUploader().unsubscribe(UploaderEvent.FILE_REMOVE, this.handleFileRemove);
		// The widget does not destroy an adapter it was given
		this.adapter.destroy();
	},
	methods: {
		...mapActions(useOfficeFormStore, ['setPhotos', 'markPhotoRemoved', 'clearDroppedPhotos']),
		handleFileRemove(event: BaseEvent): void
		{
			const file: UploaderFile = event.getData().file;
			const photoId = getExistingPhotoId(file.getCustomData());
			const removedPhoto = this.initialPhotos.find((photo: ExistingPhoto) => photo.id === photoId);
			if (removedPhoto)
			{
				this.markPhotoRemoved(removedPhoto.id);
			}
		},
		// The store already holds the merged photos, so the tiles dropped here are not marked as removed
		syncWithMergedPhotos(): void
		{
			const uploader = this.adapter.getUploader();
			const shownPhotoIds = this.shownPhotos.map((photo: ExistingPhoto) => photo.id);
			uploader.getFiles().forEach((file: UploaderFile) => {
				const photoId = getExistingPhotoId(file.getCustomData());
				const isGone = photoId !== undefined && !shownPhotoIds.includes(photoId);
				if (isGone || this.droppedPhotoIds.includes(file.getId()))
				{
					uploader.removeFile(file);
				}
			});

			uploader.setMaxFileCount(getPhotoLimit(shownPhotoIds.length));
			const tiledPhotoIds = uploader.getFiles().flatMap((file: UploaderFile) => {
				return getExistingPhotoId(file.getCustomData()) ?? [];
			});
			uploader.addFiles(toExistingFiles(this.shownPhotos, tiledPhotoIds));
			this.clearDroppedPhotos();
		},
	},
	template: `
		<div
			class="stafftrack-office-form-photo-field"
			role="group"
			:aria-labelledby="labelId"
			data-testid="stafftrack-office-form-photos"
		>
			<TextMd :id="labelId" tag="div">{{ loc('STAFFTRACK_OFFICE_FORM_PHOTOS_LABEL') }}</TextMd>
			<TileWidgetComponent :uploaderAdapter="adapter"/>
		</div>
	`,
});
