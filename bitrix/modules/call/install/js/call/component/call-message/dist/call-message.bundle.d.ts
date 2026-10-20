/* eslint-disable */
type ComponentParams = {
	messageType: MessageType;
	messageText: string;
	callId: number;
	initiatorId: number;
};

type MessageType = typeof BX.Call.Component.MESSAGE_TYPE[keyof typeof BX.Call.Component.MESSAGE_TYPE];

type HintContent = {
	text: string;
	popupOptions: {
		bindOptions: {
			position: string;
		};
		angle: {
			position: string;
		};
		targetContainer: HTMLElement;
		offsetLeft: number;
		offsetTop: number;
	};
};

type ActionEvent = unknown;

type CustomCommandEvent = unknown;

type ReactionPickerOptions = {
	target: ReactionPickerTarget;
	reactions?: string[] | undefined;
};

type ReactionPickerTarget = HTMLElement | {
	top: number;
	left: number;
};

declare namespace BX.Call.Component {
	const CallMessage: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
		withTitle: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>, {}, {
		showHint: boolean;
		hintTimeout: ReturnType<typeof setTimeout> | null;
	}, {
		message(): BX.Messenger.v2.Model.ImModelMessage;
		componentParams(): ComponentParams;
		messageIconClasses(): string[];
		messageText(): string;
		formattedDate(): string;
		hasActiveCurrentCall(): boolean;
		hasActiveAnotherCall(): boolean;
		hasActiveCallInDialog(): boolean;
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		isConference(): boolean;
		isInteractive(): boolean;
		isBusy(): boolean;
		isActionable(): boolean;
		accessibleName(): string;
		hintTargetId(): string;
		hintContent(): HintContent | null;
	}, {
		loc(phraseCode: string, replacements?: {
			[p: string]: string;
		}): string;
		onMessageClick(): void;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
		withTitle: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>> & Readonly<{}>, {
		withTitle: boolean;
	}, {}, {
		BaseMessage: {
			name: string;
			components: {
				ContextMenu: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
					dialogId: {
						type: StringConstructor;
						required: true;
					};
					message: {
						type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
						required: true;
					};
					showContextMenu: {
						type: BooleanConstructor;
						default: boolean;
					};
				}>, {}, {}, {
					menuTitle(): string;
					messageItem(): BX.Messenger.v2.Model.ImModelMessage;
					messageHasError(): boolean;
					canShowContextMenu(): boolean;
					isBulkActionsMode(): boolean;
				}, {
					onMenuClick(event: PointerEvent): void;
					getEmitter(): import("../../../../../../../main/install/js/main/core/events/src/events").EventEmitter;
				}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
					dialogId: {
						type: StringConstructor;
						required: true;
					};
					message: {
						type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
						required: true;
					};
					showContextMenu: {
						type: BooleanConstructor;
						default: boolean;
					};
				}>> & Readonly<{}>, {
					showContextMenu: boolean;
				}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
				RetryButton: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
					message: {
						type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
						required: true;
					};
					dialogId: {
						type: StringConstructor;
						required: true;
					};
				}>, {
					contextMenu: BX.Call.Component.RetryContextMenu | null;
				}, {}, {
					messageItem(): BX.Messenger.v2.Model.ImModelMessage;
					menuTitle(): string;
				}, {
					onClick(event: MouseEvent): void;
				}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
					message: {
						type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
						required: true;
					};
					dialogId: {
						type: StringConstructor;
						required: true;
					};
				}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
				MessageKeyboard: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
					item: {
						type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
						required: true;
					};
					dialogId: {
						type: StringConstructor;
						required: true;
					};
				}>, {}, {}, {
					message(): BX.Messenger.v2.Model.ImModelMessage;
					dialog(): BX.Messenger.v2.Model.ImModelChat;
					user(): import("im.v2.model").ImModelUser;
				}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, "click"[], "click", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
					item: {
						type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
						required: true;
					};
					dialogId: {
						type: StringConstructor;
						required: true;
					};
				}>> & Readonly<{
					onClick?: ((...args: any[]) => any) | undefined;
				}>, {}, {}, {
					Keyboard: {
						props: {
							buttons: {
								type: ArrayConstructor;
								required: boolean;
							};
							dialogId: {
								type: StringConstructor;
								required: boolean;
							};
							messageId: {
								type: (NumberConstructor | StringConstructor)[];
								required: boolean;
							};
						};
						components: {
							KeyboardButton: {
								name: string;
								props: {
									config: {
										type: ObjectConstructor;
										required: boolean;
									};
									keyboardBlocked: {
										type: BooleanConstructor;
										required: boolean;
									};
								};
								emits: string[];
								data(): import("main.core").JsonObject;
								computed: {
									button(): import("im.v2.const").KeyboardButtonConfig;
									commonAttributes(): {
										class: string[];
										style: {
											width?: string;
											backgroundColor?: string;
										};
									};
									buttonClasses(): string[];
									buttonStyles(): {
										width?: string;
										backgroundColor?: string;
									};
									preparedLink(): string;
								};
								methods: {
									onClick(event: PointerEvent): void;
									handleAction(): void;
									handleCustomCommand(): void;
								};
								template: string;
							};
							KeyboardSeparator: {
								name: string;
								data(): import("main.core").JsonObject;
								template: string;
							};
						};
						data(): import("main.core").JsonObject;
						emits: string[];
						watch: {
							buttons(): void;
						};
						computed: {
							ButtonType: () => {
								button: string;
								newLine: string;
							};
							preparedButtons(): import("im.v2.const").KeyboardButtonConfig[];
						};
						methods: {
							onButtonActionClick(event: import("../../../../../../../im/install/js/im/v2/component/elements/keyboard/src/types/events").ActionEvent): void;
							onButtonCustomCommandClick(event: import("../../../../../../../im/install/js/im/v2/component/elements/keyboard/src/types/events").CustomCommandEvent): void;
							getActionManager(): BX.Call.Component.ActionManager;
							getBotService(): BX.Call.Component.BotService;
							getEmitter(): import("../../../../../../../main/install/js/main/core/events/src/events").EventEmitter;
						};
						template: string;
					};
				}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
				ReactionSelector: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
					messageId: {
						type: (NumberConstructor | StringConstructor)[];
						required: true;
					};
				}>, {
					picker: BX.Call.Component.ReactionPicker | null;
					showTimeout: number;
					hideTimeout: number;
				}, {}, {
					message(): BX.Messenger.v2.Model.ImModelMessage;
					dialog(): BX.Messenger.v2.Model.ImModelChat;
					reactionsData(): import("im.v2.model").ImModelReactions | null | undefined;
					ownReactions(): Set<string>;
					ownPlainLikeSet(): boolean;
					isChatWithBot(): boolean;
					areBotReactionsEnabled(): boolean;
					hasError(): boolean;
					isRealMessage(): boolean;
					canSetReactions(): boolean;
					canSetReactionsByRole(): boolean;
				}, {
					startShowTimer(): void;
					clearShowTimer(): void;
					showSelector(): void;
					subscribeToSelectorEvents(): void;
					startHideTimer(): void;
					clearHideTimer(): void;
					onIconClick(): void;
					getEmitter(): import("../../../../../../../main/install/js/main/core/events/src/events").EventEmitter;
				}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
					messageId: {
						type: (NumberConstructor | StringConstructor)[];
						required: true;
					};
				}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
			};
			props: {
				item: {
					type: ObjectConstructor;
					required: boolean;
				};
				dialogId: {
					type: StringConstructor;
					required: boolean;
				};
				withBackground: {
					type: BooleanConstructor;
					default: boolean;
				};
				withContextMenu: {
					type: BooleanConstructor;
					default: boolean;
				};
				withReactions: {
					type: BooleanConstructor;
					default: boolean;
				};
				withRetryButton: {
					type: BooleanConstructor;
					default: boolean;
				};
				afterMessageWidthLimit: {
					type: BooleanConstructor;
					default: boolean;
				};
				withError: {
					type: BooleanConstructor;
					default: boolean;
				};
			};
			computed: {
				dialog(): BX.Messenger.v2.Model.ImModelChat;
				message(): BX.Messenger.v2.Model.ImModelMessage;
				isSystemMessage(): boolean;
				isSelfMessage(): boolean;
				isOpponentMessage(): boolean;
				isChannelPost(): boolean;
				isBulkActionsMode(): boolean;
				isMessageSelected(): boolean;
				showMessageAngle(): boolean;
				containerClasses(): {
					[className: string]: boolean;
				};
				shouldForceBackground(): boolean;
				bodyClasses(): {
					[className: string]: boolean;
				};
				isTransparentBackground(): boolean;
				showRetryButton(): boolean;
				showContextMenu(): boolean;
				canOpenContextMenu(): boolean;
				hasError(): boolean;
			};
			methods: {
				onContainerClick(event: PointerEvent): void;
				openContextMenu(event: PointerEvent & {
					target: HTMLElement;
				}): void;
				onMessageMouseUp(message: BX.Messenger.v2.Model.ImModelMessage, event: MouseEvent): Promise<void>;
				hasSelectedText(): boolean;
				getEmitter(): import("../../../../../../../main/install/js/main/core/events/src/events").EventEmitter;
			};
			template: string;
		};
		MessageHeader: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			withTitle: {
				type: BooleanConstructor;
				default: boolean;
			};
			isOverlay: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>, {}, {}, {
			OutlineIcons(): BX.Call.Component.Outline;
			Color: () => Readonly<{
				base: "#17a3ea";
				transparent: "transparent";
				white: "#fff";
				gray40: "#bdc1c6";
				gray90: "#525c69";
				collab70: "#00a94e";
				collab60: "#19cc45";
				collab50: "#6be860";
				collab10: "#f2fee2";
				orange50: "#ffa900";
				orangeExtra: "#e88c02";
				accentBlue: "#00ace3";
				accentExtraAqua: "#37C5D8";
				accentMainPrimaryAlt: "#1f86ff";
				accentSoftBorderBlue: "#88c8f8";
				accentMainSuccess: "#1bce7b";
				accentMainSuccessAlt: "#00a659";
				base4: "#a8adb4";
				blue60: "#11a9d9";
			}>;
			FORWARD_ICON_SIZE: () => 20;
			message(): BX.Messenger.v2.Model.ImModelMessage;
			forwardAuthorId(): number;
			forwardContextId(): string;
			isForwarded(): boolean;
			isChannelForward(): boolean;
			forwardAuthorName(): string;
			forwardChatName(): string;
			isSystemMessage(): boolean;
			isSystemAuthor(): boolean;
			shouldShowAuthorTitle(): boolean;
			forwardAuthorTitle(): string;
			forwardChannelTitle(): string;
			iconColor(): string;
		}, {
			onForwardClick(): void;
			getEmitter(): import("../../../../../../../main/install/js/main/core/events/src/events").EventEmitter;
			loc(phraseCode: string): string;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			withTitle: {
				type: BooleanConstructor;
				default: boolean;
			};
			isOverlay: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>> & Readonly<{}>, {
			isOverlay: boolean;
			withTitle: boolean;
		}, {}, {
			AuthorTitle: typeof import("im.v2.component.message.elements").AuthorTitle;
			BIcon: {
				props: {
					name: {
						type: StringConstructor;
						required: boolean;
						validator(value: string): boolean;
					};
					color: {
						type: StringConstructor;
						required: boolean;
						default: null;
					};
					size: {
						type: NumberConstructor;
						required: boolean;
						default: null;
					};
					hoverable: {
						type: BooleanConstructor;
						default: boolean;
					};
					hoverableAlt: {
						type: BooleanConstructor;
						default: boolean;
					};
					responsive: {
						type: BooleanConstructor;
						default: boolean;
					};
				};
				computed: {
					className(): string[];
					hoverableClassnameModifier(): string;
					responsiveClassnameModifier(): string;
					inlineSize(): string;
					inlineColor(): string;
					inlineStyle(): string;
				};
				template: string;
			};
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {
		hint: {
			mounted(element: HTMLElement, { value }: {
				value: import("ui.vue3.directives.hint").HintParams | Function;
			}): void;
			updated(element: HTMLElement, { value }: {
				value: import("ui.vue3.directives.hint").HintParams | Function;
			}): void;
			beforeUnmount(element: HTMLElement): void;
		};
	}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const MESSAGE_TYPE: {
		readonly start: "START";
		readonly finish: "FINISH";
		readonly declined: "DECLINED";
		readonly busy: "BUSY";
		readonly missed: "MISSED";
		readonly cancelled: "CANCELLED";
	};

	class EventEmitter {
		[key: symbol]: any;
		static GLOBAL_TARGET: {
			GLOBAL_TARGET: string;
		};
		static DEFAULT_MAX_LISTENERS: number;
		/** @private */
		static sequenceValue: number;
		constructor(...args: any[]);
		/**
		 * Makes a target observable
		 * @param {object} target
		 * @param {string} namespace
		 */
		static makeObservable(target: any, namespace: string): void;
		setEventNamespace(namespace: any): void;
		getEventNamespace(): string | null;
		/**
		 * Subscribes listener on specified global event
		 * @param {object} target
		 * @param {string} eventName
		 * @param {Function<BaseEvent>} listener
		 * @param {object} options
		 */
		static subscribe(target: any, eventName: any, listener?: any, options?: any): void;
		/**
		 * Subscribes a listener on a specified event
		 * @param {string} eventName
		 * @param {Function<BaseEvent>} listener
		 * @return {this}
		 */
		subscribe(eventName: string, listener: (event: BaseEvent) => void): this;
		/**
		 *
		 * @param {object} options
		 * @param {object} [aliases]
		 * @param {boolean} [compatMode=false]
		 */
		subscribeFromOptions(options: {
			[eventName: string]: Function;
		} | Array<{
			[eventName: string]: Function;
		}>, aliases?: {
			[alias: string]: {
				eventName: string;
				namespace: string;
			};
		}, compatMode?: boolean): void;
		/**
		 * Subscribes a listener that is called at
		 * most once for a specified event.
		 * @param {object} target
		 * @param {string} eventName
		 * @param {Function<BaseEvent>} listener
		 */
		static subscribeOnce(target: any, eventName: any, listener?: any): void;
		/**
		 * Subscribes a listener that is called at most once for a specified event.
		 * @param {string} eventName
		 * @param {Function<BaseEvent>} listener
		 * @return {this}
		 */
		subscribeOnce(eventName: string, listener: (event: BaseEvent) => void): this;
		/**
		 * Unsubscribes an event listener
		 * @param {object} target
		 * @param {string} eventName
		 * @param {Function<BaseEvent>} listener
		 * @param options
		 */
		static unsubscribe(target: any, eventName: any, listener?: any, options?: any): void;
		/**
		 * Unsubscribes an event listener
		 * @param {string} eventName
		 * @param {Function<BaseEvent>} listener
		 * @return {this}
		 */
		unsubscribe(eventName: string, listener: (event: BaseEvent) => void): this;
		/**
		 * Unsubscribes all event listeners
		 * @param {object} target
		 * @param {string} eventName
		 * @param options
		 */
		static unsubscribeAll(target: any, eventName?: any, options?: any): void;
		/**
		 * Unsubscribes all event listeners
		 * @param {string} [eventName]
		 */
		unsubscribeAll(eventName?: string): void;
		/**
		 *
		 * @param {object} target
		 * @param {string} eventName
		 * @param {BaseEvent | any} event
		 * @param {object} options
		 * @returns {Array}
		 */
		static emit(target: any, eventName?: any, event?: any, options?: any): Array<any>;
		/**
		 * Emits specified event with specified event object
		 * @param {string} eventName
		 * @param {BaseEvent | any} event
		 * @return {this}
		 */
		emit(eventName: string, event?: BaseEvent | {
			[key: string]: any;
		}): this;
		/**
		 * Emits global event and returns a promise that is resolved when
		 * all promise returned from event handlers are resolved,
		 * or rejected when at least one of the returned promise is rejected.
		 * Importantly. You can return any value from synchronous handlers, not just promise
		 * @param {object} target
		 * @param {string} eventName
		 * @param {BaseEvent | any} event
		 * @return {Promise<Array>}
		 */
		static emitAsync(target: any, eventName?: any, event?: any): Promise<Array<any>>;
		/**
		 * Emits event and returns a promise that is resolved when
		 * all promise returned from event handlers are resolved,
		 * or rejected when at least one of the returned promise is rejected.
		 * Importantly. You can return any value from synchronous handlers, not just promise
		 * @param {string} eventName
		 * @param {BaseEvent|any} event
		 * @return {Promise<Array>}
		 */
		emitAsync(eventName: string, event?: BaseEvent | {
			[key: string]: any;
		}): Promise<Array<any>>;
		/**
		 * @private
		 * @param {object} target
		 * @param {string} eventName
		 * @param {BaseEvent|any} event
		 * @returns {BaseEvent}
		 */
		static prepareEvent(target: any, eventName: string, event?: BaseEvent | {
			[key: string]: any;
		}): BaseEvent;
		/**
		 * @private
		 * @returns {number}
		 */
		static getNextSequenceValue(): number;
		/**
		 * Sets max global events listeners count
		 * Event.EventEmitter.setMaxListeners(10) - sets the default value for all events (global target)
		 * Event.EventEmitter.setMaxListeners("onClose", 10) - sets the value for onClose event (global target)
		 * Event.EventEmitter.setMaxListeners(obj, 10) - sets the default value for all events (obj target)
		 * Event.EventEmitter.setMaxListeners(obj, "onClose", 10); - sets the value for onClose event (obj target)
		 * @return {void}
		 * @param args
		 */
		static setMaxListeners(...args: any[]): void;
		/**
		 * Sets max events listeners count
		 * this.setMaxListeners(10) - sets the default value for all events
		 * this.setMaxListeners("onClose", 10) sets the value for onClose event
		 * @return {this}
		 * @param args
		 */
		setMaxListeners(...args: any[]): this;
		/**
		 * Returns max event listeners count
		 * @param {object} target
		 * @param {string} [eventName]
		 * @returns {number}
		 */
		static getMaxListeners(target: any, eventName?: string): number;
		/**
		 * Returns max event listeners count
		 * @param {string} [eventName]
		 * @returns {number}
		 */
		getMaxListeners(eventName?: string): number;
		/**
		 * Adds or subtracts max listeners count
		 * Event.EventEmitter.addMaxListeners() - adds one max listener for all events of global target
		 * Event.EventEmitter.addMaxListeners(3) - adds three max listeners for all events of global target
		 * Event.EventEmitter.addMaxListeners(-1) - subtracts one max listener for all events of global target
		 * Event.EventEmitter.addMaxListeners('onClose') - adds one max listener for onClose event of global target
		 * Event.EventEmitter.addMaxListeners('onClose', 2) - adds two max listeners for onClose event of global target
		 * Event.EventEmitter.addMaxListeners('onClose', -1) - subtracts one max listener for onClose event of global target
		 *
		 * Event.EventEmitter.addMaxListeners(obj) - adds one max listener for all events of 'obj' target
		 * Event.EventEmitter.addMaxListeners(obj, 3) - adds three max listeners for all events of 'obj' target
		 * Event.EventEmitter.addMaxListeners(obj, -1) - subtracts one max listener for all events of 'obj' target
		 * Event.EventEmitter.addMaxListeners(obj, 'onClose') - adds one max listener for onClose event of 'obj' target
		 * Event.EventEmitter.addMaxListeners(obj, 'onClose', 2) - adds two max listeners for onClose event of 'obj' target
		 * Event.EventEmitter.addMaxListeners(obj, 'onClose', -1) - subtracts one max listener
		 *   for onClose event of 'obj' target
		 * @param args
		 * @returns {number}
		 */
		static addMaxListeners(...args: any[]): number;
		/**
		 * Increases max listeners count
		 *
		 * Event.EventEmitter.incrementMaxListeners() - adds one max listener for all events of global target
		 * Event.EventEmitter.incrementMaxListeners(3) - adds three max listeners for all events of global target
		 * Event.EventEmitter.incrementMaxListeners('onClose') - adds one max listener for onClose event of global target
		 * Event.EventEmitter.incrementMaxListeners('onClose', 2) - adds two max listeners for onClose event of global target
		 *
		 * Event.EventEmitter.incrementMaxListeners(obj) - adds one max listener for all events of 'obj' target
		 * Event.EventEmitter.incrementMaxListeners(obj, 3) - adds three max listeners for all events of 'obj' target
		 * Event.EventEmitter.incrementMaxListeners(obj, 'onClose') - adds one max listener for onClose event of 'obj' target
		 * Event.EventEmitter.incrementMaxListeners(obj, 'onClose', 2) - adds two max listeners
		 *   for onClose event of 'obj' target
		 */
		static incrementMaxListeners(...args: any[]): number;
		/**
		 * Increases max listeners count
		 * this.incrementMaxListeners() - adds one max listener for all events
		 * this.incrementMaxListeners(3) - adds three max listeners for all events
		 * this.incrementMaxListeners('onClose') - adds one max listener for onClose event
		 * this.incrementMaxListeners('onClose', 2) - adds two max listeners for onClose event
		 */
		incrementMaxListeners(...args: any[]): number;
		/**
		 * Decreases max listeners count
		 *
		 * Event.EventEmitter.decrementMaxListeners() - subtracts one max listener for all events of global target
		 * Event.EventEmitter.decrementMaxListeners(3) - subtracts three max listeners for all events of global target
		 * Event.EventEmitter.decrementMaxListeners('onClose') - subtracts one max listener for onClose event of global target
		 * Event.EventEmitter.decrementMaxListeners('onClose', 2) - subtracts two max listeners
		 *   for onClose event of global target
		 *
		 * Event.EventEmitter.decrementMaxListeners(obj) - subtracts one max listener
		 *   for all events of 'obj' target
		 * Event.EventEmitter.decrementMaxListeners(obj, 3) - subtracts three max listeners
		 *   for all events of 'obj' target
		 * Event.EventEmitter.decrementMaxListeners(obj, 'onClose') - subtracts one max listener
		 *   for onClose event of 'obj' target
		 * Event.EventEmitter.decrementMaxListeners(obj, 'onClose', 2) - subtracts two max listeners
		 *   for onClose event of 'obj' target
		 */
		static decrementMaxListeners(...args: any[]): number;
		/**
		 * Increases max listeners count
		 * this.decrementMaxListeners() - subtracts one max listener for all events
		 * this.decrementMaxListeners(3) - subtracts three max listeners for all events
		 * this.decrementMaxListeners('onClose') - subtracts one max listener for onClose event
		 * this.decrementMaxListeners('onClose', 2) - subtracts two max listeners for onClose event
		 */
		decrementMaxListeners(...args: any[]): number;
		/**
		 * @private
		 * @param {Array} args
		 * @returns Array
		 */
		static destructMaxListenersArgs(...args: any[]): any[];
		/**
		 * Gets listeners list for a specified event
		 * @param {object} target
		 * @param {string} eventName
		 */
		static getListeners(target: any, eventName?: any): Map<any, any>;
		/**
		 * Gets listeners list for specified event
		 * @param {string} eventName
		 */
		getListeners(eventName: string): Map<any, any>;
		/**
		 * Returns a full event name with namespace
		 * @param {string} eventName
		 * @returns {string}
		 */
		getFullEventName(eventName: string): string;
		/**
		 * Registers aliases (old event names for BX.onCustomEvent)
		 * @param aliases
		 */
		static registerAliases(aliases: any): void;
		/**
		 * @private
		 * @param aliases
		 */
		static normalizeAliases(aliases: any): Record<string, any>;
		/**
		 * @private
		 */
		static mergeEventAliases(aliases: Record<string, any>): void;
		/**
		 * Returns true if the target is an instance of Event.EventEmitter
		 * @param {object} target
		 * @returns {boolean}
		 */
		static isEventEmitter(target: any): boolean;
		/**
		 * @private
		 * @param {string} eventName
		 * @returns {string}
		 */
		static normalizeEventName(eventName: string): string;
		/**
		 * @private
		 */
		static normalizeListener(listener: any): Function;
		/**
		 * @private
		 * @param eventName
		 * @param target
		 * @param useGlobalNaming
		 * @returns {string}
		 */
		static resolveEventName(eventName: string, target: any, useGlobalNaming?: boolean): string;
		/**
		 * @private
		 * @param {string} namespace
		 * @param {string} eventName
		 * @returns {string}
		 */
		static makeFullEventName(namespace: string | null, eventName: string): string;
	}

	/**
	 * Implements base event object interface
	 */
	class BaseEvent<DataType = any> {
		type: string;
		data: DataType | null;
		target: any;
		compatData: Array<any> | null;
		defaultPrevented: boolean;
		immediatePropagationStopped: boolean;
		errors: Array<BaseError>;
		constructor(options?: {
			data?: any;
			compatData?: Array<any>;
		});
		static create(options: any): BaseEvent;
		/**
		 * Returns the name of the event
		 * @returns {string}
		 */
		getType(): string;
		/**
		 *
		 * @param {string} type
		 */
		setType(type: string): this;
		/**
		 * Returns an event data
		 */
		getData(): DataType | null;
		/**
		 * Sets an event data
		 * @param data
		 */
		setData(data: any): this;
		/**
		 * Returns arguments for BX.addCustomEvent handlers (deprecated).
		 * @returns {array | null}
		 */
		getCompatData(): Array<any> | null;
		/**
		 * Sets arguments for BX.addCustomEvent handlers (deprecated)
		 * @param data
		 */
		setCompatData(data: any): this;
		/**
		 * Sets a event target
		 * @param target
		 */
		setTarget(target: any): this;
		/**
		 * Returns a event target
		 */
		getTarget(): any;
		/**
		 * Returns an array of event errors
		 * @returns {[]}
		 */
		getErrors(): Array<BaseError>;
		/**
		 * Adds an error of the event.
		 * Event listeners can prevent emitter's default action and set the reason of this behavior.
		 * @param error
		 */
		setError(error: BaseError): void;
		/**
		 * Prevents default action
		 */
		preventDefault(): void;
		/**
		 * Checks that is default action prevented
		 * @return {boolean}
		 */
		isDefaultPrevented(): boolean;
		/**
		 * Stops event immediate propagation
		 */
		stopImmediatePropagation(): void;
		/**
		 * Checks that is immediate propagation stopped
		 * @return {boolean}
		 */
		isImmediatePropagationStopped(): boolean;
	}

	/**
	 * @memberOf BX
	 */
	class BaseError {
		[isError]: boolean;
		message: string;
		code: string | null;
		customData: unknown;
		constructor(message?: string, code?: string, customData?: unknown);
		/**
		 * Returns a brief description of the error
		 * @returns {string}
		 */
		getMessage(): string;
		/**
		 * Sets a message of the error
		 * @param {string} message
		 * @returns {this}
		 */
		setMessage(message?: string): this;
		/**
		 * Returns a code of the error
		 * @returns {?string}
		 */
		getCode(): string | null;
		/**
		 * Sets a code of the error
		 * @param {string} code
		 * @returns {this}
		 */
		setCode(code?: string | null): this;
		/**
		 * Returns custom data of the error
		 * @returns {null|*}
		 */
		getCustomData(): unknown;
		/**
		 * Sets custom data of the error
		 * @returns {this}
		 */
		setCustomData(customData: unknown): this;
		toString(): string;
		/**
		 * Returns true if the object is an instance of BaseError
		 * @param error
		 * @returns {boolean}
		 */
		static isError(error: unknown): error is BaseError;
	}

	const isError: unique symbol;

	class RetryContextMenu extends BX.Messenger.v2.Lib.BaseMenu {
		context: BX.Messenger.v2.Model.ImModelMessage & {
			dialogId: string;
		};
		constructor();
		getMenuItems(): BX.UI.System.MenuItemOptions[] | null[];
		getRetryItem(): BX.UI.System.MenuItemOptions | null;
		getDeleteItem(): BX.UI.System.MenuItemOptions | null | undefined;
	}

	class ActionManager {
		constructor(payload: {
			dialogId: string;
			context: BX.Messenger.v2.Const.ApplicationContext;
		});
		handleAction(event: ActionEvent): void;
	}

	class BotService {
		constructor(params: {
			messageId: string | number;
			dialogId: string;
		});
		sendCommand(event: CustomCommandEvent): void;
	}

	class ReactionPicker extends BX.Event.EventEmitter {
		static "__#private@#rowSize": number;
		static "__#private@#minHeight": number;
		static "__#private@#offsetBetweenTargetElement": number;
		constructor(options: ReactionPickerOptions);
		show(): void;
		hide(): void;
		isShown(): boolean;
		adjustPosition(): void;
		getPopoverRect(): DOMRect | null;
	}

	const Outline: Readonly<{
		readonly DOUBLE_GIS: "o-double-gis";
		readonly THREE_PERSONS: "o-three-persons";
		readonly A_LETTER: "o-a-letter";
		readonly ACHIEVEMENT: "o-achievement";
		readonly ACTIVITY: "o-activity";
		readonly ADD_CHAT: "o-add-chat";
		readonly ADD_EVENT: "o-add-event";
		readonly ADD_FUNNEL: "o-add-funnel";
		readonly ADD_PERSON: "o-add-person";
		readonly ADD_PRODUCT: "o-add-product";
		readonly ADD_TIMELINE: "o-add-timeline";
		readonly AI_STARS_QUESTION: "o-ai-stars-question";
		readonly AI_STARS: "o-ai-stars";
		readonly ALARM: "o-alarm";
		readonly ALERT_ACCENT: "o-alert-accent";
		readonly ALERT: "o-alert";
		readonly ALIGN_CENTER: "o-align-center";
		readonly ALIGN_JUSTIFY: "o-align-justify";
		readonly ALIGN_LEFT: "o-align-left";
		readonly ALIGN_RIGHT: "o-align-right";
		readonly APPS: "o-apps";
		readonly ATTACH_2: "o-attach-2";
		readonly ATTACH: "o-attach";
		readonly AUTOFILL: "o-autofill";
		readonly BACK_10: "o-back-10";
		readonly BACK_15: "o-back-15";
		readonly BARCODE: "o-barcode";
		readonly BATTERY_1_STICK: "o-battery-1-stick";
		readonly BATTERY_2_STICKS: "o-battery-2-sticks";
		readonly BATTERY_NO_CHARGE: "o-battery-no-charge";
		readonly BLUETOOTH: "o-bluetooth";
		readonly BOARD: "o-board";
		readonly BOLD: "o-bold";
		readonly BOOKMARK_2: "o-bookmark-2";
		readonly BOOKMARK: "o-bookmark";
		readonly BOTTLENECK: "o-bottleneck";
		readonly BOTTOM_MENU: "o-bottom-menu";
		readonly BOX_WITH_LID: "o-box-with-lid";
		readonly BOX: "o-box";
		readonly BUG: "o-bug";
		readonly BULLETED_LIST: "o-bulleted-list";
		readonly BUSINES_PROCESS_STAGES: "o-busines-process-stages";
		readonly BUSINESS_PROCESS_PROGRESS: "o-business-process-progress";
		readonly BUSINESS_PROCESS: "o-business-process";
		readonly CALENDAR_EMPTY: "o-calendar-empty";
		readonly CALENDAR_SHARE: "o-calendar-share";
		readonly CALENDAR_WITH_CHECKS: "o-calendar-with-checks";
		readonly CALENDAR_WITH_SLOTS: "o-calendar-with-slots";
		readonly CALENDAR: "o-calendar";
		readonly CAMERA_OFF: "o-camera-off";
		readonly CAMERA: "o-camera";
		readonly CARD: "o-card";
		readonly CASH_TERMINAL: "o-cash-terminal";
		readonly CHANGE_FUNNEL: "o-change-funnel";
		readonly CHANGE_ORDER_2: "o-change-order-2";
		readonly CHANGE_ORDER: "o-change-order";
		readonly CHAT_LIST: "o-chat-list";
		readonly CHATS: "o-chats";
		readonly CHECK_LIST: "o-check-list";
		readonly CIRCLE_CHECK: "o-circle-check";
		readonly CIRCLE_CROSS: "o-circle-cross";
		readonly CIRCLE_MINUS: "o-circle-minus";
		readonly CIRCLE_MORE: "o-circle-more";
		readonly CIRCLE_PLUS: "o-circle-plus";
		readonly CLOCK_BACK: "o-clock-back";
		readonly CLOCK: "o-clock";
		readonly CLOSE_CHAT: "o-close-chat";
		readonly CLOUD_DOWNLOAD: "o-cloud-download";
		readonly CLOUD_SYNC: "o-cloud-sync";
		readonly CLOUD_TIME: "o-cloud-time";
		readonly CLOUD_WITH_CHECK: "o-cloud-with-check";
		readonly CLOUD: "o-cloud";
		readonly COLLAB: "o-collab";
		readonly COLLABORATION: "o-collaboration";
		readonly COLUMNS_SIDEBAR_PENDING: "o-columns-sidebar-pending";
		readonly COLUMNS: "o-columns";
		readonly COMPANY: "o-company";
		readonly COMPLETE_TASK_LIST: "o-complete-task-list";
		readonly CONTACT: "o-contact";
		readonly COPILOT: "o-copilot";
		readonly COPY: "o-copy";
		readonly CREATE_CHAT: "o-create-chat";
		readonly CREATE_FILE: "o-create-file";
		readonly CRM_LETTERS: "o-crm-letters";
		readonly CRM: "o-crm";
		readonly CROSSED_EYE: "o-crossed-eye";
		readonly CROWN: "o-crown";
		readonly CURSOR_CLICK: "o-cursor-click";
		readonly CURSORS_STRIKE: "o-cursors-strike";
		readonly DAY_OFF: "o-day-off";
		readonly DELAY: "o-delay";
		readonly DELEGATE: "o-delegate";
		readonly DELIVERY: "o-delivery";
		readonly DEMONSTRATION_ON: "o-demonstration-on";
		readonly DEPARTMENT: "o-department";
		readonly DESIGN: "o-design";
		readonly DEVELOPER_RESOURCES: "o-developer-resources";
		readonly DEVICE_ROTATE: "o-device-rotate";
		readonly DISK_SHARED: "o-disk-shared";
		readonly DISLIKE: "o-dislike";
		readonly DISTRIBUTION: "o-distribution";
		readonly DOCUMENT_UPDATE: "o-document-update";
		readonly DOUBLE_CHECK: "o-double-check";
		readonly DOWNLOAD: "o-download";
		readonly DUPLICATE: "o-duplicate";
		readonly EARTH_WITH_CHECK: "o-earth-with-check";
		readonly EARTH_WITH_CLOCK: "o-earth-with-clock";
		readonly EARTH_WITH_CROSS: "o-earth-with-cross";
		readonly EARTH_WITH_STOP: "o-earth-with-stop";
		readonly EARTH_WITH_TREE: "o-earth-with-tree";
		readonly EARTH: "o-earth";
		readonly EMPTY_BATTERY: "o-empty-battery";
		readonly EMPTY_MESSAGE: "o-empty-message";
		readonly ENTERPRISE: "o-enterprise";
		readonly EXPERT_MODE: "o-expert-mode";
		readonly FAVORITE: "o-favorite";
		readonly FEEDBACK: "o-feedback";
		readonly FILE_WITH_CHECK_2: "o-file-with-check-2";
		readonly FILE_WITH_CHECK: "o-file-with-check";
		readonly FILE_WITH_CLOCK: "o-file-with-clock";
		readonly FILE_SETTINGS: "o-file-settings";
		readonly FILE: "o-file";
		readonly FILTER_2_LINES: "o-filter-2-lines";
		readonly FILTER_FUNNEL: "o-filter-funnel";
		readonly FILTER: "o-filter";
		readonly FIND_FILTERS: "o-find-filters";
		readonly FIRE: "o-fire";
		readonly FIRE_SOLID: "o-fire-solid";
		readonly FLAG_WITH_CROSS: "o-flag-with-cross";
		readonly FLAG: "o-flag";
		readonly FOLDER_24: "o-folder-24";
		readonly FOLDER_PLUS: "o-folder-plus";
		readonly FOLDER_SUCCESS: "o-folder-success";
		readonly FOLDER_WITH_CARD: "o-folder-with-card";
		readonly FOLDER: "o-folder";
		readonly FORM: "o-form";
		readonly FORWARD_10: "o-forward-10";
		readonly FORWARD_15: "o-forward-15";
		readonly FORWARD: "o-forward";
		readonly FREELANCE: "o-freelance";
		readonly FULL_BATTERY: "o-full-battery";
		readonly GIFT: "o-gift";
		readonly GLASSES: "o-glasses";
		readonly GLOBE_EXTRANET: "o-globe-extranet";
		readonly GO_TO_MESSAGE: "o-go-to-message";
		readonly GOOGLE_MAPS: "o-google-maps";
		readonly GRADUATION_CAP: "o-graduation-cap";
		readonly GRAPHS_DIAGRAM: "o-graphs-diagram";
		readonly GROUP: "o-group";
		readonly HAMBURGER_MENU: "o-hamburger-menu";
		readonly HANDSHAKE: "o-handshake";
		readonly HEADSET: "o-headset";
		readonly HEART: "o-heart";
		readonly HIGH_TEMPERATURE: "o-high-temperature";
		readonly HOME_STAR: "o-home-star";
		readonly HOME: "o-home";
		readonly HOURGLASS: "o-hourglass";
		readonly IDEA_LAMP: "o-idea-lamp";
		readonly IMAGE: "o-image";
		readonly IMAGE_PLUS: "o-image-plus";
		readonly INFO_CIRCLE: "o-info-circle";
		readonly INTERVAL: "o-interval";
		readonly INTRANET: "o-intranet";
		readonly INVENTORY_MANAGEMENT: "o-inventory-management";
		readonly INVOICE: "o-invoice";
		readonly ISSUE_INVOICE: "o-issue-invoice";
		readonly ITALIC: "o-italic";
		readonly KANBAN: "o-kanban";
		readonly KEY: "o-key";
		readonly KNOWLEDGE_BASE: "o-knowledge-base";
		readonly LAYERS: "o-layers";
		readonly LEAD: "o-lead";
		readonly LEFT_RIGHT: "o-left-right";
		readonly LIKE: "o-like";
		readonly LINK_SETTINGS: "o-link-settings";
		readonly LINK: "o-link";
		readonly LINKS_LIST: "o-links-list";
		readonly LOCATION_TIME: "o-location-time";
		readonly LOCATION: "o-location";
		readonly LOG_IN: "o-log-in";
		readonly LOG_OUT: "o-log-out";
		readonly LOWER_RIGHT_ARROW: "o-lower-right-arrow";
		readonly MAGIC_WAND: "o-magic-wand";
		readonly MAIL_COUNTER: "o-mail-counter";
		readonly MAIL_FORWARD: "o-mail-forward";
		readonly MAIL_IN_PROGRESS: "o-mail-in-progress";
		readonly MAIL_OPEN: "o-mail-open";
		readonly MAIL_RETURN: "o-mail-return";
		readonly MAIL_SEND: "o-mail-send";
		readonly MAIL: "o-mail";
		readonly MAIN_TOOL: "o-main-tool";
		readonly MAP: "o-map";
		readonly MARKET: "o-market";
		readonly MAXIMIZE: "o-maximize";
		readonly MAXIMIZE_2: "o-maximize-2";
		readonly MAX: "o-max";
		readonly MEETING_POINT: "o-meeting-point";
		readonly MENTION: "o-mention";
		readonly MESSAGE: "o-message";
		readonly MESSAGES: "o-messages";
		readonly MESSENGER_META: "o-messenger-meta";
		readonly MESSENGER: "o-messenger";
		readonly MICROPHONE_OFF: "o-microphone-off";
		readonly MICROPHONE_ON: "o-microphone-on";
		readonly MINIMIZE: "o-minimize";
		readonly MINIMIZE_2: "o-minimize-2";
		readonly MOBILE_CONSTRUCTOR: "o-mobile-constructor";
		readonly MOBILE_SERVICE: "o-mobile-service";
		readonly MOBILE_STARS: "o-mobile-stars";
		readonly MOBILE: "o-mobile";
		readonly MODERATOR: "o-moderator";
		readonly MONEY: "o-money";
		readonly MOON: "o-moon";
		readonly MOVE_TO_CHECKLIST: "o-move-to-checklist";
		readonly MOVE_TO: "o-move-to";
		readonly MULTICHOICE_OFF: "o-multichoice-off";
		readonly MULTICHOICE_ON: "o-multichoice-on";
		readonly MUSIC: "o-music";
		readonly MY_DEALS: "o-my-deals";
		readonly MY_PLAN: "o-my-plan";
		readonly NEUTRAL: "o-neutral";
		readonly NEW_MESSAGE: "o-new-message";
		readonly NEWSFEED: "o-newsfeed";
		readonly NEXT: "o-next";
		readonly NO_WIFI: "o-no-wifi";
		readonly NON_FAVORITE: "o-non-favorite";
		readonly NOTE: "o-note";
		readonly NOTIFICATION_OFF: "o-notification-off";
		readonly NOTIFICATION_SETTINGS: "o-notification-settings";
		readonly NOTIFICATION_WITH_CROSS: "o-notification-with-cross";
		readonly NOTIFICATION: "o-notification";
		readonly NUMBERED_LIST: "o-numbered-list";
		readonly OBSERVER: "o-observer";
		readonly ONLINE_BOOKING: "o-online-booking";
		readonly OPEN_CHANNELS: "o-open-channels";
		readonly OPEN_CHANNELS_CROSS: "o-open-channels-cross";
		readonly OPEN_CHAT: "o-open-chat";
		readonly CHATS_WITH_CHECK: "o-chats-with-check";
		readonly REPLY: "o-reply";
		readonly PACKAGE: "o-package";
		readonly PALETTE: "o-palette";
		readonly PARTNER_NFC: "o-partner-nfc";
		readonly PATH: "o-path";
		readonly PAYMENT_TERMINAL: "o-payment-terminal";
		readonly PAYMENT: "o-payment";
		readonly PERSON_CHECKS: "o-person-checks";
		readonly PERSON_DESCENDING: "o-person-descending";
		readonly PERSON_SEARCH: "o-person-search";
		readonly PERSON_SETTINGS: "o-person-settings";
		readonly PERSON_SPEAK: "o-person-speak";
		readonly PERSON: "o-person";
		readonly PHONE_ADD: "o-phone-add";
		readonly PHONE_BROKEN: "o-phone-broken";
		readonly PHONE_DOWN: "o-phone-down";
		readonly PHONE_IN: "o-phone-in";
		readonly PHONE_OUT: "o-phone-out";
		readonly PHONE_UP: "o-phone-up";
		readonly PIN_LIST: "o-pin-list";
		readonly PIN: "o-pin";
		readonly PING: "o-ping";
		readonly PITCH_ZOOM: "o-pitch-zoom";
		readonly PLANNING: "o-planning";
		readonly POINT_LEFT: "o-point-left";
		readonly POINT_RIGHT: "o-point-right";
		readonly POWER: "o-power";
		readonly PRINTER: "o-printer";
		readonly PROCESSES: "o-processes";
		readonly PRODUCT: "o-product";
		readonly PROMPT_LIBRARY: "o-prompt-library";
		readonly PROMPT_VAR: "o-prompt-var";
		readonly PULSE: "o-pulse";
		readonly QR_CODE: "o-qr-code";
		readonly QUANTITY: "o-quantity";
		readonly QUESTION_L: "o-question-l";
		readonly QUESTION: "o-question";
		readonly QUOTE: "o-quote";
		readonly RECORD_VIDEO: "o-record-video";
		readonly REDO: "o-redo";
		readonly REFRESH: "o-refresh";
		readonly RELATED_TASKS: "o-related-tasks";
		readonly REMOVE_PERSON: "o-remove-person";
		readonly REPEAT_CYCLE: "o-repeat-cycle";
		readonly REPEAT_SALES: "o-repeat-sales";
		readonly REPEAT: "o-repeat";
		readonly RESUME: "o-resume";
		readonly ROBOT: "o-robot";
		readonly ROCKET: "o-rocket";
		readonly RUNNING_MAN: "o-running-man";
		readonly SAD: "o-sad";
		readonly SALE_TAG: "o-sale-tag";
		readonly SCREEN: "o-screen";
		readonly SCRUM: "o-scrum";
		readonly SEARCH: "o-search";
		readonly SEND: "o-send";
		readonly SENDED: "o-sended";
		readonly SERVICES: "o-services";
		readonly SET_COLUMNS: "o-set-columns";
		readonly SETTINGS: "o-settings";
		readonly SHARE_TASK: "o-share-task";
		readonly SHARE: "o-share";
		readonly SHIELD_ATTENTION: "o-shield-attention";
		readonly SHIELD_CHECKED: "o-shield-checked";
		readonly SHIELD: "o-shield";
		readonly SHOPPING_CART: "o-shopping-cart";
		readonly SHUFFLE: "o-shuffle";
		readonly SICK: "o-sick";
		readonly SIGMA_SUMM: "o-sigma-summ";
		readonly SIGN: "o-sign";
		readonly SMART_ACTIVITY: "o-smart-activity";
		readonly SMART_PROCESS: "o-smart-process";
		readonly SMILE: "o-smile";
		readonly SMS: "o-sms";
		readonly SORT_ACTIVITY: "o-sort-activity";
		readonly SORT_CALENDAR: "o-sort-calendar";
		readonly SOUND_OFF: "o-sound-off";
		readonly SOUND_ON: "o-sound-on";
		readonly SPEAKER: "o-speaker";
		readonly SPEED_0_5: "o-speed-0_5";
		readonly SPEED_0_7: "o-speed-0_7";
		readonly SPEED_1: "o-speed-1";
		readonly SPEED_1_2: "o-speed-1_2";
		readonly SPEED_1_5: "o-speed-1_5";
		readonly SPEED_1_7: "o-speed-1_7";
		readonly SPEED_2: "o-speed-2";
		readonly SPEED_METER: "o-speed-meter";
		readonly SPORT_MARATHON: "o-sport-marathon";
		readonly STAGE_MINUS: "o-stage-minus";
		readonly STAGE_PLUS: "o-stage-plus";
		readonly STAGE: "o-stage";
		readonly STAGES: "o-stages";
		readonly STOCK: "o-stock";
		readonly STOP_HAND_CROSSED: "o-stop-hand-crossed";
		readonly STOP_HAND: "o-stop-hand";
		readonly STORAGE: "o-storage";
		readonly STRESS: "o-stress";
		readonly STRIKETHROUGH: "o-strikethrough";
		readonly STRUCTURE_HORIZONTAL: "o-structure-horizontal";
		readonly STRUCTURE_VERTICAL: "o-structure-vertical";
		readonly SUBTASK: "o-subtask";
		readonly SUITCASE: "o-suitcase";
		readonly SUN: "o-sun";
		readonly SWITCH_CAMERA: "o-switch-camera";
		readonly SWITCHER: "o-switcher";
		readonly TABLET: "o-tablet";
		readonly TAG: "o-tag";
		readonly TARIFF_SCANER: "o-tariff-scaner";
		readonly TASK_LIST: "o-task-list";
		readonly TASK: "o-task";
		readonly TELEGRAM: "o-telegram";
		readonly TELEPHONY: "o-telephony";
		readonly TEXT: "o-text";
		readonly THEME: "o-theme";
		readonly THREAD_SINGLE: "o-thread-single";
		readonly THREAD: "o-thread";
		readonly TIMELINE: "o-timeline";
		readonly TIMER_DOT: "o-timer-dot";
		readonly TIMER: "o-timer";
		readonly TOPIC: "o-topic";
		readonly TRANSLATION: "o-translation";
		readonly TRASHCAN: "o-trashcan";
		readonly TREND_DOWN: "o-trend-down";
		readonly TREND_UP: "o-trend-up";
		readonly UNDERLINE: "o-underline";
		readonly UNDO: "o-undo";
		readonly UNLINK: "o-unlink";
		readonly UNPIN: "o-unpin";
		readonly UPLOAD_DOCUMENT: "o-upload-document";
		readonly UPLOAD_FILE: "o-upload-file";
		readonly UPLOAD: "o-upload";
		readonly USER_MASK: "o-user-mask";
		readonly VACATION: "o-vacation";
		readonly WALLET: "o-wallet";
		readonly WHATSAPP: "o-whatsapp";
		readonly WIFI: "o-wifi";
		readonly WINDOW_FLAG: "o-window-flag";
		readonly WINDOW_RING: "o-window-ring";
		readonly YANDEX_MAPS: "o-yandex-maps";
		readonly ZOOM_IN: "o-zoom-in";
		readonly ZOOM_OUT: "o-zoom-out";
		readonly ARROW_DOWN_L: "arrow-down-l";
		readonly ARROW_DOWN_M: "arrow-down-m";
		readonly ARROW_DOWN_S: "arrow-down-s";
		readonly ARROW_DOWN_XS: "arrow-down-xs";
		readonly ARROW_LEFT_L: "arrow-left-l";
		readonly ARROW_LEFT_M: "arrow-left-m";
		readonly ARROW_LEFT_S: "arrow-left-s";
		readonly ARROW_LEFT_XS: "arrow-left-xs";
		readonly ARROW_RIGHT_L: "arrow-right-l";
		readonly ARROW_RIGHT_M: "arrow-right-m";
		readonly ARROW_RIGHT_S: "arrow-right-s";
		readonly ARROW_RIGHT_XS: "arrow-right-xs";
		readonly ARROW_TOP_L: "arrow-top-l";
		readonly ARROW_TOP_M: "arrow-top-m";
		readonly ARROW_TOP_S: "arrow-top-s";
		readonly ARROW_TOP_XS: "arrow-top-xs";
		readonly BAN_L: "ban-l";
		readonly BAN_M: "ban-m";
		readonly BAN_S: "ban-s";
		readonly BAN_XS: "ban-xs";
		readonly CHECK_L: "check-l";
		readonly CHECK_M: "check-m";
		readonly CHECK_S: "check-s";
		readonly CHECK_XS: "check-xs";
		readonly CHEVRON_DOWN_L: "chevron-down-l";
		readonly CHEVRON_DOWN_M: "chevron-down-m";
		readonly CHEVRON_DOWN_S: "chevron-down-s";
		readonly CHEVRON_DOWN_XS: "chevron-down-xs";
		readonly CHEVRON_LEFT_L: "chevron-left-l";
		readonly CHEVRON_LEFT_M: "chevron-left-m";
		readonly CHEVRON_LEFT_S: "chevron-left-s";
		readonly CHEVRON_LEFT_XS: "chevron-left-xs";
		readonly CHEVRON_RIGHT_L: "chevron-right-l";
		readonly CHEVRON_RIGHT_M: "chevron-right-m";
		readonly CHEVRON_RIGHT_S: "chevron-right-s";
		readonly CHEVRON_RIGHT_XS: "chevron-right-xs";
		readonly CHEVRON_TOP_L: "chevron-top-l";
		readonly CHEVRON_TOP_M: "chevron-top-m";
		readonly CHEVRON_TOP_S: "chevron-top-s";
		readonly CHEVRON_TOP_XS: "chevron-top-xs";
		readonly COLLAPSE_L: "collapse-l";
		readonly COLLAPSE_M: "collapse-m";
		readonly COLLAPSE_S: "collapse-s";
		readonly COLLAPSE_XS: "collapse-xs";
		readonly CROSS_L: "cross-l";
		readonly CROSS_M: "cross-m";
		readonly CROSS_S: "cross-s";
		readonly CROSS_XS: "cross-xs";
		readonly DRAG_L: "drag-l";
		readonly DRAG_M: "drag-m";
		readonly DRAG_S: "drag-s";
		readonly DRAG_XS: "drag-xs";
		readonly EDIT_L: "edit-l";
		readonly EDIT_M: "edit-m";
		readonly EDIT_S: "edit-s";
		readonly EDIT_XS: "edit-xs";
		readonly EXCLAMATION_L: "exclamation-l";
		readonly EXCLAMATION_M: "exclamation-m";
		readonly EXCLAMATION_S: "exclamation-s";
		readonly EXCLAMATION_XS: "exclamation-xs";
		readonly EXCLAMATION_CIRCLE: "o-exclamation-circle";
		readonly EXPAND_L: "expand-l";
		readonly EXPAND_M: "expand-m";
		readonly EXPAND_S: "expand-s";
		readonly EXPAND_XS: "expand-xs";
		readonly FILTER_2_L: "filter-2-l";
		readonly FILTER_2_M: "filter-2-m";
		readonly FILTER_2_S: "filter-2-s";
		readonly FILTER_2_XS: "filter-2-xs";
		readonly GO_TO_L: "go-to-l";
		readonly GO_TO_M: "go-to-m";
		readonly GO_TO_S: "go-to-s";
		readonly GO_TO_XS: "go-to-xs";
		readonly LOCK_L: "lock-l";
		readonly LOCK_M: "lock-m";
		readonly LOCK_S: "lock-s";
		readonly LOCK_XS: "lock-xs";
		readonly LOCK_2: "lock-2";
		readonly MINUS_L: "minus-l";
		readonly MINUS_M: "minus-m";
		readonly MINUS_S: "minus-s";
		readonly MINUS_XS: "minus-xs";
		readonly MORE_L: "more-l";
		readonly MORE_M: "more-m";
		readonly MORE_S: "more-s";
		readonly MORE_XS: "more-xs";
		readonly PAUSE_L: "pause-l";
		readonly PAUSE_M: "pause-m";
		readonly PAUSE_S: "pause-s";
		readonly PAUSE_XS: "pause-xs";
		readonly PLAY_L: "play-l";
		readonly PLAY_M: "play-m";
		readonly PLAY_S: "play-s";
		readonly PLAY_XS: "play-xs";
		readonly PLUS_L: "plus-l";
		readonly PLUS_M: "plus-m";
		readonly PLUS_S: "plus-s";
		readonly PLUS_XS: "plus-xs";
		readonly STOP_L: "stop-l";
		readonly STOP_M: "stop-m";
		readonly STOP_S: "stop-s";
		readonly STOP_XS: "stop-xs";
		readonly UNLOCK_L: "unlock-l";
		readonly UNLOCK_M: "unlock-m";
		readonly UNLOCK_S: "unlock-s";
		readonly UNLOCK_XS: "unlock-xs";
		readonly SETTINGS_L: "settings-l";
		readonly SETTINGS_M: "settings-m";
		readonly SETTINGS_S: "settings-s";
		readonly SETTINGS_XS: "settings-xs";
		readonly AI_PROCESS: "ai-process";
		readonly AUTO_SELECTION: "auto-selection";
		readonly BUSINESS_PROCESS_MONEY: "business-process-money";
		readonly CALL_BACK: "call-back";
		readonly COLLAB_ADD: "collab-add";
		readonly CONTACT_DETAILS: "contact-details";
		readonly CONTRAST: "contrast";
		readonly CRM_FIELD_EXCEPT: "crm-field-except";
		readonly CRM_FIELD_LINKED: "crm-field-linked";
		readonly CRM_FIELD_SIMPLE: "crm-field-simple";
		readonly CUSTOMIZATION: "customization";
		readonly DDOS_ATTACK: "ddos-attack";
		readonly DELETE_EVENT: "delete-event";
		readonly DELIVERY_WITH_ITEM: "delivery-with-item";
		readonly DIGITS_24: "digits-24";
		readonly DOTS: "dots";
		readonly FEEDBACK_FORM: "feedback-form";
		readonly IP_ADDRESS: "ip-address";
		readonly IP_ADDRESS_CROSSED: "ip-address-crossed";
		readonly LETTER_SORT_DOWN: "letter-sort-down";
		readonly LETTER_SORT_UP: "letter-sort-up";
		readonly LIST_AI: "list-ai";
		readonly LOGO_ANDROID: "logo-android";
		readonly LOGO_APPLE: "logo-apple";
		readonly MULTI_PAGE_FORM: "multi-page-form";
		readonly NO_SCREENSHOT: "no-screenshot";
		readonly ONLINE_EVENTS: "online-events";
		readonly PAYMENT_AND_DELIVERY: "o-payment-and-delivery";
		readonly PERSONAL_FORM: "personal-form";
		readonly PRIVATE_MESSAGE: "private-message";
		readonly PROCESS: "process";
		readonly PROCESS_STOP: "process-stop";
		readonly PRODUCTS_CUBE: "products-cube";
		readonly PRODUCTS_PAYMENT: "products-payment";
		readonly PRODUCTS_PHOTO: "products-photo";
		readonly PRODUCTS_SHIRT: "products-shirt";
		readonly PRODUCTS_QUICK_CRM_FILL: "products-quick-crm-fill";
		readonly RECEIPT: "receipt";
		readonly RECEIPT_NOTE: "receipt-note";
		readonly RECORD_ON: "record-on";
		readonly REGISTRATION_ON_SITE: "registration-on-site";
		readonly SCREEN_PHONE: "screen-phone";
		readonly SERVER_SETTINGS: "server-settings";
		readonly SPEAKER_ADD: "speaker-add";
		readonly TEMPLATE_TASK: "template-task";
		readonly TEXT_FORMAT_BOTTOM: "text-format-bottom";
		readonly TEXT_FORMAT_CANCEL: "text-format-cancel";
		readonly TEXT_FORMAT_TOP: "text-format-top";
		readonly TEXT_FORMAT_TOP_LEFT: "text-format-top-left";
		readonly TEXT_FORMAT_TOP_RIGHT: "text-format-top-right";
		readonly TRAINEE: "trainee";
		readonly USER_PROFILE: "user-profile";
		readonly VERIFICATION: "verification";
		readonly VIRTUAL_SERVER: "virtual-server";
		readonly VIRTUAL_STORAGE: "virtual-storage";
		readonly VK_LEAD_FORM: "vk-lead-form";
		readonly WATERMARK: "watermark";
		readonly WIKI: "wiki";
		readonly POLL: "poll";
		readonly ACTION_REQUIRED: "action-required";
		readonly AI_INTERNET_SEARCH: "ai-internet-search";
		readonly AI_REFLECTION: "ai-reflection";
		readonly CONTACT_CENTER: "contact-center";
		readonly DELETE_PERSON: "delete-person";
		readonly DIGITS_123: "digits123";
		readonly LOCATION_PLUS: "o-location-plus";
		readonly TRANSCRIPTION: "transcription";
		readonly AUTO_CHECK_IN: "auto-check-in";
		readonly BROOM: "broom";
		readonly CHECK_DEFERRED: "check-deferred";
		readonly CHECK_IN_CANCEL: "check-in-cancel";
		readonly CHECK_IN_NEGATIVE: "check-in-negative";
		readonly COMPASS: "compass";
		readonly FACE_IDENT: "face-ident";
		readonly FINGERPRINT: "fingerprint";
		readonly GRAPHS_SETTINGS: "graphs-settings";
		readonly KEYBOARD: "o-keyboard";
		readonly MEDIA_MESSAGE: "media-message";
		readonly MOBILE_SELECTED: "mobile-selected";
		readonly NO_COMPASS: "no-compass";
		readonly PERSON_DETECT: "person-detect";
		readonly REPLY_ALL: "reply-all";
		readonly SCREEN_SELECTED: "screen-selected";
		readonly SCREEN_SHARE_PAUSE: "screen-share-pause";
		readonly SIGN_DEFAULT: "sign-default";
		readonly SIZE_W_L: "size-w-l";
		readonly STATISTICS_ARROW: "statistics-arrow";
		readonly STICKER: "sticker";
		readonly BROWSER: "browser";
		readonly MORE_VERTICAL_XS: "more-vertical-xs";
		readonly MORE_VERTICAL_S: "more-vertical-s";
		readonly MORE_VERTICAL_M: "more-vertical-m";
		readonly MORE_VERTICAL_L: "more-vertical-l";
		readonly DATABASE: "o-database";
		readonly CLIENT_CHAT: "o-client-chat";
		readonly LEGAL_PROCESSES: "o-legal-processes";
		readonly MARKETING: "o-marketing";
		readonly ROLES_LIBRARY: "o-roles-library";
		readonly AI_ROBOT: "o-ai-robot";
		readonly CONDITION: "o-condition";
		readonly DATA_READING: "o-data-reading";
		readonly FRAME_CREATE: "o-frame-create";
		readonly MCP: "o-mcp";
		readonly MCP_LETTERS: "o-mcp-letters";
		readonly MERGE: "o-merge";
		readonly STICKER_SMILE: "o-sticker-smile";
		readonly CLIENT_LETTER: "o-client-letter";
		readonly CONNECTION: "o-connection";
		readonly COPIED: "o-copied";
		readonly CRM_ONLINE_STORE: "o-crm-online-store";
		readonly CRM_PAYMENT_AND_DELIVERY: "o-crm-payment-and-delivery";
		readonly LIGHTNING_PLUS: "o-lightning-plus";
		readonly UNC_1: "o-unc-1";
		readonly DOCUMENT_SIGN: "o-document-sign";
		readonly BLACK_LIST: "o-black-list";
		readonly IMPORTANT_TASK: "o-important-task";
		readonly ADD_DATABASE: "o-add-database";
		readonly BANK_CARD: "o-bank-card";
		readonly CIRCLECHECK_FORWARD: "o-circlecheck-forward";
		readonly CROWN_1: "o-crown-1";
		readonly DIAL_10: "o-dial-10";
		readonly DIAL_20: "o-dial-20";
		readonly DOCUMENT_LINK: "o-document-link";
		readonly DOCUMENT_PRINT: "o-document-print";
		readonly LIST_AI_2: "o-list-ai-2";
		readonly PARTS_RECORD: "o-parts-record";
		readonly PARTS_RECORD_PLAY: "o-parts-record-play";
		readonly PARTS_RECORD_STOP: "o-parts-record-stop";
		readonly PLANNING_2: "o-planning-2";
		readonly SEEN_ITEMS: "o-seen-items";
		readonly SHOP_ORDER: "o-shop-order";
		readonly SSO: "o-sso";
		readonly TABLE: "o-table";
		readonly TASK_FIRE: "o-task-fire";
		readonly UNIVERSAL_ACCESS: "o-universal-access";
		readonly VISITED_ITEMS: "o-visited-items";
		readonly WEBHOOK: "o-webhook";
		readonly TEXT_FORMAT_RESET: "o-text-format-reset";
		readonly SPOILER: "o-spoiler";
		readonly OPEN_NEW: "o-open-new";
		readonly LIST_VIEWER: "o-list-viewer";
		readonly VIDEO_RECORD_2: "o-video-record-2";
		readonly THREE_PERSONS_CHECK: "o-three-persons-check";
		readonly PACKAGE_RECEIVE: "o-package-receive";
		readonly PACKAGE_CANCEL: "o-package-cancel";
		readonly LOWER_LEFT_ARROW: "o-lower-left-arrow";
		readonly MAIL_PLUS: "o-mail-plus";
		readonly MESSAGES_MULTI: "o-messages-multi";
		readonly CRM_FORM: "o-crm-form";
		readonly BITRIX_GPT: "bitrix-gpt";
		readonly RECENT_ITEMS: "o-recent-items";
		readonly SET_KANBAN: "o-set-kanban";
		readonly TEMPLATE_PLUS: "o-template-plus";
		readonly O_TEMPLATE_TASK: "o-template-task";
		readonly COOKIES: "o-cookies";
		readonly PAGES: "o-pages";
		readonly VIBECODE_CATALOG: "o-vibecode-catalog";
		readonly COMMANDS: "o-commands";
		readonly FILE_WITH_CALENDAR: "o-file-with-calendar";
		readonly FILE_WITH_CROWN: "o-file-with-crown";
		readonly FILE_WITH_PERSON: "o-file-with-person";
		readonly NO_CLOUD_SYNC: "o-no-cloud-sync";
	}>;
}
