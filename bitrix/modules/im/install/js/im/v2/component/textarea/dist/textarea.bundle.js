/* eslint-disable */
this.BX = this.BX || {};
this.BX.Messenger = this.BX.Messenger || {};
this.BX.Messenger.v2 = this.BX.Messenger.v2 || {};
(function (exports, main_core, main_core_events, ui_iconSet_api_vue, ui_iconSet_outline, ui_uploader_core, ui_vue3, im_v2_application_core, im_v2_component_elements_sendButton, im_v2_const, im_v2_lib_analytics, im_v2_lib_copilot, im_v2_lib_draft, im_v2_lib_escManager, im_v2_lib_feature, im_v2_lib_hotkey, im_v2_lib_inputAction, im_v2_lib_localStorage, im_v2_lib_logger, im_v2_lib_market, im_v2_lib_message, im_v2_lib_notifier, im_v2_lib_parser, im_v2_lib_soundNotification, im_v2_lib_textarea, im_v2_lib_uploading, im_v2_lib_utils, im_v2_provider_service_message, im_v2_provider_service_sending, im_v2_provider_service_uploading, im_v2_lib_rest, im_v2_lib_desktopApi, im_v2_component_elements_autoDelete, im_v2_provider_service_chat, im_v2_lib_autoDelete, ui_system_chip_vue, im_v2_component_elements_popup, im_v2_lib_smileManager, main_popup, im_v2_lib_sticker, im_v2_component_sticker, im_v2_provider_service_sticker, im_v2_component_elements_loader, main_polyfill_intersectionobserver, im_v2_lib_menu, im_v2_lib_permission, im_v2_lib_directives, im_v2_lib_quote, ui_system_input_vue, ui_a11y, im_v2_lib_channel, im_v2_lib_search, im_v2_lib_collab, im_v2_lib_user, im_v2_component_elements_scrollWithGradient, im_v2_component_elements_avatar, im_v2_component_elements_chatTitle, im_v2_lib_textHighlighter, ui_iconSet_api_core, im_v2_lib_access, im_v2_provider_service_collabInvitation, im_public, ui_vue3_components_richLoc, im_v2_provider_service_command, im_v2_component_elements_button, ui_system_typography_vue, calendar_sharing_interface, vote_application, im_v2_component_elements_menu, im_v2_lib_entityCreator, file_dialog, disk_diskPicker, ui_vue3_vuex, im_v2_component_elements_airPopup, ui_system_checkbox, im_v2_component_elements_mediaGallery, ui_vue3_components_button) {
	'use strict';

	const EVENT_NAMESPACE$1 = 'BX.Messenger.v2.Textarea.FormatToolbarManager';
	const FORMAT_TOOLBAR_DELAY = 0;
	class FormatToolbarManager extends main_core_events.EventEmitter {
		#timer = null;
		static events = {
			show: 'show',
			hide: 'hide'
		};
		constructor() {
			super();
			this.setEventNamespace(EVENT_NAMESPACE$1);
		}
		handleTextSelect(event, textarea) {
			this.#clearTimer();
			const clickPosition = {
				left: event.pageX,
				top: event.pageY
			};

			// we need to wait for selectionStart/selectionEnd update
			requestAnimationFrame(() => {
				if (!this.#hasValidSelection(textarea)) {
					this.emit(FormatToolbarManager.events.hide);
					return;
				}
				this.#timer = setTimeout(() => {
					if (!this.#hasValidSelection(textarea)) {
						return;
					}
					this.emit(FormatToolbarManager.events.show, {
						bindPosition: clickPosition
					});
				}, FORMAT_TOOLBAR_DELAY);
			});
		}
		hide() {
			this.#clearTimer();
			this.emit(FormatToolbarManager.events.hide);
		}
		destroy() {
			this.#clearTimer();
		}
		#clearTimer() {
			if (this.#timer) {
				clearTimeout(this.#timer);
				this.#timer = null;
			}
		}
		#hasValidSelection(textarea) {
			if (!textarea) {
				return false;
			}
			return textarea.selectionStart !== textarea.selectionEnd;
		}
	}

	const ACTIVE_STATUS_DURATION = 15000;
	const REQUEST_DELAY = 5000;
	class InputSenderService {
		#dialogId;
		#statusTimerMap = {};
		#requestDelayMap = {};
		constructor(dialogId) {
			this.#dialogId = dialogId;
		}
		startAction(actionType) {
			if (this.#isActive(actionType) || this.#isSelfChat()) {
				return;
			}
			this.#statusTimerMap[actionType] = setTimeout(() => {
				delete this.#statusTimerMap[actionType];
			}, ACTIVE_STATUS_DURATION);
			this.#requestDelayMap[actionType] = setTimeout(() => {
				this.#sendRequest(actionType);
			}, REQUEST_DELAY);
		}
		stopAction(actionType) {
			clearTimeout(this.#statusTimerMap[actionType]);
			delete this.#statusTimerMap[actionType];
			clearTimeout(this.#requestDelayMap[actionType]);
			delete this.#requestDelayMap[actionType];
		}
		#isActive(actionType) {
			return Boolean(this.#statusTimerMap[actionType]);
		}
		#sendRequest(actionType) {
			const queryParams = {
				dialogId: this.#dialogId,
				type: actionType
			};
			im_v2_lib_rest.runAction(im_v2_const.RestMethod.imV2ChatInputActionNotify, {
				data: queryParams
			}).catch(([error]) => {
				console.error('InputSenderService: sendRequest error', error);
			});
		}
		#isSelfChat() {
			return Number(this.#dialogId) === im_v2_application_core.Core.getUserId();
		}
	}

	const MentionSymbols = new Set(['@', '+']);
	const WAIT_FOR_NEXT_SYMBOL_TIME$1 = 10;
	const WAIT_FOR_LAST_SYMBOL_TIME$1 = 10;
	const MentionDetectorEvents = Object.freeze({
		showMentionPopup: 'showMentionPopup',
		hideMentionPopup: 'hideMentionPopup'
	});
	class MentionDetector extends main_core_events.EventEmitter {
		#mentionPopupOpened = false;
		#mentionSymbol = '';
		#textarea;
		#emitter;
		#pendingChecks = new Set();
		static eventNamespace = 'BX.Messenger.v2.Textarea.MentionDetector';
		constructor(payload) {
			super();
			this.setEventNamespace(MentionDetector.eventNamespace);
			const {
				textareaElement,
				context: {
					emitter
				}
			} = payload;
			this.#textarea = textareaElement;
			this.#emitter = emitter;
		}
		onActiveMentionKeyDown(event) {
			if (!this.#mentionPopupOpened) {
				return;
			}
			this.#onOpenedMentionKeyDown(event);
		}
		onKeyDown(event) {
			this.#onClosedMentionKeyDown(event);
		}
		onMentionPopupClose() {
			this.#mentionPopupOpened = false;
		}
		refresh() {
			const textBeforeCursor = this.#getTextBeforeCursor();
			const mentionSymbolIndex = this.#getLastMentionSymbolIndex(textBeforeCursor);
			if (mentionSymbolIndex < 0) {
				this.#hideIfOpened();
				return;
			}
			const symbolBeforeMentionSymbol = textBeforeCursor.slice(mentionSymbolIndex - 1, mentionSymbolIndex);
			if (mentionSymbolIndex > 0 && !this.#hasWhitespace(symbolBeforeMentionSymbol)) {
				this.#hideIfOpened();
				return;
			}
			const query = textBeforeCursor.slice(mentionSymbolIndex);
			if (!this.#isUnfinishedMention(query)) {
				this.#hideIfOpened();
				return;
			}
			this.#mentionSymbol = textBeforeCursor.slice(mentionSymbolIndex, mentionSymbolIndex + 1);
			this.#mentionPopupOpened = true;
			this.emit(MentionDetectorEvents.showMentionPopup, {
				mentionQuery: query.slice(1)
			});
		}
		getMentionSymbol() {
			return this.#mentionSymbol;
		}
		clearMentionSymbol() {
			this.#mentionSymbol = '';
		}
		destroy() {
			this.#pendingChecks.forEach(checkId => clearTimeout(checkId));
			this.#pendingChecks.clear();
		}
		#onClosedMentionKeyDown(event) {
			if (!this.#isOpenMentionCombination(event)) {
				return;
			}
			this.#scheduleCheck(() => {
				if (!this.#checkMentionSymbol()) {
					return;
				}
				this.#mentionPopupOpened = true;
				this.emit(MentionDetectorEvents.showMentionPopup, {
					mentionQuery: ''
				});
			}, WAIT_FOR_NEXT_SYMBOL_TIME$1);
		}
		#onOpenedMentionKeyDown(event) {
			if (this.#isNavigateCombination(event)) {
				event.preventDefault();
				return;
			}
			if (this.#isInsertMentionCombination(event)) {
				event.preventDefault();
				this.#sendInsertMentionEvent(event);
				return;
			}
			this.#scheduleCheck(() => {
				if (!this.#isValidQuery(this.#getQuery())) {
					this.#sendHidePopupEvent();
					return;
				}
				this.emit(MentionDetectorEvents.showMentionPopup, {
					mentionQuery: this.#getQueryWithoutMentionSymbol()
				});
			}, WAIT_FOR_LAST_SYMBOL_TIME$1);
		}
		#scheduleCheck(check, delay) {
			const checkId = setTimeout(() => {
				this.#pendingChecks.delete(checkId);
				check();
			}, delay);
			this.#pendingChecks.add(checkId);
		}
		#checkMentionSymbol() {
			const cursorPosition = this.#textarea.selectionEnd;
			this.#mentionSymbol = this.#textarea.value.slice(cursorPosition - 1, cursorPosition);
			if (!MentionSymbols.has(this.#mentionSymbol)) {
				return false;
			}
			const symbolBeforeMentionSymbol = this.#textarea.value.slice(cursorPosition - 2, cursorPosition - 1);
			return symbolBeforeMentionSymbol.length === 0 || this.#hasWhitespace(symbolBeforeMentionSymbol);
		}

		// a text taken over from another field carries no open search:
		// only a mention the caret still stands in counts as unfinished
		#isUnfinishedMention(query) {
			return this.#isValidQuery(query) && !/\s/.test(query);
		}
		#isValidQuery(query) {
			if (query.length === 0) {
				return false;
			}
			const firstQuerySymbol = query.slice(1, 2);
			if (firstQuerySymbol.length === 0) {
				return true;
			}
			if (!this.#isValidFirstSymbol(firstQuerySymbol)) {
				return false;
			}
			return !this.#hasWhitespace(firstQuerySymbol);
		}
		#isInsertMentionCombination(event) {
			return event.key === 'Enter';
		}
		#isOpenMentionCombination(event) {
			return event.key === '+' || event.key === '@';
		}
		#hideIfOpened() {
			if (!this.#mentionPopupOpened) {
				return;
			}
			this.#sendHidePopupEvent();
		}
		#sendHidePopupEvent() {
			this.#mentionPopupOpened = false;
			this.#mentionSymbol = '';
			this.emit(MentionDetectorEvents.hideMentionPopup);
		}
		#sendInsertMentionEvent(event) {
			event.preventDefault();
			this.#emitter.emit(im_v2_const.EventType.mention.selectItem);
			this.#sendHidePopupEvent();
		}
		#getTextBeforeCursor() {
			return this.#textarea.value.slice(0, Math.max(0, this.#textarea.selectionEnd));
		}
		#getLastMentionSymbolIndex(text) {
			let lastIndex = -1;
			MentionSymbols.forEach(mentionSymbol => {
				lastIndex = Math.max(lastIndex, text.lastIndexOf(mentionSymbol));
			});
			return lastIndex;
		}
		#getMentionSymbolIndex() {
			const textBeforeCursor = this.#getTextBeforeCursor();
			return textBeforeCursor.lastIndexOf(this.#mentionSymbol);
		}
		#getQuery() {
			const textBeforeCursor = this.#getTextBeforeCursor();
			const mentionSymbolIndex = this.#getMentionSymbolIndex();
			if (mentionSymbolIndex < 0) {
				return '';
			}
			return textBeforeCursor.slice(mentionSymbolIndex, this.#textarea.selectionEnd);
		}
		#getQueryWithoutMentionSymbol() {
			return this.#getQuery().slice(1);
		}
		#isNavigateCombination(event) {
			return event.key === 'ArrowUp' || event.key === 'ArrowDown';
		}
		#isValidFirstSymbol(firstQuerySymbol) {
			return !(this.#hasNumber(firstQuerySymbol) || this.#hasWhitespace(firstQuerySymbol) || this.#hasSpecialSymbol(firstQuerySymbol));
		}
		#hasWhitespace(text) {
			return /^\s/.test(text);
		}
		#hasNumber(text) {
			return /\d$/.test(text);
		}
		#hasSpecialSymbol(text) {
			const regex = /[!"#$%&'()*+,./<>@\\^_|-]/;
			return regex.test(text);
		}
	}

	const CHAT_MENTION_CODE = 'chat';
	class MentionReplacementMap {
		#replacements = {};
		#mentionTextByUserId = new Map();
		set(map) {
			this.#replacements = map;
			this.#mentionTextByUserId.clear();
		}
		add(textToReplace, textToInsert, mentionedUserId = null) {
			this.#replacements[textToReplace] = textToInsert;
			if (mentionedUserId) {
				this.#mentionTextByUserId.set(mentionedUserId.toString(), textToReplace);
			}
			return this.#replacements;
		}
		hasMentionOfUser(text, userId) {
			const mentionText = this.#mentionTextByUserId.get(userId.toString());
			return Boolean(mentionText) && text.includes(mentionText);
		}
		getAll() {
			return {
				...this.#replacements
			};
		}
		apply(text) {
			let resultText = text;
			Object.entries(this.#replacements).forEach(([textToReplace, textToInsert]) => {
				resultText = resultText.replaceAll(textToReplace, textToInsert);
			});
			return resultText;
		}
		extract(text) {
			const mentions = {};
			const mentionRegExp = /\[(?<type>user|chat)=(?<dialogId>\w+)](?<mentionText>.*?)\[\/(user|chat)]/gi;
			const matches = text.matchAll(mentionRegExp);
			for (const match of matches) {
				const {
					mentionText
				} = match.groups;
				let {
					type: mentionType,
					dialogId
				} = match.groups;
				mentionType = mentionType.toLowerCase();
				if (mentionType === CHAT_MENTION_CODE) {
					dialogId = `${mentionType}${dialogId}`;
				}
				mentions[mentionText] = im_v2_lib_utils.Utils.text.getMentionBbCode(dialogId, mentionText);
			}
			return mentions;
		}
		clear() {
			this.#replacements = {};
			this.#mentionTextByUserId.clear();
		}
	}

	const ResizeDirection = {
		up: 'up',
		down: 'down'
	};
	class ResizeManager extends main_core_events.EventEmitter {
		static eventNamespace = 'BX.Messenger.v2.Textarea.ResizeManager';
		static events = {
			onHeightChange: 'onHeightChange',
			onResizeStop: 'onResizeStop'
		};
		isDragging = false;
		constructor(options = {}) {
			super();
			const {
				direction,
				maxHeight,
				minHeight
			} = options;
			this.direction = direction;
			this.maxHeight = maxHeight;
			this.minHeight = minHeight;
			this.setEventNamespace(ResizeManager.eventNamespace);
		}
		onResizeStart(event, currentHeight) {
			if (this.isDragging) {
				return;
			}
			this.isDragging = true;
			this.resizeCursorStartPoint = event.clientY;
			this.resizeHeightStartPoint = currentHeight;
			this.addResizeEvents();
		}
		onResizeContinue(event) {
			if (!this.isDragging) {
				return;
			}
			this.resizeCursorControlPoint = event.clientY;
			const maxPoint = this.#calculateNewMaxPoint();
			const newHeight = Math.max(maxPoint, this.minHeight);
			this.emit(ResizeManager.events.onHeightChange, {
				newHeight
			});
		}
		onResizeStop() {
			if (!this.isDragging) {
				return;
			}
			this.isDragging = false;
			this.removeResizeEvents();
			this.emit(ResizeManager.events.onResizeStop);
		}
		#calculateNewMaxPoint() {
			const distance = this.direction === ResizeDirection.up ? this.resizeCursorStartPoint - this.resizeCursorControlPoint : this.resizeCursorControlPoint - this.resizeCursorStartPoint;
			return Math.min(this.resizeHeightStartPoint + distance, this.maxHeight);
		}
		addResizeEvents() {
			this.onContinueDragHandler = this.onResizeContinue.bind(this);
			this.onStopDragHandler = this.onResizeStop.bind(this);
			document.addEventListener('mousemove', this.onContinueDragHandler);
			document.addEventListener('touchmove', this.onContinueDragHandler);
			document.addEventListener('touchend', this.onStopDragHandler);
			document.addEventListener('mouseup', this.onStopDragHandler);
			document.addEventListener('mouseleave', this.onStopDragHandler);
		}
		removeResizeEvents() {
			document.removeEventListener('mousemove', this.onContinueDragHandler);
			document.removeEventListener('touchmove', this.onContinueDragHandler);
			document.removeEventListener('touchend', this.onStopDragHandler);
			document.removeEventListener('mouseup', this.onStopDragHandler);
			document.removeEventListener('mouseleave', this.onStopDragHandler);
		}
		destroy() {
			this.removeResizeEvents();
		}
	}

	const SLASH_SYMBOL = '/';
	const WAIT_FOR_NEXT_SYMBOL_TIME = 10;
	const WAIT_FOR_LAST_SYMBOL_TIME = 10;
	const SlashCommandManagerEvents = Object.freeze({
		showSlashCommandPopup: 'showSlashCommandPopup',
		hideSlashCommandPopup: 'hideSlashCommandPopup'
	});

	// region pure detectors

	function getCurrentLineText(textarea) {
		const before = textarea.value.slice(0, Math.max(0, textarea.selectionEnd));
		return before.slice(before.lastIndexOf('\n') + 1);
	}
	function getLineBeforeSlash(textarea) {
		const line = getCurrentLineText(textarea);
		const slashIndex = line.indexOf(SLASH_SYMBOL);
		return slashIndex < 0 ? null : line.slice(0, slashIndex);
	}
	function getSlashQuery(textarea) {
		const line = getCurrentLineText(textarea);
		return line.slice(line.indexOf(SLASH_SYMBOL) + 1);
	}
	function checkSlashTrigger(textarea) {
		const line = getCurrentLineText(textarea);

		// "/" triggers only when it is the very first character of the line, never after leading
		// whitespace or a bot mention: the server executes commands only at the line start (^\/), so any
		// preceding character (even a space) would keep the command from running.
		return line === SLASH_SYMBOL;
	}
	function isSlashLineStillOpen(textarea) {
		const before = getLineBeforeSlash(textarea);
		return before === '';
	}

	// endregion pure detectors

	class SlashCommandManager extends main_core_events.EventEmitter {
		#slashCommandPopupOpened = false;
		#textarea;
		#emitter;
		#getHasItems;
		static eventNamespace = 'BX.Messenger.v2.Textarea.SlashCommandManager';
		constructor(payload) {
			super();
			this.setEventNamespace(SlashCommandManager.eventNamespace);
			const {
				textareaElement,
				context: {
					emitter
				},
				getHasItems
			} = payload;
			this.#textarea = textareaElement;
			this.#emitter = emitter;
			this.#getHasItems = getHasItems;
		}

		// region 'popup'

		// returns whether the key was consumed by the popup; when it wasn't, the caller lets the textarea handle it
		onActiveSlashCommandKeyDown(event) {
			if (!this.#slashCommandPopupOpened) {
				return false;
			}
			return this.#onOpenedSlashCommandKeyDown(event);
		}
		onKeyDown(event) {
			this.#onClosedSlashCommandKeyDown(event);
		}
		onSlashCommandPopupClose() {
			this.#slashCommandPopupOpened = false;
		}
		openSlashCommandPopup() {
			this.#slashCommandPopupOpened = true;
			this.emit(SlashCommandManagerEvents.showSlashCommandPopup, this.#getPopupPayload());
		}
		#onClosedSlashCommandKeyDown(event) {
			if (event.key !== SLASH_SYMBOL) {
				return;
			}
			setTimeout(() => {
				if (!checkSlashTrigger(this.#textarea)) {
					return;
				}
				this.#slashCommandPopupOpened = true;
				this.emit(SlashCommandManagerEvents.showSlashCommandPopup, this.#getPopupPayload());
			}, WAIT_FOR_NEXT_SYMBOL_TIME);
		}
		#onOpenedSlashCommandKeyDown(event) {
			// with no selectable items there is nothing to navigate or insert:
			// let the event reach the textarea (message send, caret movement)
			const hasItems = this.#hasItems();
			if (hasItems && this.#isNavigateCombination(event)) {
				event.preventDefault();
				return true;
			}
			if (hasItems && this.#isInsertCombination(event)) {
				event.preventDefault();
				this.#sendInsertSlashCommandEvent();
				return true;
			}
			setTimeout(() => {
				// the popup may have been closed (Esc / click-outside) between the keydown and this deferred
				// check while the slash line is still present - do not reopen it against the popup's own close
				if (!this.#slashCommandPopupOpened) {
					return;
				}
				if (!isSlashLineStillOpen(this.#textarea)) {
					this.#sendHideSlashCommandPopupEvent();
					return;
				}
				this.emit(SlashCommandManagerEvents.showSlashCommandPopup, this.#getPopupPayload());
			}, WAIT_FOR_LAST_SYMBOL_TIME);
			return !this.#isNavigateCombination(event) && !this.#isInsertCombination(event);
		}
		#hasItems() {
			return this.#getHasItems() === true;
		}
		#sendInsertSlashCommandEvent() {
			this.#emitter.emit(im_v2_const.EventType.textarea.selectSlashCommand);
			this.#sendHideSlashCommandPopupEvent();
		}
		#sendHideSlashCommandPopupEvent() {
			this.#slashCommandPopupOpened = false;
			this.emit(SlashCommandManagerEvents.hideSlashCommandPopup);
		}
		#getPopupPayload() {
			return {
				query: getSlashQuery(this.#textarea)
			};
		}
		#isNavigateCombination(event) {
			return event.key === 'ArrowUp' || event.key === 'ArrowDown';
		}
		#isInsertCombination(event) {
			return event.key === 'Enter';
		}
		// endregion 'popup'
	}

	const RecognizerEvent = {
		end: 'end',
		error: 'error',
		result: 'result',
		start: 'start'
	};
	const EVENT_NAMESPACE = 'BX.Messenger.v2.CopilotAudioManager';
	class AudioManager extends main_core_events.EventEmitter {
		static events = {
			recognitionStart: 'recognitionStart',
			recognitionError: 'recognitionError',
			recognitionEnd: 'recognitionEnd',
			recognitionResult: 'recognitionResult'
		};
		recognizer = null;
		static isAvailable() {
			if (im_v2_lib_desktopApi.DesktopApi.isDesktop()) {
				return im_v2_lib_desktopApi.DesktopApi.getApiVersion() > 74;
			}
			return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
		}
		constructor() {
			super();
			this.setEventNamespace(EVENT_NAMESPACE);
			this.recognizer = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
			this.#initSettings();
			this.#bindEvents();
		}
		startRecognition() {
			this.recognizer.start();
		}
		stopRecognition() {
			this.recognizer.stop();
		}
		#bindEvents() {
			main_core.Event.bind(this.recognizer, RecognizerEvent.start, () => {
				this.lastRecognizedText = '';
				this.emit(AudioManager.events.recognitionStart);
			});
			main_core.Event.bind(this.recognizer, RecognizerEvent.error, event => {
				this.emit(AudioManager.events.recognitionError, event.error);
				console.error('Copilot: AudioManager: error', event.error);
			});
			main_core.Event.bind(this.recognizer, RecognizerEvent.end, () => {
				this.lastRecognizedText = '';
				this.emit(AudioManager.events.recognitionEnd);
			});
			main_core.Event.bind(this.recognizer, RecognizerEvent.result, event => {
				const recognizedText = this.#getRecognizedText(event);
				const newText = this.#getNewText(recognizedText);
				if (newText !== '') {
					this.emit(AudioManager.events.recognitionResult, newText);
				}
				this.lastRecognizedText = recognizedText;
			});
		}
		#getRecognizedText(event) {
			let recognizedChunk = '';
			Object.values(event.results).forEach(result => {
				if (result.isFinal) {
					return;
				}
				const [alternative] = result;
				const {
					transcript
				} = alternative;
				recognizedChunk += transcript;
			});
			return recognizedChunk;
		}
		#getNewText(fullText) {
			let additionalText = '';
			const lastChunkLength = this.lastRecognizedText.length;
			if (fullText.length > lastChunkLength) {
				additionalText = fullText.slice(lastChunkLength);
			}
			return additionalText;
		}
		#initSettings() {
			this.recognizer.continuous = true;
			this.recognizer.interimResults = true;
		}
	}

	// @vue/component
	const AudioInput = {
		name: 'AudioInput',
		props: {
			dialogId: {
				type: String,
				required: true
			},
			isDisabled: {
				default: false,
				type: Boolean
			}
		},
		emits: ['inputStart', 'inputResult'],
		data() {
			return {
				audioMode: false,
				audioUsed: false
			};
		},
		watch: {
			audioMode(newValue, oldValue) {
				if (oldValue === false && newValue === true) {
					this.startAudio();
				}
				if (oldValue === true && newValue === false) {
					this.stopAudio();
				}
			}
		},
		created() {
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.onAfterSendMessage, this.handleOnAfterSendMessage);
		},
		beforeUnmount() {
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.onAfterSendMessage, this.handleOnAfterSendMessage);
		},
		methods: {
			onClick() {
				if (this.isDisabled) {
					return;
				}
				if (this.audioMode) {
					this.audioMode = false;
					return;
				}
				this.audioMode = true;
			},
			startAudio() {
				this.getAudioManager().startRecognition();
				this.bindAudioEvents();
			},
			stopAudio() {
				this.getAudioManager().stopRecognition();
				this.unbindAudioEvents();
			},
			bindAudioEvents() {
				this.getAudioManager().subscribe(AudioManager.events.recognitionResult, event => {
					const text = event.getData();
					this.$emit('inputResult', text);
					this.audioUsed = true;
				});
				this.getAudioManager().subscribe(AudioManager.events.recognitionStart, () => {
					this.$emit('inputStart');
				});
				this.getAudioManager().subscribe(AudioManager.events.recognitionEnd, () => {
					this.audioMode = false;
				});
				this.getAudioManager().subscribe(AudioManager.events.recognitionError, () => {
					this.audioMode = false;
					im_v2_lib_notifier.Notifier.speech.onRecognitionError();
				});
			},
			unbindAudioEvents() {
				this.getAudioManager().unsubscribeAll(AudioManager.events.recognitionResult);
				this.getAudioManager().unsubscribeAll(AudioManager.events.recognitionStart);
				this.getAudioManager().unsubscribeAll(AudioManager.events.recognitionEnd);
				this.getAudioManager().unsubscribeAll(AudioManager.events.recognitionError);
			},
			isAudioModeAvailable() {
				return AudioManager.isAvailable();
			},
			getAudioManager() {
				if (!this.audioManager) {
					this.audioManager = new AudioManager();
				}
				return this.audioManager;
			},
			handleOnAfterSendMessage() {
				if (this.audioUsed) {
					im_v2_lib_analytics.Analytics.getInstance().copilot.onUseAudioInput(this.dialogId);
					im_v2_lib_analytics.Analytics.getInstance().aiAssistant.onUseAudioInput(this.dialogId);
					this.audioUsed = false;
				}
				this.audioMode = false;
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div
			v-if="isAudioModeAvailable()"
			:class="{
				'--active': audioMode,
				'--disabled': isDisabled,
			}"
			:aria-disabled="isDisabled ? 'true' : undefined"
			@click="onClick"
			class="bx-im-copilot-audio-input__container"
		></div>
	`
	};

	const ICON_SIZE$7 = 24;
	const AutoDeleteSelector = {
		name: 'AutoDeleteSelector',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			AutoDeleteHint: im_v2_component_elements_autoDelete.AutoDeleteHint,
			AutoDeletePopup: im_v2_component_elements_autoDelete.AutoDeletePopup
		},
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		data() {
			return {
				showAutoDeleteMessagesPopup: false,
				showAutoDeleteMessagesHintPopup: false,
				hintConfig: {
					width: 316,
					offsetLeft: -106,
					offsetTop: 5,
					angle: {
						offset: 141
					}
				}
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			ICON_SIZE: () => ICON_SIZE$7,
			Color: () => im_v2_const.Color,
			isAutoDeleteAllowed() {
				return im_v2_lib_autoDelete.AutoDeleteManager.isAutoDeleteAllowed(this.dialogId);
			},
			dialog() {
				return this.$store.getters['chats/get'](this.dialogId, true);
			},
			autoDeleteDelayInHours() {
				return this.$store.getters['chats/autoDelete/getDelay'](this.dialog.chatId);
			}
		},
		methods: {
			onIconClick() {
				if (!this.isAutoDeleteAllowed) {
					this.showAutoDeleteMessagesHintPopup = true;
					return;
				}
				this.showAutoDeleteMessagesPopup = true;
			},
			closePopup() {
				this.showAutoDeleteMessagesPopup = false;
			},
			hideAutoDeleteMessagesHintPopup() {
				this.showAutoDeleteMessagesHintPopup = false;
			},
			onAutoDeleteDelayChange(delay) {
				this.getChatService().setMessagesAutoDeleteDelay(this.dialogId, delay);
				this.$emit('close');
			},
			getChatService() {
				if (!this.chatService) {
					this.chatService = new im_v2_provider_service_chat.ChatService();
				}
				return this.chatService;
			},
			loc(phraseCode, replacements = {}) {
				return this.$Bitrix.Loc.getMessage(phraseCode, replacements);
			}
		},
		template: `
		<div ref="autoDeleteIcon" class="bx-im-textarea__icon-container">
			<BIcon 
				:name="OutlineIcons.TIMER_DOT"
				:color="Color.accentBlue"
				:title="loc('IM_TEXTAREA_AUTO_DELETE_TITLE')"
				:size="ICON_SIZE"
				class="bx-im-textarea__icon"
				@click="onIconClick"
			/>
		</div>
		<AutoDeletePopup
			v-if="showAutoDeleteMessagesPopup"
			:autoDeleteDelay="autoDeleteDelayInHours"
			@close="closePopup"
			@autoDeleteDelayChange="onAutoDeleteDelayChange"
		/>
		<AutoDeleteHint
			v-if="showAutoDeleteMessagesHintPopup"
			:bindElement="$refs['autoDeleteIcon']"
			:config="hintConfig"
			@close="hideAutoDeleteMessagesHintPopup"
		/>
	`
	};

	const emoji = [{
		id: 1,
		code: 'PEOPLE',
		showForWindows: true,
		emoji: [{
			symbol: '\uD83D\uDE00'
		}, {
			symbol: '\uD83D\uDE03'
		}, {
			symbol: '\uD83D\uDE04'
		}, {
			symbol: '\uD83D\uDE01'
		}, {
			symbol: '\uD83D\uDE06'
		}, {
			symbol: '\uD83D\uDE05'
		}, {
			symbol: '\uD83D\uDE02'
		}, {
			symbol: '\uD83E\uDD23'
		}, {
			symbol: '\uD83D\uDE0A'
		}, {
			symbol: '\uD83D\uDE07'
		}, {
			symbol: '\uD83D\uDE42'
		}, {
			symbol: '\uD83D\uDE43'
		}, {
			symbol: '\uD83D\uDE09'
		}, {
			symbol: '\uD83D\uDE0C'
		}, {
			symbol: '\uD83D\uDE0D'
		}, {
			symbol: '\uD83E\uDD70'
		}, {
			symbol: '\uD83D\uDE18'
		}, {
			symbol: '\uD83D\uDE17'
		}, {
			symbol: '\uD83D\uDE19'
		}, {
			symbol: '\uD83D\uDE1A'
		}, {
			symbol: '\uD83D\uDE0B'
		}, {
			symbol: '\uD83D\uDE1B'
		}, {
			symbol: '\uD83D\uDE1D'
		}, {
			symbol: '\uD83D\uDE1C'
		}, {
			symbol: '\uD83E\uDD2A'
		}, {
			symbol: '\uD83E\uDD28'
		}, {
			symbol: '\uD83E\uDDD0'
		}, {
			symbol: '\uD83E\uDD13'
		}, {
			symbol: '\uD83D\uDE0E'
		}, {
			symbol: '\uD83E\uDD29'
		}, {
			symbol: '\uD83E\uDD73'
		}, {
			symbol: '\uD83D\uDE0F'
		}, {
			symbol: '\uD83D\uDE12'
		}, {
			symbol: '\uD83D\uDE1E'
		}, {
			symbol: '\uD83D\uDE14'
		}, {
			symbol: '\uD83D\uDE1F'
		}, {
			symbol: '\uD83D\uDE15'
		}, {
			symbol: '\uD83D\uDE41'
		}, {
			symbol: '\uD83D\uDE23'
		}, {
			symbol: '\uD83D\uDE2B'
		}, {
			symbol: '\uD83D\uDE29'
		}, {
			symbol: '\uD83E\uDD7A'
		}, {
			symbol: '\uD83D\uDE22'
		}, {
			symbol: '\uD83D\uDE2D'
		}, {
			symbol: '\uD83D\uDE24'
		}, {
			symbol: '\uD83D\uDE20'
		}, {
			symbol: '\uD83D\uDE21'
		}, {
			symbol: '\uD83E\uDD2C'
		}, {
			symbol: '\uD83E\uDD2F'
		}, {
			symbol: '\uD83D\uDE33'
		}, {
			symbol: '\uD83E\uDD75'
		}, {
			symbol: '\uD83E\uDD76'
		}, {
			symbol: '\uD83D\uDE31'
		}, {
			symbol: '\uD83D\uDE28'
		}, {
			symbol: '\uD83D\uDE30'
		}, {
			symbol: '\uD83D\uDE25'
		}, {
			symbol: '\uD83D\uDE13'
		}, {
			symbol: '\uD83E\uDD17'
		}, {
			symbol: '\uD83E\uDD14'
		}, {
			symbol: '\uD83E\uDD2D'
		}, {
			symbol: '\uD83E\uDD2B'
		}, {
			symbol: '\uD83E\uDD25'
		}, {
			symbol: '\uD83D\uDE36'
		}, {
			symbol: '\uD83D\uDE10'
		}, {
			symbol: '\uD83D\uDE11'
		}, {
			symbol: '\uD83D\uDE2C'
		}, {
			symbol: '\uD83D\uDE44'
		}, {
			symbol: '\uD83D\uDE2F'
		}, {
			symbol: '\uD83D\uDE26'
		}, {
			symbol: '\uD83D\uDE27'
		}, {
			symbol: '\uD83D\uDE2E'
		}, {
			symbol: '\uD83D\uDE32'
		}, {
			symbol: '\uD83D\uDE34'
		}, {
			symbol: '\uD83E\uDD24'
		}, {
			symbol: '\uD83D\uDE2A'
		}, {
			symbol: '\uD83D\uDE35'
		}, {
			symbol: '\uD83E\uDD10'
		}, {
			symbol: '\uD83E\uDD74'
		}, {
			symbol: '\uD83E\uDD22'
		}, {
			symbol: '\uD83E\uDD2E'
		}, {
			symbol: '\uD83E\uDD27'
		}, {
			symbol: '\uD83D\uDE37'
		}, {
			symbol: '\uD83E\uDD12'
		}, {
			symbol: '\uD83E\uDD15'
		}, {
			symbol: '\uD83E\uDD11'
		}, {
			symbol: '\uD83E\uDD20'
		}, {
			symbol: '\uD83D\uDE08'
		}, {
			symbol: '\uD83D\uDC7F'
		}, {
			symbol: '\uD83D\uDC79'
		}, {
			symbol: '\uD83D\uDC7A'
		}, {
			symbol: '\uD83E\uDD21'
		}, {
			symbol: '\uD83D\uDCA9'
		}, {
			symbol: '\uD83D\uDC7B'
		}, {
			symbol: '\u2620\uFE0F'
		}, {
			symbol: '\uD83D\uDC80'
		}, {
			symbol: '\uD83D\uDC7D'
		}, {
			symbol: '\uD83D\uDC7E'
		}, {
			symbol: '\uD83E\uDD16'
		}, {
			symbol: '\uD83C\uDF83'
		}, {
			symbol: '\uD83D\uDE3A'
		}, {
			symbol: '\uD83D\uDE38'
		}, {
			symbol: '\uD83D\uDE39'
		}, {
			symbol: '\uD83D\uDE3B'
		}, {
			symbol: '\uD83D\uDE3C'
		}, {
			symbol: '\uD83D\uDE3D'
		}, {
			symbol: '\uD83D\uDE40'
		}, {
			symbol: '\uD83D\uDE3F'
		}, {
			symbol: '\uD83D\uDE3E'
		}, {
			symbol: '\uD83E\uDD32'
		}, {
			symbol: '\uD83D\uDC50'
		}, {
			symbol: '\uD83D\uDE4C'
		}, {
			symbol: '\uD83D\uDC4F'
		}, {
			symbol: '\uD83E\uDD1D'
		}, {
			symbol: '\uD83D\uDC4D'
		}, {
			symbol: '\uD83D\uDC4E'
		}, {
			symbol: '\uD83D\uDC4A'
		}, {
			symbol: '\u270A'
		}, {
			symbol: '\uD83E\uDD1B'
		}, {
			symbol: '\uD83E\uDD1C'
		}, {
			symbol: '\uD83E\uDD1E'
		}, {
			symbol: '\u270C\uFE0F'
		}, {
			symbol: '\uD83E\uDD1F'
		}, {
			symbol: '\uD83E\uDD18'
		}, {
			symbol: '\uD83D\uDC4C'
		}, {
			symbol: '\uD83D\uDC48'
		}, {
			symbol: '\uD83D\uDC49'
		}, {
			symbol: '\uD83D\uDC46'
		}, {
			symbol: '\uD83D\uDC47'
		}, {
			symbol: '\uD83E\uDD1A'
		}, {
			symbol: '\uD83D\uDD90\uFE0F'
		}, {
			symbol: '\uD83D\uDD96'
		}, {
			symbol: '\uD83D\uDC4B'
		}, {
			symbol: '\uD83E\uDD19'
		}, {
			symbol: '\uD83D\uDCAA'
		}, {
			symbol: '\uD83D\uDD95'
		}, {
			symbol: '\u270D\uFE0F'
		}, {
			symbol: '\uD83D\uDE4F'
		}, {
			symbol: '\uD83E\uDDB6'
		}, {
			symbol: '\uD83E\uDDB5'
		}, {
			symbol: '\uD83D\uDC84'
		}, {
			symbol: '\uD83D\uDC8B'
		}, {
			symbol: '\uD83D\uDC44'
		}, {
			symbol: '\uD83E\uDDB7'
		}, {
			symbol: '\uD83D\uDC45'
		}, {
			symbol: '\uD83D\uDC43'
		}, {
			symbol: '\uD83D\uDC63'
		}, {
			symbol: '\uD83D\uDC41\uFE0F'
		}, {
			symbol: '\uD83D\uDC40'
		}, {
			symbol: '\uD83E\uDDE0'
		}, {
			symbol: '\uD83D\uDDE3\uFE0F'
		}, {
			symbol: '\uD83D\uDC64'
		}, {
			symbol: '\uD83D\uDC65'
		}, {
			symbol: '\uD83D\uDC76'
		}, {
			symbol: '\uD83D\uDC67'
		}, {
			symbol: '\uD83E\uDDD2'
		}, {
			symbol: '\uD83D\uDC66'
		}, {
			symbol: '\uD83D\uDC69'
		}, {
			symbol: '\uD83E\uDDD1'
		}, {
			symbol: '\uD83D\uDC68'
		}, {
			symbol: '\uD83D\uDC71'
		}, {
			symbol: '\uD83E\uDDD4'
		}, {
			symbol: '\uD83D\uDC75'
		}, {
			symbol: '\uD83E\uDDD3'
		}, {
			symbol: '\uD83D\uDC74'
		}, {
			symbol: '\uD83D\uDC72'
		}, {
			symbol: '\uD83D\uDC73'
		}, {
			symbol: '\uD83E\uDDD5'
		}, {
			symbol: '\uD83D\uDC6E'
		}, {
			symbol: '\uD83D\uDC77'
		}, {
			symbol: '\uD83D\uDC82'
		}, {
			symbol: '\uD83D\uDD75\uFE0F'
		}, {
			symbol: '\u2695\uFE0F'
		}, {
			symbol: '\uD83C\uDF3E'
		}, {
			symbol: '\uD83C\uDF73'
		}, {
			symbol: '\uD83C\uDF93'
		}, {
			symbol: '\uD83C\uDFA4'
		}, {
			symbol: '\uD83C\uDFEB'
		}, {
			symbol: '\uD83C\uDFED'
		}, {
			symbol: '\uD83D\uDCBB'
		}, {
			symbol: '\uD83D\uDCBC'
		}, {
			symbol: '\uD83D\uDC69'
		}, {
			symbol: '\u2764\uFE0F'
		}, {
			symbol: '\uD83D\uDD27'
		}, {
			symbol: '\uD83D\uDD2C'
		}, {
			symbol: '\uD83C\uDFA8'
		}, {
			symbol: '\uD83D\uDE92'
		}, {
			symbol: '\uD83D\uDE80'
		}, {
			symbol: '\uD83D\uDC70'
		}, {
			symbol: '\uD83E\uDD35'
		}, {
			symbol: '\uD83D\uDC78'
		}, {
			symbol: '\uD83E\uDD34'
		}, {
			symbol: '\uD83E\uDDB8'
		}, {
			symbol: '\uD83E\uDDB9'
		}, {
			symbol: '\uD83E\uDD36'
		}, {
			symbol: '\uD83C\uDF85'
		}, {
			symbol: '\uD83E\uDDD9'
		}, {
			symbol: '\uD83E\uDDDD'
		}, {
			symbol: '\uD83E\uDDDB'
		}, {
			symbol: '\uD83E\uDDDF'
		}, {
			symbol: '\uD83E\uDDDE'
		}, {
			symbol: '\uD83E\uDDDC'
		}, {
			symbol: '\uD83E\uDDDA'
		}, {
			symbol: '\uD83D\uDC7C'
		}, {
			symbol: '\uD83E\uDD30'
		}, {
			symbol: '\uD83E\uDD31'
		}, {
			symbol: '\uD83D\uDE47'
		}, {
			symbol: '\uD83D\uDC81'
		}, {
			symbol: '\uD83D\uDE45'
		}, {
			symbol: '\uD83D\uDE46'
		}, {
			symbol: '\uD83D\uDE4B'
		}, {
			symbol: '\uD83E\uDD26'
		}, {
			symbol: '\uD83E\uDD37'
		}, {
			symbol: '\uD83D\uDE4E'
		}, {
			symbol: '\uD83D\uDE4D'
		}, {
			symbol: '\uD83D\uDC87'
		}, {
			symbol: '\uD83D\uDC86'
		}, {
			symbol: '\uD83E\uDDD6'
		}, {
			symbol: '\uD83D\uDC85'
		}, {
			symbol: '\uD83E\uDD33'
		}, {
			symbol: '\uD83D\uDC83'
		}, {
			symbol: '\uD83D\uDD7A'
		}, {
			symbol: '\uD83D\uDC6F'
		}, {
			symbol: '\uD83D\uDD74\uFE0F'
		}, {
			symbol: '\uD83D\uDEB6'
		}, {
			symbol: '\uD83C\uDFC3'
		}, {
			symbol: '\uD83D\uDC6B'
		}, {
			symbol: '\uD83D\uDC6D'
		}, {
			symbol: '\uD83D\uDC6C'
		}, {
			symbol: '\uD83D\uDC91'
		}, {
			symbol: '\uD83D\uDC8F'
		}, {
			symbol: '\uD83D\uDC6A'
		}, {
			symbol: '\uD83E\uDDF6'
		}, {
			symbol: '\uD83E\uDDF5'
		}, {
			symbol: '\uD83E\uDDE5'
		}, {
			symbol: '\uD83E\uDD7C'
		}, {
			symbol: '\uD83D\uDC5A'
		}, {
			symbol: '\uD83D\uDC55'
		}, {
			symbol: '\uD83D\uDC56'
		}, {
			symbol: '\uD83D\uDC54'
		}, {
			symbol: '\uD83D\uDC57'
		}, {
			symbol: '\uD83D\uDC59'
		}, {
			symbol: '\uD83D\uDC58'
		}, {
			symbol: '\uD83E\uDD7F'
		}, {
			symbol: '\uD83D\uDC60'
		}, {
			symbol: '\uD83D\uDC61'
		}, {
			symbol: '\uD83D\uDC62'
		}, {
			symbol: '\uD83D\uDC5E'
		}, {
			symbol: '\uD83D\uDC5F'
		}, {
			symbol: '\uD83E\uDD7E'
		}, {
			symbol: '\uD83E\uDDE6'
		}, {
			symbol: '\uD83E\uDDE4'
		}, {
			symbol: '\uD83E\uDDE3'
		}, {
			symbol: '\uD83C\uDFA9'
		}, {
			symbol: '\uD83E\uDDE2'
		}, {
			symbol: '\uD83D\uDC52'
		}, {
			symbol: '\uD83C\uDF93'
		}, {
			symbol: '\u26D1\uFE0F'
		}, {
			symbol: '\uD83D\uDC51'
		}, {
			symbol: '\uD83D\uDC8D'
		}, {
			symbol: '\uD83D\uDC5D'
		}, {
			symbol: '\uD83D\uDC5B'
		}, {
			symbol: '\uD83D\uDC5C'
		}, {
			symbol: '\uD83D\uDCBC'
		}, {
			symbol: '\uD83C\uDF92'
		}, {
			symbol: '\uD83E\uDDF3'
		}, {
			symbol: '\uD83D\uDC53'
		}, {
			symbol: '\uD83D\uDD76\uFE0F'
		}, {
			symbol: '\uD83E\uDD7D'
		}, {
			symbol: '\uD83C\uDF02'
		}]
	}, {
		id: 2,
		code: 'ANIMALS',
		showForWindows: true,
		emoji: [{
			symbol: '\uD83D\uDC36'
		}, {
			symbol: '\uD83D\uDC31'
		}, {
			symbol: '\uD83D\uDC2D'
		}, {
			symbol: '\uD83D\uDC39'
		}, {
			symbol: '\uD83D\uDC30'
		}, {
			symbol: '\uD83E\uDD8A'
		}, {
			symbol: '\uD83D\uDC3B'
		}, {
			symbol: '\uD83D\uDC3C'
		}, {
			symbol: '\uD83D\uDC28'
		}, {
			symbol: '\uD83D\uDC2F'
		}, {
			symbol: '\uD83E\uDD81'
		}, {
			symbol: '\uD83D\uDC2E'
		}, {
			symbol: '\uD83D\uDC37'
		}, {
			symbol: '\uD83D\uDC3D'
		}, {
			symbol: '\uD83D\uDC38'
		}, {
			symbol: '\uD83D\uDC35'
		}, {
			symbol: '\uD83D\uDE48'
		}, {
			symbol: '\uD83D\uDE49'
		}, {
			symbol: '\uD83D\uDE4A'
		}, {
			symbol: '\uD83D\uDC12'
		}, {
			symbol: '\uD83D\uDC14'
		}, {
			symbol: '\uD83D\uDC27'
		}, {
			symbol: '\uD83D\uDC26'
		}, {
			symbol: '\uD83D\uDC24'
		}, {
			symbol: '\uD83D\uDC23'
		}, {
			symbol: '\uD83D\uDC25'
		}, {
			symbol: '\uD83E\uDD86'
		}, {
			symbol: '\uD83E\uDD85'
		}, {
			symbol: '\uD83E\uDD89'
		}, {
			symbol: '\uD83E\uDD87'
		}, {
			symbol: '\uD83D\uDC3A'
		}, {
			symbol: '\uD83D\uDC17'
		}, {
			symbol: '\uD83D\uDC34'
		}, {
			symbol: '\uD83E\uDD84'
		}, {
			symbol: '\uD83D\uDC1D'
		}, {
			symbol: '\uD83D\uDC1B'
		}, {
			symbol: '\uD83E\uDD8B'
		}, {
			symbol: '\uD83D\uDC0C'
		}, {
			symbol: '\uD83D\uDC1E'
		}, {
			symbol: '\uD83D\uDC1C'
		}, {
			symbol: '\uD83E\uDD9F'
		}, {
			symbol: '\uD83E\uDD97'
		}, {
			symbol: '\uD83D\uDD77\uFE0F'
		}, {
			symbol: '\uD83D\uDD78\uFE0F'
		}, {
			symbol: '\uD83E\uDD82'
		}, {
			symbol: '\uD83D\uDC22'
		}, {
			symbol: '\uD83D\uDC0D'
		}, {
			symbol: '\uD83E\uDD8E'
		}, {
			symbol: '\uD83E\uDD96'
		}, {
			symbol: '\uD83E\uDD95'
		}, {
			symbol: '\uD83D\uDC19'
		}, {
			symbol: '\uD83E\uDD91'
		}, {
			symbol: '\uD83E\uDD90'
		}, {
			symbol: '\uD83E\uDD9E'
		}, {
			symbol: '\uD83E\uDD80'
		}, {
			symbol: '\uD83D\uDC21'
		}, {
			symbol: '\uD83D\uDC20'
		}, {
			symbol: '\uD83D\uDC1F'
		}, {
			symbol: '\uD83D\uDC2C'
		}, {
			symbol: '\uD83D\uDC33'
		}, {
			symbol: '\uD83D\uDC0B'
		}, {
			symbol: '\uD83E\uDD88'
		}, {
			symbol: '\uD83D\uDC0A'
		}, {
			symbol: '\uD83D\uDC05'
		}, {
			symbol: '\uD83D\uDC06'
		}, {
			symbol: '\uD83E\uDD93'
		}, {
			symbol: '\uD83E\uDD8D'
		}, {
			symbol: '\uD83D\uDC18'
		}, {
			symbol: '\uD83E\uDD9B'
		}, {
			symbol: '\uD83E\uDD8F'
		}, {
			symbol: '\uD83D\uDC2A'
		}, {
			symbol: '\uD83D\uDC2B'
		}, {
			symbol: '\uD83E\uDD92'
		}, {
			symbol: '\uD83E\uDD98'
		}, {
			symbol: '\uD83D\uDC03'
		}, {
			symbol: '\uD83D\uDC02'
		}, {
			symbol: '\uD83D\uDC04'
		}, {
			symbol: '\uD83D\uDC0E'
		}, {
			symbol: '\uD83D\uDC16'
		}, {
			symbol: '\uD83D\uDC0F'
		}, {
			symbol: '\uD83D\uDC11'
		}, {
			symbol: '\uD83E\uDD99'
		}, {
			symbol: '\uD83D\uDC10'
		}, {
			symbol: '\uD83E\uDD8C'
		}, {
			symbol: '\uD83D\uDC15'
		}, {
			symbol: '\uD83D\uDC29'
		}, {
			symbol: '\uD83D\uDC08'
		}, {
			symbol: '\uD83D\uDC13'
		}, {
			symbol: '\uD83E\uDD83'
		}, {
			symbol: '\uD83E\uDD9A'
		}, {
			symbol: '\uD83E\uDD9C'
		}, {
			symbol: '\uD83E\uDDA2'
		}, {
			symbol: '\uD83D\uDD4A\uFE0F'
		}, {
			symbol: '\uD83D\uDC07'
		}, {
			symbol: '\uD83E\uDD9D'
		}, {
			symbol: '\uD83E\uDDA1'
		}, {
			symbol: '\uD83D\uDC01'
		}, {
			symbol: '\uD83D\uDC00'
		}, {
			symbol: '\uD83D\uDC3F\uFE0F'
		}, {
			symbol: '\uD83E\uDD94'
		}, {
			symbol: '\uD83D\uDC3E'
		}, {
			symbol: '\uD83D\uDC09'
		}, {
			symbol: '\uD83D\uDC32'
		}, {
			symbol: '\uD83C\uDF35'
		}, {
			symbol: '\uD83C\uDF84'
		}, {
			symbol: '\uD83C\uDF32'
		}, {
			symbol: '\uD83C\uDF33'
		}, {
			symbol: '\uD83C\uDF34'
		}, {
			symbol: '\uD83C\uDF31'
		}, {
			symbol: '\uD83C\uDF3F'
		}, {
			symbol: '\u2618\uFE0F'
		}, {
			symbol: '\uD83C\uDF40'
		}, {
			symbol: '\uD83C\uDF8D'
		}, {
			symbol: '\uD83C\uDF8B'
		}, {
			symbol: '\uD83C\uDF43'
		}, {
			symbol: '\uD83C\uDF42'
		}, {
			symbol: '\uD83C\uDF41'
		}, {
			symbol: '\uD83C\uDF44'
		}, {
			symbol: '\uD83D\uDC1A'
		}, {
			symbol: '\uD83C\uDF3E'
		}, {
			symbol: '\uD83D\uDC90'
		}, {
			symbol: '\uD83C\uDF37'
		}, {
			symbol: '\uD83C\uDF39'
		}, {
			symbol: '\uD83E\uDD40'
		}, {
			symbol: '\uD83C\uDF3A'
		}, {
			symbol: '\uD83C\uDF38'
		}, {
			symbol: '\uD83C\uDF3C'
		}, {
			symbol: '\uD83C\uDF3B'
		}, {
			symbol: '\uD83C\uDF1E'
		}, {
			symbol: '\uD83C\uDF1D'
		}, {
			symbol: '\uD83C\uDF1B'
		}, {
			symbol: '\uD83C\uDF1C'
		}, {
			symbol: '\uD83C\uDF1A'
		}, {
			symbol: '\uD83C\uDF15'
		}, {
			symbol: '\uD83C\uDF16'
		}, {
			symbol: '\uD83C\uDF17'
		}, {
			symbol: '\uD83C\uDF18'
		}, {
			symbol: '\uD83C\uDF11'
		}, {
			symbol: '\uD83C\uDF12'
		}, {
			symbol: '\uD83C\uDF13'
		}, {
			symbol: '\uD83C\uDF14'
		}, {
			symbol: '\uD83C\uDF19'
		}, {
			symbol: '\uD83C\uDF0E'
		}, {
			symbol: '\uD83C\uDF0D'
		}, {
			symbol: '\uD83C\uDF0F'
		}, {
			symbol: '\uD83D\uDCAB'
		}, {
			symbol: '\u2B50'
		}, {
			symbol: '\uD83C\uDF1F'
		}, {
			symbol: '\u2728'
		}, {
			symbol: '\u26A1'
		}, {
			symbol: '\u2604\uFE0F'
		}, {
			symbol: '\uD83D\uDCA5'
		}, {
			symbol: '\uD83D\uDD25'
		}, {
			symbol: '\uD83C\uDF2A\uFE0F'
		}, {
			symbol: '\uD83C\uDF08'
		}, {
			symbol: '\u2600\uFE0F'
		}, {
			symbol: '\uD83C\uDF24\uFE0F'
		}, {
			symbol: '\uD83C\uDF25\uFE0F'
		}, {
			symbol: '\uD83C\uDF26\uFE0F'
		}, {
			symbol: '\uD83C\uDF27\uFE0F'
		}, {
			symbol: '\uD83C\uDF29\uFE0F'
		}, {
			symbol: '\uD83C\uDF28\uFE0F'
		}, {
			symbol: '\u2744\uFE0F'
		}, {
			symbol: '\u2603\uFE0F'
		}, {
			symbol: '\u26C4'
		}, {
			symbol: '\uD83C\uDF2C\uFE0F'
		}, {
			symbol: '\uD83D\uDCA8'
		}, {
			symbol: '\uD83D\uDCA7'
		}, {
			symbol: '\uD83D\uDCA6'
		}, {
			symbol: '\u2614'
		}, {
			symbol: '\u2602\uFE0F'
		}, {
			symbol: '\uD83C\uDF0A'
		}, {
			symbol: '\uD83C\uDF2B\uFE0F'
		}]
	}, {
		id: 3,
		code: 'FOOD',
		showForWindows: true,
		emoji: [{
			symbol: '\uD83C\uDF4F'
		}, {
			symbol: '\uD83C\uDF4E'
		}, {
			symbol: '\uD83C\uDF50'
		}, {
			symbol: '\uD83C\uDF4A'
		}, {
			symbol: '\uD83C\uDF4B'
		}, {
			symbol: '\uD83C\uDF4C'
		}, {
			symbol: '\uD83C\uDF49'
		}, {
			symbol: '\uD83C\uDF47'
		}, {
			symbol: '\uD83C\uDF53'
		}, {
			symbol: '\uD83C\uDF48'
		}, {
			symbol: '\uD83C\uDF52'
		}, {
			symbol: '\uD83C\uDF51'
		}, {
			symbol: '\uD83E\uDD6D'
		}, {
			symbol: '\uD83C\uDF4D'
		}, {
			symbol: '\uD83E\uDD65'
		}, {
			symbol: '\uD83E\uDD5D'
		}, {
			symbol: '\uD83C\uDF45'
		}, {
			symbol: '\uD83C\uDF46'
		}, {
			symbol: '\uD83E\uDD51'
		}, {
			symbol: '\uD83E\uDD66'
		}, {
			symbol: '\uD83E\uDD6C'
		}, {
			symbol: '\uD83E\uDD52'
		}, {
			symbol: '\uD83C\uDF36\uFE0F'
		}, {
			symbol: '\uD83C\uDF3D'
		}, {
			symbol: '\uD83E\uDD55'
		}, {
			symbol: '\uD83E\uDD54'
		}, {
			symbol: '\uD83C\uDF60'
		}, {
			symbol: '\uD83E\uDD50'
		}, {
			symbol: '\uD83E\uDD6F'
		}, {
			symbol: '\uD83C\uDF5E'
		}, {
			symbol: '\uD83E\uDD56'
		}, {
			symbol: '\uD83E\uDD68'
		}, {
			symbol: '\uD83E\uDDC0'
		}, {
			symbol: '\uD83E\uDD5A'
		}, {
			symbol: '\uD83C\uDF73'
		}, {
			symbol: '\uD83E\uDD5E'
		}, {
			symbol: '\uD83E\uDD53'
		}, {
			symbol: '\uD83E\uDD69'
		}, {
			symbol: '\uD83C\uDF57'
		}, {
			symbol: '\uD83C\uDF56'
		}, {
			symbol: '\uD83E\uDDB4'
		}, {
			symbol: '\uD83C\uDF2D'
		}, {
			symbol: '\uD83C\uDF54'
		}, {
			symbol: '\uD83C\uDF5F'
		}, {
			symbol: '\uD83C\uDF55'
		}, {
			symbol: '\uD83E\uDD6A'
		}, {
			symbol: '\uD83E\uDD59'
		}, {
			symbol: '\uD83C\uDF2E'
		}, {
			symbol: '\uD83C\uDF2F'
		}, {
			symbol: '\uD83E\uDD57'
		}, {
			symbol: '\uD83E\uDD58'
		}, {
			symbol: '\uD83E\uDD6B'
		}, {
			symbol: '\uD83C\uDF5D'
		}, {
			symbol: '\uD83C\uDF5C'
		}, {
			symbol: '\uD83C\uDF72'
		}, {
			symbol: '\uD83C\uDF5B'
		}, {
			symbol: '\uD83C\uDF63'
		}, {
			symbol: '\uD83C\uDF71'
		}, {
			symbol: '\uD83E\uDD5F'
		}, {
			symbol: '\uD83C\uDF64'
		}, {
			symbol: '\uD83C\uDF59'
		}, {
			symbol: '\uD83C\uDF5A'
		}, {
			symbol: '\uD83C\uDF58'
		}, {
			symbol: '\uD83C\uDF65'
		}, {
			symbol: '\uD83E\uDD60'
		}, {
			symbol: '\uD83E\uDD6E'
		}, {
			symbol: '\uD83C\uDF62'
		}, {
			symbol: '\uD83C\uDF61'
		}, {
			symbol: '\uD83C\uDF67'
		}, {
			symbol: '\uD83C\uDF68'
		}, {
			symbol: '\uD83C\uDF66'
		}, {
			symbol: '\uD83E\uDD67'
		}, {
			symbol: '\uD83E\uDDC1'
		}, {
			symbol: '\uD83C\uDF70'
		}, {
			symbol: '\uD83C\uDF82'
		}, {
			symbol: '\uD83C\uDF6E'
		}, {
			symbol: '\uD83C\uDF6D'
		}, {
			symbol: '\uD83C\uDF6C'
		}, {
			symbol: '\uD83C\uDF6B'
		}, {
			symbol: '\uD83C\uDF7F'
		}, {
			symbol: '\uD83C\uDF69'
		}, {
			symbol: '\uD83C\uDF6A'
		}, {
			symbol: '\uD83C\uDF30'
		}, {
			symbol: '\uD83E\uDD5C'
		}, {
			symbol: '\uD83C\uDF6F'
		}, {
			symbol: '\uD83E\uDD5B'
		}, {
			symbol: '\uD83C\uDF7C'
		}, {
			symbol: '\u2615'
		}, {
			symbol: '\uD83C\uDF75'
		}, {
			symbol: '\uD83E\uDD64'
		}, {
			symbol: '\uD83C\uDF76'
		}, {
			symbol: '\uD83C\uDF7A'
		}, {
			symbol: '\uD83C\uDF7B'
		}, {
			symbol: '\uD83E\uDD42'
		}, {
			symbol: '\uD83C\uDF77'
		}, {
			symbol: '\uD83E\uDD43'
		}, {
			symbol: '\uD83C\uDF78'
		}, {
			symbol: '\uD83C\uDF79'
		}, {
			symbol: '\uD83C\uDF7E'
		}, {
			symbol: '\uD83E\uDD44'
		}, {
			symbol: '\uD83C\uDF74'
		}, {
			symbol: '\uD83C\uDF7D\uFE0F'
		}, {
			symbol: '\uD83E\uDD63'
		}, {
			symbol: '\uD83E\uDD61'
		}, {
			symbol: '\uD83E\uDD62'
		}, {
			symbol: '\uD83E\uDDC2'
		}]
	}, {
		id: 4,
		code: 'HOBBY',
		showForWindows: true,
		emoji: [{
			symbol: '\u26BD'
		}, {
			symbol: '\uD83C\uDFC0'
		}, {
			symbol: '\uD83C\uDFC8'
		}, {
			symbol: '\u26BE'
		}, {
			symbol: '\uD83E\uDD4E'
		}, {
			symbol: '\uD83C\uDFBE'
		}, {
			symbol: '\uD83C\uDFD0'
		}, {
			symbol: '\uD83C\uDFC9'
		}, {
			symbol: '\uD83E\uDD4F'
		}, {
			symbol: '\uD83C\uDFB1'
		}, {
			symbol: '\uD83C\uDFD3'
		}, {
			symbol: '\uD83C\uDFF8'
		}, {
			symbol: '\uD83C\uDFD2'
		}, {
			symbol: '\uD83C\uDFD1'
		}, {
			symbol: '\uD83E\uDD4D'
		}, {
			symbol: '\uD83C\uDFCF'
		}, {
			symbol: '\uD83E\uDD45'
		}, {
			symbol: '\u26F3'
		}, {
			symbol: '\uD83C\uDFF9'
		}, {
			symbol: '\uD83C\uDFA3'
		}, {
			symbol: '\uD83E\uDD4A'
		}, {
			symbol: '\uD83E\uDD4B'
		}, {
			symbol: '\uD83C\uDFBD'
		}, {
			symbol: '\uD83D\uDEF9'
		}, {
			symbol: '\uD83D\uDEF7'
		}, {
			symbol: '\u26F8\uFE0F'
		}, {
			symbol: '\uD83E\uDD4C'
		}, {
			symbol: '\uD83C\uDFBF'
		}, {
			symbol: '\u26F7\uFE0F'
		}, {
			symbol: '\uD83C\uDFC2'
		}, {
			symbol: '\uD83C\uDFCB\uFE0F'
		}, {
			symbol: '\uD83E\uDD3C'
		}, {
			symbol: '\uD83E\uDD38'
		}, {
			symbol: '\u26F9\uFE0F'
		}, {
			symbol: '\uD83E\uDD3A'
		}, {
			symbol: '\uD83E\uDD3E'
		}, {
			symbol: '\uD83C\uDFCC\uFE0F'
		}, {
			symbol: '\uD83C\uDFC7'
		}, {
			symbol: '\uD83E\uDDD8'
		}, {
			symbol: '\uD83C\uDFC4'
		}, {
			symbol: '\uD83C\uDFCA'
		}, {
			symbol: '\uD83E\uDD3D'
		}, {
			symbol: '\uD83D\uDEA3'
		}, {
			symbol: '\uD83E\uDDD7'
		}, {
			symbol: '\uD83D\uDEB5'
		}, {
			symbol: '\uD83D\uDEB4'
		}, {
			symbol: '\uD83C\uDFC6'
		}, {
			symbol: '\uD83E\uDD47'
		}, {
			symbol: '\uD83E\uDD48'
		}, {
			symbol: '\uD83E\uDD49'
		}, {
			symbol: '\uD83C\uDFC5'
		}, {
			symbol: '\uD83C\uDF96\uFE0F'
		}, {
			symbol: '\uD83C\uDFF5\uFE0F'
		}, {
			symbol: '\uD83C\uDF97\uFE0F'
		}, {
			symbol: '\uD83C\uDFAB'
		}, {
			symbol: '\uD83C\uDF9F\uFE0F'
		}, {
			symbol: '\uD83C\uDFAA'
		}, {
			symbol: '\uD83E\uDD39'
		}, {
			symbol: '\uD83C\uDFAD'
		}, {
			symbol: '\uD83C\uDFA8'
		}, {
			symbol: '\uD83C\uDFAC'
		}, {
			symbol: '\uD83C\uDFA4'
		}, {
			symbol: '\uD83C\uDFA7'
		}, {
			symbol: '\uD83C\uDFBC'
		}, {
			symbol: '\uD83C\uDFB9'
		}, {
			symbol: '\uD83E\uDD41'
		}, {
			symbol: '\uD83C\uDFB7'
		}, {
			symbol: '\uD83C\uDFBA'
		}, {
			symbol: '\uD83C\uDFB8'
		}, {
			symbol: '\uD83C\uDFBB'
		}, {
			symbol: '\uD83C\uDFB2'
		}, {
			symbol: '\u265F\uFE0F'
		}, {
			symbol: '\uD83C\uDFAF'
		}, {
			symbol: '\uD83C\uDFB3'
		}, {
			symbol: '\uD83C\uDFAE'
		}, {
			symbol: '\uD83C\uDFB0'
		}, {
			symbol: '\uD83E\uDDE9'
		}]
	}, {
		id: 5,
		code: 'TRAVEL',
		showForWindows: true,
		emoji: [{
			symbol: '\uD83D\uDE97'
		}, {
			symbol: '\uD83D\uDE95'
		}, {
			symbol: '\uD83D\uDE99'
		}, {
			symbol: '\uD83D\uDE8C'
		}, {
			symbol: '\uD83D\uDE8E'
		}, {
			symbol: '\uD83C\uDFCE\uFE0F'
		}, {
			symbol: '\uD83D\uDE93'
		}, {
			symbol: '\uD83D\uDE91'
		}, {
			symbol: '\uD83D\uDE92'
		}, {
			symbol: '\uD83D\uDE90'
		}, {
			symbol: '\uD83D\uDE9A'
		}, {
			symbol: '\uD83D\uDE9B'
		}, {
			symbol: '\uD83D\uDE9C'
		}, {
			symbol: '\uD83D\uDEF4'
		}, {
			symbol: '\uD83D\uDEB2'
		}, {
			symbol: '\uD83D\uDEF5'
		}, {
			symbol: '\uD83C\uDFCD\uFE0F'
		}, {
			symbol: '\uD83D\uDEA8'
		}, {
			symbol: '\uD83D\uDE94'
		}, {
			symbol: '\uD83D\uDE8D'
		}, {
			symbol: '\uD83D\uDE98'
		}, {
			symbol: '\uD83D\uDE96'
		}, {
			symbol: '\uD83D\uDEA1'
		}, {
			symbol: '\uD83D\uDEA0'
		}, {
			symbol: '\uD83D\uDE9F'
		}, {
			symbol: '\uD83D\uDE83'
		}, {
			symbol: '\uD83D\uDE8B'
		}, {
			symbol: '\uD83D\uDE9E'
		}, {
			symbol: '\uD83D\uDE9D'
		}, {
			symbol: '\uD83D\uDE84'
		}, {
			symbol: '\uD83D\uDE85'
		}, {
			symbol: '\uD83D\uDE88'
		}, {
			symbol: '\uD83D\uDE82'
		}, {
			symbol: '\uD83D\uDE86'
		}, {
			symbol: '\uD83D\uDE87'
		}, {
			symbol: '\uD83D\uDE8A'
		}, {
			symbol: '\uD83D\uDE89'
		}, {
			symbol: '\u2708\uFE0F'
		}, {
			symbol: '\uD83D\uDEEB'
		}, {
			symbol: '\uD83D\uDEEC'
		}, {
			symbol: '\uD83D\uDEE9\uFE0F'
		}, {
			symbol: '\uD83D\uDCBA'
		}, {
			symbol: '\uD83D\uDEF0\uFE0F'
		}, {
			symbol: '\uD83D\uDE80'
		}, {
			symbol: '\uD83D\uDEF8'
		}, {
			symbol: '\uD83D\uDE81'
		}, {
			symbol: '\uD83D\uDEF6'
		}, {
			symbol: '\u26F5'
		}, {
			symbol: '\uD83D\uDEA4'
		}, {
			symbol: '\uD83D\uDEE5\uFE0F'
		}, {
			symbol: '\uD83D\uDEF3\uFE0F'
		}, {
			symbol: '\u26F4\uFE0F'
		}, {
			symbol: '\uD83D\uDEA2'
		}, {
			symbol: '\u2693'
		}, {
			symbol: '\u26FD'
		}, {
			symbol: '\uD83D\uDEA7'
		}, {
			symbol: '\uD83D\uDEA6'
		}, {
			symbol: '\uD83D\uDEA5'
		}, {
			symbol: '\uD83D\uDE8F'
		}, {
			symbol: '\uD83D\uDDFA\uFE0F'
		}, {
			symbol: '\uD83D\uDDFF'
		}, {
			symbol: '\uD83D\uDDFD'
		}, {
			symbol: '\uD83D\uDDFC'
		}, {
			symbol: '\uD83C\uDFF0'
		}, {
			symbol: '\uD83C\uDFEF'
		}, {
			symbol: '\uD83C\uDFDF\uFE0F'
		}, {
			symbol: '\uD83C\uDFA1'
		}, {
			symbol: '\uD83C\uDFA2'
		}, {
			symbol: '\uD83C\uDFA0'
		}, {
			symbol: '\u26F2'
		}, {
			symbol: '\u26F1\uFE0F'
		}, {
			symbol: '\uD83C\uDFD6\uFE0F'
		}, {
			symbol: '\uD83C\uDFDD\uFE0F'
		}, {
			symbol: '\uD83C\uDFDC\uFE0F'
		}, {
			symbol: '\uD83C\uDF0B'
		}, {
			symbol: '\u26F0\uFE0F'
		}, {
			symbol: '\uD83C\uDFD4\uFE0F'
		}, {
			symbol: '\uD83D\uDDFB'
		}, {
			symbol: '\uD83C\uDFD5\uFE0F'
		}, {
			symbol: '\u26FA'
		}, {
			symbol: '\uD83C\uDFE0'
		}, {
			symbol: '\uD83C\uDFE1'
		}, {
			symbol: '\uD83C\uDFD8\uFE0F'
		}, {
			symbol: '\uD83C\uDFDA\uFE0F'
		}, {
			symbol: '\uD83C\uDFD7\uFE0F'
		}, {
			symbol: '\uD83C\uDFED'
		}, {
			symbol: '\uD83C\uDFE2'
		}, {
			symbol: '\uD83C\uDFEC'
		}, {
			symbol: '\uD83C\uDFE3'
		}, {
			symbol: '\uD83C\uDFE4'
		}, {
			symbol: '\uD83C\uDFE5'
		}, {
			symbol: '\uD83C\uDFE6'
		}, {
			symbol: '\uD83C\uDFE8'
		}, {
			symbol: '\uD83C\uDFEA'
		}, {
			symbol: '\uD83C\uDFEB'
		}, {
			symbol: '\uD83C\uDFE9'
		}, {
			symbol: '\uD83D\uDC92'
		}, {
			symbol: '\uD83C\uDFDB\uFE0F'
		}, {
			symbol: '\u26EA'
		}, {
			symbol: '\uD83D\uDD4C'
		}, {
			symbol: '\uD83D\uDD4D'
		}, {
			symbol: '\uD83D\uDD4B'
		}, {
			symbol: '\u26E9\uFE0F'
		}, {
			symbol: '\uD83D\uDEE4\uFE0F'
		}, {
			symbol: '\uD83D\uDEE3\uFE0F'
		}, {
			symbol: '\uD83D\uDDFE'
		}, {
			symbol: '\uD83C\uDF91'
		}, {
			symbol: '\uD83C\uDFDE\uFE0F'
		}, {
			symbol: '\uD83C\uDF05'
		}, {
			symbol: '\uD83C\uDF04'
		}, {
			symbol: '\uD83C\uDF20'
		}, {
			symbol: '\uD83C\uDF87'
		}, {
			symbol: '\uD83C\uDF86'
		}, {
			symbol: '\uD83C\uDF07'
		}, {
			symbol: '\uD83C\uDF06'
		}, {
			symbol: '\uD83C\uDFD9\uFE0F'
		}, {
			symbol: '\uD83C\uDF03'
		}, {
			symbol: '\uD83C\uDF0C'
		}, {
			symbol: '\uD83C\uDF09'
		}, {
			symbol: '\uD83C\uDF01'
		}]
	}, {
		id: 6,
		code: 'OBJECTS',
		showForWindows: true,
		emoji: [{
			symbol: '\u231A'
		}, {
			symbol: '\uD83D\uDCF1'
		}, {
			symbol: '\uD83D\uDCF2'
		}, {
			symbol: '\uD83D\uDCBB'
		}, {
			symbol: '\u2328\uFE0F'
		}, {
			symbol: '\uD83D\uDDA5\uFE0F'
		}, {
			symbol: '\uD83D\uDDA8\uFE0F'
		}, {
			symbol: '\uD83D\uDDB1\uFE0F'
		}, {
			symbol: '\uD83D\uDDB2\uFE0F'
		}, {
			symbol: '\uD83D\uDD79\uFE0F'
		}, {
			symbol: '\uD83D\uDDDC\uFE0F'
		}, {
			symbol: '\uD83D\uDCBD'
		}, {
			symbol: '\uD83D\uDCBE'
		}, {
			symbol: '\uD83D\uDCBF'
		}, {
			symbol: '\uD83D\uDCC0'
		}, {
			symbol: '\uD83D\uDCFC'
		}, {
			symbol: '\uD83D\uDCF7'
		}, {
			symbol: '\uD83D\uDCF8'
		}, {
			symbol: '\uD83D\uDCF9'
		}, {
			symbol: '\uD83C\uDFA5'
		}, {
			symbol: '\uD83D\uDCFD\uFE0F'
		}, {
			symbol: '\uD83C\uDF9E\uFE0F'
		}, {
			symbol: '\uD83D\uDCDE'
		}, {
			symbol: '\u260E\uFE0F'
		}, {
			symbol: '\uD83D\uDCDF'
		}, {
			symbol: '\uD83D\uDCE0'
		}, {
			symbol: '\uD83D\uDCFA'
		}, {
			symbol: '\uD83D\uDCFB'
		}, {
			symbol: '\uD83C\uDF99\uFE0F'
		}, {
			symbol: '\uD83C\uDF9A\uFE0F'
		}, {
			symbol: '\uD83C\uDF9B\uFE0F'
		}, {
			symbol: '\uD83E\uDDED'
		}, {
			symbol: '\u23F1\uFE0F'
		}, {
			symbol: '\u23F2\uFE0F'
		}, {
			symbol: '\u23F0'
		}, {
			symbol: '\uD83D\uDD70\uFE0F'
		}, {
			symbol: '\u231B'
		}, {
			symbol: '\u23F3'
		}, {
			symbol: '\uD83D\uDCE1'
		}, {
			symbol: '\uD83D\uDD0B'
		}, {
			symbol: '\uD83D\uDD0C'
		}, {
			symbol: '\uD83D\uDCA1'
		}, {
			symbol: '\uD83D\uDD26'
		}, {
			symbol: '\uD83D\uDD6F\uFE0F'
		}, {
			symbol: '\uD83E\uDDEF'
		}, {
			symbol: '\uD83D\uDEE2\uFE0F'
		}, {
			symbol: '\uD83D\uDCB8'
		}, {
			symbol: '\uD83D\uDCB5'
		}, {
			symbol: '\uD83D\uDCB4'
		}, {
			symbol: '\uD83D\uDCB6'
		}, {
			symbol: '\uD83D\uDCB7'
		}, {
			symbol: '\uD83D\uDCB0'
		}, {
			symbol: '\uD83D\uDCB3'
		}, {
			symbol: '\uD83D\uDC8E'
		}, {
			symbol: '\u2696\uFE0F'
		}, {
			symbol: '\uD83E\uDDF0'
		}, {
			symbol: '\uD83D\uDD27'
		}, {
			symbol: '\uD83D\uDD28'
		}, {
			symbol: '\u2692\uFE0F'
		}, {
			symbol: '\uD83D\uDEE0\uFE0F'
		}, {
			symbol: '\u26CF\uFE0F'
		}, {
			symbol: '\uD83D\uDD29'
		}, {
			symbol: '\u2699\uFE0F'
		}, {
			symbol: '\uD83E\uDDF1'
		}, {
			symbol: '\u26D3\uFE0F'
		}, {
			symbol: '\uD83E\uDDF2'
		}, {
			symbol: '\uD83D\uDD2B'
		}, {
			symbol: '\uD83D\uDCA3'
		}, {
			symbol: '\uD83E\uDDE8'
		}, {
			symbol: '\uD83D\uDD2A'
		}, {
			symbol: '\uD83D\uDDE1\uFE0F'
		}, {
			symbol: '\u2694\uFE0F'
		}, {
			symbol: '\uD83D\uDEE1\uFE0F'
		}, {
			symbol: '\uD83D\uDEAC'
		}, {
			symbol: '\u26B0\uFE0F'
		}, {
			symbol: '\u26B1\uFE0F'
		}, {
			symbol: '\uD83C\uDFFA'
		}, {
			symbol: '\uD83D\uDD2E'
		}, {
			symbol: '\uD83D\uDCFF'
		}, {
			symbol: '\uD83E\uDDFF'
		}, {
			symbol: '\uD83D\uDC88'
		}, {
			symbol: '\u2697\uFE0F'
		}, {
			symbol: '\uD83D\uDD2D'
		}, {
			symbol: '\uD83D\uDD2C'
		}, {
			symbol: '\uD83D\uDD73\uFE0F'
		}, {
			symbol: '\uD83D\uDC8A'
		}, {
			symbol: '\uD83D\uDC89'
		}, {
			symbol: '\uD83E\uDDEC'
		}, {
			symbol: '\uD83E\uDDA0'
		}, {
			symbol: '\uD83E\uDDEB'
		}, {
			symbol: '\uD83E\uDDEA'
		}, {
			symbol: '\uD83C\uDF21\uFE0F'
		}, {
			symbol: '\uD83E\uDDF9'
		}, {
			symbol: '\uD83E\uDDFA'
		}, {
			symbol: '\uD83E\uDDFB'
		}, {
			symbol: '\uD83D\uDEBD'
		}, {
			symbol: '\uD83D\uDEB0'
		}, {
			symbol: '\uD83D\uDEBF'
		}, {
			symbol: '\uD83D\uDEC1'
		}, {
			symbol: '\uD83D\uDEC0'
		}, {
			symbol: '\uD83E\uDDFC'
		}, {
			symbol: '\uD83E\uDDFD'
		}, {
			symbol: '\uD83E\uDDF4'
		}, {
			symbol: '\uD83D\uDECE\uFE0F'
		}, {
			symbol: '\uD83D\uDD11'
		}, {
			symbol: '\uD83D\uDDDD\uFE0F'
		}, {
			symbol: '\uD83D\uDEAA'
		}, {
			symbol: '\uD83D\uDECB\uFE0F'
		}, {
			symbol: '\uD83D\uDECF\uFE0F'
		}, {
			symbol: '\uD83D\uDECC'
		}, {
			symbol: '\uD83E\uDDF8'
		}, {
			symbol: '\uD83D\uDDBC\uFE0F'
		}, {
			symbol: '\uD83D\uDECD\uFE0F'
		}, {
			symbol: '\uD83D\uDED2'
		}, {
			symbol: '\uD83C\uDF81'
		}, {
			symbol: '\uD83C\uDF88'
		}, {
			symbol: '\uD83C\uDF8F'
		}, {
			symbol: '\uD83C\uDF80'
		}, {
			symbol: '\uD83C\uDF8A'
		}, {
			symbol: '\uD83C\uDF89'
		}, {
			symbol: '\uD83C\uDF8E'
		}, {
			symbol: '\uD83C\uDFEE'
		}, {
			symbol: '\uD83C\uDF90'
		}, {
			symbol: '\uD83E\uDDE7'
		}, {
			symbol: '\u2709\uFE0F'
		}, {
			symbol: '\uD83D\uDCE9'
		}, {
			symbol: '\uD83D\uDCE8'
		}, {
			symbol: '\uD83D\uDCE7'
		}, {
			symbol: '\uD83D\uDC8C'
		}, {
			symbol: '\uD83D\uDCE5'
		}, {
			symbol: '\uD83D\uDCE4'
		}, {
			symbol: '\uD83D\uDCE6'
		}, {
			symbol: '\uD83C\uDFF7\uFE0F'
		}, {
			symbol: '\uD83D\uDCEA'
		}, {
			symbol: '\uD83D\uDCEB'
		}, {
			symbol: '\uD83D\uDCEC'
		}, {
			symbol: '\uD83D\uDCED'
		}, {
			symbol: '\uD83D\uDCEE'
		}, {
			symbol: '\uD83D\uDCEF'
		}, {
			symbol: '\uD83D\uDCDC'
		}, {
			symbol: '\uD83D\uDCC3'
		}, {
			symbol: '\uD83D\uDCC4'
		}, {
			symbol: '\uD83D\uDCD1'
		}, {
			symbol: '\uD83E\uDDFE'
		}, {
			symbol: '\uD83D\uDCCA'
		}, {
			symbol: '\uD83D\uDCC8'
		}, {
			symbol: '\uD83D\uDCC9'
		}, {
			symbol: '\uD83D\uDDD2\uFE0F'
		}, {
			symbol: '\uD83D\uDDD3\uFE0F'
		}, {
			symbol: '\uD83D\uDCC6'
		}, {
			symbol: '\uD83D\uDCC5'
		}, {
			symbol: '\uD83D\uDDD1\uFE0F'
		}, {
			symbol: '\uD83D\uDCC7'
		}, {
			symbol: '\uD83D\uDDC3\uFE0F'
		}, {
			symbol: '\uD83D\uDDF3\uFE0F'
		}, {
			symbol: '\uD83D\uDDC4\uFE0F'
		}, {
			symbol: '\uD83D\uDCCB'
		}, {
			symbol: '\uD83D\uDCC1'
		}, {
			symbol: '\uD83D\uDCC2'
		}, {
			symbol: '\uD83D\uDDC2\uFE0F'
		}, {
			symbol: '\uD83D\uDDDE\uFE0F'
		}, {
			symbol: '\uD83D\uDCF0'
		}, {
			symbol: '\uD83D\uDCD3'
		}, {
			symbol: '\uD83D\uDCD4'
		}, {
			symbol: '\uD83D\uDCD2'
		}, {
			symbol: '\uD83D\uDCD5'
		}, {
			symbol: '\uD83D\uDCD7'
		}, {
			symbol: '\uD83D\uDCD8'
		}, {
			symbol: '\uD83D\uDCD9'
		}, {
			symbol: '\uD83D\uDCDA'
		}, {
			symbol: '\uD83D\uDCD6'
		}, {
			symbol: '\uD83D\uDD16'
		}, {
			symbol: '\uD83E\uDDF7'
		}, {
			symbol: '\uD83D\uDD17'
		}, {
			symbol: '\uD83D\uDCCE'
		}, {
			symbol: '\uD83D\uDD87\uFE0F'
		}, {
			symbol: '\uD83D\uDCD0'
		}, {
			symbol: '\uD83D\uDCCF'
		}, {
			symbol: '\uD83D\uDCCC'
		}, {
			symbol: '\uD83D\uDCCD'
		}, {
			symbol: '\u2702\uFE0F'
		}, {
			symbol: '\uD83D\uDD8A\uFE0F'
		}, {
			symbol: '\uD83D\uDD8B\uFE0F'
		}, {
			symbol: '\u2712\uFE0F'
		}, {
			symbol: '\uD83D\uDD8C\uFE0F'
		}, {
			symbol: '\uD83D\uDD8D\uFE0F'
		}, {
			symbol: '\uD83D\uDCDD'
		}, {
			symbol: '\u270F\uFE0F'
		}, {
			symbol: '\uD83D\uDD0D'
		}, {
			symbol: '\uD83D\uDD0E'
		}, {
			symbol: '\uD83D\uDD0F'
		}, {
			symbol: '\uD83D\uDD10'
		}, {
			symbol: '\uD83D\uDD12'
		}, {
			symbol: '\uD83D\uDD13'
		}]
	}, {
		id: 7,
		code: 'SYMBOLS',
		showForWindows: true,
		emoji: [{
			symbol: '\u2764\uFE0F'
		}, {
			symbol: '\uD83E\uDDE1'
		}, {
			symbol: '\uD83D\uDC9B'
		}, {
			symbol: '\uD83D\uDC9A'
		}, {
			symbol: '\uD83D\uDC99'
		}, {
			symbol: '\uD83D\uDC9C'
		}, {
			symbol: '\uD83D\uDDA4'
		}, {
			symbol: '\uD83D\uDC94'
		}, {
			symbol: '\u2763\uFE0F'
		}, {
			symbol: '\uD83D\uDC95'
		}, {
			symbol: '\uD83D\uDC9E'
		}, {
			symbol: '\uD83D\uDC93'
		}, {
			symbol: '\uD83D\uDC97'
		}, {
			symbol: '\uD83D\uDC96'
		}, {
			symbol: '\uD83D\uDC98'
		}, {
			symbol: '\uD83D\uDC9D'
		}, {
			symbol: '\uD83D\uDC9F'
		}, {
			symbol: '\u262E\uFE0F'
		}, {
			symbol: '\u271D\uFE0F'
		}, {
			symbol: '\u262A\uFE0F'
		}, {
			symbol: '\uD83D\uDD49\uFE0F'
		}, {
			symbol: '\u2638\uFE0F'
		}, {
			symbol: '\u2721\uFE0F'
		}, {
			symbol: '\uD83D\uDD2F'
		}, {
			symbol: '\uD83D\uDD4E'
		}, {
			symbol: '\u262F\uFE0F'
		}, {
			symbol: '\u2626\uFE0F'
		}, {
			symbol: '\uD83D\uDED0'
		}, {
			symbol: '\u26CE'
		}, {
			symbol: '\u2648'
		}, {
			symbol: '\u2649'
		}, {
			symbol: '\u264A'
		}, {
			symbol: '\u264B'
		}, {
			symbol: '\u264C'
		}, {
			symbol: '\u264D'
		}, {
			symbol: '\u264E'
		}, {
			symbol: '\u264F'
		}, {
			symbol: '\u2650'
		}, {
			symbol: '\u2651'
		}, {
			symbol: '\u2652'
		}, {
			symbol: '\u2653'
		}, {
			symbol: '\uD83C\uDD94'
		}, {
			symbol: '\u269B\uFE0F'
		}, {
			symbol: '\uD83C\uDE51'
		}, {
			symbol: '\u2622\uFE0F'
		}, {
			symbol: '\u2623\uFE0F'
		}, {
			symbol: '\uD83D\uDCF4'
		}, {
			symbol: '\uD83D\uDCF3'
		}, {
			symbol: '\uD83C\uDE36'
		}, {
			symbol: '\uD83C\uDE1A'
		}, {
			symbol: '\uD83C\uDE38'
		}, {
			symbol: '\uD83C\uDE3A'
		}, {
			symbol: '\uD83C\uDE37\uFE0F'
		}, {
			symbol: '\u2734\uFE0F'
		}, {
			symbol: '\uD83C\uDD9A'
		}, {
			symbol: '\uD83D\uDCAE'
		}, {
			symbol: '\uD83C\uDE50'
		}, {
			symbol: '\u3299\uFE0F'
		}, {
			symbol: '\u3297\uFE0F'
		}, {
			symbol: '\uD83C\uDE34'
		}, {
			symbol: '\uD83C\uDE35'
		}, {
			symbol: '\uD83C\uDE39'
		}, {
			symbol: '\uD83C\uDE32'
		}, {
			symbol: '\uD83C\uDD70\uFE0F'
		}, {
			symbol: '\uD83C\uDD71\uFE0F'
		}, {
			symbol: '\uD83C\uDD8E'
		}, {
			symbol: '\uD83C\uDD91'
		}, {
			symbol: '\uD83C\uDD7E\uFE0F'
		}, {
			symbol: '\uD83C\uDD98'
		}, {
			symbol: '\u274C'
		}, {
			symbol: '\u2B55'
		}, {
			symbol: '\uD83D\uDED1'
		}, {
			symbol: '\u26D4'
		}, {
			symbol: '\uD83D\uDCDB'
		}, {
			symbol: '\uD83D\uDEAB'
		}, {
			symbol: '\uD83D\uDCAF'
		}, {
			symbol: '\uD83D\uDCA2'
		}, {
			symbol: '\u2668\uFE0F'
		}, {
			symbol: '\uD83D\uDEB7'
		}, {
			symbol: '\uD83D\uDEAF'
		}, {
			symbol: '\uD83D\uDEB3'
		}, {
			symbol: '\uD83D\uDEB1'
		}, {
			symbol: '\uD83D\uDD1E'
		}, {
			symbol: '\uD83D\uDCF5'
		}, {
			symbol: '\uD83D\uDEAD'
		}, {
			symbol: '\u2757'
		}, {
			symbol: '\u2755'
		}, {
			symbol: '\u2753'
		}, {
			symbol: '\u2754'
		}, {
			symbol: '\u203C\uFE0F'
		}, {
			symbol: '\u2049\uFE0F'
		}, {
			symbol: '\uD83D\uDD05'
		}, {
			symbol: '\uD83D\uDD06'
		}, {
			symbol: '\u303D\uFE0F'
		}, {
			symbol: '\u26A0\uFE0F'
		}, {
			symbol: '\uD83D\uDEB8'
		}, {
			symbol: '\uD83D\uDD31'
		}, {
			symbol: '\u269C\uFE0F'
		}, {
			symbol: '\uD83D\uDD30'
		}, {
			symbol: '\u267B\uFE0F'
		}, {
			symbol: '\u2705'
		}, {
			symbol: '\uD83C\uDE2F'
		}, {
			symbol: '\uD83D\uDCB9'
		}, {
			symbol: '\u2747\uFE0F'
		}, {
			symbol: '\u2733\uFE0F'
		}, {
			symbol: '\u274E'
		}, {
			symbol: '\uD83C\uDF10'
		}, {
			symbol: '\uD83D\uDCA0'
		}, {
			symbol: '\u24C2\uFE0F'
		}, {
			symbol: '\uD83C\uDF00'
		}, {
			symbol: '\uD83D\uDCA4'
		}, {
			symbol: '\uD83C\uDFE7'
		}, {
			symbol: '\uD83D\uDEBE'
		}, {
			symbol: '\u267F'
		}, {
			symbol: '\uD83C\uDD7F\uFE0F'
		}, {
			symbol: '\uD83C\uDE33'
		}, {
			symbol: '\uD83C\uDE02\uFE0F'
		}, {
			symbol: '\uD83D\uDEC2'
		}, {
			symbol: '\uD83D\uDEC3'
		}, {
			symbol: '\uD83D\uDEC4'
		}, {
			symbol: '\uD83D\uDEC5'
		}, {
			symbol: '\uD83D\uDEB9'
		}, {
			symbol: '\uD83D\uDEBA'
		}, {
			symbol: '\uD83D\uDEBC'
		}, {
			symbol: '\uD83D\uDEBB'
		}, {
			symbol: '\uD83D\uDEAE'
		}, {
			symbol: '\uD83C\uDFA6'
		}, {
			symbol: '\uD83D\uDCF6'
		}, {
			symbol: '\uD83C\uDE01'
		}, {
			symbol: '\uD83D\uDD23'
		}, {
			symbol: '\u2139\uFE0F'
		}, {
			symbol: '\uD83D\uDD24'
		}, {
			symbol: '\uD83D\uDD21'
		}, {
			symbol: '\uD83D\uDD20'
		}, {
			symbol: '\uD83C\uDD96'
		}, {
			symbol: '\uD83C\uDD97'
		}, {
			symbol: '\uD83C\uDD99'
		}, {
			symbol: '\uD83C\uDD92'
		}, {
			symbol: '\uD83C\uDD95'
		}, {
			symbol: '\uD83C\uDD93'
		}, {
			symbol: '\u0030'
		}, {
			symbol: '\u0031'
		}, {
			symbol: '\u0032'
		}, {
			symbol: '\u0033'
		}, {
			symbol: '\u0034'
		}, {
			symbol: '\u0035'
		}, {
			symbol: '\u0036'
		}, {
			symbol: '\u0037'
		}, {
			symbol: '\u0038'
		}, {
			symbol: '\u0039'
		}, {
			symbol: '\uD83D\uDD1F'
		}, {
			symbol: '\uD83D\uDD22'
		}, {
			symbol: '\u0023'
		}, {
			symbol: '\u002A'
		}, {
			symbol: '\u23CF\uFE0F'
		}, {
			symbol: '\u25B6\uFE0F'
		}, {
			symbol: '\u23F8\uFE0F'
		}, {
			symbol: '\u23EF\uFE0F'
		}, {
			symbol: '\u23F9\uFE0F'
		}, {
			symbol: '\u23FA\uFE0F'
		}, {
			symbol: '\u23ED\uFE0F'
		}, {
			symbol: '\u23EE\uFE0F'
		}, {
			symbol: '\u23E9'
		}, {
			symbol: '\u23EA'
		}, {
			symbol: '\u23EB'
		}, {
			symbol: '\u23EC'
		}, {
			symbol: '\u25C0\uFE0F'
		}, {
			symbol: '\uD83D\uDD3C'
		}, {
			symbol: '\uD83D\uDD3D'
		}, {
			symbol: '\u27A1\uFE0F'
		}, {
			symbol: '\u2B05\uFE0F'
		}, {
			symbol: '\u2B06\uFE0F'
		}, {
			symbol: '\u2B07\uFE0F'
		}, {
			symbol: '\u2197\uFE0F'
		}, {
			symbol: '\u2198\uFE0F'
		}, {
			symbol: '\u2199\uFE0F'
		}, {
			symbol: '\u2196\uFE0F'
		}, {
			symbol: '\u2195\uFE0F'
		}, {
			symbol: '\u2194\uFE0F'
		}, {
			symbol: '\u21AA\uFE0F'
		}, {
			symbol: '\u21A9\uFE0F'
		}, {
			symbol: '\u2934\uFE0F'
		}, {
			symbol: '\u2935\uFE0F'
		}, {
			symbol: '\uD83D\uDD00'
		}, {
			symbol: '\uD83D\uDD01'
		}, {
			symbol: '\uD83D\uDD02'
		}, {
			symbol: '\uD83D\uDD04'
		}, {
			symbol: '\uD83D\uDD03'
		}, {
			symbol: '\uD83C\uDFB5'
		}, {
			symbol: '\uD83C\uDFB6'
		}, {
			symbol: '\u2795'
		}, {
			symbol: '\u2796'
		}, {
			symbol: '\u2797'
		}, {
			symbol: '\u2716\uFE0F'
		}, {
			symbol: '\u267E\uFE0F'
		}, {
			symbol: '\uD83D\uDCB2'
		}, {
			symbol: '\uD83D\uDCB1'
		}, {
			symbol: '\u2122\uFE0F'
		}, {
			symbol: '\u00A9\uFE0F'
		}, {
			symbol: '\u00AE\uFE0F'
		}, {
			symbol: '\uD83D\uDC41\uFE0F'
		}, {
			symbol: '\uD83D\uDDE8\uFE0F'
		}, {
			symbol: '\uD83D\uDD1A'
		}, {
			symbol: '\uD83D\uDD19'
		}, {
			symbol: '\uD83D\uDD1B'
		}, {
			symbol: '\uD83D\uDD1D'
		}, {
			symbol: '\uD83D\uDD1C'
		}, {
			symbol: '\u3030\uFE0F'
		}, {
			symbol: '\u27B0'
		}, {
			symbol: '\u27BF'
		}, {
			symbol: '\u2714\uFE0F'
		}, {
			symbol: '\u2611\uFE0F'
		}, {
			symbol: '\uD83D\uDD18'
		}, {
			symbol: '\u26AA'
		}, {
			symbol: '\u26AB'
		}, {
			symbol: '\uD83D\uDD34'
		}, {
			symbol: '\uD83D\uDD35'
		}, {
			symbol: '\uD83D\uDD3A'
		}, {
			symbol: '\uD83D\uDD3B'
		}, {
			symbol: '\uD83D\uDD38'
		}, {
			symbol: '\uD83D\uDD39'
		}, {
			symbol: '\uD83D\uDD36'
		}, {
			symbol: '\uD83D\uDD37'
		}, {
			symbol: '\uD83D\uDD33'
		}, {
			symbol: '\uD83D\uDD32'
		}, {
			symbol: '\u25AA\uFE0F'
		}, {
			symbol: '\u25AB\uFE0F'
		}, {
			symbol: '\u25FE'
		}, {
			symbol: '\u25FD'
		}, {
			symbol: '\u25FC\uFE0F'
		}, {
			symbol: '\u25FB\uFE0F'
		}, {
			symbol: '\u2B1B'
		}, {
			symbol: '\u2B1C'
		}, {
			symbol: '\uD83D\uDD08'
		}, {
			symbol: '\uD83D\uDD07'
		}, {
			symbol: '\uD83D\uDD09'
		}, {
			symbol: '\uD83D\uDD0A'
		}, {
			symbol: '\uD83D\uDD14'
		}, {
			symbol: '\uD83D\uDD15'
		}, {
			symbol: '\uD83D\uDCE3'
		}, {
			symbol: '\uD83D\uDCE2'
		}, {
			symbol: '\uD83D\uDCAC'
		}, {
			symbol: '\uD83D\uDCAD'
		}, {
			symbol: '\uD83D\uDDEF\uFE0F'
		}, {
			symbol: '\u2660\uFE0F'
		}, {
			symbol: '\u2663\uFE0F'
		}, {
			symbol: '\u2665\uFE0F'
		}, {
			symbol: '\u2666\uFE0F'
		}, {
			symbol: '\uD83C\uDCCF'
		}, {
			symbol: '\uD83C\uDFB4'
		}, {
			symbol: '\uD83C\uDC04'
		}, {
			symbol: '\uD83D\uDD50'
		}, {
			symbol: '\uD83D\uDD51'
		}, {
			symbol: '\uD83D\uDD52'
		}, {
			symbol: '\uD83D\uDD53'
		}, {
			symbol: '\uD83D\uDD54'
		}, {
			symbol: '\uD83D\uDD55'
		}, {
			symbol: '\uD83D\uDD56'
		}, {
			symbol: '\uD83D\uDD57'
		}, {
			symbol: '\uD83D\uDD58'
		}, {
			symbol: '\uD83D\uDD59'
		}, {
			symbol: '\uD83D\uDD5A'
		}, {
			symbol: '\uD83D\uDD5B'
		}, {
			symbol: '\uD83D\uDD5C'
		}, {
			symbol: '\uD83D\uDD5D'
		}, {
			symbol: '\uD83D\uDD5E'
		}, {
			symbol: '\uD83D\uDD5F'
		}, {
			symbol: '\uD83D\uDD60'
		}, {
			symbol: '\uD83D\uDD61'
		}, {
			symbol: '\uD83D\uDD62'
		}, {
			symbol: '\uD83D\uDD63'
		}, {
			symbol: '\uD83D\uDD64'
		}, {
			symbol: '\uD83D\uDD65'
		}, {
			symbol: '\uD83D\uDD66'
		}, {
			symbol: '\uD83D\uDD67'
		}]
	}, {
		id: 8,
		code: 'FLAGS',
		showForWindows: false,
		emoji: [{
			symbol: '\uD83C\uDFF3\uFE0F'
		}, {
			symbol: '\uD83C\uDFF4'
		}, {
			symbol: '\uD83C\uDFC1'
		}, {
			symbol: '\uD83D\uDEA9'
		}, {
			symbol: '\uD83C\uDFF3\uFE0F\u200D\uD83C\uDF08'
		}, {
			symbol: '\uD83C\uDDFA\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDFD'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDE9\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF6'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDEF'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDFB'
		}, {
			symbol: '\uD83C\uDDE7\uD83C\uDDF6'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDFD'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDED\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDE9\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDE9\uD83C\uDDEF'
		}, {
			symbol: '\uD83C\uDDE9\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDE9\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDFB'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF6'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDEB\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDEB\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDEB\uD83C\uDDEF'
		}, {
			symbol: '\uD83C\uDDEB\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDEB\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDE9\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF5'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDED\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDED\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDED\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDED\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF6'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDEE\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDEF\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDEF\uD83C\uDDF5'
		}, {
			symbol: '\uD83C\uDDEF\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDEF\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDFD\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDFB'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDE7'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDFB'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDFE\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDFD'
		}, {
			symbol: '\uD83C\uDDEB\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDF5'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDF5'
		}, {
			symbol: '\uD83C\uDDF2\uD83C\uDDF5'
		}, {
			symbol: '\uD83C\uDDF3\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDF4\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDF6\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF7\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDF7\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDF7\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDFC\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF9'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDF7\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDFD'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDE7'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDFF\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDF0\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDF1\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDF5\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDE9'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDE8\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDF8\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDFC'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDEF'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDF1'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDF0'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDF4'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDF7'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDE8'
		}, {
			symbol: '\uD83C\uDDF9\uD83C\uDDFB'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDEE'
		}, {
			symbol: '\uD83C\uDDFA\uD83C\uDDEC'
		}, {
			symbol: '\uD83C\uDDFA\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDE6\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDEC\uD83C\uDDE7'
		}, {
			symbol: '\uD83C\uDDFA\uD83C\uDDF8'
		}, {
			symbol: '\uD83C\uDDFA\uD83C\uDDFE'
		}, {
			symbol: '\uD83C\uDDFA\uD83C\uDDFF'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDFA'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDE6'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDFB\uD83C\uDDF3'
		}, {
			symbol: '\uD83C\uDDFC\uD83C\uDDEB'
		}, {
			symbol: '\uD83C\uDDEA\uD83C\uDDED'
		}, {
			symbol: '\uD83C\uDDFE\uD83C\uDDEA'
		}, {
			symbol: '\uD83C\uDDFF\uD83C\uDDF2'
		}, {
			symbol: '\uD83C\uDDFF\uD83C\uDDFC'
		}]
	}];

	const emojiVariationSelector = '\uFE0F';
	const emojiPresentationCatalog = new Set(emoji.flatMap(category => category.emoji).map(item => item.symbol).filter(symbol => symbol.endsWith(emojiVariationSelector)));
	const toEmojiPresentation = symbol => {
		const emojiPresentationSymbol = `${symbol}${emojiVariationSelector}`;
		return emojiPresentationCatalog.has(emojiPresentationSymbol) ? emojiPresentationSymbol : symbol;
	};
	const normalizeRecentEmoji = storedEmoji => {
		const storedSymbols = [...storedEmoji];
		const normalizedSymbols = storedSymbols.map(symbol => toEmojiPresentation(symbol));
		const someSymbolRewritten = normalizedSymbols.some((symbol, index) => symbol !== storedSymbols[index]);
		const recentEmoji = new Set(normalizedSymbols);
		const duplicatesCollapsed = recentEmoji.size !== normalizedSymbols.length;
		return {
			recentEmoji,
			changed: someSymbolRewritten || duplicatesCollapsed
		};
	};

	// @vue/component
	const TabEmoji = {
		name: 'TabEmoji',
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		data() {
			return {
				excludedEmoji: new Set(),
				recentEmoji: new Set(),
				recentEmojiNeedsResave: false
			};
		},
		computed: {
			categoryTitles() {
				const categoryTitles = emoji.reduce((acc, category) => {
					const prefix = 'IM_TEXTAREA_EMOJI_CATEGORY_';
					const title = main_core.Loc.getMessage(`${prefix}${category.code}`);
					return {
						...acc,
						[category.code]: title
					};
				}, {});
				categoryTitles[this.frequentlyUsedLoc] = main_core.Loc.getMessage(this.frequentlyUsedLoc);
				return categoryTitles;
			},
			visibleEmoji() {
				return this.emoji.map(category => {
					return {
						...category,
						emoji: category.emoji.filter(element => !this.excludedEmoji.has(element.symbol))
					};
				});
			},
			visibleRecentEmoji() {
				const visibleEmoji = [...this.recentEmoji].filter(symbol => !this.excludedEmoji.has(symbol));
				return visibleEmoji.slice(0, this.maxRecentEmoji);
			}
		},
		created() {
			const settings = main_core.Extension.getSettings('im.v2.component.textarea');
			const excludedEmoji = settings.get('emojiPickerExcluded');
			if (main_core.Type.isArray(excludedEmoji) && excludedEmoji.every(symbol => main_core.Type.isString(symbol))) {
				this.excludedEmoji = new Set(excludedEmoji);
			}
			const smileManager = im_v2_lib_smileManager.SmileManager.getInstance();
			if (!smileManager.recentEmoji) {
				return;
			}
			this.emojiSetTitle = 'emoji';
			this.emoji = emoji;
			const {
				recentEmoji,
				changed
			} = normalizeRecentEmoji(smileManager.recentEmoji);
			this.recentEmoji = recentEmoji;
			this.recentEmojiNeedsResave = changed;
			this.maxRecentEmoji = 18;
			this.frequentlyUsedLoc = 'IM_TEXTAREA_EMOJI_CATEGORY_FREQUENTLY';
		},
		beforeUnmount() {
			const smileManager = im_v2_lib_smileManager.SmileManager.getInstance();
			const hasNewEmoji = this.recentEmoji.size > smileManager.recentEmoji.size;
			if (this.recentEmojiNeedsResave || hasNewEmoji) {
				smileManager.updateRecentEmoji(new Set(this.recentEmoji));
			}
		},
		methods: {
			insertInTextarea(emojiText) {
				this.getEmitter().emit(im_v2_const.EventType.textarea.insertText, {
					text: emojiText,
					dialogId: this.dialogId
				});
			},
			onRecentEmojiClick(emojiText) {
				this.insertInTextarea(emojiText);
			},
			onEmojiClick(emojiText) {
				this.insertInTextarea(emojiText);
				this.addEmojiToRecent(emojiText);
			},
			addEmojiToRecent(symbol) {
				if (this.recentEmoji.size >= this.maxRecentEmoji) {
					return;
				}
				this.recentEmoji.add(symbol);
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			}
		},
		template: `
		<div class="bx-im-emoji-content__scope">
			<div class="bx-im-emoji-content__box">
				<div
					v-if="visibleRecentEmoji.length > 0"
					class="bx-im-emoji-content__box_category"
					key="frequently-used"
				>
					<p class="bx-im-emoji-content__box_category-title">
						{{categoryTitles[frequentlyUsedLoc]}}
					</p>
					<span
						v-for="symbol in visibleRecentEmoji"
						class="bx-im-emoji-content__box_category-emoji"
						role="img"
						:key="'recent-'+ symbol"
						@click="onRecentEmojiClick(symbol)"
					>
						{{symbol}}
					</span>
				</div>
				<div
					v-for="category in visibleEmoji"
					:key="category.id"
					class="bx-im-emoji-content__box_category"
				>
					<template v-if="category.showForWindows ?? true">
						<p class="bx-im-emoji-content__box_category-title">
							{{categoryTitles[category.code]}}
						</p>
						<span
							v-for="element in category.emoji"
							:key="element.symbol"
							class="bx-im-emoji-content__box_category-emoji"
							role="img"
							@click="onEmojiClick(element.symbol)"
						>
							{{element.symbol}}
						</span>
					</template>
				</div>
			</div>
		</div>
	`
	};

	class ObserverManager extends main_core_events.EventEmitter {
		static events = {
			onChangeActivePack: 'onChangeActivePack'
		};
		#observer;
		#visiblePacks = new Map();
		constructor() {
			super();
			this.setEventNamespace('BX.Messenger.v2.Textarea.TabStickers');
			this.#initObserver();
		}
		observe(packElement) {
			this.#observer.observe(packElement);
		}
		unobserve(packElement) {
			this.#observer.unobserve(packElement);
			this.#visiblePacks.delete(packElement);
		}
		#initObserver() {
			this.#observer = new IntersectionObserver(entries => this.#handleIntersection(entries), {
				threshold: this.#getThreshold()
			});
		}
		#getThreshold() {
			const arrayWithZeros = Array.from({
				length: 11
			}).fill(0);
			return arrayWithZeros.map((zero, index) => index * 0.1);
		}
		#handleIntersection(entries) {
			entries.forEach(entry => {
				if (entry.isIntersecting) {
					if (!this.#visiblePacks.has(entry.target)) {
						this.#visiblePacks.set(entry.target, this.#getPackData(entry.target));
					}
				} else {
					this.#visiblePacks.delete(entry.target);
				}
			});
			if (this.#visiblePacks.size > 0) {
				this.#calculateActivePack();
			}
		}
		#calculateActivePack() {
			const visiblePacks = Array.from(this.#visiblePacks, ([element, packData]) => ({
				element,
				packData,
				top: element.getBoundingClientRect().top
			}));
			visiblePacks.sort((a, b) => a.top - b.top);
			const firstPack = visiblePacks[0];
			const lastPack = visiblePacks[visiblePacks.length - 1];
			const scrollContainer = lastPack.element.parentElement;
			const bestPack = this.#isAtBottom(scrollContainer) ? lastPack.packData : firstPack.packData;
			this.emit(ObserverManager.events.onChangeActivePack, {
				id: bestPack.id,
				type: bestPack.type
			});
		}
		#getPackData(element) {
			const {
				packId,
				packType
			} = element.dataset;
			return {
				id: Number(packId),
				type: packType
			};
		}
		#isAtBottom(scrollContainer) {
			const MIN_PACK_HEIGHT = 94; // pack 70px + pack header 24px

			const scrollPosition = Math.floor(scrollContainer.scrollHeight - scrollContainer.scrollTop);
			const containerHeight = scrollContainer.clientHeight + MIN_PACK_HEIGHT; // trigger at the bottom earlier

			return scrollPosition <= containerHeight;
		}
	}

	const ICON_SIZE$6 = 24;

	// @vue/component
	const Pack = {
		name: 'StickerPack',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			StickerPackForm: im_v2_component_sticker.StickerPackForm,
			PackStickers: im_v2_component_sticker.PackStickers
		},
		inject: ['disableAutoHide', 'enableAutoHide'],
		props: {
			pack: {
				type: Object,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['close'],
		data() {
			return {
				showPackForm: false
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			Color: () => im_v2_const.Color,
			ICON_SIZE: () => ICON_SIZE$6,
			canShowContextMenu() {
				return this.packItem.type === im_v2_const.StickerPackType.custom || this.isRecentPack;
			},
			isRecentPack() {
				return im_v2_lib_sticker.StickerManager.isRecentPack(this.packItem);
			},
			packItem() {
				return this.pack;
			}
		},
		methods: {
			onStickerClick({
				sticker
			}) {
				const draft = im_v2_lib_draft.DraftManager.getInstance().drafts[this.dialogId] ?? {};
				const isReplyWithMediaAvailable = im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isReplyWithMediaAvailable);
				const replyId = isReplyWithMediaAvailable && draft.panelType === im_v2_const.TextareaPanelType.reply ? draft.panelContext?.messageId : undefined;
				void im_v2_provider_service_sending.SendingService.getInstance().sendMessageWithSticker({
					dialogId: this.dialogId,
					stickerParams: {
						id: sticker.id,
						packId: sticker.packId,
						packType: sticker.packType
					},
					replyId
				});
				if (replyId > 0) {
					main_core_events.EventEmitter.emit(im_v2_const.EventType.textarea.closePanel, {
						dialogId: this.dialogId
					});
				}
				this.$emit('close');
			},
			openPackMenu(event) {
				main_popup.PopupManager.getPopupById(im_v2_const.PopupType.stickerContextMenu)?.close();
				main_popup.PopupManager.getPopupById(im_v2_const.PopupType.stickerPackContextMenu)?.close();
				if (!this.stickerPackMenu) {
					this.stickerPackMenu = new im_v2_lib_menu.StickerPackMenu();
					this.stickerPackMenu.subscribe(im_v2_lib_menu.BaseMenu.events.close, () => {
						if (!this.showPackForm) {
							this.enableAutoHide();
						}
					});
					this.stickerPackMenu.subscribe(im_v2_lib_menu.StickerPackMenu.events.closeParentPopup, () => {
						this.$emit('close');
					});
					this.stickerPackMenu.subscribe(im_v2_lib_menu.StickerPackMenu.events.showPackForm, () => {
						this.showPackForm = true;
					});
				}
				this.disableAutoHide();
				this.stickerPackMenu.openMenu({
					pack: this.packItem,
					isRecent: this.isRecentPack,
					dialogId: this.dialogId
				}, event.target);
			},
			openStickerMenu({
				event,
				sticker
			}) {
				main_popup.PopupManager.getPopupById(im_v2_const.PopupType.stickerContextMenu)?.close();
				if (!this.stickerMenu) {
					this.stickerMenu = new im_v2_lib_menu.StickerMenu();
					this.stickerMenu.subscribe(im_v2_lib_menu.StickerMenu.events.closeParentPopup, () => {
						this.$emit('close');
					});
					this.stickerMenu.subscribe(im_v2_lib_menu.BaseMenu.events.close, () => {
						this.enableAutoHide();
					});
				}
				this.disableAutoHide();
				this.stickerMenu.openMenu({
					sticker,
					isRecent: this.isRecentPack,
					dialogId: this.dialogId
				}, event.target);
			},
			onStickerPackFormClose() {
				this.enableAutoHide();
				this.showPackForm = false;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-sticker-pack__container">
			<div class="bx-im-sticker-pack__header">
				<div class="bx-im-sticker-pack__header-title --ellipsis">
					{{ packItem.name }}	
				</div>
				<BIcon
					v-if="canShowContextMenu"
					:name="OutlineIcons.MORE_M"
					:size="ICON_SIZE"
					:color="Color.gray40"
					:hoverable="true"
					class="bx-im-sticker-pack__header-actions"
					@click="openPackMenu"
				/>
			</div>
			<PackStickers 
				:pack="packItem"
				class="bx-im-sticker-pack__stickers"
				@clickSticker="onStickerClick"
				@openContextMenuSticker="openStickerMenu"
			/>
			<StickerPackForm v-if="showPackForm" :pack="packItem" @close="onStickerPackFormClose" />
		</div>
	`
	};

	const PACK_COUNT = 2;
	const STICKERS_IN_PACK = 8;

	// @vue/component
	const PackSkeleton = {
		name: 'PackSkeleton',
		components: {
			Shimmer: im_v2_component_elements_loader.Shimmer
		},
		computed: {
			STICKERS_IN_PACK: () => STICKERS_IN_PACK,
			PACK_COUNT: () => PACK_COUNT
		},
		template: `
		<div v-for="pack in PACK_COUNT" :key="pack" class="bx-im-sticker-pack-skeleton__container">
			<div class="bx-im-sticker-pack-skeleton__header">
				<Shimmer :width="280" :height="12" />
			</div>
			<div class="bx-im-sticker-pack-skeleton__stickers">
				<Shimmer v-for="sticker in STICKERS_IN_PACK" :key="sticker" :width="62" :height="62" />
			</div>
		</div>
	`
	};

	// @vue/component
	const HeaderAddButton = {
		name: 'HeaderAddButton',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			StickerPackForm: im_v2_component_sticker.StickerPackForm
		},
		inject: ['disableAutoHide', 'enableAutoHide'],
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		data() {
			return {
				showPackForm: false
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline
		},
		methods: {
			onAddClick() {
				this.disableAutoHide();
				this.showPackForm = true;
				im_v2_lib_analytics.Analytics.getInstance().stickers.onShowCreateForm(this.dialogId);
			},
			onPackFormClose() {
				this.enableAutoHide();
				this.showPackForm = false;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div
			class="bx-im-stickers-header-add-button__container"
			@click="onAddClick"
		>
			<BIcon
				:name="OutlineIcons.PLUS_S"
				:title="loc('IM_TEXTAREA_STICKER_SELECTOR_STICKERS_RECENT')"
			/>
			<StickerPackForm v-if="showPackForm" @close="onPackFormClose" />
		</div>
	`
	};

	const INITIAL_OFFSET = 12;
	const ADD_BUTTON_WIDTH = 40;
	const PACK_ITEM_WIDTH = 36;
	const PACK_ITEM_GAP = 10;

	// @vue/component
	const HeaderHighlight = {
		name: 'HeaderHighlight',
		props: {
			activeIndex: {
				type: Number,
				required: true
			}
		},
		computed: {
			needAddButton() {
				return im_v2_lib_permission.PermissionManager.getInstance().canPerformActionByUserType(im_v2_const.ActionByUserType.createStickerPack);
			},
			offsetLeft() {
				const addButtonOffset = this.needAddButton ? ADD_BUTTON_WIDTH : 0;
				const elementIndex = Math.max(0, this.activeIndex);
				const itemWidth = PACK_ITEM_WIDTH + PACK_ITEM_GAP;
				return INITIAL_OFFSET + addButtonOffset + itemWidth * elementIndex;
			},
			highlightStyles() {
				return {
					left: `${this.offsetLeft}px`
				};
			}
		},
		template: `
		<div class="bx-im-sticker-header-highlight__container" :style="highlightStyles">
			<div class="bx-im-sticker-header-highlight__marker"></div>
		</div>
	`
	};

	// @vue/component
	const HeaderItem = {
		name: 'HeaderItem',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			pack: {
				type: Object,
				required: true
			},
			isActive: {
				type: Boolean,
				required: true
			}
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			packItem() {
				return this.pack;
			},
			isRecentPack() {
				return im_v2_lib_sticker.StickerManager.isRecentPack(this.packItem);
			},
			packName() {
				return this.packItem.name;
			},
			packCover() {
				return this.$store.getters['stickers/getPackCover']({
					id: this.packItem.id,
					type: this.packItem.type
				});
			}
		},
		template: `
		<div 
			:title="packName"
			:class="{'--active': this.isActive}" 
			class="bx-im-stickers-header__item" 
		>
			<BIcon
				v-if="isRecentPack"
				:name="OutlineIcons.CLOCK"
			/>
			<BIcon
				v-else-if="!packCover"
				:name="OutlineIcons.STICKER"
			/>
			<img v-else :src="packCover" alt="" loading="lazy" draggable="false" />
		</div>
	`
	};

	const STICKERS_COUNT = 7;

	// @vue/component
	const HeaderSkeleton = {
		name: 'HeaderSkeleton',
		components: {
			Shimmer: im_v2_component_elements_loader.Shimmer
		},
		computed: {
			STICKERS_COUNT: () => STICKERS_COUNT
		},
		template: `
		<div class="bx-im-stickers-header-skeleton__container">
			<Shimmer v-for="sticker in STICKERS_COUNT" :key="sticker" :width="36" :height="36" />
		</div>
	`
	};

	const SCROLL_LOADING_OFFSET = 200;

	// @vue/component
	const HeaderTabs = {
		name: 'HeaderTabs',
		components: {
			HeaderItem,
			HeaderSkeleton,
			HeaderAddButton,
			HeaderHighlight
		},
		directives: {
			horizontalScroll: im_v2_lib_directives.horizontalScroll
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			packs: {
				type: Array,
				required: true
			},
			activePack: {
				type: Object,
				required: true
			},
			isLoadingFirstPage: {
				type: Boolean,
				required: true
			},
			isLoadingNextPage: {
				type: Boolean,
				required: true
			}
		},
		emits: ['changeActivePack', 'scrollNextPage'],
		computed: {
			isLoading() {
				return this.isLoadingFirstPage || this.isLoadingNextPage;
			},
			activePackIndex() {
				return this.packs.findIndex(pack => pack.id === this.activePack.id && pack.type === this.activePack.type);
			},
			needAddButton() {
				return im_v2_lib_permission.PermissionManager.getInstance().canPerformActionByUserType(im_v2_const.ActionByUserType.createStickerPack);
			}
		},
		watch: {
			activePackIndex(newIndex) {
				void this.$nextTick(() => {
					this.scrollToActiveTab(newIndex);
				});
			}
		},
		methods: {
			async onScrollHeader(event) {
				const container = event.target;
				if (this.isLoading || !this.needToLoad(container, SCROLL_LOADING_OFFSET)) {
					return;
				}
				this.$emit('scrollNextPage');
			},
			needToLoad(container, offset) {
				const remaining = container.scrollHeight - container.scrollTop - container.clientHeight;
				return remaining <= offset;
			},
			isPackActive(pack) {
				return pack.id === this.activePack.id && pack.type === this.activePack.type;
			},
			onHeaderPick(pack) {
				this.$emit('changeActivePack', {
					id: pack.id,
					type: pack.type
				});
			},
			scrollToActiveTab(index) {
				const packIndex = this.needAddButton ? index + 1 : index; // +1 to skip add button
				const pack = this.$refs.tabs.children[packIndex];
				pack.scrollIntoView({
					inline: 'center',
					block: 'nearest',
					behavior: 'smooth'
				});
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div
			v-horizontal-scroll
			class="bx-im-sticker-header-tabs__container --hidden-scroll"
			@scroll="onScrollHeader"
			ref="tabs"
		>
			<HeaderAddButton 
				v-if="needAddButton" 
				:dialogId="dialogId" 
				class="bx-im-sticker-header-tabs__add-button" 
			/>
			<template v-if="!isLoadingFirstPage">
				<HeaderItem
					v-for="pack in packs"
					:key="pack.key"
					:pack="pack"
					:isActive="isPackActive(pack)"
					class="bx-im-sticker-header-tabs__item"
					@click="onHeaderPick(pack)"
				/>
				<HeaderHighlight :activeIndex="activePackIndex"/>
			</template>
			<HeaderSkeleton v-if="isLoading" />
		</div>
	`
	};

	const SCROLL_LOAD_BODY_OFFSET = 500;

	// @vue/component
	const TabStickers = {
		name: 'TabStickers',
		components: {
			Pack,
			PackSkeleton,
			HeaderTabs,
			Spinner: im_v2_component_elements_loader.Spinner,
			StickerPackForm: im_v2_component_sticker.StickerPackForm
		},
		directives: {
			'pack-observer': {
				mounted(element, binding) {
					binding.instance.observer.observe(element);
				},
				beforeUnmount(element, binding) {
					binding.instance.observer.unobserve(element);
				}
			}
		},
		inject: ['disableAutoHide', 'enableAutoHide'],
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['close'],
		data() {
			return {
				activePack: {
					id: null,
					type: null
				},
				isLoadingFirstPage: true,
				isLoadingNextPage: false,
				showSlider: false
			};
		},
		computed: {
			SpinnerColor: () => im_v2_component_elements_loader.SpinnerColor,
			SpinnerSize: () => im_v2_component_elements_loader.SpinnerSize,
			isLoading() {
				return this.isLoadingFirstPage || this.isLoadingNextPage;
			},
			recentPack() {
				return im_v2_lib_sticker.StickerManager.getRecentPack();
			},
			packs() {
				const packs = this.$store.getters['stickers/packs/get'];
				if (this.hasRecentStickers) {
					return [this.recentPack, ...packs];
				}
				return packs;
			},
			hasRecentStickers() {
				return this.$store.getters['stickers/recent/get'].length > 0;
			}
		},
		async created() {
			this.initObserverManager();
			this.stickerService = im_v2_provider_service_sticker.StickerService.getInstance();
			await this.stickerService.initFirstPage();
			this.isLoadingFirstPage = false;
		},
		methods: {
			initObserverManager() {
				this.observer = new ObserverManager();
				this.observer.subscribe(ObserverManager.events.onChangeActivePack, event => {
					const {
						id,
						type
					} = event.getData();
					this.activePack = {
						id,
						type
					};
				});
			},
			scrollToPack({
				id,
				type
			}) {
				const packElement = this.$refs.packListContainer.querySelector(`[data-pack-type="${type}"][data-pack-id="${id}"]`);
				if (packElement && packElement.scrollIntoView) {
					packElement.scrollIntoView({
						block: 'start',
						behavior: 'smooth'
					});
				}
			},
			needToLoad(container, offset) {
				const remaining = container.scrollHeight - container.scrollTop - container.clientHeight;
				return remaining <= offset;
			},
			closeContextMenus() {
				main_popup.PopupManager.getPopupById(im_v2_const.PopupType.stickerContextMenu)?.close();
				main_popup.PopupManager.getPopupById(im_v2_const.PopupType.stickerPackContextMenu)?.close();
			},
			async loadNextPage() {
				this.isLoadingNextPage = true;
				await this.stickerService.loadNextPage();
				this.isLoadingNextPage = false;
			},
			async onScrollBody(event) {
				this.closeContextMenus();
				const container = event.target;
				if (this.isLoading || !this.needToLoad(container, SCROLL_LOAD_BODY_OFFSET)) {
					return;
				}
				void this.loadNextPage();
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-emote-selector-tab-stickers__container">
			<HeaderTabs
				:dialogId="dialogId"
				:isLoadingFirstPage="isLoadingFirstPage"
				:isLoadingNextPage="isLoadingNextPage"
				:packs="packs"
				:activePack="activePack"
				@changeActivePack="scrollToPack"
				@scrollNextPage="loadNextPage"
			/>
			<div
				class="bx-im-emote-selector-tab-stickers__packs-container"
				ref="packListContainer"
				@scroll="onScrollBody"
			>
				<PackSkeleton v-if="isLoadingFirstPage" />
				<template v-else>
					<Pack
						v-for="pack in packs"
						v-pack-observer
						:dialogId="dialogId"
						:key="pack.key"
						:pack="pack"
						:data-pack-id="pack.id"
						:data-pack-type="pack.type"
						@close="$emit('close')"
					/>
				</template>
				<Spinner
					v-if="isLoadingNextPage"
					:size="SpinnerSize.XS"
					:color="SpinnerColor.mainPrimary"
					class="bx-im-emote-selector-tab-stickers__loader"
				/>
			</div>
		</div>
	`
	};

	const TabType = {
		emoji: 'emoji',
		stickers: 'stickers'
	};

	// @vue/component
	const EmotePopup = {
		name: 'EmotePopup',
		components: {
			MessengerPopup: im_v2_component_elements_popup.MessengerPopup,
			TabEmoji,
			TabStickers,
			Chip: ui_system_chip_vue.Chip
		},
		props: {
			bindElement: {
				type: Object,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['close'],
		data() {
			return {
				currentTab: this.getInitialTab()
			};
		},
		computed: {
			TabType: () => TabType,
			PopupType: () => im_v2_const.PopupType,
			ChipDesign: () => ui_system_chip_vue.ChipDesign,
			ChipSize: () => ui_system_chip_vue.ChipSize,
			popupConfig() {
				return {
					width: 365,
					bindElement: this.bindElement,
					bindOptions: {
						position: 'top'
					},
					offsetTop: 25,
					offsetLeft: -230,
					padding: 0,
					contentBorderRadius: '18px',
					background: 'transparent'
				};
			}
		},
		methods: {
			getInitialTab() {
				return im_v2_lib_localStorage.LocalStorageManager.getInstance().get(im_v2_const.LocalStorageKey.emotePopupTab, TabType.emoji);
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			},
			selectTab(type) {
				this.currentTab = type;
				im_v2_lib_localStorage.LocalStorageManager.getInstance().set(im_v2_const.LocalStorageKey.emotePopupTab, type);
				if (type === TabType.stickers) {
					im_v2_lib_analytics.Analytics.getInstance().stickers.onOpenStickerTab(this.dialogId);
				}
			},
			getChipDesign(type) {
				return this.currentTab === type ? ui_system_chip_vue.ChipDesign.Filled : ui_system_chip_vue.ChipDesign.Outline;
			}
		},
		template: `
		<MessengerPopup
			:config="popupConfig"
			:id="PopupType.emoteSelector"
			@close="$emit('close')"
		>
			<div class="bx-im-emote-popup__container">
				<TabEmoji 
					v-if="currentTab === TabType.emoji" 
					:dialogId="dialogId" 
				/>
				<TabStickers 
					v-if="currentTab === TabType.stickers"
					:dialogId="dialogId"
					@close="$emit('close')"
				/>
				<div class="bx-im-emote-popup__buttons-container">
					<Chip
						:size="ChipSize.Sm"
						:design="getChipDesign(TabType.emoji)"
						:text="loc('IM_TEXTAREA_STICKER_SELECTOR_EMOJI_TAB')"
						:rounded="true"
						@click="selectTab(TabType.emoji)"
					/>
					<Chip
						:size="ChipSize.Sm"
						:design="getChipDesign(TabType.stickers)"
						:text="loc('IM_TEXTAREA_STICKER_SELECTOR_STICKER_TAB')"
						:rounded="true"
						@click="selectTab(TabType.stickers)"
					/>
				</div>
			</div>
		</MessengerPopup>
	`
	};

	const ICON_SIZE$5 = 24;

	// @vue/component
	const EmoteSelector = {
		name: 'EmoteSelector',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			EmotePopup
		},
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		data() {
			return {
				showPopup: false
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			ICON_SIZE: () => ICON_SIZE$5,
			iconColor() {
				return im_v2_const.Color.gray40;
			}
		},
		methods: {
			openSelector() {
				this.showPopup = true;
				im_v2_lib_analytics.Analytics.getInstance().stickers.onOpenEmoteSelector(this.dialogId);
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div ref="stickerSelectorIcon" class="bx-im-textarea__icon-container">
			<BIcon
				:name="OutlineIcons.SMILE"
				:title="loc('IM_TEXTAREA_ICON_EMOTE')"
				:size="ICON_SIZE"
				:color="iconColor"
				class="bx-im-textarea__icon"
				@click="openSelector"
			/>
		</div>
		<EmotePopup
			v-if="showPopup"
			:bindElement="$refs.stickerSelectorIcon"
			:dialogId="dialogId"
			@close="showPopup = false"
		/>
	`
	};

	const ICON_SIZE$4 = 34;

	// @vue/component
	const LinkInput = {
		name: 'LinkInput',
		components: {
			BInput: ui_system_input_vue.BInput,
			BIcon: ui_iconSet_api_vue.BIcon
		},
		emits: ['insertLink', 'close'],
		data() {
			return {
				linkUrl: ''
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			InputSize: () => ui_system_input_vue.InputSize,
			InputDesign: () => ui_system_input_vue.InputDesign,
			ICON_SIZE: () => ICON_SIZE$4,
			isValidLink() {
				if (this.linkUrl === '') {
					return false;
				}
				return im_v2_lib_utils.Utils.text.checkUrl(this.linkUrl);
			},
			acceptIconClass() {
				return {
					'--disabled': !this.isValidLink,
					'--active': this.isValidLink
				};
			}
		},
		methods: {
			onAccept() {
				this.$emit('insertLink', this.linkUrl);
			},
			onClose() {
				this.$emit('close');
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-format-toolbar-link__container">
			<div class="bx-im-format-toolbar-link__content">
				<BInput
					v-model="linkUrl"
					:design="InputDesign.Primary"
					:label="loc('IM_TEXTAREA_FORMAT_TOOLBAR_LINK_LABEL')"
					:labelInline="true"
					:placeholder="loc('IM_TEXTAREA_FORMAT_TOOLBAR_LINK_PLACEHOLDER')"
					:size="InputSize.Md"
					:active="true"
					class="bx-im-format-toolbar-link__input"
					@keydown.enter="onAccept"
				/>
				<BIcon
					:name="OutlineIcons.CHECK_S"
					:size="ICON_SIZE"
					:hoverableAlt="true"
					class="bx-im-format-toolbar-link__action --accept"
					:class="acceptIconClass"
					@mousedown.prevent
					@click="onAccept"
				/>
				<BIcon
					:name="OutlineIcons.CROSS_S"
					:size="ICON_SIZE"
					:hoverableAlt="true"
					class="bx-im-format-toolbar-link__action"
					@mousedown.prevent
					@click="onClose"
				/>
			</div>
		</div>
	`
	};

	const ToolbarItem = {
		bold: 'bold',
		italic: 'italic',
		underline: 'underline',
		strikethrough: 'strikethrough',
		link: 'link',
		quote: 'quote',
		code: 'code',
		separator: 'separator'
	};
	const POPUP_ID$3 = 'im-format-toolbar-popup';

	// @vue/component
	const FormatToolbar = {
		name: 'FormatToolbar',
		components: {
			MessengerPopup: im_v2_component_elements_popup.MessengerPopup,
			LinkInput,
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			dialogId: {
				type: String,
				default: ''
			},
			textarea: {
				type: HTMLTextAreaElement,
				required: true
			},
			targetPosition: {
				type: Object,
				required: true,
				validator(value) {
					return main_core.Type.isNumber(value.left) && main_core.Type.isNumber(value.top);
				}
			},
			useMarkdown: {
				type: Boolean,
				default: false
			}
		},
		emits: ['close', 'updateText'],
		data() {
			return {
				linkMode: false
			};
		},
		computed: {
			POPUP_ID: () => POPUP_ID$3,
			ToolbarItem: () => ToolbarItem,
			config() {
				return {
					bindElement: this.targetPosition,
					bindOptions: {
						forceBindPosition: true,
						position: 'top'
					},
					autoHide: true,
					padding: 0,
					contentBorderRadius: 12
				};
			},
			toolbarItems() {
				return [{
					name: ToolbarItem.bold,
					icon: ui_iconSet_api_vue.Outline.BOLD,
					title: this.loc('IM_TEXTAREA_FORMAT_TOOLBAR_ITEM_BOLD'),
					handler: () => {
						this.applyDecoration('KeyB');
						im_v2_lib_analytics.Analytics.getInstance().formatToolbar.onBoldClick(this.dialogId);
					}
				}, {
					name: ToolbarItem.italic,
					icon: ui_iconSet_api_vue.Outline.ITALIC,
					title: this.loc('IM_TEXTAREA_FORMAT_TOOLBAR_ITEM_ITALIC'),
					handler: () => {
						this.applyDecoration('KeyI');
						im_v2_lib_analytics.Analytics.getInstance().formatToolbar.onItalicClick(this.dialogId);
					}
				}, {
					name: ToolbarItem.underline,
					icon: ui_iconSet_api_vue.Outline.UNDERLINE,
					title: this.loc('IM_TEXTAREA_FORMAT_TOOLBAR_ITEM_UNDERLINE'),
					handler: () => {
						this.applyDecoration('KeyU');
						im_v2_lib_analytics.Analytics.getInstance().formatToolbar.onUnderlineClick(this.dialogId);
					}
				}, {
					name: ToolbarItem.strikethrough,
					icon: ui_iconSet_api_vue.Outline.STRIKETHROUGH,
					title: this.loc('IM_TEXTAREA_FORMAT_TOOLBAR_ITEM_STRIKETHROUGH'),
					handler: () => {
						this.applyDecoration('KeyS');
						im_v2_lib_analytics.Analytics.getInstance().formatToolbar.onStrikethroughClick(this.dialogId);
					}
				}, {
					name: ToolbarItem.separator
				}, {
					name: ToolbarItem.link,
					icon: ui_iconSet_api_vue.Outline.LINK,
					title: this.loc('IM_TEXTAREA_FORMAT_TOOLBAR_ITEM_LINK'),
					handler: () => {
						this.openLinkMode();
						im_v2_lib_analytics.Analytics.getInstance().formatToolbar.onLinkClick(this.dialogId);
					}
				}, {
					name: ToolbarItem.code,
					icon: ui_iconSet_api_vue.Outline.DEVELOPER_RESOURCES,
					title: this.loc('IM_TEXTAREA_FORMAT_TOOLBAR_ITEM_CODE'),
					handler: () => {
						this.applyDecoration('code');
						im_v2_lib_analytics.Analytics.getInstance().formatToolbar.onCodeClick(this.dialogId);
					}
				}];
			}
		},
		methods: {
			openLinkMode() {
				this.linkMode = true;
			},
			onCloseLinkMode() {
				this.linkMode = false;
			},
			applyDecoration(key) {
				const newText = im_v2_lib_textarea.Textarea.handleDecorationTag(this.textarea, key, this.useMarkdown);
				this.updateText(newText);
			},
			onInsertLink(linkUrl) {
				const newText = im_v2_lib_textarea.Textarea.addUrlTag(this.textarea, linkUrl, this.useMarkdown);
				this.updateText(newText);
				this.$emit('close');
			},
			insertQuote() {
				const newText = im_v2_lib_textarea.Textarea.prepareInlineQuote(this.textarea);
				im_v2_lib_quote.Quote.sendQuoteEvent({
					text: newText,
					dialogId: this.dialogId,
					context: {
						emitter: this.getEmitter()
					},
					additionalParams: {
						replace: true
					}
				});
			},
			updateText(newText) {
				this.$emit('updateText', newText);
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<MessengerPopup
			:config="config"
			:id="POPUP_ID"
			@close="$emit('close')"
		>
			<LinkInput v-if="linkMode" @insertLink="onInsertLink" @close="onCloseLinkMode" />
			<div v-else class="bx-im-format-toolbar__container" data-testid="im-format-toolbar">
				<template v-for="item in toolbarItems">
					<div
						v-if="item.name === ToolbarItem.separator"
						class="bx-im-format-toolbar__separator"
					></div>
					<BIcon
						v-else
						:key="item.name"
						:name="item.icon"
						:title="item.title"
						:hoverableAlt="true"
						class="bx-im-format-toolbar__item"
						:data-testid="'im-format-toolbar-' + item.name"
						@mousedown.prevent
						@click="item.handler"
					/>
				</template>
			</div>
		</MessengerPopup>
	`
	};

	const ItemTextByChatType = {
		[im_v2_const.ChatType.openChannel]: () => main_core.Loc.getMessage('IM_TEXTAREA_MENTION_OPEN_CHANNEL_TYPE'),
		[im_v2_const.ChatType.generalChannel]: () => main_core.Loc.getMessage('IM_TEXTAREA_MENTION_OPEN_CHANNEL_TYPE'),
		[im_v2_const.ChatType.channel]: () => main_core.Loc.getMessage('IM_TEXTAREA_MENTION_PRIVATE_CHANNEL_TYPE'),
		[im_v2_const.ChatType.collab]: () => im_v2_lib_collab.CollabManager.getMentionItemSubtitleText(),
		default: () => main_core.Loc.getMessage('IM_TEXTAREA_MENTION_CHAT_TYPE')
	};
	class MentionItemFormatter {
		constructor(dialogId) {
			this.dialogId = dialogId;
		}
		format() {
			return {
				id: this.dialogId,
				title: this.getTitle(),
				subtitle: this.#getSubtitle()
			};
		}
		getTitle() {
			const dialog = this.#getDialog();
			return dialog.name;
		}
		#getSubtitle() {
			const dialog = this.#getDialog();
			if (dialog.type === im_v2_const.ChatType.user) {
				return im_v2_application_core.Core.getStore().getters['users/getPosition'](this.dialogId) ?? main_core.Loc.getMessage('IM_TEXTAREA_MENTION_USER_TYPE');
			}
			const handler = ItemTextByChatType[dialog.type] ?? ItemTextByChatType.default;
			return handler();
		}
		#getDialog() {
			return im_v2_application_core.Core.getStore().getters['chats/get'](this.dialogId, true);
		}
	}

	const SEARCH_REQUEST_ENDPOINT = 'ui.entityselector.doSearch';
	const SearchOutcome = {
		success: 'success',
		failure: 'failure'
	};
	class BaseServerSearch {
		#storeUpdater;
		#searchConfig;
		constructor(searchConfig) {
			this.#searchConfig = searchConfig;
			this.#storeUpdater = new im_v2_lib_search.StoreUpdater();
		}
		async search(query) {
			const {
				items,
				outcome
			} = await this.#searchRequest(query);
			await this.#storeUpdater.update(items);
			return {
				items: this.#prepareSearchResults(items),
				outcome
			};
		}
		async loadChatParticipants(dialogId) {
			const queryParams = {
				order: {
					lastSendMessageId: 'desc'
				},
				dialogId,
				limit: 50
			};
			try {
				const response = await im_v2_lib_rest.runAction(im_v2_const.RestMethod.imV2ChatMentionList, {
					data: queryParams
				});
				const {
					users
				} = response;
				void new im_v2_lib_user.UserManager().setUsersToModel(users);
				return this.#getDialogIds(users);
			} catch (error) {
				console.error('Mention search service: load chat participants error', error);
				throw error;
			}
		}
		async #searchRequest(query) {
			const config = {
				json: im_v2_lib_search.getSearchConfig(this.#searchConfig)
			};
			config.json.searchQuery = {
				queryWords: im_v2_lib_utils.Utils.text.getWordsFromString(query),
				query
			};
			try {
				const response = await main_core.ajax.runAction(SEARCH_REQUEST_ENDPOINT, config);
				im_v2_lib_logger.Logger.warn('Mention search service: request result', response);
				return {
					items: response.data.dialog.items,
					outcome: SearchOutcome.success
				};
			} catch (error) {
				im_v2_lib_logger.Logger.warn('Mention search service: request error', error);
				return {
					items: [],
					outcome: SearchOutcome.failure
				};
			}
		}
		#prepareSearchResults(items) {
			return items.map(item => {
				const {
					id,
					customData
				} = item;
				return {
					dialogId: id.toString(),
					dateMessage: customData.dateMessage ?? '',
					isChatParticipant: customData.isContextChatMember ?? null
				};
			});
		}
		#getDialogIds(items) {
			return items.map(item => {
				return {
					dialogId: item.id.toString()
				};
			});
		}
	}

	// The server scope of such a viewer is not 'everyone internal' but a personal one - common chats for a
	// guest, shared workgroups for an extranet user and a collaber, down to an empty result - and the client
	// has no data to reproduce it, so the extended pool stays off and the search goes to the server.
	const ViewerTypesWithoutTabMemoryPool = new Set([im_v2_const.UserType.guest, im_v2_const.UserType.extranet, im_v2_const.UserType.collaber]);
	class MentionSearchService {
		#localSearch;
		#localSearchConfig;
		#baseServerSearch;
		// the pool the local search runs over, marked by the part of it every item came from
		#localCollection = new Map();
		constructor(searchConfig) {
			this.#localSearchConfig = this.#getLocalSearchConfig(searchConfig);
			this.#localSearch = new im_v2_lib_search.LocalSearch(this.#localSearchConfig);
			this.#baseServerSearch = new BaseServerSearch(searchConfig);
		}
		#getLocalSearchConfig(searchConfig) {
			if (!im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isMentionInstantSearchAvailable)) {
				return searchConfig;
			}
			if (!this.#canViewerUseTabMemoryPool()) {
				return searchConfig;
			}
			return {
				...searchConfig,
				withTabMemoryPool: true
			};
		}
		#canViewerUseTabMemoryPool() {
			const viewer = im_v2_application_core.Core.getStore().getters['users/get'](im_v2_application_core.Core.getUserId());
			return Boolean(viewer) && !ViewerTypesWithoutTabMemoryPool.has(viewer.type);
		}
		async loadChatParticipants(dialogId) {
			const items = await this.#baseServerSearch.loadChatParticipants(dialogId);
			this.#forgetParticipantsOutside(items);
			this.#rememberItems(items, im_v2_lib_search.SearchItemOrigin.chatParticipants);
			const participants = this.#getDialogIds(items);
			this.#getStateStore()?.setChatParticipants(dialogId, participants);
			return participants;
		}

		// The composition replaces the previous one as a whole, and the mark of a participant is the strongest
		// one there is: whoever has left the chat keeps their place in the pool but goes back to the memory of
		// the tab, so the filter asks them for the verdicts of the server as it does for anybody from there.
		#forgetParticipantsOutside(items) {
			const participants = new Set(this.#getDialogIds(items));
			this.#localCollection.forEach((item, dialogId) => {
				if (item.origin === im_v2_lib_search.SearchItemOrigin.chatParticipants && !participants.has(dialogId)) {
					this.#localCollection.set(dialogId, {
						...item,
						origin: im_v2_lib_search.SearchItemOrigin.tabMemory
					});
				}
			});
		}

		// The composition loaded in a previous open of the list, if the tab has one. It goes back into the
		// pool as well: a participant of the chat whom no answer of this open has brought yet would otherwise
		// reach the local search as the memory of the tab, and the filter asks that part for the verdicts of
		// the server - the external participant of the current chat would be shown and not found.
		restoreChatParticipants(dialogId) {
			const participants = this.#getStateStore()?.getChatParticipants(dialogId) ?? null;
			if (participants === null) {
				return null;
			}
			this.#rememberItems(this.#toPoolItems(participants), im_v2_lib_search.SearchItemOrigin.chatParticipants);
			return participants;
		}
		#toPoolItems(dialogIds) {
			return dialogIds.map(dialogId => {
				return {
					dialogId
				};
			});
		}

		// the store of the tab is a part of the risky branch, so it is reached only through the same
		// configuration flag as the extended pool
		#getStateStore() {
			return this.#localSearchConfig.withTabMemoryPool ? im_v2_lib_search.MentionStateStore.getInstance() : null;
		}

		// with the tab memory pool the library sorts its own result, and sorting it again is not free:
		// people from the tab memory have no date, and the comparator pays with getters on every pair
		searchLocal(query) {
			const localCollection = [...this.#localCollection.values()];
			const result = this.#localSearch.search(query, localCollection);
			const sortedResult = this.#localSearchConfig.withTabMemoryPool ? result : im_v2_lib_search.sortByDate(result);
			return this.#getDialogIds(sortedResult);
		}
		async search(query) {
			const {
				items,
				outcome
			} = await this.#baseServerSearch.search(query);
			// whoever an answer of the search brought belongs to the memory of the tab and not to the
			// composition of the chat: the visibility filter asks such a person for the verdicts of the server
			this.#rememberItems(items, im_v2_lib_search.SearchItemOrigin.tabMemory);
			return {
				dialogIds: this.#getDialogIds(items),
				participantDialogIds: this.#getParticipantDialogIds(items),
				outcome
			};
		}

		// The part of the pool an item came from is known here and nowhere else, so the item reaches the
		// library already marked. The mark of the strongest part wins, as it does when the library merges the
		// parts: a participant of the chat stays one even when an answer of the search brings them again.
		#rememberItems(items, origin) {
			items.forEach(searchItem => {
				const knownOrigin = this.#localCollection.get(searchItem.dialogId)?.origin;
				const isKnownAsParticipant = knownOrigin === im_v2_lib_search.SearchItemOrigin.chatParticipants;
				this.#localCollection.set(searchItem.dialogId, {
					...searchItem,
					origin: isKnownAsParticipant ? knownOrigin : origin
				});
			});
		}
		#getDialogIds(items) {
			return items.map(item => item.dialogId);
		}
		#getParticipantDialogIds(items) {
			const chatParticipants = items.filter(item => item.isChatParticipant);
			return chatParticipants.map(item => item.dialogId);
		}
	}

	class ParticipantsService {
		async getRecentIds(dialogId) {
			const recentUsersOptions = {
				withFakeUsers: false,
				userLimit: im_v2_lib_search.MAX_ENTITIES_IN_SEARCH_LIST
			};
			const userList = im_v2_lib_search.getUsersFromRecentItems(recentUsersOptions);
			const userIds = userList.map(({
				dialogId: userId
			}) => userId);
			if (userIds.length === 0) {
				return [];
			}
			try {
				const params = {
					data: {
						dialogId,
						userIds
					}
				};
				const {
					relations
				} = await im_v2_lib_rest.runAction(im_v2_const.RestMethod.imV2ChatFilterUsersByParticipation, params);
				const members = relations.filter(member => member.isHidden === false);
				return members.map(({
					userId
				}) => userId.toString());
			} catch (error) {
				console.error('ParticipantsService: getIdsFromRecent error', error);
				return [];
			}
		}
	}

	// @vue/component
	const ContentFooter = {
		name: 'MentionContentFooter',
		components: {
			Loader: im_v2_component_elements_loader.Loader
		},
		props: {
			isLoading: {
				type: Boolean,
				default: false
			}
		},
		computed: {
			arrowsControlTitle() {
				return this.$Bitrix.Loc.getMessage('IM_TEXTAREA_MENTION_ARROWS_CONTROL').replace('##ARROWS_ICON##', '');
			},
			enterControlTitle() {
				return this.$Bitrix.Loc.getMessage('IM_TEXTAREA_MENTION_ENTER_CONTROL');
			},
			escControlTitle() {
				return this.$Bitrix.Loc.getMessage('IM_TEXTAREA_MENTION_ESC_CONTROL');
			}
		},
		template: `
		<div class="bx-im-mention-content-footer__container bx-im-mention-content-footer__scope">
			<div class="bx-im-mention-content-footer__controls">
				<div class="bx-im-mention-content-footer__control">
					<span class="bx-im-mention-content-footer__arrows-control-key"></span>
					<span class="bx-im-mention-content-footer__control-description">
						{{ arrowsControlTitle }}
					</span>
				</div>
				<div class="bx-im-mention-content-footer__control">
					<span class="bx-im-mention-content-footer__control-key">Enter</span>
					<span class="bx-im-mention-content-footer__control-description">{{ enterControlTitle }}</span>
				</div>
				<div class="bx-im-mention-content-footer__control">
					<span class="bx-im-mention-content-footer__control-key">Esc</span>
					<span class="bx-im-mention-content-footer__control-description">{{ escControlTitle }}</span>
				</div>
			</div>
			<Loader
				v-if="isLoading"
				class="bx-im-mention-content-footer__loader"
				data-testid="im-textarea-mention-loader"
			/>
		</div>
	`
	};

	class MentionInsertManager {
		#emitter;
		#handlersById = {
			[im_v2_const.SpecialMentionDialogId.allParticipants]: params => this.#emitAllParticipantsEvent(params),
			default: params => this.#emitBaseEvent(params)
		};
		constructor(context) {
			const {
				emitter
			} = context;
			this.#emitter = emitter;
		}
		insert(params) {
			const handler = this.#handlersById[params.id] || this.#handlersById.default;
			handler(params);
		}
		#emitBaseEvent(params) {
			const {
				id,
				dialogId,
				query,
				target,
				isParticipant,
				suppressAddToChatPopup
			} = params;
			const mentionText = im_v2_application_core.Core.getStore().getters['chats/get'](id, true).name;
			const mentionReplacement = im_v2_lib_utils.Utils.text.getMentionBbCode(id, mentionText);
			this.#emitter.emit(im_v2_const.EventType.textarea.insertMention, {
				mentionText,
				mentionReplacement,
				textToReplace: query,
				dialogId,
				target,
				mentionedUserId: id,
				isParticipant,
				suppressAddToChatPopup
			});
		}
		#emitAllParticipantsEvent(params) {
			const {
				dialogId,
				query,
				target
			} = params;
			const mentionText = main_core.Loc.getMessage('IM_TEXTAREA_MENTION_ALL_PARTICIPANTS_TEXT');
			const mentionReplacement = `[USER=${im_v2_const.SpecialMentionDialogId.allParticipants}]${mentionText}[/USER]`;
			this.#emitter.emit(im_v2_const.EventType.textarea.insertMention, {
				mentionText,
				mentionReplacement,
				textToReplace: query,
				dialogId,
				target
			});
		}
	}

	function getNewScrollPosition(element, scrollContainer, marginTop) {
		const containerPosition = main_core.Dom.getPosition(scrollContainer);
		const targetElementPosition = main_core.Dom.getPosition(element);
		const shouldScrollUp = targetElementPosition.top < containerPosition.top;
		const shouldScrollDown = targetElementPosition.bottom > containerPosition.bottom;
		let newScrollTop = scrollContainer.scrollTop;
		if (shouldScrollUp) {
			newScrollTop -= containerPosition.top - targetElementPosition.top + marginTop;
		} else if (shouldScrollDown) {
			newScrollTop += targetElementPosition.bottom - containerPosition.bottom + marginTop;
		}
		return newScrollTop;
	}
	function getMarginTop(element) {
		return parseFloat(window.getComputedStyle(element).marginTop);
	}

	const MentionItem = {
		name: 'MentionItem',
		components: {
			ChatAvatar: im_v2_component_elements_avatar.ChatAvatar,
			ChatTitle: im_v2_component_elements_chatTitle.ChatTitle
		},
		props: {
			id: {
				type: String,
				required: true
			},
			title: {
				type: String,
				default: ''
			},
			subtitle: {
				type: String,
				default: ''
			}
		},
		computed: {
			AvatarSize: () => im_v2_component_elements_avatar.AvatarSize
		},
		template: `
		<slot name="avatar">
			<ChatAvatar
				:avatarDialogId="id"
				:size="AvatarSize.M"
				class="bx-im-mention-item__avatar-container"
			/>
		</slot>
		<div class="bx-im-mention-item__content-container">
			<slot name="title">
				<ChatTitle
					:dialogId="id"
					:text="title"
					:withLeftIcon="false"
					class="bx-im-mention-item__title"
					data-testid="im-mention-item-title"
				/>
			</slot>
			<slot name="subtitle">
				<div class="bx-im-mention-item__subtitle" :title="subtitle">{{ subtitle }}</div>
			</slot>
		</div>
	`
	};

	const AllParticipantsItem = {
		name: 'AllParticipantsItem',
		components: {
			MentionItem
		},
		props: {
			item: {
				type: Object,
				required: true
			},
			selected: {
				type: Boolean,
				default: false
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		computed: {
			currentItem() {
				return this.item;
			}
		},
		methods: {
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div
			:class="{'--selected': selected}"
			class="bx-im-mention-item__container bx-im-mention-item__scope"
		>
			<MentionItem
				:id="currentItem.id"
				:title="currentItem.title"
				:subtitle="currentItem.subtitle"
			>
				<template #avatar>
					<div 
						class="bx-im-mention-item__all-avatar-container" 
						:title="loc('IM_TEXTAREA_MENTION_ALL_PARTICIPANTS_AVATAR_TITLE')"
					/>
				</template>
			</MentionItem>
		</div>
	`
	};

	// @vue/component
	const CopilotItem = {
		name: 'CopilotMentionItem',
		components: {
			MentionItem
		},
		props: {
			item: {
				type: Object,
				required: true
			},
			selected: {
				type: Boolean,
				default: false
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		computed: {
			subtitle() {
				return this.loc('IM_TEXTAREA_MENTION_COPILOT_SUBTITLE');
			},
			currentItem() {
				return this.item;
			}
		},
		methods: {
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div
			:class="{'--selected': selected}"
			class="bx-im-mention-item__container bx-im-mention-item__scope"
		>
			<MentionItem
				:id="currentItem.id"
				:title="currentItem.title"
				:subtitle="currentItem.subtitle"
			/>
		</div>
	`
	};

	class MentionAddUserService {
		#emitter;
		#chatService;
		constructor(context) {
			this.#emitter = context.emitter;
			this.#chatService = new im_v2_provider_service_chat.ChatService();
		}
		async addUser(params) {
			const {
				dialogId,
				userId
			} = params;
			const canAdd = await im_v2_lib_access.ChatAccessManager.canAddUsers(dialogId, [userId]);
			if (!canAdd) {
				return false;
			}
			await this.#addToChat(params);
			this.#emitter.emit(im_v2_const.EventType.mention.onAddUserToChat, {
				userId
			});
			return true;
		}
		async createChatFromUser(params) {
			const {
				dialogId,
				userId
			} = params;
			const {
				newDialogId
			} = await this.#chatService.extendToGroupChat({
				users: [dialogId, userId, im_v2_application_core.Core.getUserId()],
				ownerId: im_v2_application_core.Core.getUserId()
			});
			void im_public.Messenger.openChat(newDialogId);
		}
		async #addToChat(params) {
			const addMethodByChatType = {
				[im_v2_const.ChatType.collab]: () => this.#addToCollab(params),
				default: () => this.#addToDefaultChat(params)
			};
			const addMethod = addMethodByChatType[this.#getChatType(params.dialogId)] ?? addMethodByChatType.default;
			await addMethod();
		}
		async #addToCollab(params) {
			const {
				dialogId,
				userId
			} = params;
			await new im_v2_provider_service_collabInvitation.CollabInvitationService().addEmployees({
				dialogId,
				members: [userId]
			});
		}
		async #addToDefaultChat(params) {
			const {
				chatId,
				userId
			} = params;
			await this.#chatService.addToChat({
				chatId,
				members: [userId],
				showHistory: true
			});
		}
		#getChatType(dialogId) {
			return im_v2_application_core.Core.getStore().getters['chats/get'](dialogId, true).type;
		}
	}

	const AddToChatTitleByChatType = {
		[im_v2_const.ChatType.taskComments]: main_core.Loc.getMessage('IM_TEXTAREA_MENTION_ADD_TO_TASK_COMMENTS_DROPDOWN_MENU'),
		default: main_core.Loc.getMessage('IM_TEXTAREA_MENTION_ADD_TO_CHAT_DROPDOWN_MENU')
	};
	class AddToChatDropdownMenu extends im_v2_lib_menu.BaseMenu {
		constructor(applicationContext) {
			super();
			this.id = im_v2_const.PopupType.mentionAddToChatDropdown;
			const {
				emitter
			} = applicationContext;
			this.emitter = emitter;
		}
		getMenuOptions() {
			return {
				...super.getMenuOptions(),
				angle: false
			};
		}
		getMenuItems() {
			return [this.#getAddToChatItem()];
		}
		#getAddToChatItem() {
			return {
				title: AddToChatTitleByChatType[this.#getChatType()] ?? AddToChatTitleByChatType.default,
				icon: ui_iconSet_api_core.Outline.ADD_PERSON,
				onClick: async () => {
					try {
						this.#insertMention();
						await this.#handleAddToChat();
					} catch {
						im_v2_lib_notifier.Notifier.chat.handleUserAddError(this.#getChatType());
					}
				}
			};
		}
		#insertMention() {
			const params = {
				id: this.context.userId,
				dialogId: this.context.dialogId,
				query: this.context.searchQuery,
				target: this.context.target,
				suppressAddToChatPopup: true
			};
			const insertManager = new MentionInsertManager({
				emitter: this.emitter
			});
			insertManager.insert(params);
		}
		async #handleAddToChat() {
			im_v2_lib_analytics.Analytics.getInstance().mention.onClickAddToChat(this.context.dialogId);
			if (this.#isUser()) {
				await this.#getAddUserService().createChatFromUser({
					dialogId: this.context.dialogId,
					userId: this.context.userId
				});
				return;
			}
			const isAdded = await this.#getAddUserService().addUser({
				dialogId: this.context.dialogId,
				chatId: this.context.chatId,
				userId: this.context.userId
			});
			if (isAdded) {
				im_v2_lib_notifier.Notifier.chat.handleUserAddComplete(this.#getChatType());
			}
		}
		#getAddUserService() {
			return new MentionAddUserService({
				emitter: this.emitter
			});
		}
		#getChatType() {
			const dialog = im_v2_application_core.Core.getStore().getters['chats/get'](this.context.dialogId, true);
			return dialog.type;
		}
		#isUser() {
			return im_v2_application_core.Core.getStore().getters['chats/isUser'](this.context.dialogId);
		}
	}

	const DropdownTitleByChatType = {
		[im_v2_const.ChatType.taskComments]: main_core.Loc.getMessage('IM_TEXTAREA_MENTION_ADD_TO_TASK_COMMENTS_DROPDOWN_TITLE'),
		default: main_core.Loc.getMessage('IM_TEXTAREA_MENTION_ADD_TO_CHAT_DROPDOWN_TITLE')
	};

	// @vue/component
	const AddToChatDropdown = {
		name: 'AddToChatDropdown',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		inject: {
			mentionInsertTarget: {
				default: im_v2_const.TextareaTarget.main
			}
		},
		props: {
			userId: {
				type: String,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			},
			searchQuery: {
				type: String,
				default: ''
			}
		},
		data() {
			return {
				showMenu: false
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			dialog() {
				return this.$store.getters['chats/get'](this.dialogId, true);
			},
			title() {
				return DropdownTitleByChatType[this.dialog.type] ?? DropdownTitleByChatType.default;
			}
		},
		methods: {
			closeMenu() {
				this.showMenu = false;
				this.getEmitter().emit(im_v2_const.EventType.mention.onNestedMenuClosed);
			},
			openMenu(event) {
				if (!this.contextMenuManager) {
					this.contextMenuManager = new AddToChatDropdownMenu({
						emitter: this.getEmitter()
					});
					this.contextMenuManager.subscribe(im_v2_lib_menu.BaseMenu.events.close, this.closeMenu);
				}
				const context = {
					chatId: this.dialog.chatId,
					dialogId: this.dialogId,
					userId: this.userId,
					searchQuery: this.searchQuery,
					target: this.mentionInsertTarget
				};
				this.contextMenuManager.openMenu(context, event.currentTarget);
				this.showMenu = true;
			},
			toggleMenu(event) {
				if (this.showMenu) {
					this.closeMenu();
					return;
				}
				this.openMenu(event);
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div
			class="bx-im-mention-chat-add-dropdown__container"
			data-testid="im-mention-add-to-chat-btn"
			@mousedown.prevent
			@click.stop="toggleMenu"
		>
			<div class="bx-im-mention-chat-add-dropdown__separator"></div>
			<div :title="title" class="bx-im-mention-chat-add-dropdown__title">{{ title }}</div>
			<BIcon
				v-if="!showMenu"
				class="bx-im-mention-chat-add-dropdown__icon"
				:name="OutlineIcons.CHEVRON_DOWN_S"
			/>
			<BIcon
				v-else
				class="bx-im-mention-chat-add-dropdown__icon"
				:name="OutlineIcons.CHEVRON_TOP_S"
			/>
		</div>
	`
	};

	function canAddToChat(dialogId, userId) {
		const isCurrentUserGuest = im_v2_application_core.Core.getStore().getters['users/isGuest'](im_v2_application_core.Core.getUserId());
		const isGuestItem = im_v2_application_core.Core.getStore().getters['users/isGuest'](userId);
		if (isCurrentUserGuest || isGuestItem) {
			return false;
		}
		const permissionManager = im_v2_lib_permission.PermissionManager.getInstance();
		const {
			type
		} = im_v2_application_core.Core.getStore().getters['chats/get'](dialogId, true);
		if (type === im_v2_const.ChatType.user && !permissionManager.canPerformActionByUserType(im_v2_const.ActionByUserType.createChat)) {
			return false;
		}
		return permissionManager.canPerformActionByRole(im_v2_const.ActionByRole.extend, dialogId);
	}

	// @vue/component
	const DefaultItem = {
		name: 'DefaultMentionItem',
		components: {
			ChatTitleWithHighlighting: im_v2_component_elements_chatTitle.ChatTitleWithHighlighting,
			MentionItem,
			AddToChatDropdown
		},
		props: {
			item: {
				type: Object,
				required: true
			},
			selected: {
				type: Boolean,
				default: false
			},
			query: {
				type: String,
				default: ''
			},
			dialogId: {
				type: String,
				required: true
			},
			isParticipant: {
				type: Boolean,
				required: true
			}
		},
		computed: {
			itemDialog() {
				return this.getDialog(this.item.id);
			},
			isItemUser() {
				return this.itemDialog.type === im_v2_const.ChatType.user;
			},
			subtitleWithHighlighting() {
				return im_v2_lib_textHighlighter.highlightText(main_core.Text.encode(this.item.subtitle), this.query);
			},
			currentItem() {
				return this.item;
			},
			isAddingUserByMentionAvailable() {
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isAddingUserByMentionAvailable);
			},
			canAddToChat() {
				if (this.isParticipant || !this.isAddingUserByMentionAvailable || !this.isItemUser) {
					return false;
				}
				return canAddToChat(this.dialogId, this.currentItem.id);
			}
		},
		methods: {
			getDialog(dialogId) {
				return this.$store.getters['chats/get'](dialogId, true);
			}
		},
		template: `
		<div
			:class="{'--selected': selected}"
			class="bx-im-mention-item__container bx-im-mention-item__scope"
		>
			<MentionItem :id="currentItem.id">
				<template #title>
					<ChatTitleWithHighlighting
						:dialogId="currentItem.id"
						:textToHighlight="query"
						:text="currentItem.title"
						class="bx-im-mention-item__title"
						data-testid="im-mention-item-title"
					/>
				</template>
				<template #subtitle>
					<div v-if="isItemUser" class="bx-im-mention-item__subtitle" :title="currentItem.subtitle" v-html="subtitleWithHighlighting"></div>
					<div v-else class="bx-im-mention-item__subtitle" :title="currentItem.subtitle">{{ currentItem.subtitle }}</div>
				</template>
			</MentionItem>
			<AddToChatDropdown v-if="canAddToChat" :dialogId="dialogId" :userId="currentItem.id" :searchQuery="query" />
		</div>
	`
	};

	const GRADIENT_HEIGHT = 13;

	// @vue/component
	const MentionItemsContainer = {
		name: 'MentionItemsContainer',
		components: {
			AllParticipantsItem,
			CopilotItem,
			DefaultItem,
			ScrollWithGradient: im_v2_component_elements_scrollWithGradient.ScrollWithGradient
		},
		provide() {
			return {
				mentionInsertTarget: this.target
			};
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			items: {
				type: Array,
				required: true
			},
			participantsIds: {
				type: Set,
				default: () => new Set()
			},
			query: {
				type: String,
				default: ''
			},
			target: {
				type: String,
				default: im_v2_const.TextareaTarget.main
			},
			resolveItemComponent: {
				type: Function,
				default: null
			},
			onItemSelect: {
				type: Function,
				default: null
			},
			selectEventType: {
				type: String,
				default: im_v2_const.EventType.mention.selectItem
			}
		},
		emits: ['close'],
		data() {
			return {
				// the highlight holds a person, not a row number: the result is rebuilt while the pointer
				// stands still, and a kept number would point at somebody else
				selectedItemId: null
			};
		},
		computed: {
			GRADIENT_HEIGHT: () => GRADIENT_HEIGHT,
			// a person gone from the result leaves no row to highlight, so the first one takes the highlight
			selectedIndex() {
				const index = this.items.findIndex(item => item.id === this.selectedItemId);
				return index === -1 ? 0 : index;
			},
			preparedQuery() {
				return this.query.trim().toLowerCase();
			},
			copilotBotDialogId() {
				return this.$store.getters['users/bots/getCopilotBotDialogId'];
			}
		},
		watch: {
			preparedQuery() {
				this.selectedItemId = null;
			}
		},
		created() {
			main_core.Event.bind(window, 'keydown', this.onKeyDown);
			this.getEmitter().subscribe(this.selectEventType, this.onInsertMentionText);
		},
		beforeUnmount() {
			main_core.Event.unbind(window, 'keydown', this.onKeyDown);
			this.getEmitter().unsubscribe(this.selectEventType, this.onInsertMentionText);
		},
		methods: {
			isParticipant(id) {
				const currentUserId = im_v2_application_core.Core.getUserId().toString();
				if (currentUserId === id) {
					return true;
				}
				return this.participantsIds.has(id);
			},
			getComponentToShow(id) {
				if (this.resolveItemComponent) {
					return this.resolveItemComponent(id);
				}
				const components = {
					[im_v2_const.SpecialMentionDialogId.allParticipants]: AllParticipantsItem,
					[this.copilotBotDialogId]: CopilotItem,
					default: DefaultItem
				};
				return components[id] ?? components.default;
			},
			onScroll() {
				main_popup.PopupManager.getPopupById(im_v2_const.PopupType.mentionAddToChatDropdown)?.close();
			},
			onKeyDown(event) {
				if (this.items.length === 0) {
					return;
				}
				const isStepDown = im_v2_lib_utils.Utils.key.isCombination(event, 'ArrowDown');
				const isStepUp = im_v2_lib_utils.Utils.key.isCombination(event, 'ArrowUp');
				// a key that moves nothing in the list leaves the highlight alone: pinning it to a person on
				// every keydown would stop it from following the first row, and the lookup of the row below
				// would force a layout on every character typed
				if (!isStepDown && !isStepUp) {
					return;
				}
				const lastIndex = this.items.length - 1;
				let nextIndex = this.selectedIndex;
				if (isStepDown) {
					nextIndex = nextIndex === lastIndex ? 0 : nextIndex + 1;
				}
				if (isStepUp) {
					nextIndex = nextIndex === 0 ? lastIndex : nextIndex - 1;
				}
				this.selectedItemId = this.items[nextIndex].id;
				this.scrollToSelectedItem();
			},
			// the row is looked up after the highlight is settled: a person gone from the result has no row
			scrollToSelectedItem() {
				const element = this.getDomElementByIndex(this.selectedIndex);
				if (!element) {
					return;
				}
				const scrollContainer = this.$refs['scroll-gradient'].getContainer();
				const marginTop = getMarginTop(this.$refs['popup-items']);
				scrollContainer.scrollTop = getNewScrollPosition(element, scrollContainer, marginTop);
			},
			getDomElementByIndex(index) {
				return this.$refs['popup-items'].querySelector(`[data-index="${index}"]`);
			},
			onItemHover(id) {
				this.selectedItemId = id;
			},
			onInsertMentionText() {
				if (!main_core.Type.isArrayFilled(this.items)) {
					return;
				}
				this.insertMentionText(this.items[this.selectedIndex].id);
			},
			onItemClick(id) {
				this.insertMentionText(id);
				this.$emit('close');
			},
			insertMentionText(id) {
				if (this.onItemSelect) {
					const selectedItem = this.items.find(item => item.id === id);
					if (selectedItem) {
						this.onItemSelect(selectedItem);
					}
					return;
				}
				const insertManager = new MentionInsertManager({
					emitter: this.getEmitter()
				});
				insertManager.insert({
					id,
					dialogId: this.dialogId,
					query: this.query,
					target: this.target,
					isParticipant: this.isParticipant(id)
				});
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			}
		},
		template: `
		<ScrollWithGradient
			v-if="items.length > 0"
			ref="scroll-gradient"
			:gradientSize="GRADIENT_HEIGHT"
			@scroll="onScroll"
		>
			<div class="bx-im-mention-popup-content__items" ref="popup-items">
				<component
					v-for="(item, index) in items"
					:data-index="index"
					:is="getComponentToShow(item.id)"
					:isParticipant="isParticipant(item.id)"
					:item="item"
					:query="query"
					:dialogId="dialogId"
					:selected="index === selectedIndex"
					data-testid="im-mention-item"
					@click="onItemClick(item.id)"
					@close="$emit('close')"
					@mouseover="onItemHover(item.id)"
				/>
			</div>
		</ScrollWithGradient>
	`
	};

	// @vue/component
	const SearchEmptyState = {
		name: 'MentionSearchEmptyState',
		template: `
		<div class="bx-im-mention-empty-state__scope bx-im-mention-empty-state__container">
			<span class="bx-im-mention-empty-state__icon"></span>
			<span class="bx-im-mention-empty-state__title">
				{{ $Bitrix.Loc.getMessage('IM_TEXTAREA_MENTION_EMPTY_STATE') }}
			</span>
		</div>
	`
	};

	// @vue/component
	const SearchStatusLine = {
		name: 'MentionSearchStatusLine',
		props: {
			text: {
				type: String,
				required: true
			}
		},
		emits: ['retry', 'focusTextarea'],
		setup() {
			// the notice names what exactly is retried, and the accessible name of the button refers to it
			return {
				noticeId: `bx-im-mention-status-notice-${main_core.Text.getRandom()}`
			};
		},
		computed: {
			retryTitle() {
				return this.$Bitrix.Loc.getMessage('IM_TEXTAREA_MENTION_SEARCH_ERROR_RETRY');
			}
		},
		// a successful retry removes the notice together with the button, and a control removed under the
		// focus leaves it on the body: the field the list was opened from takes the focus back beforehand
		beforeUnmount() {
			const action = this.$refs.action;
			if (action && ui_a11y.FocusNavigator.getActiveElement(action) === action) {
				this.$emit('focusTextarea');
			}
		},
		template: `
		<div
			class="bx-im-mention-empty-state__scope bx-im-mention-empty-state__container"
			data-testid="im-textarea-mention-status"
		>
			<span class="bx-im-mention-empty-state__title" :id="noticeId">{{ text }}</span>
			<button
				type="button"
				class="bx-im-mention-empty-state__action"
				data-testid="im-textarea-mention-retry-btn"
				ref="action"
				:aria-describedby="noticeId"
				@click="$emit('retry')"
			>
				{{ retryTitle }}
			</button>
		</div>
	`
	};

	// the pause before a request and the minimal interval between two of them: both values come from
	// measurements and are confirmed on a production portal after the rollout
	const SERVER_SEARCH_DELAY = 200;
	const MIN_SERVER_SEARCH_INTERVAL = 300;
	const MentionListState = {
		items: 'items',
		loadingFirstPortion: 'loadingFirstPortion',
		nothingFound: 'nothingFound',
		searchUnavailable: 'searchUnavailable',
		partialList: 'partialList',
		degradedSearch: 'degradedSearch'
	};
	// @vue/component
	const MentionPopupContent = {
		name: 'MentionPopupContent',
		components: {
			ContentFooter,
			SearchEmptyState,
			SearchStatusLine,
			MentionItemsContainer
		},
		// <visually-hidden> comes from ui.a11y as a custom element, so it is not looked up among components
		compilerOptions: {
			isCustomElement: tag => tag === 'visually-hidden'
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			query: {
				type: String,
				default: ''
			},
			searchChats: {
				type: Boolean,
				default: true
			},
			withCopilot: {
				type: Boolean,
				default: true
			},
			target: {
				type: String,
				default: im_v2_const.TextareaTarget.main
			}
		},
		emits: ['close', 'adjustPosition', 'focusTextarea'],
		data() {
			return {
				lastSearchOutcome: null,
				searchResult: [],
				chatParticipants: [],
				chatParticipantsOutcome: null,
				pendingRequests: 0,
				needTopShadow: false,
				needBottomShadow: true,
				confirmedParticipantsIds: new Set()
			};
		},
		computed: {
			MentionListState: () => MentionListState,
			// A person is a participant of the chat while the composition holds them or while a source that
			// outlives a refresh of the composition confirms it. The composition is replaced as a whole, so
			// whoever has left the chat stops being a participant with the answer that no longer brings them:
			// a stale mark would raise them among the results and hide the action of adding them to the chat.
			participantsIds() {
				return new Set([...this.confirmedParticipantsIds, ...this.chatParticipants]);
			},
			dialog() {
				return im_v2_application_core.Core.getStore().getters['chats/get'](this.dialogId, true);
			},
			items() {
				if (!this.isEmptyQuery) {
					return this.dynamicItemsToShow;
				}
				return [...this.fixedItemsToShow, ...this.dynamicItemsToShow];
			},
			fixedItemsToShow() {
				const items = [{
					id: this.copilotBotDialogId,
					title: new MentionItemFormatter(this.copilotBotDialogId).getTitle(),
					subtitle: this.loc('IM_TEXTAREA_MENTION_COPILOT_SUBTITLE'),
					showCondition: this.needToShowFixedCopilot
				}, {
					id: im_v2_const.SpecialMentionDialogId.allParticipants,
					title: this.loc('IM_TEXTAREA_MENTION_ALL_PARTICIPANTS_TITLE'),
					subtitle: this.loc('IM_TEXTAREA_MENTION_ALL_PARTICIPANTS_SUBTITLE'),
					showCondition: this.needToShowAllParticipants
				}];
				return items.filter(item => item.showCondition).map(({
					id,
					title,
					subtitle
				}) => ({
					id,
					title,
					subtitle
				}));
			},
			dynamicItemsToShow() {
				return this.formattedDynamicItems(this.dynamicItems);
			},
			// the start screen and the result of a query are separate branches: with an empty query the list
			// shows the composition of the chat (or the recent people) as a whole, there is nothing to search
			dynamicItems() {
				if (!this.isEmptyQuery) {
					return this.searchResult;
				}
				if (this.needToShowRecentUsersOnStartScreen) {
					return this.usersFromRecent;
				}
				return this.chatParticipants;
			},
			// a request still in flight is no reason to fall back to the recent users, a failed one is
			needToShowRecentUsersOnStartScreen() {
				return this.chatParticipantsOutcome !== null && this.chatParticipants.length <= 1;
			},
			usersFromRecent() {
				return im_v2_lib_search.getUsersFromRecentItems({
					withFakeUsers: false
				}).map(({
					dialogId
				}) => dialogId);
			},
			preparedQuery() {
				return this.query.trim().toLowerCase();
			},
			isEmptyQuery() {
				return this.preparedQuery.length === 0;
			},
			// the sign of loading is a derivation of the counted requests and not a flag of its own: a request
			// is counted from the moment it is queued, and the sign goes off with the last one that raised it
			isLoading() {
				return this.pendingRequests > 0;
			},
			// fixed items are not counted: they are shown by their own rules and never mean 'something found'
			hasFoundItems() {
				return this.dynamicItems.length > 0;
			},
			// the order of the checks matters: a missing chat composition outranks the search outcome,
			// and a failed outcome outranks a request in flight, so the notice does not blink while typing goes on
			listState() {
				// on the start screen the failure of the composition is itself what there is to report: with
				// the recent people empty too, the popup would otherwise stay blank without a word of why
				if ((this.hasFoundItems || this.isEmptyQuery) && this.chatParticipantsOutcome === SearchOutcome.failure) {
					return MentionListState.partialList;
				}
				if (this.lastSearchOutcome === SearchOutcome.failure) {
					return this.hasFoundItems ? MentionListState.degradedSearch : MentionListState.searchUnavailable;
				}
				if (this.hasFoundItems) {
					return MentionListState.items;
				}
				if (this.isLoading) {
					return MentionListState.loadingFirstPortion;
				}
				return this.isEmptyQuery ? MentionListState.items : MentionListState.nothingFound;
			},
			// searchUnavailable and degradedSearch report the same failure, so they share one notice
			statusLineText() {
				const phraseCodes = {
					[MentionListState.searchUnavailable]: 'IM_TEXTAREA_MENTION_SEARCH_ERROR',
					[MentionListState.degradedSearch]: 'IM_TEXTAREA_MENTION_SEARCH_ERROR',
					[MentionListState.partialList]: 'IM_TEXTAREA_MENTION_PARTICIPANTS_ERROR'
				};
				const phraseCode = phraseCodes[this.listState];
				return phraseCode ? this.loc(phraseCode) : '';
			},
			// A message about what has just happened, not a label of the current state: the number of matches
			// makes the text differ from result to result, so every new result is announced. States with a
			// visible notice of their own are announced by its text, and the start screen shows the
			// composition of the chat, where no search has happened at all: neither adds a message here.
			stateAnnouncement() {
				const hasVisibleNotice = Boolean(this.statusLineText) || this.listState === MentionListState.nothingFound;
				if (this.isEmptyQuery || hasVisibleNotice) {
					return '';
				}

				// the request is reported by the sign of loading and not by a state of the map: a list already
				// on the screen keeps the state at items, and the search going on behind it would stay
				// unreported otherwise - the very case the feature makes the usual one
				if (this.isLoading) {
					return this.loc('IM_TEXTAREA_MENTION_SEARCH_IN_PROGRESS');
				}
				return this.locPlural('IM_TEXTAREA_MENTION_SEARCH_RESULTS_COUNT', this.dynamicItems.length);
			},
			searchConfig() {
				const exclude = [];
				if (!this.searchChats) {
					exclude.push(im_v2_lib_search.EntitySearch.chats);
				}

				// the mark of a request from the mention list: the server lowers the threshold of the query
				// length for it alone, the other consumers of the provider keep theirs
				return {
					exclude,
					contextChatId: this.dialog.chatId,
					mentionSearch: true
				};
			},
			copilotBotDialogId() {
				return this.$store.getters['users/bots/getCopilotBotDialogId'];
			},
			needToShowFixedCopilot() {
				if (!this.withCopilot) {
					return false;
				}
				const isChannel = im_v2_lib_channel.ChannelManager.isChannel(this.dialogId);
				const isCopilotChat = new im_v2_lib_copilot.CopilotManager().isCopilotChat(this.dialogId);
				if (isChannel || isCopilotChat) {
					return false;
				}
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isCopilotMentionAvailable);
			},
			needToShowAllParticipants() {
				if (this.dialog.type === im_v2_const.ChatType.user) {
					return false;
				}
				if (this.dialog.type === im_v2_const.ChatType.copilot) {
					return new im_v2_lib_copilot.CopilotManager().isGroupCopilotChat(this.dialogId);
				}
				return true;
			}
		},
		watch: {
			async listState() {
				await this.adjustPosition();
			},
			async searchResult() {
				await this.adjustPosition();
			},
			preparedQuery(newQuery, previousQuery) {
				if (newQuery === previousQuery) {
					return;
				}
				void this.startSearch(newQuery);
			}
		},
		async created() {
			this.initSettings();
			this.isUnmounted = false;
			this.searchService = new MentionSearchService(this.searchConfig);
			// the timer of the request scheduled last - see scheduleServerSearch
			this.serverSearchTimerId = null;
			// no request has left yet, so the first one is held by the pause alone
			this.nextServerSearchAllowedAt = 0;
			// the end of the wait of the request queued last - see queueServerSearch
			this.finishQueuedSearch = null;
			this.getEmitter().subscribe(im_v2_const.EventType.mention.onAddUserToChat, this.onAddUserToChat);
			void this.initSearchState();
		},
		beforeUnmount() {
			this.isUnmounted = true;
			this.cancelScheduledSearch();
			this.getEmitter().unsubscribe(im_v2_const.EventType.mention.onAddUserToChat, this.onAddUserToChat);
		},
		methods: {
			async initSearchState() {
				const requests = [this.initChatParticipants()];

				// the popup can be opened with a query already typed in another input: preparedQuery never
				// changes, so its watcher never fires and the first search is started by hand. It goes beside
				// the composition of the chat and not after it, so neither wait holds the other back.
				if (!this.isEmptyQuery) {
					requests.push(this.startSearch(this.preparedQuery));
				}
				await Promise.all(requests);
			},
			// Both requests are started before the first await, and each one applies its own result: the list is
			// drawn from the chat participants without waiting for the recent ones. Neither half rejects - each
			// one keeps its own failure, one as a list state and the other as an empty answer - so a failure of
			// one of them cannot take the other down with it.
			async initChatParticipants() {
				const storedParticipants = this.searchService.restoreChatParticipants(this.dialogId);
				const loadParticipants = () => {
					return Promise.all([this.loadChatParticipants(), this.loadRecentParticipants()]);
				};
				if (main_core.Type.isArrayFilled(storedParticipants)) {
					// the composition of a previous open is shown at once, and the request that follows only
					// refreshes it: with a list on the screen the indicator of the first request is not raised
					this.applyChatParticipants(storedParticipants);
					await loadParticipants();
					return;
				}
				await this.trackRequest(loadParticipants);
			},
			async loadRecentParticipants() {
				const participantsIdsFromRecent = await new ParticipantsService().getRecentIds(this.dialogId);
				this.addParticipants(participantsIdsFromRecent);
			},
			onAddUserToChat(event) {
				const {
					userId
				} = event.getData();
				this.addParticipants([userId]);
			},
			// the threshold comes from the server as a ready number: the mention list searches from a shorter
			// query than the rest of the messenger, and the server counts how much shorter. The common
			// threshold is the fallback, so a client of the new build on an older server asks no earlier than
			// that server is ready to answer.
			initSettings() {
				const settings = main_core.Extension.getSettings('im.v2.component.textarea');
				const defaultMinTokenSize = 3;
				const commonMinTokenSize = settings.get('minSearchTokenSize', defaultMinTokenSize);
				this.minTokenSize = settings.get('mentionSearchMinTokenSize', commonMinTokenSize);
			},
			// the outcome is kept here instead of being thrown: a missing composition is a list state,
			// not a reason to leave the popup on the loading indicator forever
			async loadChatParticipants() {
				try {
					this.applyChatParticipants(await this.searchService.loadChatParticipants(this.dialogId));
					this.chatParticipantsOutcome = SearchOutcome.success;
				} catch {
					this.chatParticipantsOutcome = SearchOutcome.failure;
				}
			},
			// The composition is replaced as a whole, so the answer of the refresh leaves nothing stale on the
			// screen: those who left the chat go from the list, those who were added appear in it. For a query
			// that is not empty this means rebuilding its local layers on the new composition - the pool knew
			// nothing about these people while the query was being typed, and below the threshold of the server
			// no request would bring them - while whoever the server has already answered keeps their place.
			applyChatParticipants(participants) {
				const previousParticipants = this.chatParticipants;
				const shownItems = this.searchResult;
				this.chatParticipants = participants;
				if (this.isEmptyQuery) {
					this.searchResult = participants;
					return;
				}
				const stillInChat = new Set(participants);
				const leftTheChat = new Set(previousParticipants.filter(dialogId => !stillInChat.has(dialogId)));
				const shownTail = shownItems.filter(dialogId => !leftTheChat.has(dialogId));

				// the rebuilt layers are the base the tail of what is already shown is appended to
				this.searchResult = this.rebuildResult(this.preparedQuery);
				this.searchResult = this.appendServerResult(shownTail);
			},
			// the query is read here instead of being passed in: a request held back by the minimal interval
			// leaves with the latest query, not with the one that started the wait
			async searchOnServer() {
				const query = this.preparedQuery;

				// the pause and the minimal interval outlive the query the request was scheduled on, and the
				// line goes on changing meanwhile: a query shortened below the threshold since then leaves
				// nothing to ask the server about
				if (query.length < this.minTokenSize) {
					this.releaseQueuedSearch();
					return;
				}
				await this.trackRequest(async () => {
					// the wait is over: from here on the request itself is what the sign of loading stands on
					this.releaseQueuedSearch();
					// the moment the next wait is counted from, so two requests never come closer than the interval
					this.nextServerSearchAllowedAt = Date.now() + MIN_SERVER_SEARCH_INTERVAL;
					const {
						dialogIds,
						participantDialogIds,
						outcome
					} = await this.searchService.search(query);
					if (this.isUnmounted || query !== this.preparedQuery) {
						return;
					}
					this.lastSearchOutcome = outcome;
					this.addParticipants(participantDialogIds);
					this.searchResult = this.appendServerResult(dialogIds);
				});
			},
			// a changed query rebuilds the whole result; the start screen is a branch of its own
			async startSearch(query) {
				if (query.length === 0) {
					this.cleanSearchResult();
					return;
				}
				this.searchResult = this.rebuildResult(query);
				await this.requestServerSearch(query);
			},
			async requestServerSearch(query) {
				// a query too short to reach the server keeps no outcome of a previous one: the notice of a
				// failure would stay above a list built on local matches alone, with a retry that does nothing
				if (query.length < this.minTokenSize) {
					this.lastSearchOutcome = null;
					// a request queued by a longer query will not leave anymore, so it stops being counted
					this.releaseQueuedSearch();
					return;
				}

				// the sign of loading belongs to the whole wait and not to the request alone: the request is
				// held back for up to the minimal interval between two of them, and the list would report
				// nothing found for all that time
				await this.trackRequest(() => this.queueServerSearch());
			},
			// The wait of the queued request ends in one of three ways: the request left and answered, the
			// query got too short for it, or the next keystroke restarted the pause - and then the call queued
			// before it never leaves, so it is released here instead of being counted forever.
			queueServerSearch() {
				this.releaseQueuedSearch();
				return new Promise(resolve => {
					this.finishQueuedSearch = resolve;
					this.scheduleServerSearch();
				});
			},
			// One timer holds both rules of the schedule: its wait is the pause after the last change of the
			// line, stretched until the minimal interval since the last request has passed. A pause with a
			// limiter of the rate behind it would not do - the limiter keeps a tail of its own that the pause
			// does not cancel, and a request leaves in the middle of the typing, the same line going twice.
			scheduleServerSearch() {
				this.cancelScheduledSearch();
				const wait = Math.max(SERVER_SEARCH_DELAY, this.nextServerSearchAllowedAt - Date.now());
				this.serverSearchTimerId = setTimeout(() => {
					this.serverSearchTimerId = null;
					void this.searchOnServer();
				}, wait);
			},
			cancelScheduledSearch() {
				clearTimeout(this.serverSearchTimerId);
				this.serverSearchTimerId = null;
			},
			// a call already released leaves nothing to release: the counter is let go once per queued request
			releaseQueuedSearch() {
				this.finishQueuedSearch?.();
				this.finishQueuedSearch = null;
			},
			// partialList is caused by the request of the open, so its retry repeats that request, not the search
			async handleRetry() {
				// a request already in flight is the very one the retry would repeat: a second one would race
				// it past the minimal interval, and the answer that came last would decide the state
				if (this.isLoading) {
					return;
				}
				if (this.listState !== MentionListState.partialList) {
					this.retrySearch();
					return;
				}
				await this.trackRequest(() => this.loadChatParticipants());
			},
			// The step that failed is the request, and the query has not changed since: the shown rows keep
			// their positions, so nothing is rebuilt. A retry is an explicit action and not a stream of typing,
			// so it goes to the server at once - held back by the pause, the click would leave no sign of being
			// taken at all, and the next one would replace it instead of asking again.
			retrySearch() {
				void this.searchOnServer();
			},
			// every request that raises the sign of loading is counted here, so the one that answers first no
			// longer lowers it for the others: the composition of the chat and a search are counted alike
			async trackRequest(request) {
				this.pendingRequests++;
				try {
					await request();
				} finally {
					this.pendingRequests--;
				}
			},
			cleanSearchResult() {
				this.searchResult = this.chatParticipants;
				this.lastSearchOutcome = null;
			},
			async adjustPosition() {
				await this.$nextTick();
				this.$emit('adjustPosition');
			},
			// the layers of the result in a fixed order: the chat participants that matched the query, then
			// the rest of the local matches by the date of the last message. The people found by the server
			// join the tail through appendServerResult and never take a place among the first two layers.
			rebuildResult(query) {
				const localMatches = this.searchService.searchLocal(query);
				const participantMatches = this.chatParticipantMatches(localMatches);
				const shownIds = new Set(participantMatches);
				return [...participantMatches, ...localMatches.filter(dialogId => !shownIds.has(dialogId))];
			},
			// the loaded composition keeps the order the server gave it - by the last message in this chat;
			// participants known only from a search answer follow it
			chatParticipantMatches(localMatches) {
				const matchedIds = new Set(localMatches);
				const fromComposition = this.chatParticipants.filter(dialogId => matchedIds.has(dialogId));
				const compositionIds = new Set(fromComposition);
				const restOfParticipants = localMatches.filter(dialogId => {
					return this.participantsIds.has(dialogId) && !compositionIds.has(dialogId);
				});
				return [...fromComposition, ...restOfParticipants];
			},
			// an answer to an unchanged query only appends: no shown row changes its position
			appendServerResult(newItems) {
				return [...new Set([...this.searchResult, ...newItems])];
			},
			isChat(dialogId) {
				return dialogId.startsWith(im_v2_const.DialogIdChatPrefix);
			},
			formattedDynamicItems(items) {
				return items.map(dialogId => {
					return new MentionItemFormatter(dialogId).format();
				});
			},
			// the confirmations that outlive a refresh of the composition: the recent conversations, an answer
			// of the search and a person added to the chat in front of the employee
			addParticipants(items) {
				items.forEach(userId => this.confirmedParticipantsIds.add(userId));
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			},
			locPlural(phraseCode, count) {
				return main_core.Loc.getMessagePlural(phraseCode, count, {
					'#COUNT#': count
				});
			}
		},
		template: `
		<div class="bx-im-mention-popup-content__container" :data-testid="'im-mention-popup-' + target">
			<MentionItemsContainer
				:dialogId="dialogId"
				:query="query"
				:items="items"
				:participantsIds="participantsIds"
				:target="target"
				@close="$emit('close')"
			/>
			<div role="status">
				<SearchEmptyState v-if="listState === MentionListState.nothingFound" />
				<SearchStatusLine
					v-else-if="statusLineText"
					:text="statusLineText"
					@retry="handleRetry"
					@focusTextarea="$emit('focusTextarea')"
				/>
				<visually-hidden>{{ stateAnnouncement }}</visually-hidden>
			</div>
			<ContentFooter :isLoading="isLoading" />
		</div>
	`
	};

	const POPUP_ID$2 = 'im-mention-popup';

	// @vue/component
	const MentionPopup = {
		name: 'MentionPopup',
		components: {
			MessengerPopup: im_v2_component_elements_popup.MessengerPopup,
			MentionPopupContent
		},
		props: {
			bindElement: {
				type: Object,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			},
			query: {
				type: String,
				default: ''
			},
			withCopilot: {
				type: Boolean,
				default: true
			},
			target: {
				type: String,
				default: im_v2_const.TextareaTarget.main
			}
		},
		emits: ['close', 'onFocusTextarea'],
		computed: {
			POPUP_ID: () => POPUP_ID$2,
			dialog() {
				return this.$store.getters['chats/get'](this.dialogId, true);
			},
			isCopilotType() {
				return this.dialog.type === im_v2_const.ChatType.copilot;
			},
			isGroupCopilotChat() {
				return new im_v2_lib_copilot.CopilotManager().isGroupCopilotChat(this.dialogId);
			},
			needToShowMentionPopup() {
				if (this.isCopilotType && !im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isBitrixGptV2Available)) {
					return this.isGroupCopilotChat;
				}
				return true;
			},
			searchChats() {
				return !this.isCopilotType;
			},
			config() {
				return {
					height: 200,
					width: 426,
					padding: 0,
					bindElement: this.bindElement,
					offsetTop: 2,
					offsetLeft: 0,
					fixed: true,
					bindOptions: {
						position: 'top'
					},
					className: 'bx-im-mention-popup__scope',
					// the list is opened from the message field and typing goes on in it, so the trap only
					// remembers the field and gives the focus back when the popup closes: it takes no initial
					// focus and does not loop Tab inside the popup
					focusTrap: {
						initialFocus: false,
						looped: false
					}
				};
			}
		},
		created() {
			this.getEmitter().subscribe(im_v2_const.EventType.mention.onNestedMenuClosed, this.onFocusTextarea);
		},
		mounted() {
			// the owner swallows the keys while it counts the popup as open,
			// so a popup that renders nothing has to report itself closed
			if (!this.needToShowMentionPopup) {
				this.$emit('close');
			}
		},
		beforeUnmount() {
			this.getEmitter().unsubscribe(im_v2_const.EventType.mention.onNestedMenuClosed, this.onFocusTextarea);
		},
		methods: {
			onFocusTextarea() {
				this.$emit('onFocusTextarea');
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			}
		},
		template: `
		<MessengerPopup
			v-if="needToShowMentionPopup"
			:config="config"
			@close="$emit('close');"
			:id="POPUP_ID"
			v-slot="{adjustPosition}"
		>
			<MentionPopupContent 
				:dialogId="dialogId"
				:query="query"
				:searchChats="searchChats"
				:withCopilot="withCopilot"
				:target="target"
				@close="$emit('close');"
				@adjustPosition="adjustPosition()"
				@focusTextarea="onFocusTextarea"
			/>
		</MessengerPopup>
	`
	};

	// @vue/component
	const EditPanel = {
		name: 'EditPanel',
		props: {
			messageId: {
				type: [Number, String],
				required: true
			}
		},
		emits: ['close'],
		computed: {
			message() {
				return this.$store.getters['messages/getById'](this.messageId);
			},
			preparedText() {
				return im_v2_lib_parser.Parser.purifyMessage(this.message);
			}
		},
		methods: {
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-message-panel__container">
			<div class="bx-im-message-panel__icon"></div>
			<div class="bx-im-message-panel__content">
				<div class="bx-im-message-panel__title">{{ loc('IM_TEXTAREA_EDIT_MESSAGE_TITLE') }}</div>
				<div class="bx-im-message-panel__text">{{ preparedText }}</div>
			</div>
			<div @click="$emit('close')" class="bx-im-message-panel__close"></div>
		</div>
	`
	};

	const NAME_MAX_LENGTH = 40;
	const GALLERY_STACK_MAX = 3;

	// @vue/component
	const ReplyPanel = {
		name: 'ReplyPanel',
		props: {
			messageId: {
				type: Number,
				required: true
			}
		},
		emits: ['close'],
		computed: {
			message() {
				return this.$store.getters['messages/getById'](this.messageId);
			},
			replyAuthor() {
				return this.$store.getters['users/get'](this.message.authorId);
			},
			replyTitle() {
				return this.replyAuthor ? this.replyAuthor.name : this.loc('IM_DIALOG_CHAT_QUOTE_DEFAULT_TITLE');
			},
			/** Files attached to the quoted message — read once, reused by the file/gallery computed below */
			messageFiles() {
				return this.$store.getters['messages/getMessageFiles'](this.message.id);
			},
			messageFile() {
				return this.messageFiles[0];
			},
			galleryCount() {
				return this.messageFiles.length;
			},
			galleryThumbnails() {
				return this.messageFiles.slice(0, GALLERY_STACK_MAX);
			},
			galleryRemainingCount() {
				return Math.max(this.galleryCount - this.galleryThumbnails.length, 0);
			},
			/**
			 * Count modifier for the gallery stack. The stack items are absolutely positioned, so the
			 * container cannot size itself to its content; the width is set per shown-thumbnail count to
			 * keep the stack↔text spacing consistent between 2- and 3-media replies.
			 */
			galleryStackModifier() {
				return `--count-${this.galleryThumbnails.length}`;
			},
			isGallery() {
				return !this.isMessageDeleted && (this.isImage || this.isVideo) && this.galleryCount > 1;
			},
			mediaCountText() {
				return main_core.Loc.getMessagePlural('IM_MESSAGE_REPLY_MEDIA_COUNT', this.galleryCount, {
					'#COUNT#': this.galleryCount
				});
			},
			isFile() {
				return this.messageFile && this.messageFile.type === im_v2_const.FileType.file;
			},
			isVideo() {
				return this.messageFile && this.messageFile.type === im_v2_const.FileType.video;
			},
			/**
			 * Video note (round video message). Keeps FileType.video (no separate type); the round-message
			 * flag lives on the file. Shown as a compact round poster thumbnail (like a single media
			 * thumbnail) with no textual type label — the round shape conveys the type. The
			 * IM_PARSER_ICON_TYPE_VIDEO_NOTE phrase is still used as the image alt (a11y).
			 */
			isVideoNote() {
				return Boolean(this.messageFile && this.messageFile.isVideoNote);
			},
			isImage() {
				return this.messageFile && this.messageFile.type === im_v2_const.FileType.image;
			},
			isAudio() {
				return this.messageFile && this.messageFile.type === im_v2_const.FileType.audio;
			},
			showIcon() {
				return this.messageFile ? !this.messageFile.urlPreview : false;
			},
			truncatedFileName() {
				return im_v2_lib_utils.Utils.file.getShortFileName(this.messageFile.name, NAME_MAX_LENGTH);
			},
			fileSize() {
				if (!this.messageFile?.size) {
					return '';
				}
				return im_v2_lib_utils.Utils.file.formatFileSize(this.messageFile.size);
			},
			isMessageDeleted() {
				return this.message.isDeleted;
			},
			isSticker() {
				return this.$store.getters['stickers/messages/isSticker'](this.message.id);
			},
			/** Sticker image URI of the quoted message (null if not a sticker or sticker data is not in store) */
			stickerImageUri() {
				if (!this.isSticker) {
					return null;
				}
				const stickerId = this.$store.getters['stickers/messages/getStickerByMessageId'](this.message.id);
				const sticker = this.$store.getters['stickers/get'](stickerId);
				return sticker?.uri ?? null;
			},
			messageText() {
				if (this.isGallery) {
					return `${this.loc('IM_PARSER_ICON_TYPE_GALLERY')}, ${this.mediaCountText}`;
				}
				if (this.isFile) {
					return this.fileSize ? `${this.truncatedFileName}, ${this.fileSize}` : this.truncatedFileName;
				}
				if (this.isAudio) {
					return this.loc('IM_TEXTAREA_REPLY_AUDIO_TITLE');
				}
				if (this.isMessageDeleted) {
					return this.loc('IM_TEXTAREA_REPLY_DELETED_TITLE');
				}
				if (this.isSticker) {
					// The mini-thumbnail already conveys the sticker type, so suppress the redundant
					// sticker label (IM_TEXTAREA_REPLY_STICKER_TITLE, mirrors the in-bubble quote).
					// Fall back to the label when the sticker image is not in the store yet.
					return this.stickerImageUri ? '' : this.loc('IM_TEXTAREA_REPLY_STICKER_TITLE');
				}
				return im_v2_lib_parser.Parser.purify(this.message);
			},
			iconClass() {
				const iconType = im_v2_lib_utils.Utils.file.getIconTypeByFilename(this.messageFile.name);
				return `ui-icon-file-${iconType}`;
			}
		},
		methods: {
			hasPreview(file) {
				return main_core.Type.isStringFilled(file.urlPreview);
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-message-panel__container">
			<div class="bx-im-message-panel__icon --quote"></div>
			<div v-if="showIcon" class="bx-im-message-panel-file__icon">
				<div :class="iconClass" class="ui-icon"><i></i></div>
			</div>
			<div v-else-if="isGallery" class="bx-im-message-panel__gallery-stack" :class="galleryStackModifier" data-testid="im-textarea-reply-gallery-stack">
				<div
					v-for="file in galleryThumbnails"
					:key="file.id"
					class="bx-im-message-panel__gallery-stack-item"
				>
					<img
						v-if="hasPreview(file)"
						class="bx-im-message-panel__gallery-stack-img"
						:src="file.urlPreview"
						:alt="file.name"
					>
				</div>
				<span
					v-if="galleryRemainingCount > 0"
					class="bx-im-message-panel__gallery-badge"
					data-testid="im-textarea-reply-gallery-badge"
				>+{{ galleryRemainingCount }}</span>
			</div>
			<div v-else-if="isVideoNote && this.messageFile.urlPreview" class="bx-im-message-panel__video-note" data-testid="im-textarea-reply-video-note">
				<img
					v-if="this.messageFile.urlPreview"
					class="bx-im-message-panel__video-note_img"
					:src="this.messageFile.urlPreview"
					:alt="loc('IM_PARSER_ICON_TYPE_VIDEO_NOTE')"
				>
			</div>
			<div v-else-if="isImage || isVideo" class="bx-im-message-panel__image">
				<img
					v-if="this.messageFile.urlPreview"
					class="bx-im-message-panel__image_img"
					:src="this.messageFile.urlPreview"
											:alt="this.messageFile.name"
				>
			</div>
			<div v-else-if="isSticker && stickerImageUri" class="bx-im-message-panel__sticker" data-testid="im-textarea-reply-sticker">
				<img
					class="bx-im-message-panel__sticker_img"
					:src="stickerImageUri"
					:alt="loc('IM_TEXTAREA_REPLY_STICKER_TITLE')"
				>
			</div>
			<div class="bx-im-message-panel__content">
				<div class="bx-im-message-panel__title">{{ replyTitle }}</div>
				<div class="bx-im-message-panel__text" data-testid="im-textarea-reply-text">{{ messageText }}</div>
			</div>
			<div @click="$emit('close')" class="bx-im-message-panel__close"></div>
		</div>
	`
	};

	const MESSAGE_DISPLAY_LIMIT = 5;

	// @vue/component
	const ForwardPanel = {
		name: 'ForwardPanel',
		props: {
			context: {
				type: Object,
				required: true
			}
		},
		emits: ['close'],
		computed: {
			forwardContext() {
				return this.context;
			},
			messagesIds() {
				return this.forwardContext.messagesIds;
			},
			sortedMessagesIds() {
				return [...this.messagesIds].sort();
			},
			authorsOfMessages() {
				return this.sortedMessagesIds.map(id => {
					const isForward = this.$store.getters['messages/isForward'](id);
					const message = this.getMessage(id);
					const userId = isForward ? message.forward.userId : message.authorId;
					return this.$store.getters['users/get'](userId, true);
				});
			},
			uniqueUsers() {
				const uniqueUsersObj = {};
				this.authorsOfMessages.forEach(user => {
					if (!uniqueUsersObj[user.id]) {
						uniqueUsersObj[user.id] = user;
					}
				});
				return Object.values(uniqueUsersObj);
			},
			forwardMessagesCount() {
				return this.messagesIds.length;
			},
			forwardAuthorName() {
				const author = this.authorsOfMessages[0];
				let name = author.name;
				if (author.id === 0) {
					name = this.loc('IM_TEXTAREA_FORWARD_SYSTEM');
				}
				return `${name}: `;
			},
			displayedAuthorNames() {
				const systemMessagesCount = this.authorsOfMessages.filter(user => user.id === 0).length;
				const displayedNames = this.uniqueUsers.slice(0, MESSAGE_DISPLAY_LIMIT);
				const names = [];
				displayedNames.forEach(user => {
					if (user.id === 0) {
						return systemMessagesCount > 1 ? names.push(this.loc('IM_TEXTAREA_FORWARD_MESSAGES_SYSTEM')) : names.push(this.loc('IM_TEXTAREA_FORWARD_SYSTEM'));
					}
					if (this.isOwnMessage(user)) {
						return names.unshift(this.loc('IM_TEXTAREA_FORWARD_OWN_MESSAGE'));
					}
					return names.push(user.firstName);
				});
				return names.join(', ');
			},
			formattedAuthorNames() {
				if (this.remainingAuthors > 0) {
					return main_core.Loc.getMessage('IM_TEXTAREA_FORWARD_TEXT_MORE', {
						'[name]': '<span class="bx-im-message-panel__forward-author_name">',
						'[/name]': '</span>',
						'#USER_LIST#': main_core.Text.encode(this.displayedAuthorNames),
						'[remaining]': '<span class="bx-im-message-panel__forward-author_remaining">',
						'[/remaining]': '</span>',
						'#COUNT#': this.remainingAuthors
					});
				}
				return this.loc('IM_TEXTAREA_FORWARD_TEXT', {
					'#USER_LIST#': main_core.Text.encode(this.displayedAuthorNames)
				});
			},
			remainingAuthors() {
				return this.uniqueUsers.length - MESSAGE_DISPLAY_LIMIT;
			},
			messageText() {
				return im_v2_lib_parser.Parser.purifyMessage(this.getMessage(this.messagesIds));
			},
			titleText() {
				if (this.forwardMessagesCount > 1) {
					return this.formattedMessageCounter;
				}
				return this.loc('IM_TEXTAREA_FORWARD_TITLE');
			},
			formattedMessageCounter() {
				return main_core.Loc.getMessagePlural('IM_TEXTAREA_FORWARD_TITLE_MULTIPLE_COUNT', this.forwardMessagesCount, {
					'#COUNT_MESSAGES#': this.forwardMessagesCount
				});
			}
		},
		methods: {
			isOwnMessage(user) {
				return user.id === im_v2_application_core.Core.getUserId() && this.uniqueUsers.length > 1;
			},
			getMessage(messageId) {
				return this.$store.getters['messages/getById'](messageId);
			},
			loc(phraseCode, replacements = {}) {
				return this.$Bitrix.Loc.getMessage(phraseCode, replacements);
			}
		},
		template: `
		<div class="bx-im-message-panel__container">
			<div class="bx-im-message-panel__icon --forward"></div>
			<div class="bx-im-message-panel__content">
				<div class="bx-im-message-panel__title">{{ titleText }}</div>
				<div v-if="forwardMessagesCount > 1" class="bx-im-message-panel__text" :class="{'--compact': remainingAuthors > 0}">
					<div class="bx-im-message-panel__bulk-forward-author" v-html="formattedAuthorNames"></div>
				</div>
				<div v-else class="bx-im-message-panel__text">
					<span class="bx-im-message-panel__forward-author">{{ forwardAuthorName }}</span>
					<span class="bx-im-message-panel__forward-message-text">{{ messageText }}</span>
				</div>
			</div>
			<div @click="$emit('close')" class="bx-im-message-panel__close"></div>
		</div>
	`
	};

	// @vue/component
	const MarketAppItem = {
		name: 'MarketAppItem',
		props: {
			item: {
				type: Object,
				required: true
			},
			hideTitle: {
				type: Boolean,
				default: false
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		computed: {
			marketItem() {
				return this.item;
			},
			iconClass() {
				return `fa ${this.marketItem.options.iconName}`;
			},
			iconColor() {
				return this.marketItem.options.color;
			},
			isOpened() {
				return this.$store.getters['market/getOpenedAppId'](this.dialogId) === this.marketItem.id;
			}
		},
		methods: {
			onAppClick() {
				if (this.isOpened) {
					im_v2_lib_market.MarketManager.getInstance().closePlacement(this.dialogId, this.marketItem.id);
					return;
				}
				this.showPlacement();
			},
			showPlacement() {
				im_v2_lib_market.MarketManager.getInstance().showPlacement({
					dialogId: this.dialogId,
					appId: this.marketItem.id,
					bindElement: this.$refs['market-app'],
					width: this.marketItem.options.width,
					height: this.marketItem.options.height
				});
			}
		},
		template: `
		<div
			class="bx-im-market-app-item__container"
			:class="{'--short': hideTitle, '--opened': isOpened}"
			:title="marketItem.title"
			@click="onAppClick"
			ref="market-app"
		>
			<div class="bx-im-market-app-item__icon-container" :style="{backgroundColor: iconColor}">
				<i :class="iconClass" aria-hidden="true"></i>
			</div>
			<div v-if="!hideTitle" class="bx-im-market-app-item__title-container" :title="marketItem.title">
				<div class="bx-im-market-app-item__title-text">
					{{ marketItem.title }}
				</div>
			</div>
		</div>
	`
	};

	// @vue/component
	const MarketShowMorePopupContentItem = {
		name: 'MarketShowMorePopupContentItem',
		props: {
			item: {
				type: Object,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['appClick'],
		computed: {
			marketItem() {
				return this.item;
			},
			iconClass() {
				return `fa ${this.marketItem.options.iconName}`;
			},
			iconColor() {
				return this.marketItem.options.color;
			},
			isOpened() {
				return this.$store.getters['market/getOpenedAppId'](this.dialogId) === this.marketItem.id;
			}
		},
		methods: {
			onAppClick() {
				this.$emit('appClick');
			}
		},
		template: `
		<div
			class="bx-im-market-show-more-popup-content-item__container"
			:class="{'--opened': isOpened}"
			:title="marketItem.title"
			@click="onAppClick"
		>
			<div class="bx-im-market-show-more-popup-content-item__icon-container" :style="{backgroundColor: iconColor}">
				<i :class="iconClass" aria-hidden="true"></i>
			</div>
			<div class="bx-im-market-show-more-popup-content-item__title-container">
				<div class="bx-im-market-show-more-popup-content-item__title-text">
					{{ marketItem.title }}
				</div>
			</div>
		</div>
	`
	};

	// @vue/component
	const MarketShowMorePopupContent = {
		name: 'MarketShowMorePopupContent',
		components: {
			MarketShowMorePopupContentItem
		},
		props: {
			marketApps: {
				type: Array,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['appClick'],
		data() {
			return {
				needTopShadow: false,
				needBottomShadow: true
			};
		},
		methods: {
			onListScroll(event) {
				this.needBottomShadow = event.target.scrollTop + event.target.clientHeight !== event.target.scrollHeight;
				if (event.target.scrollTop === 0) {
					this.needTopShadow = false;
					return;
				}
				this.needTopShadow = true;
			}
		},
		template: `
		<div class="bx-im-market-show-more-popup-content__scope bx-im-market-show-more-popup-content__container">
			<div v-if="needTopShadow" class="bx-im-market-show-more-popup-content__shadow --top">
				<div class="bx-im-market-show-more-popup-content__shadow-inner"></div>
			</div>
			<div @scroll="onListScroll" class="bx-im-market-show-more-popup-content__items-container">
				<MarketShowMorePopupContentItem
					v-for="item in marketApps"
					:key="item.id"
					:item="item"
					:dialogId="dialogId"
					@appClick="$emit('appClick', item)"
				/>
			</div>
			<div v-if="needBottomShadow" class="bx-im-market-show-more-popup-content__shadow --bottom">
				<div class="bx-im-market-show-more-popup-content__shadow-inner"></div>
			</div>
		</div>
	`
	};

	// @vue/component
	const MarketShowMorePopup = {
		name: 'MarketShowMorePopup',
		components: {
			MessengerPopup: im_v2_component_elements_popup.MessengerPopup,
			MarketShowMorePopupContent
		},
		props: {
			marketApps: {
				type: Array,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			}
		},
		data() {
			return {
				showPopup: false
			};
		},
		computed: {
			// an application from the collapsed list is anchored to the show more button
			openedApp() {
				const openedAppId = this.$store.getters['market/getOpenedAppId'](this.dialogId);
				return this.marketApps.find(app => app.id === openedAppId) ?? null;
			},
			popupConfig() {
				return {
					titleBar: this.$Bitrix.Loc.getMessage('IM_TEXTAREA_MARKET_OTHER_APPS'),
					closeIcon: true,
					width: 302,
					height: 422,
					bindElement: this.$refs['textarea-show-more-market-apps'],
					bindOptions: {
						position: 'top'
					},
					offsetTop: 0,
					offsetLeft: 0,
					padding: 0,
					contentPadding: 0,
					contentBackground: '#fff',
					className: 'bx-im-market-show-more-popup__scope'
				};
			},
			showMoreButtonText() {
				return this.$Bitrix.Loc.getMessage('IM_TEXTAREA_MARKET_APPS_SHOW_MORE_BUTTON').replace('#NUMBER#', this.marketApps.length);
			}
		},
		methods: {
			onAppClick(app) {
				this.showPopup = false;
				if (app.id === this.openedApp?.id) {
					im_v2_lib_market.MarketManager.getInstance().closePlacement(this.dialogId, app.id);
					return;
				}
				this.showPlacement(app);
			},
			showPlacement(app) {
				im_v2_lib_market.MarketManager.getInstance().showPlacement({
					dialogId: this.dialogId,
					appId: app.id,
					bindElement: this.$refs['textarea-show-more-market-apps'],
					width: app.options.width,
					height: app.options.height
				});
			}
		},
		template: `
		<div
			@click="showPopup = true"
			class="bx-im-market-apps-panel__more-items-button"
			:class="{'--active': showPopup, '--opened': openedApp !== null}"
			ref="textarea-show-more-market-apps"
		>
			{{ showMoreButtonText }}
		</div>
		<MessengerPopup
			v-if="showPopup"
			:config="popupConfig"
			@close="showPopup = false"
			id="im-market-apps-more-popup"
		>
			<MarketShowMorePopupContent
				:marketApps="marketApps"
				:dialogId="dialogId"
				@appClick="onAppClick"
			/>
		</MessengerPopup>
	`
	};

	const MAX_EXPANDED_ITEMS = 5;
	const MAX_COLLAPSED_ITEMS = 15;

	// @vue/component
	const MarketAppsPanel = {
		name: 'MarketAppsPanel',
		components: {
			MarketAppItem,
			MarketShowMorePopup,
			RichLoc: ui_vue3_components_richLoc.RichLoc
		},
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		computed: {
			marketMenuItems() {
				return im_v2_lib_market.MarketManager.getInstance().getAvailablePlacementsByType(im_v2_const.PlacementType.textarea, this.dialogId);
			},
			marketItemsToShow() {
				const maxItems = this.hideTitle ? MAX_COLLAPSED_ITEMS : MAX_EXPANDED_ITEMS;
				return {
					displayedItems: this.marketMenuItems.slice(0, maxItems),
					hiddenItems: this.marketMenuItems.slice(maxItems)
				};
			},
			hideTitle() {
				return this.marketMenuItems.length > MAX_EXPANDED_ITEMS;
			},
			needMoreButton() {
				return this.marketItemsToShow.hiddenItems.length > 0;
			},
			isEmptyState() {
				return this.marketItemsToShow.displayedItems.length === 0;
			},
			emptyStateText() {
				return this.loc('IM_TEXTAREA_MARKET_APPS_EMPTY_STATE_MSGVER_2');
			}
		},
		beforeUnmount() {
			// the panel is closed or the chat is switched: the placement is only closed, its iframe
			// stays warm in the cache of the manager and opens instantly with its data on the next click
			im_v2_lib_market.MarketManager.getInstance().closeDialogPlacement(this.dialogId);
		},
		methods: {
			onEmptyStateLinkClick() {
				im_v2_lib_market.MarketManager.openChatMarket();
			},
			loc(phraseCode, replacements = {}) {
				return this.$Bitrix.Loc.getMessage(phraseCode, replacements);
			}
		},
		template: `
		<div class="bx-im-market-apps-panel__scope">
			<div v-if="isEmptyState" class="bx-im-market-apps-panel__empty-state-container">
				<div class="bx-im-market-apps-panel__empty-state-icon"></div>
				<div class="bx-im-market-apps-panel__empty-state-text">
					<RichLoc :text="emptyStateText" placeholder="[url]">
						<template #url="{ text }">
							<span class="bx-im-market-apps-panel__empty-state-link" @click="onEmptyStateLinkClick">
								{{ text }}
							</span>
						</template>
					</RichLoc>
				</div>
				<div class="bx-im-market-apps-panel__empty-state-button"></div>
			</div>
			<div v-else class="bx-im-market-apps-panel__container">
				<div class="bx-im-market-apps-panel__items-container" :class="{'--short': hideTitle}">
					<MarketAppItem
						v-for="item in marketItemsToShow.displayedItems"
						:key="item.id"
						:item="item"
						:hideTitle="hideTitle"
						:dialogId="dialogId"
					/>
				</div>
				<MarketShowMorePopup
					v-if="needMoreButton"
					:marketApps="marketItemsToShow.hiddenItems"
					:dialogId="dialogId"
				/>
			</div>
		</div>
	`
	};

	// @vue/component
	const TextareaPanel = {
		name: 'TextareaPanel',
		components: {
			EditPanel,
			ReplyPanel,
			ForwardPanel,
			MarketAppsPanel
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			type: {
				type: String,
				required: true
			},
			context: {
				type: Object,
				required: true
			}
		},
		emits: ['close'],
		computed: {
			PanelType: () => im_v2_const.TextareaPanelType,
			configContext() {
				return this.context;
			}
		},
		template: `
		<EditPanel v-if="type === PanelType.edit" :messageId="configContext.messageId" @close="$emit('close')" />
		<ReplyPanel v-if="type === PanelType.reply" :messageId="configContext.messageId" @close="$emit('close')" />
		<ForwardPanel v-if="type === PanelType.forward" :context="configContext" @close="$emit('close')" />
		<MarketAppsPanel v-if="type === PanelType.market" :dialogId="dialogId" />
	`
	};

	// @vue/component
	const SlashCommandItem = {
		name: 'SlashCommandItem',
		components: {
			MentionItem
		},
		props: {
			item: {
				/** @type ImModelCommand */
				type: Object,
				required: true
			},
			selected: {
				type: Boolean,
				default: false
			},
			query: {
				type: String,
				default: ''
			},
			dialogId: {
				type: String,
				default: ''
			},
			isParticipant: {
				type: Boolean,
				default: false
			}
		},
		computed: {
			botId() {
				return String(this.item.botId);
			},
			title() {
				return this.item.params ? `${this.item.command} ${this.item.params}` : this.item.command;
			},
			subtitle() {
				return this.item.title ?? '';
			}
		},
		template: `
		<div :class="{'--selected': selected}" class="bx-im-slash-command-item__container bx-im-mention-item__scope" data-testid="im-textarea-slash-command-item">
			<MentionItem :id="botId">
				<template #title>
					<div class="bx-im-slash-command-item__command" :title="title">{{ title }}</div>
				</template>
				<template #subtitle>
					<div v-if="subtitle" class="bx-im-mention-item__subtitle" :title="subtitle">{{ subtitle }}</div>
				</template>
			</MentionItem>
		</div>
	`
	};

	const ICON_SIZE$3 = 24;

	// @vue/component
	const ErrorState = {
		name: 'SlashCommandErrorState',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			ChatButton: im_v2_component_elements_button.ChatButton
		},
		emits: ['retry'],
		setup() {
			return {
				OutlineIcons: ui_iconSet_api_vue.Outline,
				ButtonSize: im_v2_component_elements_button.ButtonSize,
				ButtonColor: im_v2_component_elements_button.ButtonColor,
				ICON_SIZE: ICON_SIZE$3
			};
		},
		methods: {
			onRetry() {
				this.$emit('retry');
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-slash-command-error-state__container" data-testid="im-textarea-slash-command-error">
			<BIcon
				:name="OutlineIcons.EXCLAMATION_CIRCLE"
				:size="ICON_SIZE"
				class="bx-im-slash-command-error-state__icon"
			/>
			<div class="bx-im-slash-command-error-state__content">
				<span class="bx-im-slash-command-error-state__text">
					{{ loc('IM_TEXTAREA_SLASH_COMMAND_ERROR_STATE') }}
				</span>
				<ChatButton
					:size="ButtonSize.S"
					:color="ButtonColor.Link"
					:text="loc('IM_TEXTAREA_SLASH_COMMAND_ERROR_RETRY')"
					data-testid="im-textarea-slash-command-retry-btn"
					@click="onRetry"
				/>
			</div>
		</div>
	`
	};

	// @vue/component
	const EmptyState = {
		name: 'SlashCommandEmptyState',
		methods: {
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-slash-command-empty-state__container" data-testid="im-textarea-slash-command-empty">
			<span class="bx-im-slash-command-empty-state__icon"></span>
			<div class="bx-im-slash-command-empty-state__text-block">
				<span class="bx-im-slash-command-empty-state__title">
					{{ loc('IM_TEXTAREA_SLASH_COMMAND_EMPTY_STATE_TITLE') }}
				</span>
				<span class="bx-im-slash-command-empty-state__text">
					{{ loc('IM_TEXTAREA_SLASH_COMMAND_EMPTY_STATE_TEXT') }}
				</span>
			</div>
		</div>
	`
	};

	// Client-side command filters, evaluated over reactive props in SlashCommandPopupContent.
	function getFilteredCommands(allCommands, query, isExtranetUser) {
		let items = allCommands;
		if (isExtranetUser) {
			items = items.filter(command => command.extranet === 'Y');
		}
		const prefix = query.trim().toLowerCase();
		if (prefix.length > 0) {
			items = items.filter(command => command.command.toLowerCase().startsWith(`/${prefix}`));
		}
		return items;
	}

	// notifies the textarea (via the shared emitter) whether the popup currently has selectable items
	const SlashCommandItemsChangedEvent = 'IM:Textarea:slashCommandItemsChanged';

	// @vue/component
	const SlashCommandPopupContent = {
		name: 'SlashCommandPopupContent',
		components: {
			Spinner: im_v2_component_elements_loader.Spinner,
			MentionItemsContainer,
			ContentFooter,
			ErrorState,
			EmptyState
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			query: {
				type: String,
				default: ''
			}
		},
		emits: ['close', 'adjustPosition'],
		setup() {
			return {
				SpinnerSize: im_v2_component_elements_loader.SpinnerSize,
				SpinnerColor: im_v2_component_elements_loader.SpinnerColor,
				selectEventType: im_v2_const.EventType.textarea.selectSlashCommand
			};
		},
		computed: {
			allCommands() {
				return this.$store.getters['commands/getByDialogId'](this.dialogId);
			},
			status() {
				return this.$store.getters['commands/getStatus'](this.dialogId);
			},
			isCached() {
				return this.$store.getters['commands/isCached'](this.dialogId);
			},
			isLoading() {
				return this.status === 'loading';
			},
			isError() {
				return this.status === 'error';
			},
			isExtranetUser() {
				const currentUser = this.$store.getters['users/get'](im_v2_application_core.Core.getUserId());
				return currentUser?.extranet === true;
			},
			items() {
				return getFilteredCommands(this.allCommands, this.query, this.isExtranetUser);
			},
			showError() {
				return this.isError && this.allCommands.length === 0;
			},
			isEmptyState() {
				return !this.isLoading && !this.showError && this.items.length === 0;
			},
			showList() {
				return !this.isLoading && !this.showError && !this.isEmptyState;
			},
			showEscHint() {
				return this.showError || this.isEmptyState;
			},
			// discriminant mirroring the template's v-if chain; height only changes between these states
			contentState() {
				if (this.isLoading) {
					return 'loading';
				}
				if (this.showError) {
					return 'error';
				}
				if (this.isEmptyState) {
					return 'empty';
				}
				return 'list';
			}
		},
		watch: {
			// reposition on state transitions only, not on every filtered-list content change
			contentState() {
				void this.adjustPosition();
			},
			items() {
				this.emitItemsState();
			}
		},
		mounted() {
			this.emitItemsState();
		},
		created() {
			this.commandService = new im_v2_provider_service_command.CommandService();
			if (this.isCached) {
				void this.commandService.loadCommands(this.dialogId, {
					silent: true
				});
				return;
			}
			void this.commandService.loadCommands(this.dialogId);
		},
		methods: {
			resolveSlashCommandItem() {
				return SlashCommandItem;
			},
			onItemSelect(item) {
				this.getEmitter().emit(im_v2_const.EventType.textarea.insertMention, {
					dialogId: this.dialogId,
					isMentionSymbol: false,
					textToReplace: `/${this.query}`,
					mentionText: item.command,
					mentionReplacement: item.command,
					registerReplacement: false
				});
			},
			onRetry() {
				void this.commandService.loadCommands(this.dialogId);
			},
			emitItemsState() {
				this.getEmitter().emit(SlashCommandItemsChangedEvent, {
					dialogId: this.dialogId,
					hasItems: this.items.length > 0
				});
			},
			async adjustPosition() {
				await this.$nextTick();
				this.$emit('adjustPosition');
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<div class="bx-im-slash-command-content__container" :class="{ '--list': showList }">
			<div v-if="isLoading" class="bx-im-slash-command-content__state" data-testid="im-textarea-slash-command-loading">
				<Spinner :size="SpinnerSize.XXS" :color="SpinnerColor.grey"/>
				<span class="bx-im-slash-command-content__state-text">
					{{ loc('IM_TEXTAREA_SLASH_COMMAND_LOADING_STATE') }}
				</span>
			</div>
			<ErrorState v-else-if="showError" @retry="onRetry"/>
			<EmptyState v-else-if="isEmptyState"/>
			<div v-else class="bx-im-slash-command-content__list">
				<MentionItemsContainer
					data-testid="im-textarea-slash-command-list"
					:dialogId="dialogId"
					:query="query"
					:items="items"
					:resolveItemComponent="resolveSlashCommandItem"
					:onItemSelect="onItemSelect"
					:selectEventType="selectEventType"
					@close="$emit('close')"
				/>
			</div>
			<ContentFooter v-if="showList" class="bx-im-slash-command-content__footer"/>
			<div
				v-else-if="showEscHint"
				class="bx-im-slash-command-content__esc-hint"
				data-testid="im-textarea-slash-command-esc-hint"
			>
				<span class="bx-im-slash-command-content__esc-hint-key">Esc</span>
				<span class="bx-im-slash-command-content__esc-hint-description">
					{{ loc('IM_TEXTAREA_MENTION_ESC_CONTROL') }}
				</span>
			</div>
		</div>
	`
	};

	const POPUP_ID$1 = 'im-slash-command-popup';

	// @vue/component
	const SlashCommandPopup = {
		name: 'SlashCommandPopup',
		components: {
			MessengerPopup: im_v2_component_elements_popup.MessengerPopup,
			SlashCommandPopupContent
		},
		props: {
			bindElement: {
				type: Object,
				required: true
			},
			dialogId: {
				type: String,
				required: true
			},
			query: {
				type: String,
				default: ''
			}
		},
		emits: ['close'],
		computed: {
			POPUP_ID: () => POPUP_ID$1,
			config() {
				return {
					width: 426,
					padding: 0,
					bindElement: this.bindElement,
					offsetTop: 2,
					offsetLeft: 0,
					fixed: true,
					bindOptions: {
						position: 'top'
					},
					className: 'bx-im-slash-command-popup__scope'
				};
			}
		},
		template: `
		<MessengerPopup
			:config="config"
			@close="$emit('close');"
			:id="POPUP_ID"
			v-slot="{adjustPosition}"
		>
			<SlashCommandPopupContent
				data-testid="im-textarea-slash-command-popup"
				:dialogId="dialogId"
				:query="query"
				@close="$emit('close');"
				@adjustPosition="adjustPosition()"
			/>
		</MessengerPopup>
	`
	};

	function getCopilotPolicy() {
		return im_v2_application_core.Core.getApplicationData().copilot?.fileUploadPolicy ?? null;
	}
	function getFileUploadPolicy(chatType) {
		switch (chatType) {
			case im_v2_const.ChatType.copilot:
				return getCopilotPolicy();
			default:
				return null;
		}
	}
	function buildPolicyNote(policy) {
		return main_core.Loc.getMessagePlural('IM_TEXTAREA_UPLOAD_POLICY_HINT_LIMITS', policy.maxFilesPerMessage, {
			'#COUNT#': String(policy.maxFilesPerMessage),
			'#SIZE#': im_v2_lib_utils.Utils.file.formatFileSize(policy.maxFileSize)
		});
	}

	const FILE_DIALOG_ID = 'im-file-dialog';
	function mapPickerFiles(items) {
		return items.reduce((files, item) => {
			const id = `n${item.objectId}`;
			files[id] = {
				id,
				name: item.name,
				ext: item.extension ?? '',
				sizeInt: item.size
			};
			return files;
		}, {});
	}

	/* eslint-disable @bitrix24/bitrix24-rules/no-bx */
	// @vue/component
	const DiskPopup = {
		name: 'DiskPopup',
		emits: ['close', 'diskFileSelect'],
		created() {
			if (disk_diskPicker.DiskPicker.isEnabled()) {
				const picker = new disk_diskPicker.DiskPicker();
				let isClosed = false;
				const closeOnce = () => {
					if (isClosed) {
						return;
					}
					isClosed = true;
					this.$emit('close');
				};
				picker.open({
					selectionMode: 'multiple',
					onSelect: ({
						items
					}) => {
						if (items.length === 0) {
							return;
						}
						this.$emit('diskFileSelect', {
							files: mapPickerFiles(items)
						});
					},
					onClose: closeOnce,
					onError: closeOnce
				});
				return;
			}
			if (!BX.DiskFileDialog) {
				console.error('Couldn\'t initialize disk popup');
				return;
			}
			this.subscribeEvents();
			this.open();
		},
		beforeUnmount() {
			this.unsubscribeEvents();
		},
		methods: {
			subscribeEvents() {
				BX.addCustomEvent(BX.DiskFileDialog, 'inited', this.onInited);
				BX.addCustomEvent(BX.DiskFileDialog, 'loadItems', this.onLoadItems);
			},
			unsubscribeEvents() {
				BX.removeCustomEvent(BX.DiskFileDialog, 'inited', this.onInited);
				BX.removeCustomEvent(BX.DiskFileDialog, 'loadItems', this.onLoadItems);
			},
			onInited(name) {
				if (name !== FILE_DIALOG_ID) {
					return;
				}
				BX.DiskFileDialog.obCallback[name] = {
					saveButton: (tab, path, selected) => {
						this.$emit('diskFileSelect', {
							files: selected
						});
					},
					popupDestroy: () => {
						this.unsubscribeEvents();
						this.$emit('close');
					}
				};
				BX.DiskFileDialog.openDialog(name);
			},
			onLoadItems(link, name) {
				if (name !== FILE_DIALOG_ID) {
					return;
				}
				BX.DiskFileDialog.target[name] = link.replace('/bitrix/tools/disk/uf.php', '/bitrix/components/bitrix/im.messenger/file.ajax.php');
			},
			open() {
				main_core.ajax({
					url: `/bitrix/components/bitrix/im.messenger/file.ajax.php?action=selectFile&dialogName=${FILE_DIALOG_ID}`,
					method: 'GET',
					skipAuthCheck: true,
					timeout: 30
				});
			}
		},
		template: '<template></template>'
	};

	const ICON_SIZE$2 = 24;
	const DOCUMENT_SIGN_SLIDER_URL = '/sign/doc/0/?chat_id=';

	// @vue/component
	const UploadMenu = {
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			MessengerMenu: im_v2_component_elements_menu.MessengerMenu,
			MenuItem: im_v2_component_elements_menu.MenuItem,
			DiskPopup,
			Text2Xs: ui_system_typography_vue.Text2Xs
		},
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['fileSelect', 'diskFileSelect'],
		data() {
			return {
				showMenu: false,
				showDiskPopup: false
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			ICON_SIZE: () => ICON_SIZE$2,
			menuItems() {
				return [{
					icon: im_v2_component_elements_menu.MenuItemIcon.file,
					title: this.loc('IM_TEXTAREA_SELECT_LOCAL_FILE'),
					testId: 'im-upload-menu-local-file-item',
					clickHandler: this.onSelectLocalFile
				}, {
					icon: im_v2_component_elements_menu.MenuItemIcon.b24,
					title: this.loc('IM_TEXTAREA_SELECT_FILE_FROM_B24'),
					testId: 'im-upload-menu-b24-file-item',
					clickHandler: this.onSelectFromB24,
					showCondition: () => !this.isGuest
				}, {
					icon: im_v2_component_elements_menu.MenuItemIcon.task,
					title: this.loc('IM_TEXTAREA_SELECT_TASK'),
					testId: 'im-upload-menu-task-item',
					clickHandler: this.onCreateTaskClick,
					showCondition: () => !this.isCopilotChat && !this.isGuest
				}, {
					icon: im_v2_component_elements_menu.MenuItemIcon.meeting,
					title: this.loc('IM_TEXTAREA_SELECT_MEETING'),
					testId: 'im-upload-menu-meeting-item',
					clickHandler: this.onCreateMeetingClick,
					showCondition: () => !this.isCopilotChat && !this.isGuest
				}, {
					icon: im_v2_component_elements_menu.MenuItemIcon.calendarSlot,
					title: this.loc('IM_TEXTAREA_SELECT_CALENDAR_SLOT'),
					testId: 'im-upload-menu-calendar-slot-item',
					clickHandler: this.onCreateCalendarSlotClick,
					showCondition: () => this.isCalendarSlotAvailable && !this.isGuest
				}, {
					icon: im_v2_component_elements_menu.MenuItemIcon.documentSign,
					title: this.loc('IM_TEXTAREA_SELECT_DOCUMENT_SIGN'),
					testId: 'im-upload-menu-document-sign-item',
					clickHandler: this.onCreateDocumentSignClick,
					showCondition: () => this.isDocumentSignAvailable && !this.isGuest
				}, {
					icon: im_v2_component_elements_menu.MenuItemIcon.vote,
					title: this.loc('IM_TEXTAREA_SELECT_VOTE'),
					testId: 'im-upload-menu-vote-item',
					clickHandler: this.onCreateVoteClick,
					showCondition: () => this.isVoteCreationAvailable && !this.isGuest
				}];
			},
			availableMenuItems() {
				return this.menuItems.filter(item => {
					if (!main_core.Type.isFunction(item.showCondition)) {
						return true;
					}
					return item.showCondition();
				});
			},
			menuConfig() {
				return {
					width: 278,
					bindElement: this.$refs.upload || {},
					bindOptions: {
						position: 'top'
					},
					offsetTop: 30,
					offsetLeft: -10,
					padding: 0
				};
			},
			dialog() {
				return this.$store.getters['chats/get'](this.dialogId, true);
			},
			chatType() {
				return this.dialog.type;
			},
			isCopilotChat() {
				return this.chatType === im_v2_const.ChatType.copilot;
			},
			chatId() {
				return this.dialog.chatId;
			},
			isDocumentSignAvailable() {
				const isActiveFeature = im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.documentSignAvailable);
				if (!isActiveFeature) {
					return false;
				}
				return im_v2_lib_permission.PermissionManager.getInstance().canPerformActionByRole(im_v2_const.ActionByRole.createDocumentSign, this.dialogId);
			},
			isCalendarSlotAvailable() {
				return im_v2_lib_permission.PermissionManager.getInstance().canPerformActionByRole(im_v2_const.ActionByRole.createCalendarSlots, this.dialogId);
			},
			isVoteCreationAvailable() {
				if (!vote_application.VoteApplication?.canCreateVoteInChat(this.chatType)) {
					return false;
				}
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.voteCreationAvailable);
			},
			iconColor() {
				if (this.showMenu) {
					return im_v2_const.Color.accentBlue;
				}
				return im_v2_const.Color.gray40;
			},
			isGuest() {
				return this.$store.getters['users/isGuest'](im_v2_application_core.Core.getUserId());
			},
			acceptAttribute() {
				return this.uploadManager.getAcceptAttribute(this.dialogId);
			},
			uploadPolicyNote() {
				const policy = getFileUploadPolicy(this.chatType);
				if (policy === null) {
					return null;
				}
				return buildPolicyNote(policy);
			},
			attachLabel() {
				return this.loc('IM_TEXTAREA_ICON_UPLOAD_TITLE');
			}
		},
		created() {
			this.uploadManager = new im_v2_lib_uploading.UploadManager();
		},
		methods: {
			onSelectLocalFile() {
				this.$refs.fileInput.click();
				this.showMenu = false;
			},
			onSelectFromB24() {
				this.showDiskPopup = true;
				this.showMenu = false;
			},
			onFileSelect(event) {
				this.$emit('fileSelect', {
					event
				});
				this.showMenu = false;
			},
			onDiskFileSelect(event) {
				this.$emit('diskFileSelect', event);
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			},
			getEntityCreator() {
				if (!this.entityCreator) {
					this.entityCreator = new im_v2_lib_entityCreator.EntityCreator(this.chatId);
				}
				return this.entityCreator;
			},
			onCreateTaskClick() {
				void this.getEntityCreator().createTaskForChat();
				im_v2_lib_analytics.Analytics.getInstance().chatEntities.onCreateTaskFromTextareaClick(this.dialogId);
				this.showMenu = false;
			},
			onCreateMeetingClick() {
				void this.getEntityCreator().createMeetingForChat();
				im_v2_lib_analytics.Analytics.getInstance().chatEntities.onCreateEventFromTextareaClick(this.dialogId);
				this.showMenu = false;
			},
			onUploadButtonClick() {
				if (this.showMenu !== true) {
					im_v2_lib_analytics.Analytics.getInstance().attachMenu.onOpenUploadMenu(this.dialogId);
				}
				this.showMenu = true;
			},
			async onCreateCalendarSlotClick(event) {
				if (!calendar_sharing_interface.GroupSharingController) {
					return;
				}
				const collabInfo = im_v2_application_core.Core.getStore().getters['chats/collabs/getByChatId'](this.chatId);
				if (!collabInfo || !collabInfo.collabId) {
					return;
				}
				try {
					const groupSharing = await calendar_sharing_interface.GroupSharingController.getGroupSharing(collabInfo.collabId, event.target);
					groupSharing.openDialog();
					this.showMenu = false;
				} catch (errors) {
					im_v2_lib_notifier.Notifier.onDefaultError();
					console.error('ChatTextarea: UploadMenu: select slots error', errors);
				}
			},
			onCreateDocumentSignClick() {
				const preparedUrl = DOCUMENT_SIGN_SLIDER_URL + this.chatId;
				BX.SidePanel.Instance.open(preparedUrl, {
					cacheable: false
				});
			},
			onCreateVoteClick() {
				const analyticsInstance = im_v2_lib_analytics.Analytics.getInstance();
				const analyticsParams = analyticsInstance.vote.getSerializedParams(this.dialogId);
				const preparedUrl = `/bitrix/components/bitrix/voting.im.edit/slider.php?chatId=${this.chatId}&${analyticsParams}`;
				BX.SidePanel.Instance.open(preparedUrl, {
					cacheable: false,
					width: 600,
					allowChangeHistory: false
				});
				im_v2_lib_analytics.Analytics.getInstance().chatEntities.onCreateVoteFromTextareaClick(this.dialogId);
				this.showMenu = false;
			}
		},
		template: `
		<div ref="upload" class="bx-im-textarea__icon-container">
			<BIcon
				:name="OutlineIcons.ATTACH"
				:color="iconColor"
				:size="ICON_SIZE"
				:title="attachLabel"
				:aria-label="attachLabel"
				class="bx-im-textarea__icon"
				data-testid="im-upload-menu-attach-btn"
				@click="onUploadButtonClick"
			/>
		</div>
		<MessengerMenu v-if="showMenu" :config="menuConfig" @close="showMenu = false" className="bx-im-file-menu__scope">
			<MenuItem
				v-for="item in availableMenuItems"
				:icon="item.icon"
				:title="item.title"
				:data-testid="item.testId"
				@click="item.clickHandler"
			/>
			<input type="file" @change="onFileSelect" multiple class="bx-im-file-menu__file-input" data-testid="im-upload-menu-file-input" ref="fileInput" :accept="acceptAttribute || undefined">
			<template #footer>
				<Text2Xs
					v-if="uploadPolicyNote"
					tag="div"
					wrap="break-words"
					role="note"
					className="bx-im-file-menu__policy-note"
					data-testid="im-upload-menu-policy-note"
				>
					{{ uploadPolicyNote }}
				</Text2Xs>
			</template>
		</MessengerMenu>
		<DiskPopup v-if="showDiskPopup" @diskFileSelect="onDiskFileSelect" @close="showDiskPopup = false"/>
	`
	};

	// @vue/component
	const AddMoreButton = {
		name: 'AddMoreButton',
		components: {
			UiButton: ui_vue3_components_button.Button
		},
		props: {
			dialogId: {
				type: String,
				required: true
			}
		},
		emits: ['filesSelected'],
		computed: {
			OutlineIcons: () => ui_iconSet_api_core.Outline,
			ButtonSize: () => ui_vue3_components_button.ButtonSize,
			AirButtonStyle: () => ui_vue3_components_button.AirButtonStyle,
			acceptAttribute() {
				return this.uploadManager.getAcceptAttribute(this.dialogId);
			}
		},
		created() {
			this.uploadManager = new im_v2_lib_uploading.UploadManager();
		},
		methods: {
			selectFiles() {
				this.$refs.fileInput.click();
			},
			// the popup owns the add path of the batch, the button only hands the selection over
			onFileSelect(event) {
				const input = event.target;
				const files = Object.values(input.files);
				// without the reset picking the same file again fires no change event
				input.value = '';
				this.$emit('filesSelected', files);
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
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
	`
	};

	// @vue/component
	const FilePreviewItem = {
		name: 'FilePreviewItem',
		inheritAttrs: false,
		props: {
			file: {
				type: Object,
				required: true
			},
			maxNameLength: {
				type: Number,
				default: 25
			}
		},
		computed: {
			fileIconClass() {
				return `ui-icon ui-icon-file-${this.file.icon}`;
			},
			fileShortName() {
				return im_v2_lib_utils.Utils.file.getShortFileName(this.file.name, this.maxNameLength);
			},
			fileSize() {
				return im_v2_lib_utils.Utils.file.formatFileSize(this.file.size);
			},
			hasPreview() {
				return main_core.Type.isStringFilled(this.file.urlPreview);
			},
			imageStyles() {
				return {
					backgroundImage: `url(${this.file.urlPreview})`
				};
			},
			validationErrorText() {
				return this.file.validationError ?? '';
			}
		},
		template: `
		<div class="bx-im-upload-preview-file-item__content">
			<div class="bx-im-upload-preview-file-item__file-container" v-bind="$attrs">
				<div class="bx-im-upload-preview-file-item__icon">
					<div v-if="hasPreview" :style="imageStyles" class="bx-im-upload-preview-file-item__preview"></div>
					<div v-else :class="fileIconClass"><i></i></div>
				</div>
				<div class="bx-im-upload-preview-file-item__info">
					<div class="bx-im-upload-preview-file-item__name">{{ fileShortName }}</div>
					<div class="bx-im-upload-preview-file-item__size">{{ fileSize }}</div>
				</div>
			</div>
			<div v-if="validationErrorText" class="bx-im-upload-preview-file-item__validation-error">
				{{ validationErrorText }}
			</div>
		</div>
	`
	};

	// @vue/component
	const ErrorPreviewItem = {
		name: 'ErrorPreviewItem',
		template: `
		<div class="bx-im-upload-preview-file-item__item-error">
			<div class="bx-im-upload-preview-file-item__item-error-icon"></div>
			<div class="bx-im-upload-preview-file-item__item-error-text">
				{{ $Bitrix.Loc.getMessage('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILE_UPLOAD_ERROR') }}
			</div>
		</div>
	`
	};

	// @vue/component
	const FileItem = {
		name: 'FileItem',
		components: {
			FilePreviewItem,
			ErrorPreviewItem
		},
		props: {
			file: {
				type: Object,
				required: true
			},
			removable: {
				type: Boolean,
				default: false
			},
			highlightDropzone: {
				type: Object,
				default: null
			},
			viewerGroupBy: {
				type: String || null,
				default: null
			}
		},
		emits: ['removeItem', 'itemDragStart', 'itemDragEnd', 'itemDragOver', 'itemDragLeave', 'itemDrop'],
		data() {
			return {
				isDraggable: false
			};
		},
		computed: {
			hasError() {
				return this.file.status === im_v2_const.FileStatus.error;
			},
			hasValidationError() {
				return Boolean(this.file.validationError);
			},
			previewComponentName() {
				if (this.hasError) {
					return ErrorPreviewItem.name;
				}
				return FilePreviewItem.name;
			},
			draggableClasses() {
				const classes = {};
				if (this.highlightDropzone.fileId === this.file.id) {
					classes[`--dropzone-${this.highlightDropzone.position}`] = true;
				}
				classes['--draggable'] = this.isDraggable;
				return classes;
			},
			viewerAttributes() {
				if (this.file.viewerAttrs) {
					return im_v2_lib_utils.Utils.file.getViewerDataAttributes({
						viewerAttributes: this.file.viewerAttrs,
						previewImageSrc: this.file.urlPreview,
						context: im_v2_const.FileViewerContext.dialog
					});
				}
				return im_v2_lib_utils.Utils.file.getViewerDataAttributes({
					viewerAttributes: {
						viewer: true,
						viewerResized: true,
						viewerType: this.file.type,
						title: this.file.name,
						src: this.file.urlDownload,
						viewerGroupBy: this.viewerGroupBy
					},
					previewImageSrc: this.file.urlPreview,
					context: im_v2_const.FileViewerContext.dialog
				});
			}
		},
		methods: {
			onRemoveClick() {
				this.$emit('removeItem', {
					file: this.file
				});
			},
			onDragStart(event) {
				this.$emit('itemDragStart', {
					file: this.file,
					axis: 'y',
					event
				});
				this.isDraggable = true;
			},
			onDragEnd(event) {
				this.$emit('itemDragEnd', {
					file: this.file,
					axis: 'y',
					event
				});
				this.isDraggable = false;
				event.target.removeAttribute('draggable');
			},
			onDragOver(event) {
				this.$emit('itemDragOver', {
					file: this.file,
					axis: 'y',
					event
				});
			},
			onDragLeave(event) {
				this.$emit('itemDragLeave', {
					file: this.file,
					axis: 'y',
					event
				});
			},
			onDrop(event) {
				this.$emit('itemDrop', {
					file: this.file,
					axis: 'y',
					event
				});
				this.isDraggable = false;
			},
			onMouseDown() {
				this.$refs.dragElement.setAttribute('draggable', 'true');
			}
		},
		template: `
		<div
			class="bx-im-upload-preview-file-item__scope"
			:class="[this.draggableClasses, { '--has-validation-error': hasValidationError, '--has-upload-error': hasError }]"
			@dragstart="onDragStart"
			@dragend="onDragEnd"
			@dragover="onDragOver"
			@dragleave="onDragLeave"
			@drop="onDrop"
			ref="dragElement"
		>
			<div
				class="bx-im-upload-preview-file-item__drag"
				@mousedown="onMouseDown"
			>
				<div class="bx-im-upload-preview-file-item__drag-icon"></div>
			</div>
			<component
				:is="previewComponentName"
				:file="file"
				v-bind="viewerAttributes"
			/>
			<div
				v-if="removable || hasValidationError"
				class="bx-im-upload-preview-file-item__remove"
				@click="onRemoveClick"
			>
				<div class="bx-im-upload-preview-file-item__remove-icon"></div>
			</div>
		</div>
	`
	};

	const ICON_SIZE$1 = 24;

	// @vue/component
	const PreviewDropZone = {
		name: 'PreviewDropZone',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			container: {
				type: Object,
				default: null
			},
			// the internal reorder drag rides the same events, so it switches the zone off
			disabled: {
				type: Boolean,
				default: false
			}
		},
		emits: ['filesDropped'],
		data() {
			return {
				showDropZone: false,
				lastEnterTarget: null
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			ICON_SIZE: () => ICON_SIZE$1
		},
		watch: {
			container: {
				immediate: true,
				handler(container) {
					this.unbindEvents();
					if (main_core.Type.isElementNode(container)) {
						this.bindEvents(container);
					}
				}
			},
			disabled(disabled) {
				if (disabled) {
					this.showDropZone = false;
				}
			}
		},
		created() {
			this.boundContainer = null;
		},
		beforeUnmount() {
			this.unbindEvents();
		},
		methods: {
			bindEvents(container) {
				this.boundContainer = container;
				main_core.Event.bind(container, 'dragenter', this.onDragEnter);
				main_core.Event.bind(container, 'dragleave', this.onDragLeave);
				main_core.Event.bind(container, 'dragover', this.onDragOver);
				main_core.Event.bind(container, 'drop', this.onDrop);
			},
			unbindEvents() {
				if (!this.boundContainer) {
					return;
				}
				main_core.Event.unbind(this.boundContainer, 'dragenter', this.onDragEnter);
				main_core.Event.unbind(this.boundContainer, 'dragleave', this.onDragLeave);
				main_core.Event.unbind(this.boundContainer, 'dragover', this.onDragOver);
				main_core.Event.unbind(this.boundContainer, 'drop', this.onDrop);
				this.boundContainer = null;
			},
			async onDragEnter(event) {
				event.preventDefault();
				if (this.disabled) {
					return;
				}

				// the target is taken before the check, so a dragleave arriving during it cancels this enter
				const enterTarget = event.target;
				this.lastEnterTarget = enterTarget;
				const onlyFiles = await ui_uploader_core.hasDataTransferOnlyFiles(event.dataTransfer, false);
				if (!onlyFiles || this.lastEnterTarget !== enterTarget) {
					return;
				}
				this.showDropZone = true;
			},
			onDragLeave(event) {
				if (this.lastEnterTarget !== event.target) {
					return;
				}
				this.lastEnterTarget = null;
				this.showDropZone = false;
			},
			onDragOver(event) {
				// without this the browser opens the dropped file instead of firing drop
				event.preventDefault();
			},
			async onDrop(event) {
				event.preventDefault();
				this.showDropZone = false;
				if (this.disabled) {
					return;
				}

				// a dropped folder is browsed into its files, the same as the chat drop area does
				const files = await ui_uploader_core.getFilesFromDataTransfer(event.dataTransfer);
				if (main_core.Type.isArrayFilled(files)) {
					this.$emit('filesDropped', files);
				}
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			}
		},
		template: `
		<Transition name="preview-drop-zone-fade">
			<div
				v-if="showDropZone"
				class="bx-im-upload-preview-drop-zone__container"
				data-testid="im-upload-preview-drop-zone"
			>
				<BIcon
					:name="OutlineIcons.CURSOR_CLICK"
					:size="ICON_SIZE"
					color="var(--ui-color-base-3)"
				/>
				<span class="bx-im-upload-preview-drop-zone__text">
					{{ loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_DROP_ZONE') }}
				</span>
			</div>
		</Transition>
	`
	};

	const ERROR_STATUSES = new Set([ui_uploader_core.FileStatus.LOAD_FAILED, ui_uploader_core.FileStatus.UPLOAD_FAILED]);

	// mirrors MAX_FILES_COUNT of im.v2.lib.uploading, which owns the limit and enforces it;
	// kept local on purpose: a stale cached lib bundle would silently turn the warning off
	const MAX_FILES_COUNT = 100;
	const LOCAL_SESSION_ORIGIN = 'local';
	const TEXT_LIMIT_COUNTER_SHOW_RANGE = 200;
	// the height one row of the batch keeps for itself: MIN_PREVIEW_HEIGHT of the gallery rows
	// (im.v2.component.elements.media-gallery, not exported) and the row height of a FileItem
	const MIN_PREVIEW_HEIGHT = 58;
	const WINDOW_RESIZE_DELAY = 100;
	// the preview block is 364px wide inside the popup padding, minus the scrollbar gutter on both sides
	const GALLERY_WIDTH = 352;
	const TextareaHeight$1 = {
		max: 208,
		min: 32
	};
	const COMPRESS_CHECKBOX_ID = 'im-upload-preview-send-as-file';

	// Take the Vue component from the parent ui.system.checkbox extension: it creates
	// the BX.UI.System.Checkbox namespace and re-exports the Vue component (export * as Vue).
	// A direct import from ui.system.checkbox.vue crashes at runtime — it has an empty rel.
	const Checkbox = ui_system_checkbox.Vue.Checkbox;

	// @vue/component
	const UploadPreviewContent = {
		name: 'UploadPreviewContent',
		components: {
			AddMoreButton,
			Checkbox,
			FileItem,
			FormatToolbar,
			MentionPopup,
			PreviewDropZone,
			SendButton: im_v2_component_elements_sendButton.SendButton,
			MediaGallery: im_v2_component_elements_mediaGallery.MediaGallery,
			TextMd: ui_system_typography_vue.TextMd
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			sessionId: {
				type: String,
				required: true
			},
			textareaValue: {
				type: String,
				required: false,
				default: ''
			},
			draftKey: {
				type: String,
				required: true
			},
			mentionReplacementMap: {
				/** @type MentionReplacementMap | null */
				type: Object,
				default: null
			},
			withCopilot: {
				type: Boolean,
				default: true
			}
		},
		emits: ['sendFiles', 'close'],
		setup() {
			return {
				CheckboxSize: ui_system_checkbox.CheckboxSize
			};
		},
		data() {
			return {
				text: '',
				showMention: false,
				mentionQuery: '',
				showFormatToolbar: false,
				formatToolbarPosition: {},
				sendAsFile: false,
				// the label is tied to the checkbox by id, and two mounted textareas must not share one
				compressCheckboxId: `${COMPRESS_CHECKBOX_ID}-${im_v2_lib_utils.Utils.text.getUuidV4()}`,
				order: [],
				textareaHeight: TextareaHeight$1.min,
				textareaResizedHeight: 0,
				draggedItemEvent: null,
				lastTargetItem: null,
				lastTargetPosition: null,
				highlightDropzone: {},
				draggedFile: null,
				axis: 'x',
				insertPosition: null,
				dropZoneContainer: null
			};
		},
		computed: {
			GALLERY_WIDTH: () => GALLERY_WIDTH,
			TextareaTarget: () => im_v2_const.TextareaTarget,
			isMentionAvailable() {
				// without the dialog map the mention would be sent as plain text, so both are required
				if (!this.mentionReplacementMap) {
					return false;
				}
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isUploadCaptionMentionsFormatAvailable);
			},
			isFormatAvailable() {
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isUploadCaptionMentionsFormatAvailable);
			},
			isMarkdownInputAvailable() {
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isMarkdownAvailable);
			},
			// the session keeps its files outside Vue reactivity, so the store keys are what
			// makes the batch composition reactive: a file joining it adds a key here
			...ui_vue3_vuex.mapState({
				storeFileIds: state => Object.keys(state.files.collection)
			}),
			sessionFiles() {
				const knownFileIds = new Set(this.storeFileIds);
				return this.getUploadingService().getPreviewSessionFiles(this.sessionId).filter(file => knownFileIds.has(file.getId()));
			},
			// a disk batch is never composed in the popup, so files can only be added to a local one
			canAddFiles() {
				return this.getUploadingService().getPreviewSessionOrigin(this.sessionId) === LOCAL_SESSION_ORIGIN;
			},
			isExternalDropDisabled() {
				// reordering an item is a drag over the same container, but not a file coming from outside
				return !this.canAddFiles || Boolean(this.draggedFile);
			},
			orderedFiles() {
				return this.order.map(fileId => this.$store.getters['files/get'](fileId)).filter(Boolean);
			},
			chunks() {
				return im_v2_lib_uploading.makeChunks({
					files: this.orderedFiles
				});
			},
			files() {
				return this.chunks.flat();
			},
			uploaderFiles() {
				const sessionFilesById = new Map(this.sessionFiles.map(file => [file.getId(), file]));
				return this.files.map(file => sessionFilesById.get(file.id)).filter(Boolean);
			},
			// the batch is not allowed to grow past the limit, so being at it means the next add is refused
			isAtMaxFilesLimit() {
				return this.orderedFiles.length >= MAX_FILES_COUNT;
			},
			hasValidationErrors() {
				return this.files.some(file => {
					return Boolean(file.validationError);
				});
			},
			isMediaOnly() {
				if (this.hasValidationErrors) {
					return false;
				}
				return this.files.every(file => {
					return file.type === im_v2_const.FileType.image || file.type === im_v2_const.FileType.video;
				});
			},
			inputMaxLength() {
				const settings = main_core.Extension.getSettings('im.v2.component.textarea');
				return settings.get('maxLength');
			},
			allowedTextLimit() {
				return this.inputMaxLength - this.text.length;
			},
			showInputLengthCounter() {
				return this.allowedTextLimit <= TEXT_LIMIT_COUNTER_SHOW_RANGE;
			},
			textareaHeightStyle() {
				return this.textareaHeight === 'auto' ? 'auto' : `${this.textareaHeight}px`;
			},
			hasFailedFiles() {
				return this.uploaderFiles.some(file => {
					return ERROR_STATUSES.has(file.getStatus());
				});
			},
			isSendDisabled() {
				return this.hasFailedFiles || this.hasValidationErrors || this.files.length === 0;
			},
			isStopGenerationState() {
				return this.copilotManager.isStopGenerationAvailable(this.dialogId);
			}
		},
		watch: {
			async text() {
				await this.adjustTextareaHeight();
			},
			sendAsFile(newValue) {
				this.uploaderFiles.forEach(file => {
					file.setCustomData('sendAsFile', newValue);
				});
			},
			sessionFiles(sessionFiles) {
				this.syncOrder(sessionFiles);
			},
			isMentionAvailable() {
				this.initMentionDetector();
			}
		},
		created() {
			this.uploadManager = new im_v2_lib_uploading.UploadManager();
			this.copilotManager = new im_v2_lib_copilot.CopilotManager();
			this.mentionDetector = null;
			this.toolbarManager = null;
			this.initResizeManager();
			this.syncOrder(this.sessionFiles);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.insertMention, this.onInsertMention);
		},
		async mounted() {
			this.text = this.textareaValue;
			this.insertText('');
			this.dropZoneContainer = this.$refs.container;
			this.initWindowResizeListener();

			// the caret must be placed after Vue has flushed the moved text into the element
			await this.$nextTick();

			// the popup may already be closed by now, so there is nothing left to set up
			if (!this.$refs.messageText) {
				return;
			}
			this.focusTextarea();
			this.moveCaretToTextEnd();
			this.initMentionDetector();
		},
		beforeUnmount() {
			// the text goes back to the main field first: its watcher writes the draft text, and the
			// replacements join the same draft before it is flushed to the storage
			this.insertText(this.text);
			this.saveMentionsWithText();
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.insertMention, this.onInsertMention);
			this.resizeManager.destroy();
			this.mentionDetector?.destroy();
			this.toolbarManager?.destroy();
			main_core.Event.unbind(window, 'resize', this.onWindowResize);
		},
		methods: {
			syncOrder(sessionFiles) {
				const sessionIds = sessionFiles.map(file => file.getId());
				const kept = this.order.filter(fileId => sessionIds.includes(fileId));
				const appended = sessionIds.filter(fileId => !kept.includes(fileId));

				// the store keys of any chat signal the composition, so most syncs bring nothing new:
				// keeping the same order spares the gallery a rebuild
				if (appended.length === 0 && kept.length === this.order.length) {
					return;
				}
				this.order = [...kept, ...appended];
			},
			async adjustTextareaHeight() {
				this.textareaHeight = 'auto';
				await this.$nextTick();
				if (!this.$refs.messageText) {
					return;
				}
				const TEXTAREA_BORDERS_WIDTH = 2;
				const contentHeight = this.$refs.messageText.scrollHeight + TEXTAREA_BORDERS_WIDTH;
				const wantedHeight = Math.max(contentHeight, this.resizedTextareaHeight ?? TextareaHeight$1.min);
				this.textareaHeight = Math.min(wantedHeight, this.getMaxTextareaHeight());
			},
			// the single place the caption height is bounded: typing, the drag handle and a window resize
			// all ask here. The popup clips what does not fit and has no scroll of its own, so the caption
			// may only take the pixels the preview can spare above its last visible row
			getMaxTextareaHeight() {
				const metrics = this.getPopupHeightMetrics();
				if (!metrics) {
					return TextareaHeight$1.max;
				}
				const unusedHeight = metrics.availableHeight - metrics.containerHeight;
				const spareHeight = metrics.previewHeight - MIN_PREVIEW_HEIGHT;
				const allowedGrowth = unusedHeight + spareHeight - metrics.clippedHeight;
				const maxHeight = metrics.textareaHeight + allowedGrowth;
				return Math.min(TextareaHeight$1.max, Math.max(TextareaHeight$1.min, maxHeight));
			},
			// every height comes from one layout state, so growing the caption by what the preview
			// gives up keeps the sum unchanged
			getPopupHeightMetrics() {
				const {
					container,
					preview,
					messageText
				} = this.$refs;
				if (!container || !preview || !messageText) {
					return null;
				}

				// the window bounds the popup through the max-height of the container, and nothing else
				const availableHeight = Number.parseFloat(main_core.Dom.style(container, 'maxHeight'));
				return {
					availableHeight: main_core.Type.isNumber(availableHeight) ? availableHeight : window.innerHeight,
					containerHeight: container.offsetHeight,
					clippedHeight: container.scrollHeight - container.clientHeight,
					previewHeight: preview.offsetHeight,
					textareaHeight: messageText.offsetHeight
				};
			},
			getUploadingService() {
				if (!this.uploadingService) {
					this.uploadingService = im_v2_provider_service_uploading.UploadingService.getInstance();
				}
				return this.uploadingService;
			},
			onCancel() {
				this.$emit('close', {
					text: this.text
				});
			},
			onStopGeneration() {
				im_v2_lib_analytics.Analytics.getInstance().copilot.onClickStopGeneration(this.dialogId);
				void this.copilotManager.stopGeneration(this.dialogId);
			},
			onSend() {
				if (this.isStopGenerationState || this.isSendDisabled) {
					return;
				}
				const sendAsFile = this.sendAsFile || !this.isMediaOnly;
				if (sendAsFile) {
					this.uploaderFiles.forEach(file => {
						this.removePreviewParams(file);
						file.setTreatImageAsFile(true);
						file.setCustomData('sendAsFile', true);
					});
				}
				this.$emit('sendFiles', {
					sessionId: this.sessionId,
					text: this.text,
					files: this.uploaderFiles,
					sendAsFile
				});
				this.text = '';
			},
			onKeyDownHandler(event) {
				this.toolbarManager?.hide();
				if (this.showMention) {
					this.mentionDetector.onActiveMentionKeyDown(event);
					return;
				}
				const sendMessageCombination = im_v2_lib_hotkey.isSendMessageCombination(event);
				const newLineCombination = im_v2_lib_hotkey.isNewLineCombination(event);
				if (sendMessageCombination && !newLineCombination) {
					event.preventDefault();
					this.onSend();
					return;
				}
				if (newLineCombination) {
					event.preventDefault();
					this.text = im_v2_lib_textarea.Textarea.addNewLine(this.$refs.messageText);
					return;
				}
				if (this.isFormatAvailable && im_v2_lib_hotkey.isTextDecorationCombination(event)) {
					event.preventDefault();
					this.text = im_v2_lib_textarea.Textarea.handleDecorationTag(this.$refs.messageText, event.code, this.isMarkdownInputAvailable);
					return;
				}
				this.mentionDetector?.onKeyDown(event);
			},
			onMouseUp(event) {
				if (!this.isFormatAvailable) {
					return;
				}
				this.getToolbarManager().handleTextSelect(event, this.$refs.messageText);
			},
			getToolbarManager() {
				if (!this.toolbarManager) {
					this.toolbarManager = new FormatToolbarManager();
					this.toolbarManager.subscribe(FormatToolbarManager.events.show, this.onShowFormatToolbar);
					this.toolbarManager.subscribe(FormatToolbarManager.events.hide, this.onHideFormatToolbar);
				}
				return this.toolbarManager;
			},
			onShowFormatToolbar(event) {
				const {
					bindPosition
				} = event.getData();
				this.formatToolbarPosition = bindPosition;
				this.showFormatToolbar = true;
			},
			onHideFormatToolbar() {
				this.showFormatToolbar = false;
			},
			onFormatToolbarUpdateText(newText) {
				this.text = newText;
			},
			initMentionDetector() {
				// the map comes from the owner asynchronously, so mount is not the only moment
				// the detector becomes possible
				if (this.mentionDetector || !this.isMentionAvailable || !this.$refs.messageText) {
					return;
				}
				this.mentionDetector = new MentionDetector({
					textareaElement: this.$refs.messageText,
					context: {
						emitter: this.getEmitter()
					}
				});
				this.mentionDetector.subscribe(MentionDetectorEvents.showMentionPopup, event => {
					const {
						mentionQuery
					} = event.getData();
					this.showMentionPopup(mentionQuery);
				});
				this.mentionDetector.subscribe(MentionDetectorEvents.hideMentionPopup, () => {
					this.closeMentionPopup();
				});
				this.mentionDetector.refresh();
			},
			showMentionPopup(mentionQuery) {
				this.mentionQuery = mentionQuery;
				this.showMention = true;
			},
			closeMentionPopup() {
				this.showMention = false;
				this.mentionQuery = '';
				this.mentionDetector.onMentionPopupClose();
			},
			onInsertMention(event) {
				const {
					mentionText,
					mentionReplacement,
					isMentionSymbol = true,
					dialogId,
					target
				} = event.getData();
				let {
					textToReplace = ''
				} = event.getData();
				// no detector means no dialog map either: such a mention must not reach the caption
				if (!this.mentionDetector || dialogId !== this.dialogId || target !== im_v2_const.TextareaTarget.uploadCaption) {
					return;
				}

				// the draft gets the replacement only together with the text holding it, on unmount:
				// a map outliving its own text turns the same name typed by hand into a real mention
				this.mentionReplacementMap.add(mentionText, mentionReplacement);
				const mentionSymbol = isMentionSymbol ? this.mentionDetector.getMentionSymbol() : '';
				textToReplace = `${mentionSymbol}${textToReplace}`;
				this.text = im_v2_lib_textarea.Textarea.insertMention(this.$refs.messageText, {
					textToInsert: mentionText,
					textToReplace
				});
				this.mentionDetector.clearMentionSymbol();
			},
			saveMentionsWithText() {
				const mentions = this.mentionReplacementMap?.getAll() ?? {};
				// an empty map means nothing to keep: a send has already cleared both map and draft
				if (Object.keys(mentions).length === 0) {
					return;
				}
				this.getDraftManager().setDraftMentions(this.draftKey, mentions);
			},
			focusTextarea() {
				this.$refs.messageText?.focus({
					preventScroll: true
				});
			},
			moveCaretToTextEnd() {
				const textarea = this.$refs.messageText;
				textarea.selectionStart = textarea.value.length;
				textarea.selectionEnd = textarea.value.length;
			},
			getDraftManager() {
				if (!this.draftManager) {
					this.draftManager = im_v2_lib_draft.DraftManager.getInstance();
				}
				return this.draftManager;
			},
			removePreviewParams(file) {
				this.$store.dispatch('files/update', {
					id: file.getId(),
					fields: {
						image: false
					}
				});
			},
			insertText(text) {
				this.getEmitter().emit(im_v2_const.EventType.textarea.insertText, {
					text,
					dialogId: this.dialogId,
					replace: true
				});
			},
			initResizeManager() {
				this.resizeManager = new ResizeManager({
					direction: ResizeDirection.down,
					minHeight: TextareaHeight$1.min,
					maxHeight: TextareaHeight$1.max
				});
				this.resizeManager.subscribe(ResizeManager.events.onHeightChange, ({
					data: {
						newHeight
					}
				}) => {
					this.textareaHeight = Math.min(newHeight, this.getMaxTextareaHeight());
				});
				this.resizeManager.subscribe(ResizeManager.events.onResizeStop, () => {
					this.resizedTextareaHeight = this.textareaHeight;
				});
			},
			initWindowResizeListener() {
				// a window shrinking under an open popup takes the pixels back from the caption
				this.onWindowResize = main_core.Runtime.throttle(this.adjustTextareaHeight, WINDOW_RESIZE_DELAY);
				main_core.Event.bind(window, 'resize', this.onWindowResize);
			},
			onResizeStart(event) {
				this.resizeManager.onResizeStart(event, this.textareaHeight);
			},
			onRemoveItem(event) {
				// the file leaves the session too, otherwise the next sync brings it back
				this.getUploadingService().removeFileFromPreviewSession({
					sessionId: this.sessionId,
					fileId: event.file.id
				});
				this.order = this.order.filter(fileId => fileId !== event.file.id);
				if (this.order.length === 0) {
					this.onCancel();
				}
			},
			onItemDragStart(event) {
				this.draggedItemEvent = event;
				this.draggedFile = event.file;
				// where the previous drag landed must not decide where this one does
				this.lastTargetItem = null;
				this.lastTargetPosition = null;
				this.axis = event.axis || this.axis;
				// eslint-disable-next-line no-param-reassign
				event.event.dataTransfer.effectAllowed = 'move';
			},
			onItemDragEnd(event) {
				event.event.preventDefault();
				delete this.highlightDropzone.fileId;
				delete this.highlightDropzone.position;

				// a dragend can come without a dragstart behind it, or twice: there is nothing to reorder then
				if (!this.draggedFile) {
					return;
				}

				// a drag that never hovered an item of the batch has no target: the order stays as it was
				if (!this.lastTargetItem) {
					this.draggedFile = null;
					return;
				}
				const order = [...this.order];
				const currentFileIndex = order.indexOf(this.draggedFile.id);
				// the dragged file left the batch during the gesture: splicing at -1 would drop a stranger
				if (currentFileIndex === -1) {
					this.draggedFile = null;
					return;
				}

				// the gap the drop mark points at, counted in the order the drag started from
				const dropIndex = (() => {
					const index = order.indexOf(this.lastTargetItem?.id);
					if (this.lastTargetPosition === 'before') {
						return index;
					}
					return index + 1;
				})();
				order.splice(currentFileIndex, 1);
				// taking the dragged file out moves every gap behind it one position left
				const insertIndex = dropIndex > currentFileIndex ? dropIndex - 1 : dropIndex;
				order.splice(insertIndex, 0, this.draggedFile.id);
				this.order = order;
				this.draggedFile = null;
			},
			onItemDragOver(event) {
				if (this.draggedFile) {
					event.event.preventDefault();
					const currentTarget = event.file;
					const currentTargetPosition = (() => {
						const targetRect = event.event.currentTarget.getBoundingClientRect();
						const targetCenter = (() => {
							if (this.axis === 'x') {
								return targetRect.left + targetRect.width / 2;
							}
							return targetRect.top + targetRect.height / 2;
						})();
						if (this.axis === 'x' && event.event.x > targetCenter || this.axis === 'y' && event.event.y > targetCenter) {
							return 'after';
						}
						return 'before';
					})();
					if (currentTarget !== this.lastTargetItem || currentTarget === this.lastTargetItem && currentTargetPosition !== this.lastTargetPosition) {
						this.lastTargetPosition = currentTargetPosition;
						this.lastTargetItem = currentTarget;
						this.highlightDropzone = {
							fileId: currentTarget.id,
							position: currentTargetPosition
						};
					}
				}
			},
			onFilesSelected(files) {
				void this.addFiles(files);
			},
			onFilesDropped(files) {
				void this.addFiles(files);
			},
			async onPaste(event) {
				if (!this.canAddFiles || !event.clipboardData || !ui_uploader_core.isFilePasted(event.clipboardData)) {
					return;
				}
				event.preventDefault();
				await this.addFiles(await ui_uploader_core.getFilesFromDataTransfer(event.clipboardData));
			},
			// the single add path of the batch: the input selection, an external drop and a paste all come here
			async addFiles(files) {
				if (!main_core.Type.isArrayFilled(files)) {
					return;
				}
				try {
					const {
						errors,
						overLimitCount
					} = await this.uploadManager.addFilesToPreview({
						files,
						dialogId: this.dialogId
					});
					errors.forEach(error => {
						im_v2_lib_notifier.Notifier.file.showValidationError(error.text);
					});

					// the limit message below the batch is a state hint; this add needs an answer of its own
					if (overLimitCount > 0) {
						im_v2_lib_notifier.Notifier.file.showValidationError(this.loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILES_LIMIT_MESSAGE_100'));
					}
				} catch (error) {
					// the add can fail before a single file joins the batch, and then the pick looks ignored
					im_v2_lib_logger.Logger.error('UploadPreviewContent: adding files to the batch failed', error);
					im_v2_lib_notifier.Notifier.onDefaultError();
				}
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			},
			loc(phraseCode, replacements = {}) {
				return this.$Bitrix.Loc.getMessage(phraseCode, replacements);
			}
		},
		template: `
		<div
			ref="container"
			class="bx-im-upload-preview__container"
			data-testid="im-upload-preview-container"
			@paste="onPaste"
		>
			<div ref="preview" class="bx-im-upload-preview__preview">
				<div class="bx-im-upload-preview__items-container" data-testid="im-upload-preview-items">
					<div v-if="isMediaOnly && !sendAsFile" v-for="chunk in chunks" class="bx-im-upload-preview__items-chunk">
						<MediaGallery
							:files="chunk"
							:width="GALLERY_WIDTH"
							:allowRemoveItem="true"
							:allowSorting="true"
							:viewerGroupBy="sessionId"
							@removeItem="onRemoveItem"
							@itemDragStart="onItemDragStart"
							@itemDragEnd="onItemDragEnd"
							@itemDragOver="onItemDragOver"
							:highlightDropzone="highlightDropzone"
						/>
					</div>
					<div v-else v-for="chunk in chunks" class="bx-im-upload-preview__items-chunk">
						<FileItem
							v-for="fileItem in chunk"
							:file="fileItem"
							:removable="true"
							:allowSorting="true"
							:viewerGroupBy="sessionId"
							@removeItem="onRemoveItem"
							@itemDragStart="onItemDragStart"
							@itemDragEnd="onItemDragEnd"
							@itemDragOver="onItemDragOver"
							:highlightDropzone="highlightDropzone"
						/>
					</div>
				</div>
				<PreviewDropZone
					:container="dropZoneContainer"
					:disabled="isExternalDropDisabled"
					@filesDropped="onFilesDropped"
				/>
			</div>
			<div class="bx-im-upload-preview__controls-container">
				<AddMoreButton v-if="canAddFiles" :dialogId="dialogId" @filesSelected="onFilesSelected" />
				<div
					v-if="isAtMaxFilesLimit"
					class="bx-im-upload-preview__controls-files-limit-message"
					data-testid="im-upload-preview-files-limit-message"
				>
					<span>{{ loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILES_LIMIT_MESSAGE_100') }}</span>
				</div>
				<div v-if="isMediaOnly" class="bx-im-upload-preview__control-compress-image">
					<Checkbox
						:id="compressCheckboxId"
						v-model="sendAsFile"
						:size="CheckboxSize.Lg"
						data-testid="im-upload-preview-send-as-file-checkbox"
					/>
					<TextMd
						tag="label"
						:for="compressCheckboxId"
						className="bx-im-upload-preview__control-compress-image-label"
					>
						{{ loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_SEND_WITHOUT_COMPRESSION') }}
					</TextMd>
				</div>
				<div ref="messageTextWrapper" class="bx-im-upload-preview__message-text__wrapper">
					<textarea
						ref="messageText"
						v-model="text"
						:placeholder="loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_INPUT_PLACEHOLDER_2')"
						:aria-label="loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_INPUT_PLACEHOLDER_2')"
						:maxlength="inputMaxLength"
						:style="{'height': textareaHeightStyle}"
						class="bx-im-upload-preview__message-text"
						data-testid="im-upload-preview-input"
						rows="1"
						@keydown="onKeyDownHandler"
						@mouseup="onMouseUp"
					></textarea>
					<div class="bx-im-upload-preview__message-text__actions">
						<div
							v-if="showInputLengthCounter"
							class="bx-im-upload-preview__message-text__counter"
							data-testid="im-upload-preview-input-counter"
						>
							<span>{{ this.allowedTextLimit }}</span>
						</div>
						<SendButton
							:dialogId="dialogId"
							:isDisabled="isSendDisabled"
							:isStopGenerationState="isStopGenerationState"
							data-testid="im-upload-preview-send-btn"
							@click="onSend"
							@stop="onStopGeneration"
						/>
					</div>
					<div @mousedown="onResizeStart" class="bx-im-upload-preview__message-text__drag-handle"></div>
				</div>
			</div>
			<MentionPopup
				v-if="showMention"
				:bindElement="$refs.messageTextWrapper"
				:dialogId="dialogId"
				:query="mentionQuery"
				:withCopilot="withCopilot"
				:target="TextareaTarget.uploadCaption"
				@close="closeMentionPopup"
				@onFocusTextarea="focusTextarea"
			/>
			<FormatToolbar
				v-if="showFormatToolbar"
				:dialogId="dialogId"
				:textarea="$refs.messageText"
				:targetPosition="formatToolbarPosition"
				:useMarkdown="isMarkdownInputAvailable"
				@updateText="onFormatToolbarUpdateText"
				@close="onHideFormatToolbar"
			/>
		</div>
	`
	};

	const POPUP_ID = 'im-chat-upload-preview-popup';
	const POPUP_WIDTH = 400;

	// @vue/component
	const UploadPreviewPopup = {
		name: 'UploadPreviewPopup',
		components: {
			MessengerAirPopup: im_v2_component_elements_airPopup.MessengerAirPopup,
			UploadPreviewContent,
			Spinner: im_v2_component_elements_loader.Spinner
		},
		props: {
			dialogId: {
				type: String,
				required: true
			},
			sessionId: {
				type: String,
				required: true
			},
			textareaValue: {
				type: String,
				required: false,
				default: ''
			},
			draftKey: {
				type: String,
				required: true
			},
			mentionReplacementMap: {
				/** @type MentionReplacementMap | null */
				type: Object,
				default: null
			},
			withCopilot: {
				type: Boolean,
				default: true
			}
		},
		emits: ['close', 'sendFiles'],
		data() {
			return {
				isContentReady: false,
				// a shared DOM id would collide the teleport targets of two mounted textareas
				popupId: `${POPUP_ID}-${im_v2_lib_utils.Utils.text.getUuidV4()}`
			};
		},
		computed: {
			POPUP_ID: () => POPUP_ID,
			POPUP_WIDTH: () => POPUP_WIDTH,
			// the session keeps its files outside Vue reactivity, so the store keys are what
			// makes the batch composition reactive: a file joining it adds a key here
			...ui_vue3_vuex.mapState({
				storeFileIds: state => Object.keys(state.files.collection)
			}),
			files() {
				const knownFileIds = new Set(this.storeFileIds);
				return this.getUploadingService().getPreviewSessionFiles(this.sessionId).filter(file => knownFileIds.has(file.getId())).map(file => this.$store.getters['files/get'](file.getId()));
			},
			title() {
				return this.$Bitrix.Loc.getMessage('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_COMPUTED_TITLE', {
					'#COUNT#': this.files.length
				});
			},
			isReady() {
				return this.files.every(file => {
					return file.image !== null;
				});
			}
		},
		watch: {
			isReady(isReady) {
				if (isReady) {
					this.isContentReady = true;
				}
			}
		},
		created() {
			// once shown, the content stays: a file joining the batch later must not swap it
			// back to the spinner and reset the composition being edited
			this.isContentReady = this.isReady;
		},
		methods: {
			onSendFiles(event) {
				this.$emit('sendFiles', event);
				this.$emit('close');
			},
			getUploadingService() {
				return im_v2_provider_service_uploading.UploadingService.getInstance();
			}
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
	`
	};

	const BeforeSendMessageAction = {
		proceed: 'proceed',
		cancel: 'cancel',
		cancelKeepText: 'cancelKeepText'
	};
	const MESSAGE_ACTION_PANELS = new Set([im_v2_const.TextareaPanelType.edit, im_v2_const.TextareaPanelType.reply, im_v2_const.TextareaPanelType.forward]);
	const TextareaHeight = {
		max: 400,
		min: 22
	};
	const ICON_SIZE = 24;

	// @vue/component
	const ChatTextarea = {
		components: {
			UploadMenu,
			EmoteSelector,
			SendButton: im_v2_component_elements_sendButton.SendButton,
			UploadPreviewPopup,
			MentionPopup,
			SlashCommandPopup,
			TextareaPanel,
			AudioInput,
			AutoDeleteSelector,
			BIcon: ui_iconSet_api_vue.BIcon,
			FormatToolbar
		},
		props: {
			dialogId: {
				type: String,
				default: ''
			},
			placeholder: {
				type: String,
				default: ''
			},
			withMarket: {
				type: Boolean,
				default: true
			},
			withEdit: {
				type: Boolean,
				default: true
			},
			withDraft: {
				/** @type boolean | { draftDialogId: string } */
				type: [Boolean, Object],
				default: true
			},
			withUploadMenu: {
				type: Boolean,
				default: true
			},
			withSmileSelector: {
				type: Boolean,
				default: true
			},
			withAutoFocus: {
				type: Boolean,
				default: true
			},
			withMention: {
				type: Boolean,
				default: true
			},
			withSlashCommand: {
				type: Boolean,
				default: true
			},
			withCopilot: {
				type: Boolean,
				default: true
			},
			disabled: {
				type: Boolean,
				default: false
			},
			deferredDialogPromise: {
				type: Object,
				default: null
			},
			heightConfig: {
				/** @type {{ storageKey?: string, minHeight?: number }} */
				type: Object,
				default: () => ({})
			}
		},
		emits: ['mounted', 'textChange'],
		data() {
			return {
				text: '',
				textareaHeight: this.heightConfig.minHeight ?? TextareaHeight.min,
				showMention: false,
				mentionQuery: '',
				mentionReplacementMap: null,
				showSlashCommand: false,
				slashCommandQuery: '',
				slashCommandHasItems: false,
				showUploadPreviewPopup: false,
				previewPopupUploaderIds: [],
				previewPopupUploadingId: null,
				previewPopupSourceFilesCount: 0,
				previewSessionId: null,
				panelType: im_v2_const.TextareaPanelType.none,
				panelContext: {
					messageId: 0
				},
				showFormatToolbar: false,
				formatToolbarPosition: {},
				dialogReady: !this.deferredDialogPromise
			};
		},
		computed: {
			OutlineIcons: () => ui_iconSet_api_vue.Outline,
			ICON_SIZE: () => ICON_SIZE,
			heightStorageKey() {
				return this.heightConfig.storageKey ?? im_v2_const.LocalStorageKey.textareaHeight;
			},
			minHeight() {
				return this.heightConfig.minHeight ?? TextareaHeight.min;
			},
			draftKey() {
				if (main_core.Type.isPlainObject(this.withDraft)) {
					return this.withDraft.draftDialogId || this.dialogId;
				}
				return this.dialogId;
			},
			isMarkdownInputAvailable() {
				return im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isMarkdownAvailable);
			},
			dialog() {
				return this.$store.getters['chats/get'](this.dialogId, true);
			},
			dialogInited() {
				return this.dialog.inited || !this.dialogReady;
			},
			replyMode() {
				return this.panelType === im_v2_const.TextareaPanelType.reply;
			},
			replyIdForContent() {
				// media/file replies bind to the original only when the server feature is enabled
				if (!this.replyMode || !im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isReplyWithMediaAvailable)) {
					return undefined;
				}
				return this.panelContext.messageId;
			},
			forwardMode() {
				return this.panelType === im_v2_const.TextareaPanelType.forward;
			},
			editMode() {
				return this.panelType === im_v2_const.TextareaPanelType.edit;
			},
			marketMode() {
				return this.panelType === im_v2_const.TextareaPanelType.market;
			},
			isDisabled() {
				if (this.disabled) {
					return true;
				}
				return this.text.trim() === '' && !this.editMode && !this.forwardMode;
			},
			isAudioInputDisabled() {
				if (!this.dialogReady) {
					return true;
				}
				if (im_v2_lib_utils.Utils.dialog.isTempAiAssistantDialogId(this.dialogId)) {
					return true;
				}
				return false;
			},
			isStopGenerationState() {
				return !this.editMode && this.copilotManager.isStopGenerationAvailable(this.dialogId);
			},
			baseTextareaPlaceholder() {
				if (im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.copilotActive)) {
					return this.loc('IM_TEXTAREA_PLACEHOLDER_MSGVER_1');
				}
				return this.loc('IM_TEXTAREA_PLACEHOLDER_WITHOUT_AI');
			},
			textareaPlaceholder() {
				if (!this.placeholder) {
					return this.baseTextareaPlaceholder;
				}
				return this.placeholder;
			},
			textareaStyle() {
				let height = `${this.textareaHeight}px`;
				if (this.textareaHeight === 'auto') {
					height = 'auto';
				}
				return {
					height,
					maxHeight: height
				};
			},
			textareaMaxLength() {
				const settings = main_core.Extension.getSettings('im.v2.component.textarea');
				return settings.get('maxLength');
			},
			isEmptyText() {
				return this.text === '';
			},
			isAutoDeleteEnabled() {
				return this.$store.getters['chats/autoDelete/isEnabled'](this.dialog.chatId);
			},
			marketIconColor() {
				if (this.marketMode) {
					return im_v2_const.Color.accentBlue;
				}
				return im_v2_const.Color.gray40;
			},
			slashCommandIconColor() {
				// match the attach icon (UploadMenu): accent while the popup is open, resting otherwise
				if (this.showSlashCommand) {
					return im_v2_const.Color.accentBlue;
				}
				return im_v2_const.Color.gray40;
			},
			isFocused() {
				return this.$refs.textarea === document.activeElement;
			},
			isGuest() {
				return this.$store.getters['users/isGuest'](im_v2_application_core.Core.getUserId());
			},
			showMarketIcon() {
				return this.withMarket && !this.isGuest;
			},
			isOpenLinesChat() {
				// Both id forms are checked next to the type: an open line can be addressed by its
				// external id before the chat entity is in the store, and then the type is not known yet
				return this.dialog.type === im_v2_const.ChatType.lines || im_v2_lib_utils.Utils.dialog.isLinesExternalId(this.dialogId) || im_v2_lib_utils.Utils.dialog.isLinesHistoryId(this.dialogId);
			},
			slashCommandEnabled() {
				// im.v2.Chat.Command.list is not in the guest controller allowlist, so the trigger,
				// the popup and the button stay hidden for a guest instead of opening a popup whose
				// only possible outcome is ACCESS_DENIED
				return this.withSlashCommand && !this.isGuest && im_v2_lib_feature.FeatureManager.isFeatureAvailable(im_v2_lib_feature.Feature.isChatBotCommandsAvailable) && !this.isOpenLinesChat && !new im_v2_lib_copilot.CopilotManager().isCopilotChatOrBot(this.dialogId) && !this.$store.getters['users/bots/isAiAssistant'](this.dialogId) && !im_v2_lib_utils.Utils.dialog.isTempAiAssistantDialogId(this.dialogId);
			},
			showSlashCommandButton() {
				return this.slashCommandEnabled && this.dialog.type === im_v2_const.ChatType.user && Boolean(this.$store.getters['users/bots/getByUserId'](this.dialogId));
			}
		},
		watch: {
			text(newValue) {
				this.adjustTextareaHeight();
				if (!this.dialogReady) {
					return;
				}
				if (this.withDraft) {
					this.getDraftManager().setDraftText(this.draftKey, newValue);
				}
				if (main_core.Type.isStringFilled(newValue)) {
					this.getInputActionService().startAction(im_v2_lib_inputAction.InputAction.writing);
				}
				this.$emit('textChange', newValue);
			},
			panelType(newValue, oldValue) {
				if (newValue === im_v2_const.TextareaPanelType.market) {
					im_v2_lib_localStorage.LocalStorageManager.getInstance().set(im_v2_const.LocalStorageKey.textareaMarketOpened, true);
					return;
				}

				// only a real close unpins the panel; a message action panel borrowing the slot does not
				if (oldValue === im_v2_const.TextareaPanelType.market && newValue === im_v2_const.TextareaPanelType.none) {
					im_v2_lib_localStorage.LocalStorageManager.getInstance().set(im_v2_const.LocalStorageKey.textareaMarketOpened, false);
				}
			}
		},
		created() {
			this.isUnmounted = false;
			this.previewSessionOwnerId = im_v2_lib_utils.Utils.text.getUuidV4();
			this.copilotManager = new im_v2_lib_copilot.CopilotManager();
			this.initResizeManager();
			this.restoreTextareaHeight();
			this.initSendingService();
			main_core_events.EventEmitter.subscribe(im_v2_const.EventType.dialog.onMessageDeleted, this.onMessageDeleted);
			main_core_events.EventEmitter.subscribe(im_v2_const.EventType.textarea.insertText, this.onInsertText);
			main_core_events.EventEmitter.subscribe(im_v2_const.EventType.textarea.getText, this.onGetText);
			main_core_events.EventEmitter.subscribe(im_v2_const.EventType.textarea.closePanel, this.onClosePanelRequest);
			main_core_events.EventEmitter.subscribe(im_v2_const.EventType.textarea.closeSlashCommandPopup, this.onCloseSlashCommandPopupRequest);
			this.getEmitter().subscribe(SlashCommandItemsChangedEvent, this.onSlashCommandItemsChanged);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.sendMessage, this.onSendMessage);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.insertText, this.onInsertText);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.insertMention, this.onInsertMention);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.insertForward, this.onInsertForward);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.editMessage, this.onEditMessage);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.replyMessage, this.onReplyMessage);
			this.getEmitter().subscribe(im_v2_const.EventType.dialog.closeComments, this.onCloseComments);
			this.getEmitter().subscribe(im_v2_const.EventType.textarea.openUploadPreview, this.onOpenUploadPreview);
			this.getEmitter().subscribe(im_v2_const.EventType.key.onBeforeEscape, this.onBeforeEscape);
		},
		async mounted() {
			if (this.withAutoFocus) {
				this.focus();
			}
			this.$emit('mounted');
			if (main_core.Type.isPlainObject(this.withDraft)) {
				void this.restoreOwnDraft();
			}
			await this.getDialogReadyPromise();
		},
		beforeUnmount() {
			this.isUnmounted = true;
			this.resizeManager.destroy();
			this.mentionDetector?.destroy();
			this.getToolbarManager().destroy();
			this.releasePreviewSession(this.previewSessionId);
			this.unbindUploadingService();
			main_core_events.EventEmitter.unsubscribe(im_v2_const.EventType.dialog.onMessageDeleted, this.onMessageDeleted);
			main_core_events.EventEmitter.unsubscribe(im_v2_const.EventType.textarea.insertText, this.onInsertText);
			main_core_events.EventEmitter.unsubscribe(im_v2_const.EventType.textarea.getText, this.onGetText);
			main_core_events.EventEmitter.unsubscribe(im_v2_const.EventType.textarea.closePanel, this.onClosePanelRequest);
			main_core_events.EventEmitter.unsubscribe(im_v2_const.EventType.textarea.closeSlashCommandPopup, this.onCloseSlashCommandPopupRequest);
			this.getEmitter().unsubscribe(SlashCommandItemsChangedEvent, this.onSlashCommandItemsChanged);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.sendMessage, this.onSendMessage);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.insertMention, this.onInsertMention);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.insertText, this.onInsertText);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.insertForward, this.onInsertForward);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.editMessage, this.onEditMessage);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.replyMessage, this.onReplyMessage);
			this.getEmitter().unsubscribe(im_v2_const.EventType.dialog.closeComments, this.onCloseComments);
			this.getEmitter().unsubscribe(im_v2_const.EventType.textarea.openUploadPreview, this.onOpenUploadPreview);
			this.getEmitter().unsubscribe(im_v2_const.EventType.key.onBeforeEscape, this.onBeforeEscape);
		},
		methods: {
			stopGeneration() {
				im_v2_lib_analytics.Analytics.getInstance().copilot.onClickStopGeneration(this.dialogId);
				void this.copilotManager.stopGeneration(this.dialogId);
			},
			onGetText(event) {
				const {
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return '';
				}
				return this.text;
			},
			async sendMessage() {
				this.text = this.text.trim();
				if (this.isDisabled || !this.dialogInited) {
					return;
				}

				// the send button acts as a stop button while BitrixGPT is generating: sending is unavailable
				if (this.isStopGenerationState) {
					return;
				}
				await this.getDialogReadyPromise();
				const sentText = this.text;
				const eventResult = await main_core_events.EventEmitter.emitAsync(im_v2_const.EventType.textarea.onBeforeSendMessage, {
					dialogId: this.dialogId,
					text: sentText
				});
				if (eventResult.includes(BeforeSendMessageAction.cancel)) {
					if (this.text === sentText) {
						this.resetTextarea();
					}
					return;
				}
				if (eventResult.includes(BeforeSendMessageAction.cancelKeepText)) {
					return;
				}
				const text = this.mentionReplacementMap ? this.mentionReplacementMap.apply(this.text) : this.text;
				if (this.hasActiveMessageAction()) {
					this.handlePanelAction(text);
					this.closePanel();
				} else {
					this.getSendingService().sendMessage({
						text,
						dialogId: this.dialogId
					});
					im_v2_lib_soundNotification.SoundNotificationManager.getInstance().playOnce(im_v2_const.SoundType.send);
				}
				this.resetTextarea();
				this.getEmitter().emit(im_v2_const.EventType.textarea.onAfterSendMessage);
			},
			resetTextarea() {
				this.getInputActionService().stopAction(im_v2_lib_inputAction.InputAction.writing);
				this.clear();
				this.getDraftManager().clearDraft(this.draftKey);
				this.focus();
			},
			handlePanelAction(text) {
				if (this.editMode) {
					this.handleEditAction(text);
				} else if (this.forwardMode) {
					void this.getSendingService().forwardMessages({
						text,
						dialogId: this.dialogId,
						forwardIds: this.panelContext.messagesIds
					});
					im_v2_lib_soundNotification.SoundNotificationManager.getInstance().playOnce(im_v2_const.SoundType.send);
				} else if (this.replyMode) {
					this.getSendingService().sendMessage({
						text,
						dialogId: this.dialogId,
						replyId: this.panelContext.messageId
					});
					im_v2_lib_soundNotification.SoundNotificationManager.getInstance().playOnce(im_v2_const.SoundType.send);
				}
			},
			handleEditAction(text) {
				if (text === '' && !this.messageHasFiles(this.panelContext.messageId)) {
					return this.getMessageService().deleteMessages([this.panelContext.messageId]);
				}
				return this.getMessageService().editMessageText(this.panelContext.messageId, text);
			},
			messageHasFiles(messageId) {
				const message = this.$store.getters['messages/getById'](messageId);
				if (!message) {
					return false;
				}
				return message.files.length > 0;
			},
			clear() {
				this.text = '';
				this.mentionReplacementMap?.clear();
			},
			hasActiveMessageAction() {
				return MESSAGE_ACTION_PANELS.has(this.panelType);
			},
			closePanel() {
				if (this.editMode) {
					this.clear();
				}
				this.panelType = im_v2_const.TextareaPanelType.none;
				this.panelContext = {
					messageId: 0
				};
				this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
			},
			openEditPanel(messageId) {
				if (!this.withEdit) {
					return;
				}
				const message = this.$store.getters['messages/getById'](messageId);
				if (message.isDeleted) {
					return;
				}
				this.panelType = im_v2_const.TextareaPanelType.edit;
				this.panelContext.messageId = messageId;
				const mentions = this.mentionReplacementMap.extract(message.text);
				this.mentionReplacementMap.set(mentions);
				this.text = im_v2_lib_parser.Parser.prepareEdit(message);
				this.focus();
				this.getDraftManager().setDraftText(this.draftKey, this.text);
				this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
				this.getDraftManager().setDraftMentions(this.draftKey, mentions);
			},
			openReplyPanel(messageId) {
				if (this.editMode) {
					this.clear();
				}
				this.panelType = im_v2_const.TextareaPanelType.reply;
				this.panelContext.messageId = messageId;
				this.focus();
				this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
			},
			openForwardPanel(messagesIds) {
				this.panelType = im_v2_const.TextareaPanelType.forward;
				this.panelContext.messageId = 0;
				this.panelContext.messagesIds = messagesIds;
				this.clear();
				this.focus();
				this.getDraftManager().setDraftPanel(this.draftKey, this.panelType, this.panelContext);
			},
			toggleMarketPanel() {
				const shouldOpenMarket = !this.marketMode;
				if (shouldOpenMarket) {
					this.panelContext.messageId = 0;
				}
				this.panelType = shouldOpenMarket ? im_v2_const.TextareaPanelType.market : im_v2_const.TextareaPanelType.none;
			},
			restoreMarketPanel() {
				if (!this.showMarketIcon || this.panelType !== im_v2_const.TextareaPanelType.none) {
					return;
				}
				if (!im_v2_lib_localStorage.LocalStorageManager.getInstance().get(im_v2_const.LocalStorageKey.textareaMarketOpened, false)) {
					return;
				}
				const availableApps = im_v2_lib_market.MarketManager.getInstance().getAvailablePlacementsByType(im_v2_const.PlacementType.textarea, this.dialogId);
				if (!main_core.Type.isArrayFilled(availableApps)) {
					return;
				}
				this.panelType = im_v2_const.TextareaPanelType.market;
			},
			async adjustTextareaHeight() {
				// the watcher of the text runs before the render, so text put into the field by the code
				// is not in the element yet: measure after the render.
				await this.$nextTick();
				const textarea = this.$refs.textarea;
				if (!textarea) {
					return;
				}
				const floorHeight = Math.max(this.resizedTextareaHeight ?? 0, this.minHeight);
				const fitsCurrentHeight = textarea.scrollHeight <= textarea.clientHeight;
				if (fitsCurrentHeight && this.textareaHeight === floorHeight) {
					return;
				}

				// Pin the wrapper height (and opt the textarea out of the flex stretch) so the
				// auto-measure collapse below cannot leak into the message list layout — the input
				// panel height only changes on the final assignment. See ERR-007.
				const wrapper = textarea.closest('.bx-im-textarea__top');
				if (!wrapper) {
					return;
				}
				main_core.Dom.style(wrapper, 'height', `${wrapper.offsetHeight}px`);
				main_core.Dom.style(textarea, 'align-self', 'flex-start');
				this.textareaHeight = 'auto';
				await this.$nextTick();
				const contentHeight = Math.min(TextareaHeight.max, textarea.scrollHeight);
				this.textareaHeight = Math.max(contentHeight, floorHeight);
				await this.$nextTick();
				main_core.Dom.style(wrapper, 'height', '');
				main_core.Dom.style(textarea, 'align-self', '');
			},
			saveTextareaHeight() {
				const WRITE_TO_STORAGE_TIMEOUT = 200;
				clearTimeout(this.saveTextareaTimeout);
				this.saveTextareaTimeout = setTimeout(() => {
					im_v2_lib_localStorage.LocalStorageManager.getInstance().set(this.heightStorageKey, this.resizedTextareaHeight);
				}, WRITE_TO_STORAGE_TIMEOUT);
			},
			restoreTextareaHeight() {
				const rawSavedHeight = im_v2_lib_localStorage.LocalStorageManager.getInstance().get(this.heightStorageKey);
				const savedHeight = Number.parseInt(rawSavedHeight, 10);
				if (!savedHeight) {
					return;
				}
				const clampedHeight = Math.max(savedHeight, this.minHeight);
				this.resizedTextareaHeight = clampedHeight;
				this.textareaHeight = clampedHeight;
			},
			checkMessageExists(messageId) {
				return this.$store.getters['messages/isExists'](messageId);
			},
			verifyPanelContext(panelContext) {
				if (panelContext.messagesIds) {
					return panelContext.messagesIds.every(messageId => this.checkMessageExists(messageId));
				}
				return this.checkMessageExists(panelContext.messageId);
			},
			async restorePanel() {
				const {
					text = '',
					panelType = im_v2_const.TextareaPanelType.none,
					panelContext = {
						messageId: 0
					}
				} = await this.getDraftManager().getDraft(this.draftKey);
				const noPanel = this.panelType === im_v2_const.TextareaPanelType.none;
				if (!noPanel && !this.verifyPanelContext(panelContext)) {
					return;
				}
				this.text = text;
				if (noPanel) {
					this.panelType = panelType;
				}
				this.panelContext = panelContext;
			},
			async restorePanels() {
				// the object form of withDraft owns both restores in restoreOwnDraft()
				if (main_core.Type.isPlainObject(this.withDraft)) {
					return;
				}

				// draft panels have priority, market is restored only into a free panel slot
				if (this.text === '' && this.withDraft) {
					await this.restorePanel();
				}
				this.restoreMarketPanel();
			},
			onBeforeEscape() {
				if (this.hasActiveMessageAction()) {
					this.closePanel();
					return im_v2_lib_escManager.EscEventAction.handled;
				}
				if (this.isFocused && !this.isEmptyText) {
					return im_v2_lib_escManager.EscEventAction.handled;
				}
				return im_v2_lib_escManager.EscEventAction.ignored;
			},
			onMouseUp(event) {
				this.getToolbarManager().handleTextSelect(event, this.$refs.textarea);
			},
			async onKeyDown(event) {
				im_v2_lib_analytics.Analytics.getInstance().onTypeMessage(this.dialog);
				this.getToolbarManager().hide();
				if (this.showSlashCommand && this.slashCommandEnabled) {
					const handledBySlashCommand = this.slashCommandManager.onActiveSlashCommandKeyDown(event);
					if (handledBySlashCommand) {
						return;
					}
				}
				if (this.showMention && this.withMention) {
					this.mentionDetector.onActiveMentionKeyDown(event);
					return;
				}
				const sendMessageCombination = im_v2_lib_hotkey.isSendMessageCombination(event);
				const newLineCombination = im_v2_lib_hotkey.isNewLineCombination(event);
				if (sendMessageCombination && !newLineCombination) {
					event.preventDefault();
					void this.sendMessage();
					return;
				}
				if (newLineCombination) {
					this.handleNewLine();
					return;
				}
				const tabCombination = im_v2_lib_utils.Utils.key.isCombination(event, 'Tab');
				if (tabCombination) {
					this.handleTab(event);
					return;
				}
				if (im_v2_lib_hotkey.isTextDecorationCombination(event)) {
					event.preventDefault();
					this.text = im_v2_lib_textarea.Textarea.handleDecorationTag(this.$refs.textarea, event.code, this.isMarkdownInputAvailable);
					return;
				}
				if (this.text === '' && im_v2_lib_utils.Utils.key.isCombination(event, im_v2_const.HotkeyCombination.editMessage.lastOwn)) {
					this.handleLastOwnMessageEdit(event);
					return;
				}
				this.mentionDetector?.onKeyDown(event);
				this.slashCommandManager?.onKeyDown(event);
			},
			handleNewLine() {
				this.text = im_v2_lib_textarea.Textarea.addNewLine(this.$refs.textarea);
			},
			handleTab(event) {
				event.preventDefault();
				if (event.shiftKey) {
					this.text = im_v2_lib_textarea.Textarea.removeTab(this.$refs.textarea);
					return;
				}
				this.text = im_v2_lib_textarea.Textarea.addTab(this.$refs.textarea);
			},
			handleLastOwnMessageEdit(event) {
				event.preventDefault();
				const lastOwnMessageId = this.$store.getters['messages/getLastOwnMessageId'](this.dialog.chatId);
				const isEditable = im_v2_lib_message.MessageManager.isEditable(lastOwnMessageId);
				if (isEditable) {
					this.openEditPanel(lastOwnMessageId);
				}
			},
			async onSendMessage(event) {
				const {
					text,
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				await this.getDialogReadyPromise();
				this.getSendingService().sendMessage({
					text,
					dialogId: this.dialogId
				});
			},
			onResizeStart(event) {
				this.resizeManager.onResizeStart(event, this.textareaHeight);
			},
			async onFileSelect({
				event,
				sendAsFile
			}) {
				await this.addFilesToPreviewSession(Object.values(event.target.files), sendAsFile);
			},
			async onDiskFileSelect({
				files
			}) {
				// a batch never mixes sources: this textarea steps away from the local batch, which the
				// disk one replaces on the dialog inside the service
				this.discardPreviewSession();
				const multiUploadingResult = await this.getUploadManager().addDiskFiles({
					files,
					dialogId: this.dialogId
				});
				this.notifyValidationErrors(multiUploadingResult.errors);
				const [sessionId] = multiUploadingResult.uploaderIds;
				if (sessionId) {
					this.getUploadingService().leasePreviewSession(sessionId, this.previewSessionOwnerId);
					if (this.isUnmounted) {
						this.releasePreviewSession(sessionId);
						return;
					}
					this.openUploadPreview(sessionId);
				}
			},
			async addFilesToPreviewSession(files, sendAsFile = false) {
				try {
					const {
						sessionId,
						errors,
						overLimitCount
					} = await this.getUploadManager().addFilesToPreview({
						files,
						dialogId: this.dialogId,
						sendAsFile
					});
					const uploadingService = this.getUploadingService();
					uploadingService.leasePreviewSession(sessionId, this.previewSessionOwnerId);
					this.notifyValidationErrors(errors);
					this.notifyBatchLimitRefusal(overLimitCount);
					if (this.isUnmounted) {
						this.releasePreviewSession(sessionId);
						return;
					}
					if (uploadingService.getPreviewSessionFiles(sessionId).length === 0) {
						uploadingService.destroyPreviewSession(sessionId);
						return;
					}

					// an already opened popup keeps its session: the files just joined the batch
					this.openUploadPreview(sessionId);
				} catch (error) {
					// the add can fail before a single file joins the batch, and then the pick looks ignored
					im_v2_lib_logger.Logger.error('ChatTextarea: adding files to the batch failed', error);
					im_v2_lib_notifier.Notifier.onDefaultError();
				}
			},
			openUploadPreview(sessionId) {
				// the text moves into the caption, so a popup left here would keep a query of erased text
				if (this.showMention) {
					this.closeMentionPopup();
				}
				// the toolbar shares its popup id with the caption one, so it has to go the same way
				this.getToolbarManager().hide();
				this.previewSessionId = sessionId;
			},
			// closing the popup ends the composing for this textarea only, so the batch is released and
			// not destroyed: another textarea of the same dialog may still be composing into it
			discardPreviewSession() {
				this.releasePreviewSession(this.previewSessionId);
				this.previewSessionId = null;
			},
			// the batch can be shared with another textarea of the same dialog, so this gives up the lease
			// of this component only, and the holder dies with its last owner. The id comes in explicitly
			// because a session that arrives after beforeUnmount never reaches previewSessionId.
			releasePreviewSession(sessionId) {
				if (!sessionId) {
					return;
				}
				this.getUploadingService().releasePreviewSession(sessionId, this.previewSessionOwnerId);
			},
			notifyValidationErrors(errors) {
				errors.forEach(error => {
					im_v2_lib_notifier.Notifier.file.showValidationError(error.text);
				});
			},
			// the batch limit refuses files without a validation error behind it, and the popup message
			// about it needs a popup: the very first portion over the limit has none yet
			notifyBatchLimitRefusal(overLimitCount) {
				if (overLimitCount > 0) {
					im_v2_lib_notifier.Notifier.file.showValidationError(this.loc('IM_TEXTAREA_UPLOAD_PREVIEW_POPUP_FILES_LIMIT_MESSAGE_100'));
				}
			},
			isOwnInsertEvent(payload) {
				if (this.dialogId !== payload.dialogId) {
					return false;
				}
				return (payload.target ?? im_v2_const.TextareaTarget.main) === im_v2_const.TextareaTarget.main;
			},
			onInsertMention(event) {
				const {
					mentionText,
					mentionReplacement,
					mentionedUserId = null,
					isMentionSymbol = true,
					registerReplacement = true
				} = event.getData();
				let {
					textToReplace = ''
				} = event.getData();
				if (!this.isOwnInsertEvent(event.getData())) {
					return;
				}
				if (registerReplacement) {
					const mentions = this.mentionReplacementMap.add(mentionText, mentionReplacement, mentionedUserId);
					this.getDraftManager().setDraftMentions(this.draftKey, mentions);
				}
				const mentionSymbol = isMentionSymbol ? this.mentionDetector.getMentionSymbol() : '';
				textToReplace = `${mentionSymbol}${textToReplace}`;
				this.text = im_v2_lib_textarea.Textarea.insertMention(this.$refs.textarea, {
					textToInsert: mentionText,
					textToReplace
				});
				this.mentionDetector.clearMentionSymbol();
			},
			onInsertText(event) {
				if (!this.isOwnInsertEvent(event.getData())) {
					return;
				}
				this.text = im_v2_lib_textarea.Textarea.insertText(this.$refs.textarea, event.getData());
			},
			onEditMessage(event) {
				const {
					messageId,
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				this.openEditPanel(messageId);
			},
			onReplyMessage(event) {
				const {
					messageId,
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				this.openReplyPanel(messageId);
			},
			onClosePanelRequest(event) {
				const {
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				this.closePanel();
			},
			onInsertForward(event) {
				const {
					messagesIds,
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				this.openForwardPanel(messagesIds);
			},
			async onPaste(event) {
				this.text = im_v2_lib_textarea.Textarea.handlePasteUrl(this.$refs.textarea, event, this.isMarkdownInputAvailable);
				if (!this.withUploadMenu || !this.dialogReady) {
					return;
				}
				if (!event.clipboardData || !ui_uploader_core.isFilePasted(event.clipboardData)) {
					return;
				}
				event.preventDefault();
				await this.addFilesToPreviewSession(await ui_uploader_core.getFilesFromDataTransfer(event.clipboardData));
			},
			async onOpenUploadPreview(event) {
				const {
					dialogId,
					files
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				await this.addFilesToPreviewSession(files);
			},
			onMarketIconClick() {
				this.toggleMarketPanel();
			},
			onMessageDeleted(event) {
				const {
					messageId
				} = event.getData();
				if (this.panelContext.messageId === messageId) {
					this.closePanel();
				}
				if (this.panelContext.messagesIds && this.panelContext.messagesIds.includes(messageId)) {
					this.closePanel();
				}
			},
			onShowFormatToolbar(event) {
				const {
					bindPosition
				} = event.getData();
				this.formatToolbarPosition = bindPosition;
				this.showFormatToolbar = true;
			},
			onHideFormatToolbar() {
				this.showFormatToolbar = false;
			},
			onFormatToolbarUpdateText(newText) {
				this.text = newText;
			},
			initResizeManager() {
				this.resizeManager = new ResizeManager({
					direction: ResizeDirection.up,
					maxHeight: TextareaHeight.max,
					minHeight: this.minHeight
				});
				this.resizeManager.subscribe(ResizeManager.events.onHeightChange, ({
					data: {
						newHeight
					}
				}) => {
					im_v2_lib_logger.Logger.warn('Textarea: Resize height change', newHeight);
					this.textareaHeight = newHeight;
				});
				this.resizeManager.subscribe(ResizeManager.events.onResizeStop, () => {
					im_v2_lib_logger.Logger.warn('Textarea: Resize stop');
					this.resizedTextareaHeight = this.textareaHeight;
					this.saveTextareaHeight();
				});
			},
			initSendingService() {
				if (this.sendingService) {
					return;
				}
				this.sendingService = im_v2_provider_service_sending.SendingService.getInstance();
			},
			getDialogReadyPromise() {
				if (!this.dialogReadyPromise) {
					this.dialogReadyPromise = this.initDialogReadyPromise();
				}
				return this.dialogReadyPromise;
			},
			async initDialogReadyPromise() {
				if (this.deferredDialogPromise) {
					try {
						await this.deferredDialogPromise;
					} catch (error) {
						im_v2_lib_logger.Logger.error('ChatTextarea: deferredDialogPromise rejected', error);
					}
					// wait for parent to finish flushing prop updates (withMention/dialogId)
					await this.$nextTick();
				}
				void this.restorePanels();
				if (this.withMention || this.slashCommandEnabled) {
					await this.initMentionReplacementMap();
					this.initMentionDetector();
				}
				if (this.slashCommandEnabled) {
					this.initSlashCommandManager();
				}
				this.dialogReady = true;
			},
			async restoreOwnDraft() {
				// re-read storage first so a draft sent in another tab does not resurface
				await this.getDraftManager().reloadDraftFromStorage(this.draftKey);
				if (this.text === '') {
					await this.restorePanel();
				}
				this.restoreMarketPanel();
			},
			async initMentionReplacementMap() {
				const {
					mentions = {}
				} = await this.getDraftManager().getDraft(this.draftKey);

				// markRaw keeps the private fields of the map reachable: a reactive proxy would break them
				this.mentionReplacementMap = ui_vue3.markRaw(new MentionReplacementMap());
				this.mentionReplacementMap.set(mentions);
			},
			initMentionDetector() {
				this.mentionDetector = new MentionDetector({
					textareaElement: this.$refs.textarea,
					context: {
						emitter: this.getEmitter()
					}
				});
				this.mentionDetector.subscribe(MentionDetectorEvents.showMentionPopup, event => {
					const {
						mentionQuery
					} = event.getData();
					this.showMentionPopup(mentionQuery);
				});
				this.mentionDetector.subscribe(MentionDetectorEvents.hideMentionPopup, () => {
					this.closeMentionPopup();
				});
			},
			initSlashCommandManager() {
				this.slashCommandManager = new SlashCommandManager({
					textareaElement: this.$refs.textarea,
					context: {
						emitter: this.getEmitter()
					},
					getHasItems: () => this.slashCommandHasItems
				});
				this.slashCommandManager.subscribe(SlashCommandManagerEvents.showSlashCommandPopup, event => {
					const {
						query
					} = event.getData();
					this.showSlashCommandPopup(query);
				});
				this.slashCommandManager.subscribe(SlashCommandManagerEvents.hideSlashCommandPopup, () => {
					this.closeSlashCommandPopup();
				});
			},
			getSendingService() {
				return this.sendingService;
			},
			getInputActionService() {
				if (!this.inputSenderService) {
					this.inputSenderService = new InputSenderService(this.dialogId);
				}
				return this.inputSenderService;
			},
			getDraftManager() {
				if (!this.draftManager) {
					this.draftManager = im_v2_lib_draft.DraftManager.getInstance();
				}
				return this.draftManager;
			},
			getToolbarManager() {
				if (!this.toolbarManager) {
					this.toolbarManager = new FormatToolbarManager();
					this.toolbarManager.subscribe(FormatToolbarManager.events.show, this.onShowFormatToolbar);
					this.toolbarManager.subscribe(FormatToolbarManager.events.hide, this.onHideFormatToolbar);
				}
				return this.toolbarManager;
			},
			getMessageService() {
				if (!this.messageService) {
					this.messageService = new im_v2_provider_service_message.MessageService({
						chatId: this.dialog.chatId
					});
				}
				return this.messageService;
			},
			getUploadingService() {
				if (!this.uploadingService) {
					this.initUploadingService();
				}
				return this.uploadingService;
			},
			initUploadingService() {
				this.uploadingService = im_v2_provider_service_uploading.UploadingService.getInstance();

				// freeing an orphaned session reaches the service after beforeUnmount unsubscribed:
				// a textarea already gone must not subscribe again, nothing would unsubscribe it
				if (this.isUnmounted) {
					return;
				}
				this.startFileUploadAction = () => {
					this.getInputActionService().startAction(im_v2_lib_inputAction.InputAction.sendingFile);
				};
				this.stopFileUploadAction = () => {
					this.getInputActionService().stopAction(im_v2_lib_inputAction.InputAction.sendingFile);
				};
				this.uploadingService.subscribe(im_v2_provider_service_uploading.UploadingService.event.uploadStart, this.startFileUploadAction);
				this.uploadingService.subscribe(im_v2_provider_service_uploading.UploadingService.event.uploadComplete, this.stopFileUploadAction);
				this.uploadingService.subscribe(im_v2_provider_service_uploading.UploadingService.event.uploadCancel, this.stopFileUploadAction);
				this.uploadingService.subscribe(im_v2_provider_service_uploading.UploadingService.event.uploadError, this.stopFileUploadAction);
			},
			unbindUploadingService() {
				if (!this.uploadingService) {
					return;
				}
				this.uploadingService.unsubscribe(im_v2_provider_service_uploading.UploadingService.event.uploadStart, this.startFileUploadAction);
				this.uploadingService.unsubscribe(im_v2_provider_service_uploading.UploadingService.event.uploadComplete, this.stopFileUploadAction);
				this.uploadingService.unsubscribe(im_v2_provider_service_uploading.UploadingService.event.uploadCancel, this.stopFileUploadAction);
				this.uploadingService.unsubscribe(im_v2_provider_service_uploading.UploadingService.event.uploadError, this.stopFileUploadAction);
			},
			getUploadManager() {
				if (!this.uploadManager) {
					this.uploadManager = new im_v2_lib_uploading.UploadManager();
				}
				return this.uploadManager;
			},
			async onSendFilesFromPreviewPopup(event) {
				const {
					sessionId,
					text,
					files,
					sendAsFile
				} = event;
				// the send flow owns the session from now on: closing the popup must not destroy it, and
				// the service must stop handing it out, otherwise files picked while the batch is being
				// sent would join a holder about to die
				this.previewSessionId = null;
				this.getUploadingService().unregisterPreviewSession(sessionId);
				const replyId = this.replyIdForContent;
				const panel = {
					type: this.panelType,
					context: this.panelContext
				};
				let textWithMentions = text;
				let sentSomething = false;
				try {
					textWithMentions = this.mentionReplacementMap?.apply(text) ?? text;

					// the caption is handed over to the sending pipeline right away, so the whole state goes
					// down before the upload await: afterwards the field may hold the next typed message
					this.closePanel();
					this.resetTextarea();
					const diskFiles = files.filter(file => file.getOrigin() === ui_uploader_core.FileOrigin.SERVER);
					const localFiles = files.filter(file => file.getOrigin() !== ui_uploader_core.FileOrigin.SERVER);
					if (main_core.Type.isArrayFilled(diskFiles)) {
						this.getUploadingService().sendDiskFilesFromPreview({
							files: diskFiles,
							dialogId: this.dialogId,
							text: textWithMentions,
							replyId,
							sendAsFile
						});
						sentSomething = true;
					}
					if (main_core.Type.isArrayFilled(localFiles)) {
						const policy = this.getUploadManager().getPolicy(this.dialogId);
						const multiUploadingResult = await this.getUploadManager().upload({
							files: localFiles,
							dialogId: this.dialogId,
							autoUpload: false,
							sendAsFile,
							maxFilesCount: policy?.maxFilesPerMessage
						});
						await multiUploadingResult.loadAllComplete;
						multiUploadingResult.uploaderIds.forEach((uploaderId, index) => {
							this.getUploadingService().sendMessageWithFiles({
								uploaderId,
								text: index === 0 && diskFiles.length === 0 ? textWithMentions : '',
								replyId
							});
						});
						sentSomething = sentSomething || main_core.Type.isArrayFilled(multiUploadingResult.uploaderIds);
					}
				} catch (error) {
					// the batch itself cannot be handed back: part of it may already be on its way, so its
					// holder dies with the send. What comes back is the caption, to be sent again as is,
					// but only while nothing left with it, otherwise it would be sent twice
					im_v2_lib_logger.Logger.error('ChatTextarea: sending the batch from the preview popup failed', error);
					im_v2_lib_notifier.Notifier.onDefaultError();
					if (!sentSomething) {
						this.restoreUnsentCaption({
							text,
							textWithMentions,
							panel
						});
					}
					return;
				} finally {
					// the holder outlives the send: its files are read while the batch is being re-added
					this.getUploadingService().destroyPreviewSession(sessionId);
				}

				// the control is already closed and the files went with it, so a silent return would
				// read as "nothing happened" - a mix of disk and local files may lose only one half
				if (!sentSomething) {
					im_v2_lib_notifier.Notifier.onDefaultError();
					this.restoreUnsentCaption({
						text,
						textWithMentions,
						panel
					});
					return;
				}
				this.focus();
			},
			restoreUnsentCaption({
				text,
				textWithMentions,
				panel
			}) {
				// the user may have started the next message while the files were uploading: their input wins
				if (this.text !== '' || this.panelType !== im_v2_const.TextareaPanelType.none) {
					return;
				}
				if (this.mentionReplacementMap) {
					const mentions = this.mentionReplacementMap.extract(textWithMentions);
					this.mentionReplacementMap.set(mentions);
					this.getDraftManager().setDraftMentions(this.draftKey, mentions);
				}

				// the text goes back through the field, so its own watcher restores the draft text
				this.text = text;
				if (this.canRestorePanel(panel)) {
					this.panelType = panel.type;
					this.panelContext = panel.context;
					this.getDraftManager().setDraftPanel(this.draftKey, panel.type, panel.context);
				}
				if (this.canRestoreFocus()) {
					this.focus();
				}
			},
			canRestorePanel(panel) {
				if (panel.type === im_v2_const.TextareaPanelType.none) {
					return false;
				}

				// only a message-bound panel can go stale: its message may be deleted during the upload
				if (!MESSAGE_ACTION_PANELS.has(panel.type)) {
					return true;
				}
				return this.verifyPanelContext(panel.context);
			},
			canRestoreFocus() {
				// the closed control leaves the focus on the body, but an element the user moved to keeps it
				const {
					activeElement
				} = document;
				return !activeElement || activeElement === document.body || activeElement === this.$refs.textarea;
			},
			closeMentionPopup() {
				this.showMention = false;
				this.mentionQuery = '';
				this.mentionDetector.onMentionPopupClose();
			},
			getInputElement() {
				return this.$refs.textarea;
			},
			getText() {
				return this.text;
			},
			hasMentionOfUser(userId) {
				return this.mentionReplacementMap?.hasMentionOfUser(this.text, userId) ?? false;
			},
			showMentionPopup(mentionQuery) {
				this.mentionQuery = mentionQuery;
				this.showMention = true;
			},
			closeSlashCommandPopup() {
				this.showSlashCommand = false;
				this.slashCommandQuery = '';
				this.slashCommandHasItems = false;
				this.slashCommandManager?.onSlashCommandPopupClose();
			},
			onSlashCommandItemsChanged(event) {
				const {
					dialogId,
					hasItems
				} = event.getData();
				if (this.dialogId !== dialogId) {
					return;
				}
				this.slashCommandHasItems = hasItems;
			},
			showSlashCommandPopup(query) {
				this.slashCommandQuery = query;
				this.showSlashCommand = true;
			},
			onCloseSlashCommandPopupRequest(event) {
				const {
					dialogId
				} = event.getData();
				if (this.dialogId !== dialogId || !this.showSlashCommand) {
					return;
				}
				this.closeSlashCommandPopup();
			},
			onSlashCommandButtonClick() {
				if (!this.slashCommandManager) {
					return;
				}
				const textarea = this.$refs.textarea;
				textarea.focus({
					preventScroll: true
				});
				const textareaLike = {
					value: textarea.value,
					selectionEnd: textarea.selectionEnd
				};
				if (this.showSlashCommand || isSlashLineStillOpen(textareaLike)) {
					const line = getCurrentLineText(textareaLike);
					const slashIndex = line.indexOf('/');
					if (slashIndex >= 0) {
						// place the caret at the end of the slash fragment so the whole command (e.g. "/help")
						// becomes the query and is replaced on select - otherwise only the "/" would be replaced
						const lineStart = textarea.value.lastIndexOf('\n', textarea.selectionEnd - 1) + 1;
						const nextLineBreak = textarea.value.indexOf('\n', lineStart);
						const caretPosition = nextLineBreak === -1 ? textarea.value.length : nextLineBreak;
						textarea.selectionStart = caretPosition;
						textarea.selectionEnd = caretPosition;
					}
					this.slashCommandManager.openSlashCommandPopup();
					return;
				}

				// "/" is inserted only into a completely empty line: a command must reach the server at the
				// line start (^\/), so we never place it after a mention, existing text or whitespace.
				const lineStart = textarea.value.lastIndexOf('\n', textarea.selectionEnd - 1) + 1;
				const nextLineBreak = textarea.value.indexOf('\n', lineStart);
				const lineEnd = nextLineBreak === -1 ? textarea.value.length : nextLineBreak;
				if (textarea.value.slice(lineStart, lineEnd) !== '') {
					return;
				}
				const caretPosition = lineStart + 1;
				const newValue = `${textarea.value.slice(0, lineStart)}/${textarea.value.slice(lineStart)}`;
				textarea.value = newValue;
				textarea.selectionStart = caretPosition;
				textarea.selectionEnd = caretPosition;
				this.text = newValue;
				this.slashCommandManager.openSlashCommandPopup();
			},
			focus() {
				this.$refs.textarea?.focus({
					preventScroll: true
				});
			},
			loc(phraseCode) {
				return this.$Bitrix.Loc.getMessage(phraseCode);
			},
			onAudioInputStart() {
				if (this.isEmptyText) {
					return;
				}
				this.text += ' ';
			},
			onAudioInputResult(inputText) {
				this.text += inputText;
			},
			onCloseComments() {
				this.restoreTextareaHeight();
			},
			getEmitter() {
				return this.$Bitrix.eventEmitter;
			}
		},
		template: `
		<div class="bx-im-send-panel__scope bx-im-send-panel__container --ui-context-content-light">
			<div class="bx-im-textarea__container">
				<div
					@mousedown="onResizeStart"
					class="bx-im-textarea__drag-handle"
					data-testid="im-textarea-drag-handle"
				></div>
				<TextareaPanel
					:type="panelType"
					:context="panelContext"
					:dialogId="dialogId"
					@close="closePanel"
				/>
				<div class="bx-im-textarea__content" ref="textarea-content" @click="focus">
					<div class="bx-im-textarea__top">
						<div
							:class="{'bx-im-textarea__upload-menu-wrapper': true, 'bx-im-textarea__upload-menu-wrapper--muted': !dialogReady }"
							v-if="withUploadMenu"
							:aria-disabled="!dialogReady ? 'true' : undefined"
							data-testid="im-textarea-upload-menu-wrapper"
						>
							<UploadMenu
								:dialogId="dialogId"
								@fileSelect="onFileSelect"
								@diskFileSelect="onDiskFileSelect"
							/>
						</div>
						<BIcon
							v-if="showSlashCommandButton"
							:name="OutlineIcons.COMMANDS"
							:title="loc('IM_TEXTAREA_ICON_SLASH_COMMAND')"
							:size="ICON_SIZE"
							:color="slashCommandIconColor"
							class="bx-im-textarea__icon bx-im-textarea__slash-command-icon"
							data-testid="im-textarea-slash-command-btn"
							@click="onSlashCommandButtonClick"
						/>
						<textarea
							v-model="text"
							:style="textareaStyle"
							:placeholder="textareaPlaceholder"
							:maxlength="textareaMaxLength"
							@keydown="onKeyDown"
							@mouseup="onMouseUp"
							@paste="onPaste"
							class="bx-im-textarea__element"
							ref="textarea"
							rows="1"
							data-testid="im-textarea-input"
						></textarea>
					</div>
					<div class="bx-im-textarea__bottom">
						<slot name="bottom-panel-buttons"></slot>
						<AutoDeleteSelector
							v-if="isAutoDeleteEnabled"
							:dialogId="dialogId"
						/>
						<BIcon
							v-if="showMarketIcon"
							:name="OutlineIcons.APPS"
							:title="loc('IM_TEXTAREA_ICON_APPLICATION')"
							:size="ICON_SIZE"
							:color="marketIconColor"
							class="bx-im-textarea__icon"
							@click="onMarketIconClick"
						/>
						<EmoteSelector
							v-if="withSmileSelector"
							:dialogId="dialogId"
						/>
						<AudioInput
							:dialogId="dialogId"
							:isDisabled="isAudioInputDisabled"
							@inputStart="onAudioInputStart"
							@inputResult="onAudioInputResult"
						/>
						<SendButton
							:dialogId="dialogId"
							:editMode="editMode"
							:isDisabled="isDisabled"
							:isStopGenerationState="isStopGenerationState"
							:data-testid="isStopGenerationState ? 'copilot-generation-stop-btn' : 'im-textarea-send-btn'"
							@click="sendMessage"
							@stop="stopGeneration"
						/>
					</div>
				</div>
			</div>
			<UploadPreviewPopup
				v-if="previewSessionId"
				:dialogId="dialogId"
				:sessionId="previewSessionId"
				:textareaValue="text"
				:draftKey="draftKey"
				:mentionReplacementMap="mentionReplacementMap"
				:withCopilot="withCopilot"
				@close="discardPreviewSession"
				@sendFiles="onSendFilesFromPreviewPopup"
			/>
			<MentionPopup
				v-if="withMention && showMention"
				:bindElement="$refs['textarea-content']"
				:dialogId="dialogId"
				:query="mentionQuery"
				:withCopilot="withCopilot"
				@close="closeMentionPopup"
				@onFocusTextarea="focus"
			/>
			<SlashCommandPopup
				v-if="slashCommandEnabled && showSlashCommand"
				:bindElement="$refs['textarea-content']"
				:dialogId="dialogId"
				:query="slashCommandQuery"
				@close="closeSlashCommandPopup"
			/>
			<FormatToolbar
				v-if="showFormatToolbar"
				:dialogId="dialogId"
				:textarea="$refs.textarea"
				:targetPosition="formatToolbarPosition"
				:useMarkdown="isMarkdownInputAvailable"
				@updateText="onFormatToolbarUpdateText"
				@close="showFormatToolbar = false"
			/>
		</div>
	`
	};

	exports.BeforeSendMessageAction = BeforeSendMessageAction;
	exports.ChatTextarea = ChatTextarea;
	exports.MentionAddUserService = MentionAddUserService;
	exports.canAddToChat = canAddToChat;
})(this.BX.Messenger.v2.Component = this.BX.Messenger.v2.Component || {}, BX??{}, BX?.Event??{}, BX?.UI?.IconSet??{}, window??{}, BX?.UI?.Uploader??{}, BX?.Vue3??{}, BX?.Messenger?.v2?.Application??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Const??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Service??{}, BX?.Messenger?.v2?.Service??{}, BX?.Messenger?.v2?.Service??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Service??{}, BX?.Messenger?.v2?.Lib??{}, BX?.UI?.System?.Chip?.Vue??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Main??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Component??{}, BX?.Messenger?.v2?.Provider?.Service??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.UI?.System?.Input?.Vue??{}, BX?.UI?.Accessibility??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Lib??{}, BX?.UI?.IconSet??{}, BX?.Messenger?.v2?.Lib??{}, BX?.Messenger?.v2?.Service??{}, BX?.Messenger?.v2?.Lib??{}, BX?.UI?.Vue3?.Components??{}, BX?.Messenger?.v2?.Service??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.UI?.System?.Typography?.Vue??{}, BX?.Calendar?.Sharing??{}, BX?.Vote??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Messenger?.v2?.Lib??{}, BX??{}, BX?.Disk??{}, BX?.Vue3?.Vuex??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.UI?.System?.Checkbox??{}, BX?.Messenger?.v2?.Component?.Elements??{}, BX?.Vue3?.Components??{});;
//# sourceMappingURL=textarea.bundle.js.map
