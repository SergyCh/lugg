import { defineComponent, type PropType } from 'ui.vue3';
import { locMixin } from 'ui.vue3.mixins.loc-mixin';
import { Popup } from 'ui.vue3.components.popup';

import {
	type RuntimeSettingsStateContext,
	useSettingsStateContext,
} from '../../context/settings-state';
import { type SettingId, type SettingMatrix } from '../../model/types';

import './matrix-dialog.css';

export const CrmSettingsHubMatrixDialog = defineComponent({
	name: 'CrmSettingsHubMatrixDialog',
	components: { Popup },
	mixins: [locMixin],
	props: {
		settingId: {
			type: String as PropType<SettingId | null>,
			default: null,
		},
		matrix: {
			type: Object as PropType<SettingMatrix | null>,
			default: null,
		},
		open: {
			type: Boolean,
			required: true,
		},
	},
	emits: ['close'],
	setup(): { settingsStateContext: RuntimeSettingsStateContext }
	{
		return { settingsStateContext: useSettingsStateContext() };
	},
	data(): { selectedIds: string[] }
	{
		return { selectedIds: [] as string[] };
	},
	computed: {
		controlsDisabled(): boolean
		{
			return (
				this.settingId === null
				|| this.settingsStateContext.get(this.settingId).canEdit !== true
				|| this.settingsStateContext.isPending(this.settingId)
			);
		},
		popupId(): string
		{
			return 'crm-settings-hub-application-matrix-dialog';
		},
		titleId(): string
		{
			return `${this.popupId}-title`;
		},
		popupOptions(): Object
		{
			return {
				id: this.popupId,
				className: 'crm-settings-hub-application-matrix-dialog',
				ariaLabelledBy: this.titleId,
				bindElement: window,
				width: 480,
				overlay: true,
				closeByEsc: true,
				autoHide: true,
				closeIcon: true,
				cacheable: false,
				padding: 0,
				animation: 'fading-slide',
			};
		},
		title(): string
		{
			return this.loc('CRM_SETTINGS_HUB_MATRIX_TITLE');
		},
		subtitle(): string
		{
			return this.loc('CRM_SETTINGS_HUB_MATRIX_SUBTITLE');
		},
		emptyText(): string
		{
			return this.loc('CRM_SETTINGS_HUB_MATRIX_EMPTY');
		},
	},
	watch: {
		open: {
			immediate: true,
			handler(isOpen: boolean): void
			{
				if (isOpen)
				{
					this.syncSelection();
				}
			},
		},
		matrix: {
			deep: true,
			handler(): void
			{
				if (this.open)
				{
					this.syncSelection();
				}
			},
		},
	},
	mounted(): void
	{
		this.markPopupTestIds();
	},
	updated(): void
	{
		this.markPopupTestIds();
	},
	methods: {
		syncSelection(): void
		{
			this.selectedIds = this.matrix?.types
				.filter((type) => type.checked === true)
				.map((type) => type.id)
				?? []
			;
		},
		isSelected(id: string): boolean
		{
			return this.selectedIds.includes(id);
		},
		async handleSelectionChange(id: string, event: Event): Promise<void>
		{
			if (
				this.settingId === null
				|| this.settingsStateContext.get(this.settingId).canEdit !== true
				|| this.settingsStateContext.isPending(this.settingId)
			)
			{
				return;
			}
			const checked = (event.target as HTMLInputElement).checked;

			const selectedIds = checked
				? [...new Set([...this.selectedIds, id])]
				: this.selectedIds.filter((selectedId) => selectedId !== id)
			;
			this.selectedIds = selectedIds;

			await this.settingsStateContext.update(this.settingId, selectedIds);
		},
		markPopupTestIds(): void
		{
			const popup = this.$refs.popup as { container?: HTMLElement } | undefined;
			const container = popup?.container;
			if (container instanceof HTMLElement)
			{
				container.dataset.testid = this.popupId;
				const closeButton = container.querySelector<HTMLElement>('.popup-window-close-icon');
				if (closeButton !== null)
				{
					closeButton.dataset.testid = `${this.popupId}-close`;
				}
			}

			const overlay = document.getElementById(`popup-window-overlay-${this.popupId}`);
			if (overlay !== null)
			{
				overlay.dataset.testid = `${this.popupId}-overlay`;
			}
		},
	},
	template: `
		<Popup
			v-if="open && matrix"
			ref="popup"
			:id="popupId"
			:options="popupOptions"
			@close="$emit('close')"
		>
			<div
				class="crm-settings-hub-application__matrix"
				data-testid="crm-settings-hub-application-matrix-dialog-content"
			>
				<div class="crm-settings-hub-application__matrix-header">
					<span :id="titleId" class="crm-settings-hub-application__matrix-title">{{ title }}</span>
					<span class="crm-settings-hub-application__matrix-subtitle">{{ subtitle }}</span>
				</div>
				<div
					v-if="matrix.types.length"
					class="crm-settings-hub-application__matrix-list"
					data-testid="crm-settings-hub-application-matrix-list"
				>
					<label
						v-for="type in matrix.types"
						:key="type.id"
						class="crm-settings-hub-application__matrix-row"
						:data-testid="'crm-settings-hub-application-matrix-row-' + type.id"
					>
						<input
							type="checkbox"
							class="crm-settings-hub-application__matrix-check"
							:data-testid="'crm-settings-hub-application-matrix-checkbox-' + type.id"
							:aria-label="type.name"
							:checked="isSelected(type.id)"
							:disabled="controlsDisabled"
							@change="handleSelectionChange(type.id, $event)"
						>
						<span class="crm-settings-hub-application__matrix-name">{{ type.name }}</span>
					</label>
				</div>
				<div
					v-else
					class="crm-settings-hub-application__matrix-empty"
					data-testid="crm-settings-hub-application-matrix-empty"
				>
					{{ emptyText }}
				</div>
			</div>
		</Popup>
	`,
});
