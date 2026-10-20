/**
 * @module stafftrack/layout/check-in-v3/description-editor
 */
jn.define('stafftrack/layout/check-in-v3/description-editor', (require, exports, module) => {
	const { BottomSheet } = require('bottom-sheet');
	const { requireLazy } = require('require-lazy');
	const { Loc } = require('loc');
	const { isModuleInstalled } = require('module');
	const { Type } = require('type');
	const { debounce } = require('utils/function');
	const { getMediumHeight } = require('utils/page-manager');
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');
	const { EditorView } = require('stafftrack/layout/check-in-v3/description-editor/src/editor-view');

	// The limit of the full form (form/extension.js:43): both surfaces write the same field. Here it
	// also stops the input: the field of the full form only counts the characters left.
	const MAX_DESCRIPTION_LENGTH = 255;

	// Own height of the sheet. It never derives from the height of the box the editor is opened
	// over: the editor content does not depend on what the hosting box shows.
	const EDITOR_HEIGHT = 330;

	// The height of the keyboard does not come with its events, so the compensation is a constant,
	// as in the full form (form/extension.js:45).
	const IOS_KEYBOARD_OFFSET = 350;
	const SCREEN_TOP_OFFSET = 80;
	const DESCRIPTION_REFRESH_DELAY = 300;
	const IS_IOS = Application.getPlatform() === 'ios';

	const CHAT_SELECTOR_EXTENSION = 'im:messenger/api/dialog-selector';

	/**
	 * Height of the sheet with the safe area of Android added: the bottom sheet applies that
	 * correction only on demand, and without it the footer button gets cut off.
	 * @return {number}
	 */
	const getEditorHeight = () => getMediumHeight({ height: EDITOR_HEIGHT });

	/**
	 * Nested bottom sheet with the message of the check-in: a text field, chips of the attachments
	 * and of the chat, a save button in the footer. It opens over the box that hosts the compact
	 * check-in block and returns the draft to that block through `onChange` - the save button and
	 * a swipe down lead to the same call, so nothing typed is lost either way.
	 *
	 * The editor asks for no confirmation on closing and never touches the parameters of the
	 * hosting box: the confirmation and the height of that box belong to the box itself.
	 *
	 * An upload of an attachment is not bound to the life of the sheet: one that finishes after
	 * the closing reports itself through `onFilesUpdate`, so `onChange` stays the single signal
	 * of that closing.
	 * @extends {LayoutComponent<CheckInDescriptionEditorProps, CheckInDescriptionEditorState>}
	 */
	class CheckInDescriptionEditor extends LayoutComponent
	{
		/**
		 * The text lives in a field and not in the state: the state is refreshed by a debounce, and
		 * a description read from it loses the tail of a fast input followed by an immediate close.
		 * The full form came to the same field for the same reason (form/extension.js:110).
		 * @type {string}
		 */
		#latestDescription = '';

		/**
		 * Ref of the file field - the only place that knows about uploads still in flight.
		 * @type {?CheckInDescriptionFileFieldRef}
		 */
		#fileFieldRef = null;

		#isDraftReturned = false;

		/**
		 * @param {CheckInDescriptionEditorOpenOptions} options
		 * @return {Promise<void>}
		 */
		static async open(options)
		{
			await new BottomSheet({
				titleParams: {
					type: 'dialog',
					text: Loc.getMessage('M_STAFFTRACK_CHECK_IN_DESCRIPTION_EDITOR_TITLE'),
				},
				component: (layoutWidget) => new this({
					layoutWidget,
					description: options.description,
					files: options.files,
					dialogId: options.dialogId,
					dialogName: options.dialogName,
					onChange: options.onChange,
					onFilesUpdate: options.onFilesUpdate,
				}),
			})
				// The editor stands over the hosting box, so it is opened on the widget of that box
				// and never on PageManager: otherwise it would take the place of the box instead.
				.setParentWidget(options.parentWidget ?? PageManager)
				.setMediumPositionHeight(getEditorHeight())
				.enableAdoptHeightByKeyboard()
				.enableResizeContent()
				// Two nested sheets must not both react to a swipe over the content.
				.disableContentSwipe()
				.open()
			;
		}

		/**
		 * @param {CheckInDescriptionEditorProps} props
		 */
		constructor(props)
		{
			super(props);

			this.state = {
				files: props.files ?? [],
				dialogId: props.dialogId ?? null,
				dialogName: props.dialogName ?? null,
			};

			this.#latestDescription = props.description ?? '';

			this.getTestId = createTestIdGenerator({
				prefix: 'check-in-description-editor',
				context: this,
			});

			this.handleKeyboardWillShow = this.#handleKeyboardWillShow.bind(this);
			this.handleKeyboardWillHide = this.#handleKeyboardWillHide.bind(this);
		}

		componentDidMount()
		{
			if (IS_IOS)
			{
				Keyboard.on(Keyboard.Event.WillShow, this.handleKeyboardWillShow);
				Keyboard.on(Keyboard.Event.WillHide, this.handleKeyboardWillHide);
			}
		}

		componentWillUnmount()
		{
			if (IS_IOS)
			{
				Keyboard.off(Keyboard.Event.WillShow, this.handleKeyboardWillShow);
				Keyboard.off(Keyboard.Event.WillHide, this.handleKeyboardWillHide);
			}

			this.#returnDraft();
		}

		/**
		 * On iOS the sheet lifts itself over the keyboard and the native adopt is switched off for
		 * that time: the two mechanisms would otherwise fight for the height. On Android the whole
		 * work is done by the native adopt, so there is nothing to subscribe to.
		 */
		#handleKeyboardWillShow()
		{
			const target = Math.min(
				getEditorHeight() + IOS_KEYBOARD_OFFSET,
				device.screen.height - SCREEN_TOP_OFFSET,
			);

			this.#layoutWidget.setBottomSheetParams({
				mediumPositionHeight: target,
				adoptHeightByKeyboard: false,
			});
			this.#layoutWidget.setBottomSheetHeight(target);
		}

		#handleKeyboardWillHide()
		{
			const height = getEditorHeight();

			this.#layoutWidget.setBottomSheetParams({
				mediumPositionHeight: height,
				adoptHeightByKeyboard: true,
			});
			this.#layoutWidget.setBottomSheetHeight(height);
		}

		/**
		 * @return {CheckInDescriptionDraft}
		 */
		#getDraft()
		{
			const { files, dialogId, dialogName } = this.state;

			return {
				description: this.#latestDescription,
				files,
				hasUploadingFiles: this.#hasUploadingFiles(),
				dialogId,
				dialogName,
			};
		}

		/**
		 * The draft goes back exactly once: the save button reports it before closing the sheet, a
		 * swipe down leaves the unmount as the only place left to report from.
		 */
		#returnDraft()
		{
			if (this.#isDraftReturned)
			{
				return;
			}

			this.#isDraftReturned = true;
			this.props.onChange?.(this.#getDraft());
		}

		#save = () => {
			this.#returnDraft();
			this.#layoutWidget.close();
		};

		get #hasInputError()
		{
			return this.#latestDescription.length >= MAX_DESCRIPTION_LENGTH;
		}

		get #remainderCharacters()
		{
			return MAX_DESCRIPTION_LENGTH - this.#latestDescription.length;
		}

		/**
		 * The length of the field is limited by the field itself, so a description that reached the
		 * limit is a valid one and only a check-in with nothing in it keeps the button disabled: a
		 * button disabled by the limit would never let a message of exactly that length be saved.
		 */
		get #isSaveDisabled()
		{
			return !Type.isStringFilled(this.#latestDescription.trim())
				&& !Type.isArrayFilled(this.state.files)
			;
		}

		#refreshDescription = debounce(() => this.setState({}), DESCRIPTION_REFRESH_DELAY);

		#onChangeDescription = (description) => {
			this.#latestDescription = description;
			this.#refreshDescription();
		};

		#setFileFieldRef = (ref) => {
			this.#fileFieldRef = ref;
		};

		#hasUploadingFiles()
		{
			return this.#fileFieldRef?.hasUploadingFiles(true) ?? false;
		}

		#onChangeFiles = (files) => {
			if (!Array.isArray(files))
			{
				return;
			}

			// The upload outlives the editor, so its result may come when the draft is already back
			// in the block. The files go there as the field reports them, a failed one included:
			// what to do with an attachment of a check-in that is not sent yet is up to the block.
			if (this.#isDraftReturned)
			{
				this.props.onFilesUpdate?.(files);

				return;
			}

			const validFiles = files.filter((file) => !file.hasError);

			// The field caches the prepared value, so a rejected file has to be dropped there too:
			// otherwise it comes back on the next read.
			if (validFiles.length !== files.length && this.#fileFieldRef)
			{
				this.#fileFieldRef.queuedValue = null;
				this.#fileFieldRef.preparedValue = validFiles;
			}

			this.setState({ files: validFiles });
		};

		/**
		 * The selector leaves its promise pending when it is closed without a choice, so nothing
		 * but the chat of the draft may depend on the result.
		 * @return {Promise<void>}
		 */
		#openChatSelector = async () => {
			const { DialogSelector } = await requireLazy(CHAT_SELECTOR_EXTENSION) ?? {};
			if (!DialogSelector)
			{
				return;
			}

			const result = await new DialogSelector().show({
				title: Loc.getMessage('M_STAFFTRACK_CHECK_IN_DESCRIPTION_EDITOR_CHAT_SELECTOR_TITLE'),
				layout: this.#layoutWidget,
			});

			if (result?.dialogId && result?.name)
			{
				this.setState({
					dialogId: result.dialogId,
					dialogName: result.name,
				});
			}
		};

		#clearChat = () => {
			this.setState({
				dialogId: null,
				dialogName: null,
			});
		};

		get #layoutWidget()
		{
			return this.props.layoutWidget;
		}

		render()
		{
			const { files, dialogName } = this.state;

			return EditorView({
				testId: this.getTestId,
				description: this.#latestDescription,
				files,
				dialogName,
				hasInputError: this.#hasInputError,
				maxLength: MAX_DESCRIPTION_LENGTH,
				remainderCharacters: this.#remainderCharacters,
				canUploadFiles: isModuleInstalled('disk'),
				isSaveDisabled: this.#isSaveDisabled,
				// The chips live here, so the file picker and the chat selector they open must
				// stand over the editor and not over the hosting box.
				parentWidget: this.#layoutWidget,
				onChangeDescription: this.#onChangeDescription,
				onChangeFiles: this.#onChangeFiles,
				fileFieldRef: this.#setFileFieldRef,
				onOpenChat: this.#openChatSelector,
				onClearChat: this.#clearChat,
				onSave: this.#save,
			});
		}
	}

	CheckInDescriptionEditor.defaultProps = {
		description: '',
		files: [],
		dialogId: null,
		dialogName: null,
		onChange: null,
		onFilesUpdate: null,
	};

	CheckInDescriptionEditor.propTypes = {
		layoutWidget: PropTypes.object.isRequired,
		description: PropTypes.string,
		files: PropTypes.array,
		dialogId: PropTypes.string,
		dialogName: PropTypes.string,
		onChange: PropTypes.func,
		onFilesUpdate: PropTypes.func,
	};

	module.exports = { CheckInDescriptionEditor };
});
