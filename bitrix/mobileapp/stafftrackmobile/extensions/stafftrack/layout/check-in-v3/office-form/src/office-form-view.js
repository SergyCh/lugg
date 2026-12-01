/**
 * @module stafftrack/layout/check-in-v3/office-form/src/office-form-view
 */
jn.define('stafftrack/layout/check-in-v3/office-form/src/office-form-view', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Color, Component, Indent } = require('tokens');
	const { AddressField, AddressValueConverter } = require('layout/ui/fields/address');
	const { MediaType } = require('layout/ui/fields/file');
	const { StringField } = require('layout/ui/fields/string');
	const { Box, BoxFooter } = require('ui-system/layout/box');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { Text7 } = require('ui-system/typography/text');
	const { OfficeDescriptionField } = require('stafftrack/layout/check-in-v3/office-form/src/description-field');
	const { OfficeFileField } = require('stafftrack/layout/check-in-v3/office-form/src/file-field');
	const { MiniMap } = require('stafftrack/layout/check-in-v3/office-form/src/mini-map');
	const { RadiusField } = require('stafftrack/layout/check-in-v3/office-form/src/radius-field');
	const { StaffField } = require('stafftrack/layout/check-in-v3/office-form/src/staff-field');
	const { WorkHoursField } = require('stafftrack/layout/check-in-v3/office-form/src/work-hours-field');

	// The core fields hug the edges of their container, while the fields below pad themselves.
	const FIELDS_PADDING = Component.paddingLr.toNumber();

	const PHOTO_UPLOAD_ENDPOINT = 'stafftrack.Internal.Integration.Disk.Office.UploadController';

	const EDIT_MODE = 'edit';
	const CREATE_MODE = 'create';

	/**
	 * @param {OfficePhotoFile[]} files
	 * @return {string|null}
	 */
	const getUploadedPhotoUrl = (files) => {
		const uploaded = (Array.isArray(files) ? files : []).find((file) => file?.existingPhotoId);

		return uploaded?.previewUrl || null;
	};

	/**
	 * @param {OfficeFormViewProps} props
	 */
	const OfficeFormView = (props) => {
		const {
			isEditMode,
			values,
			files,
			workTimeError,
			isWorkTimeNextDay,
			description,
			descriptionError,
			staff,
			isStaffReady,
			isSubmitting,
			hasUploadingPhotos,
			testId,
			parentWidget,
			bindTitleFieldRef,
			bindAddressFieldRef,
			bindFileFieldRef,
			validateTitle,
			validateAddress,
			onChangeTitle,
			onChangeAddress,
			onChangeDescription,
			onChangeRadius,
			onOpenStaffSelector,
			onOpenMovers,
			onOpenStaff,
			onChangeWorkHours,
			onChangeFiles,
			onSubmit,
		} = props;

		const { coords } = AddressValueConverter.convertFromValue(values.address);
		const submitMessageId = isEditMode ? 'M_STAFFTRACK_OFFICE_FORM_EDIT_SUBMIT' : 'M_STAFFTRACK_OFFICE_FORM_SUBMIT';

		const submitButton = {
			testId: testId('submit'),
			text: Loc.getMessage(submitMessageId),
			design: ButtonDesign.FILLED,
			disabled: isSubmitting || hasUploadingPhotos || !isStaffReady,
			loading: isSubmitting,
			onClick: onSubmit,
		};

		// Return breaks a line in the description and keeps the keyboard up, so the footer turns into the bar over the
		// keyboard with the same save button: the bar decides the look of it, the action and the locator stay.
		const footer = BoxFooter(
			{
				testId: testId('footer'),
				keyboardButton: (params) => Button({ ...params, ...submitButton }),
			},
			Button({
				...submitButton,
				size: ButtonSize.L,
				stretched: true,
			}),
		);

		return Box(
			{
				testId: testId(),
				withScroll: true,
				resizableByKeyboard: true,
				footer,
				safeArea: {
					bottom: true,
				},
				style: {
					flexGrow: 1,
				},
			},
			View(
				{
					style: {
						paddingHorizontal: FIELDS_PADDING,
					},
				},
				StringField({
					testId: testId('name'),
					id: 'office-title',
					ref: bindTitleFieldRef,
					title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_NAME_TITLE'),
					placeholder: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_NAME_PLACEHOLDER'),
					value: values.title,
					readOnly: false,
					required: true,
					requiredErrorMessage: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_NAME_ERROR'),
					customValidation: validateTitle,
					onChange: onChangeTitle,
					config: {
						parentWidget,
					},
				}),
				AddressField({
					testId: testId('address'),
					id: 'office-address',
					ref: bindAddressFieldRef,
					title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_ADDRESS_TITLE'),
					emptyEditableValue: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_ADDRESS_PLACEHOLDER'),
					value: values.address,
					readOnly: false,
					editable: true,
					required: true,
					requiredErrorMessage: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_ADDRESS_ERROR'),
					customValidation: validateAddress,
					onChange: onChangeAddress,
					config: {
						parentWidget,
					},
				}),
			),
			new MiniMap({
				testId: testId(),
				coords,
				photoUrl: getUploadedPhotoUrl(files),
			}),
			new OfficeDescriptionField({
				testId: testId('description'),
				value: description,
				errorText: descriptionError,
				onChange: onChangeDescription,
			}),
			new RadiusField({
				testId: testId(),
				value: values.geoRadius,
				disabled: isSubmitting,
				onChange: onChangeRadius,
			}),
			new StaffField({
				...staff,
				mode: isEditMode ? EDIT_MODE : CREATE_MODE,
				testId: testId(),
				disabled: isSubmitting,
				onOpenSelector: onOpenStaffSelector,
				onOpenMovers,
				onOpen: onOpenStaff,
			}),
			new WorkHoursField({
				testId: testId(),
				from: values.workTimeFrom,
				to: values.workTimeTo,
				error: workTimeError,
				isNextDay: Boolean(isWorkTimeNextDay),
				disabled: isSubmitting,
				onChange: onChangeWorkHours,
			}),
			View(
				{
					style: {
						flexDirection: 'row',
						alignItems: 'center',
						paddingHorizontal: FIELDS_PADDING,
						paddingTop: Indent.XL.toNumber(),
						paddingBottom: Indent.XL.toNumber(),
					},
				},
				// No disk config: the office takes photos from the camera and the gallery alone.
				OfficeFileField({
					testId: testId('photos'),
					id: 'office-photos',
					ref: bindFileFieldRef,
					title: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_PHOTO_TITLE'),
					value: files,
					readOnly: isSubmitting,
					required: false,
					multiple: true,
					onChange: onChangeFiles,
					config: {
						mediaType: MediaType.IMAGE,
						parentWidget,
						uploadController: {
							endpoint: PHOTO_UPLOAD_ENDPOINT,
						},
					},
				}),
				Text7({
					testId: testId('photos-hint'),
					text: Loc.getMessage('M_STAFFTRACK_OFFICE_FORM_PHOTO_HINT'),
					color: Color.base3,
					style: {
						marginLeft: Indent.M.toNumber(),
						flexShrink: 1,
					},
				}),
			),
		);
	};

	module.exports = { OfficeFormView };
});
