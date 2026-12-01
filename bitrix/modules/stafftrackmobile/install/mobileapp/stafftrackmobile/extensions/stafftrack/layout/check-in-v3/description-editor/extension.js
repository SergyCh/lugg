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
	const { createTestIdGenerator } = require('utils/test');
	const { PropTypes } = require('utils/validation');
	const {
		MAX_DESCRIPTION_STORAGE_LENGTH,
		getDescriptionStorageRemainder,
		isDescriptionStorageLengthExceeded,
	} = require('stafftrack/layout/check-in-v3/description-limit');
	const { EditorView } = require('stafftrack/layout/check-in-v3/description-editor/src/editor-view');
	const {
		CheckInDescriptionFileFieldClass,
		buildCheckInFileFieldConfig,
	} = require('stafftrack/layout/check-in-v3/description-editor/src/file-field');

	const MAX_DESCRIPTION_LENGTH = MAX_DESCRIPTION_STORAGE_LENGTH;

	// The gap the sheet leaves over itself, as the text editor of the platform leaves it
	// (`BottomSheet.alwaysOnTop`, mobile: text-editor/extension.js:470).
	const SCREEN_TOP_OFFSET = 70;
	const DESCRIPTION_REFRESH_DELAY = 300;

	const CHAT_SELECTOR_EXTENSION = 'selector/widget/factory';
	const CHAT_SELECTOR_CONTEXT = 'mobile-stafftrack-check-in-chat';
	const CHAT_SELECTOR_TABS = ['tasks', 'channels'];

	const ChatSelectorStatus = Object.freeze({
		SELECTED: 'selected',
		UNSELECTED: 'unselected',
		CANCELLED: 'cancelled',
	});

	const CANCELLED_CHAT_SELECTION = Object.freeze({ status: ChatSelectorStatus.CANCELLED, items: [] });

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
					dialogAvatar: options.dialogAvatar,
					onChange: options.onChange,
					onFilesUpdate: options.onFilesUpdate,
				}),
			})
				// The editor stands over the hosting box, so it is opened on the widget of that box
				// and never on PageManager: otherwise it would take the place of the box instead.
				.setParentWidget(options.parentWidget ?? PageManager)
				// The height is settled here and never moved afterwards. The keyboard takes its place
				// away from the content of the sheet (`resizableByKeyboard` of the box), and that
				// resize is built on the height the widget was created with: a sheet grown later keeps
				// the room of the small one and leaves its bottom row behind the keyboard. The height
				// of the keyboard is therefore never measured or guessed - the sheet simply stands
				// tall enough from the start, as the text editor of the platform does.
				.alwaysOnTop(SCREEN_TOP_OFFSET)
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
				dialogAvatar: props.dialogAvatar,
			};

			this.#latestDescription = props.description ?? '';

			this.getTestId = createTestIdGenerator({
				prefix: 'check-in-description-editor',
				context: this,
			});
		}

		componentWillUnmount()
		{
			// The keyboard belongs to the field of this sheet and has to leave with it: left standing,
			// it keeps taking its place from the box the editor was opened over, and that box sizes
			// its own sheet the moment the editor is gone.
			Keyboard.dismiss();

			this.#returnDraft();
		}

		/**
		 * @return {CheckInDescriptionDraft}
		 */
		#getDraft()
		{
			const { files, dialogId, dialogName, dialogAvatar } = this.state;

			return {
				description: this.#latestDescription,
				files,
				hasUploadingFiles: this.#hasUploadingFiles(),
				dialogId,
				dialogName,
				dialogAvatar,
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
			return isDescriptionStorageLengthExceeded(this.#latestDescription);
		}

		get #remainderCharacters()
		{
			return getDescriptionStorageRemainder(this.#latestDescription);
		}

		get #isSaveDisabled()
		{
			return this.#hasInputError
				|| (
					!Type.isStringFilled(this.#latestDescription.trim())
					&& !Type.isArrayFilled(this.state.files)
				)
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

		#openChatSelector = async () => {
			const { status, items } = await this.#selectChat();

			if (status === ChatSelectorStatus.SELECTED && items.length > 0)
			{
				const [{ dialogId, title: dialogName, avatar }] = items;

				this.setState({ dialogId, dialogName, dialogAvatar: avatar ?? null });
			}
			else if (status === ChatSelectorStatus.UNSELECTED)
			{
				this.#clearChat();
			}
		};

		/**
		 * @return {Promise<{status: string, items: Array<{dialogId: string, title: string, avatar: ?string}>}>}
		 */
		async #selectChat()
		{
			const { EntitySelectorFactory } = await requireLazy(CHAT_SELECTOR_EXTENSION) ?? {};
			if (!EntitySelectorFactory)
			{
				return CANCELLED_CHAT_SELECTION;
			}

			const { dialogId } = this.state;

			return new Promise((resolve) => {
				const cancel = () => resolve(CANCELLED_CHAT_SELECTION);

				try
				{
					const selector = EntitySelectorFactory.createByType(EntitySelectorFactory.Type.CHAT, {
						tabs: CHAT_SELECTOR_TABS,
						allowMultipleSelection: false,
						closeOnSelect: true,
						selectedDialogIds: dialogId ? [dialogId] : [],
						unselectOnRepeatTap: true,
						context: CHAT_SELECTOR_CONTEXT,
						events: {
							onResult: resolve,
						},
					});

					if (!selector)
					{
						cancel();

						return;
					}

					Promise.resolve(selector.show({}, this.#layoutWidget)).catch(cancel);
				}
				catch (error)
				{
					console.error(error);
					cancel();
				}
			});
		}

		#clearChat = () => {
			this.setState({
				dialogId: null,
				dialogName: null,
				dialogAvatar: null,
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
		dialogAvatar: PropTypes.string,
		onChange: PropTypes.func,
		onFilesUpdate: PropTypes.func,
	};

	module.exports = {
		CheckInDescriptionEditor,
		CheckInDescriptionFileFieldClass,
		buildCheckInFileFieldConfig,
	};
});
