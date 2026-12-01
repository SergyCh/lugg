import { defineComponent, markRaw, type PropType } from 'ui.vue3';
import { mapActions, mapState } from 'ui.vue3.pinia';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';
import { type Slider } from 'main.sidepanel';

import { OSM } from 'location.osm';
import { Factory } from 'location.source';

import { AddressField, type AddressValue } from '../component/address-field/address-field';
import { CommonErrorAlert } from '../component/common-error-alert/common-error-alert';
import { ConflictAlert } from '../component/conflict-alert/conflict-alert';
import { OverlapAlert } from '../component/overlap-alert/overlap-alert';
import { PhotoField } from '../component/photo-field/photo-field';
import { RadiusField } from '../component/radius-field/radius-field';
import { StaffEditField } from '../component/staff-edit-field/staff-edit-field';
import { StaffField } from '../component/staff-field/staff-field';
import { TitleField } from '../component/title-field/title-field';
import { WorkTimeField } from '../component/work-time-field/work-time-field';
import { FormMode, FormModes, type FormModeSettings } from '../const/form-mode';
import { createOsmAddressSource, type AddressSource } from '../feature/address-lookup/address-lookup';
import { describeStaffFailure } from '../feature/preview-staff/preview-staff';
import { saveOffice } from '../feature/save-office/save-office';
import { OFFICE_FORM_MAP_ENGINE_CODE } from '../lib/map-engine/map-engine';
import { useOfficeFormStore } from '../model/office-form/office-form';
import { type OfficeFormField, type OfficeFormFieldErrors } from '../model/office-form/types';
import { useOfficeStaffStore, type OfficeStaffStore } from '../model/office-staff/office-staff';

import { openMoversDialog } from './movers-dialog';
import { openStaffDialog } from './staff-dialog';
import { type OfficeFormOptions, type OfficeFormSource } from './types';

import './app.css';

// The order of the fields on the form: a failed save moves the focus to the first one with an error
const FIELD_ORDER: ReadonlyArray<OfficeFormField> = ['title', 'address', 'geoRadius', 'workTime', 'staff'];

// One source serves both the map and the address lookup; Vue proxies would break its private fields
function createMapSource({ sourceCode, sourceParams, languageId, sourceLanguageId }: OfficeFormSource): OSM | null
{
	const source = Factory.create(
		sourceCode,
		languageId,
		sourceLanguageId,
		{ ...sourceParams, mapEngine: OFFICE_FORM_MAP_ENGINE_CODE },
	);

	return source instanceof OSM ? markRaw(source) : null;
}

export const App = defineComponent({
	name: 'StafftrackOfficeFormApp',
	components: {
		UiButton,
		AddressField,
		CommonErrorAlert,
		ConflictAlert,
		OverlapAlert,
		PhotoField,
		RadiusField,
		StaffEditField,
		StaffField,
		TitleField,
		WorkTimeField,
	},
	props: {
		options: {
			type: Object as PropType<OfficeFormOptions>,
			required: true,
		},
		slider: {
			type: Object as PropType<Slider>,
			required: true,
		},
		footerContainer: {
			type: HTMLElement,
			required: true,
		},
	},
	setup(props): Object
	{
		const mapSource = createMapSource(props.options.source);
		const addressSource: AddressSource | null = mapSource ? markRaw(createOsmAddressSource(mapSource)) : null;

		return { AirButtonStyle, ButtonSize, mapSource, addressSource };
	},
	data(): { isStaffWindowOpen: boolean }
	{
		return {
			isStaffWindowOpen: false,
		};
	},
	computed: {
		...mapState(useOfficeFormStore, [
			'current',
			'fieldErrors',
			'commonError',
			'conflict',
			'overlap',
			'isSaving',
			'arePhotosReady',
		]),
		...mapState(useOfficeStaffStore, { staffFailure: 'failure', staffSelectionKey: 'selectionKey' }),
		modeSettings(): FormModeSettings
		{
			return FormModes[this.options.mode];
		},
		isCreateMode(): boolean
		{
			return this.options.mode === FormMode.Create;
		},
		// The staff store is the only source of the text: the form store keeps just a mark to take the focus
		staffError(): string
		{
			return this.staffFailure === null ? '' : describeStaffFailure(this.staffFailure);
		},
		address(): AddressValue
		{
			return { text: this.current.addressText, point: this.current.point };
		},
	},
	watch: {
		fieldErrors: {
			handler(errors: OfficeFormFieldErrors): void
			{
				const field = FIELD_ORDER.find((name: OfficeFormField) => Boolean(errors[name]));
				if (field)
				{
					(this.$refs[field] as { focus(): void }).focus();
				}
			},
			// The fields describe their errors on render, so the focus comes to them afterwards
			flush: 'post',
		},
		staffSelectionKey(): void
		{
			this.clearFieldError('staff');
		},
	},
	methods: {
		...mapActions(useOfficeFormStore, ['setValues', 'clearFieldError', 'setAddressEdited']),
		handleAddressUpdate({ text, point }: AddressValue): void
		{
			this.setValues({ addressText: text, point });
		},
		save(confirmGeoOverlap: boolean): void
		{
			// The keyboard reaches the form behind the overlay of the staff window, which still changes the staff
			if (this.isStaffWindowOpen)
			{
				return;
			}

			const staffStore = this.isCreateMode ? this.takeStaffChoice() : useOfficeStaffStore(this.$pinia);
			const hasStaffChange = this.isCreateMode ? staffStore.hasSelection : staffStore.hasStaffChange;

			void saveOffice({
				store: useOfficeFormStore(this.$pinia),
				slider: this.slider,
				mode: this.options.mode,
				confirmGeoOverlap,
				// Without a staff change the office goes to the server in the same click, as it did before the field
				...(hasStaffChange ? { staffStore, confirmMoves: this.askToConfirmMoves } : {}),
			});
		},
		// The changes of the staff stay in the form whichever way the window closes.
		// The difference being sent stays as it is: a repeat after a network error goes with the same one
		async openStaffWindow(): Promise<void>
		{
			if (this.isStaffWindowOpen || this.isSaving)
			{
				return;
			}

			this.isStaffWindowOpen = true;
			await openStaffDialog({ pinia: this.$pinia, slider: this.slider });
			this.isStaffWindowOpen = false;

			// A slider closed at once unmounts the form before the window reports its hiding
			(this.$refs.staff as InstanceType<typeof StaffEditField> | null)?.focus();
		},
		// A click on the save button closes an open selector, yet the selector reports its choice after the animation
		takeStaffChoice(): OfficeStaffStore
		{
			(this.$refs.staff as InstanceType<typeof StaffField>).flushSelection();

			return useOfficeStaffStore(this.$pinia);
		},
		// The open selector gives the focus back to its button on hide, so the window waits to keep the focus
		async askToConfirmMoves(options: { isRefreshed: boolean }): Promise<string | null>
		{
			// The selector of an edit lives in the staff window, which is closed by the time the form is saved
			if (this.isCreateMode)
			{
				await (this.$refs.staff as InstanceType<typeof StaffField>).whenSelectorClosed();
			}

			return openMoversDialog({ pinia: this.$pinia, ...options });
		},
		handleCancel(): void
		{
			this.slider.close();
		},
	},
	template: `
		<div class="stafftrack-office-form" data-testid="stafftrack-office-form">
			<CommonErrorAlert v-if="commonError" :message="commonError"/>
			<ConflictAlert v-if="conflict" :conflict="conflict"/>
			<OverlapAlert
				v-if="overlap"
				:overlap="overlap"
				:messageKey="modeSettings.overlapKey"
				:confirmKey="modeSettings.overlapConfirmKey"
				:isSaving="isSaving"
				:isDisabled="!arePhotosReady"
				@confirm="save(true)"
			/>
			<TitleField
				ref="title"
				:modelValue="current.title"
				:error="fieldErrors.title ?? ''"
				@update:modelValue="setValues({ title: $event })"
			/>
			<AddressField
				ref="address"
				:modelValue="address"
				:addressSource="addressSource"
				:mapSource="mapSource"
				:mapView="options.mapView"
				:error="fieldErrors.address ?? ''"
				@update:modelValue="handleAddressUpdate"
				@update:addressEdited="setAddressEdited"
			/>
			<RadiusField
				ref="geoRadius"
				:modelValue="current.geoRadius"
				:error="fieldErrors.geoRadius ?? ''"
				@update:modelValue="setValues({ geoRadius: $event })"
			/>
			<WorkTimeField
				ref="workTime"
				:from="current.workTimeFrom"
				:to="current.workTimeTo"
				:error="fieldErrors.workTime ?? ''"
				@update:from="setValues({ workTimeFrom: $event })"
				@update:to="setValues({ workTimeTo: $event })"
			/>
			<StaffField v-if="isCreateMode" ref="staff" :error="staffError"/>
			<StaffEditField
				v-else
				ref="staff"
				:error="staffError"
				:isWindowOpen="isStaffWindowOpen"
				:disabled="isSaving"
				@open="openStaffWindow"
			/>
			<PhotoField v-if="options.isPhotoUploadAvailable"/>
		</div>
		<Teleport :to="footerContainer">
			<UiButton
				:size="ButtonSize.MEDIUM"
				:style="AirButtonStyle.FILLED"
				:text="loc(modeSettings.saveButtonKey)"
				:loading="isSaving"
				:disabled="!arePhotosReady"
				:dataset="{ testid: 'stafftrack-office-form-save' }"
				@click="save(false)"
			/>
			<UiButton
				:size="ButtonSize.MEDIUM"
				:style="AirButtonStyle.PLAIN"
				:text="loc('STAFFTRACK_OFFICE_FORM_CANCEL_BUTTON')"
				:disabled="isSaving"
				:dataset="{ testid: 'stafftrack-office-form-cancel' }"
				@click="handleCancel"
			/>
		</Teleport>
	`,
});
