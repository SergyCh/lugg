/**
 * @module stafftrack/layout/check-in-v3/description-editor/src/editor-view
 */
jn.define('stafftrack/layout/check-in-v3/description-editor/src/editor-view', (require, exports, module) => {
	const { Area } = require('ui-system/layout/area');
	const { Box } = require('ui-system/layout/box');
	const { Button, ButtonDesign, ButtonSize } = require('ui-system/form/buttons/button');
	const { ChipButton, ChipButtonDesign, ChipButtonMode } = require('ui-system/blocks/chips/chip-button');
	const { Icon } = require('assets/icons');
	const { Component, Indent } = require('tokens');
	const { Loc } = require('loc');
	const {
		CheckInDescriptionInput,
	} = require('stafftrack/layout/check-in-v3/description-editor/src/description-input');
	const {
		CheckInDescriptionFileField,
	} = require('stafftrack/layout/check-in-v3/description-editor/src/file-field');

	const CHIP_GAP = Indent.M.toNumber();
	const SAVE_BUTTON_CORNER = Component.elementSCorner.toNumber();

	const UPLOAD_ENDPOINT = 'stafftrack.Internal.Integration.Disk.CheckInUploadController';
	const DISK_ATTACH_PATH = `/mobile/?mobile_action=disk_folder_list&type=user&path=%2F&entityId=${env.userId}`;

	/**
	 * @param {CheckInDescriptionEditorViewProps} props
	 */
	const renderFileChip = ({ testId, files, canUploadFiles, onChangeFiles, fileFieldRef, parentWidget }) => {
		if (!canUploadFiles)
		{
			return null;
		}

		return View(
			{
				style: {
					flexShrink: 0,
					marginRight: CHIP_GAP,
				},
			},
			CheckInDescriptionFileField({
				ref: fileFieldRef,
				id: 'check-in-description-files',
				testId: testId('files'),
				title: Loc.getMessage('M_STAFFTRACK_CHECK_IN_DESCRIPTION_EDITOR_FILES_BUTTON'),
				value: files,
				readOnly: false,
				required: false,
				multiple: true,
				showFilesName: true,
				showAddButton: true,
				onChange: onChangeFiles,
				config: {
					textMultiple: Loc.getMessage(
						'M_STAFFTRACK_CHECK_IN_DESCRIPTION_EDITOR_FILES_BUTTON_COUNT',
						{ '#COUNT#': files?.length },
					),
					parentWidget,
					uploadController: {
						endpoint: UPLOAD_ENDPOINT,
					},
					disk: {
						isDiskModuleInstalled: true,
						isWebDavModuleInstalled: true,
						fileAttachPath: DISK_ATTACH_PATH,
					},
				},
			}),
		);
	};

	/**
	 * @param {CheckInDescriptionEditorViewProps} props
	 */
	const renderChatChip = ({ testId, dialogName, onOpenChat, onClearChat }) => ChipButton({
		testId: testId(`chat-${dialogName ? 'selected' : 'empty'}`),
		mode: ChipButtonMode.OUTLINE,
		design: dialogName ? ChipButtonDesign.PRIMARY : ChipButtonDesign.GREY,
		text: dialogName ?? Loc.getMessage('M_STAFFTRACK_CHECK_IN_DESCRIPTION_EDITOR_CHAT_BUTTON'),
		icon: Icon.MESSAGES,
		clearable: Boolean(dialogName),
		onClear: onClearChat,
		onClick: onOpenChat,
		compact: false,
		rounded: false,
		style: {
			flexGrow: 1,
			flexShrink: 1,
		},
	});

	/**
	 * The corner of the button is the one of the design and not the `rounded` of the button: the
	 * button replaces any radius by the pill corner while that flag is on (`getBorderStyle` applies
	 * it last of all), and the design asks for a rounded square.
	 * @param {CheckInDescriptionEditorViewProps} props
	 */
	const renderSaveButton = ({ testId, isSaveDisabled, onSave }) => Button({
		testId: testId('save-button'),
		size: ButtonSize.S,
		design: ButtonDesign.FILLED,
		leftIcon: Icon.ARROW_TOP,
		borderRadius: SAVE_BUTTON_CORNER,
		disabled: isSaveDisabled,
		onClick: isSaveDisabled ? () => {} : onSave,
		style: {
			flexShrink: 0,
			marginLeft: CHIP_GAP,
		},
	});

	/**
	 * The chips and the save button stand in one row at the bottom of the sheet: the chat chip takes
	 * what the chip of the attachments leaves, and the button keeps the right end of the row. The
	 * row gets the horizontal padding of an area on its own, so it stands under the field and not
	 * beside it.
	 *
	 * The row stays in the content of the box and does not go into its footer: the footer replaces
	 * its own content by the keyboard button while the keyboard is shown, and the file field of the
	 * chip would be built anew on every such replacement - a field built anew reports no upload of
	 * the previous one, because the tasks are filtered by the uuid of the field.
	 * @param {CheckInDescriptionEditorViewProps} props
	 */
	const renderChipsPanel = (props) => View(
		{
			testId: props.testId('chips-panel'),
			style: {
				flexDirection: 'row',
				alignItems: 'center',
				paddingHorizontal: Component.areaPaddingLr.toNumber(),
				paddingBottom: Indent.XL.toNumber(),
			},
		},
		renderFileChip(props),
		renderChatChip(props),
		renderSaveButton(props),
	);

	/**
	 * The keyboard resizes the box, so the row keeps standing right above it and the save is reached
	 * without hiding the keyboard first.
	 * @param {CheckInDescriptionEditorViewProps} props
	 */
	const EditorView = (props) => Box(
		{
			testId: props.testId('box'),
			resizableByKeyboard: true,
			safeArea: {
				bottom: true,
			},
		},
		// The area grows to everything the row leaves, and the field measures itself inside it.
		// There is no scroll around the field on purpose: a field standing in a scroll would have no
		// height to measure and would grow by its content instead of taking the sheet. A text longer
		// than the field scrolls inside the field itself.
		Area(
			{
				isFirst: true,
				excludePaddingSide: {
					bottom: true,
				},
				style: {
					flexGrow: 1,
					flexShrink: 1,
				},
			},
			CheckInDescriptionInput(props),
		),
		renderChipsPanel(props),
	);

	module.exports = { EditorView };
});
