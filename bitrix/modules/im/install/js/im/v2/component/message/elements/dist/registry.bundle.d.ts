/* eslint-disable */
type ReactionItem = {
	id: number;
	messageId: number;
	userId: number;
	reaction: string;
	dateReaction: string;
};

type SourceEntry = {
	url: string;
	title: string;
	description: string;
};

type SourceItem = {
	url: string;
	metaData?: {
		title: string;
		description: string;
	};
};

declare namespace BX.Messenger.v2.Component.Message {
	const TextContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		text: {
			type: StringConstructor;
			required: true;
		};
	}>, {}, {}, {}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		text: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const MessageStatus: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		isOverlay: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>, {}, {}, {
		message(): BX.Messenger.v2.Model.ImModelMessage;
		formattedDate(): string;
		isSelfMessage(): boolean;
		messageStatus(): $Values<typeof BX.Messenger.v2.Const.OwnMessageStatus>;
	}, {
		loc(phraseCode: string): string;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		isOverlay: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>> & Readonly<{}>, {
		isOverlay: boolean;
	}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const MessageAttach: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>, {}, {}, {
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		user(): BX.Messenger.v2.Model.ImModelUser;
		dialogColor(): string;
	}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		Attach: {
			name: string;
			components: {
				AttachDelimiter: {
					name: string;
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachDelimiterConfig;
						styles(): Object;
					};
					template: string;
				};
				AttachFile: {
					name: string;
					components: {
						AttachFileItem: {
							name: string;
							props: {
								config: {
									type: ObjectConstructor;
									default: () => void;
								};
							};
							computed: {
								internalConfig(): import("im.v2.const").AttachFileItemConfig;
								fileName(): string | null;
								fileSize(): number | null;
								link(): string;
								fileShortName(): string;
								formattedFileSize(): string;
								iconClasses(): string[];
								fileIcon(): string;
							};
							methods: {
								openLink(): void;
							};
							template: string;
						};
					};
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachFileConfig;
					};
					template: string;
				};
				AttachGrid: {
					name: string;
					components: {
						AttachGridItem: {
							name: string;
							props: {
								config: {
									type: ObjectConstructor;
									default: () => void;
								};
							};
							computed: {
								DisplayType: () => {
									block: string;
									line: string;
									row: string;
								};
								internalConfig(): import("im.v2.const").AttachGridItemConfig;
								display(): $Values<{
									block: string;
									line: string;
									row: string;
								}>;
								width(): string;
								value(): string;
								colorToken(): string;
								name(): string;
								link(): string;
							};
							template: string;
						};
					};
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachGridConfig;
					};
					template: string;
				};
				AttachHtml: {
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachHtmlConfig;
						html(): string;
					};
					template: string;
				};
				AttachImage: {
					name: string;
					components: {
						AttachImageItem: {
							name: string;
							directives: {
								lazyload: {
									beforeMount(element: any, bindings: any): void;
									updated(element: any): void;
									unmounted(element: any): void;
								};
							};
							props: {
								config: {
									type: ObjectConstructor;
									default: () => void;
								};
							};
							computed: {
								internalConfig(): import("im.v2.const").AttachImageItemConfig;
								width(): number;
								height(): number;
								link(): string;
								name(): string;
								preview(): string;
								source(): string;
								imageSize(): import("main.core").JsonObject;
								hasWidth(): boolean;
							};
							methods: {
								open(): void;
								lazyLoadCallback(event: {
									element: HTMLElement;
									state: string;
								}): void;
							};
							template: string;
						};
					};
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachImageConfig;
					};
					template: string;
				};
				AttachLink: {
					name: string;
					components: {
						AttachLinkItem: {
							name: string;
							components: {
								AttachImage: {
									name: string;
									components: {
										AttachImageItem: {
											name: string;
											directives: {
												lazyload: {
													beforeMount(element: any, bindings: any): void;
													updated(element: any): void;
													unmounted(element: any): void;
												};
											};
											props: {
												config: {
													type: ObjectConstructor;
													default: () => void;
												};
											};
											computed: {
												internalConfig(): import("im.v2.const").AttachImageItemConfig;
												width(): number;
												height(): number;
												link(): string;
												name(): string;
												preview(): string;
												source(): string;
												imageSize(): import("main.core").JsonObject;
												hasWidth(): boolean;
											};
											methods: {
												open(): void;
												lazyLoadCallback(event: {
													element: HTMLElement;
													state: string;
												}): void;
											};
											template: string;
										};
									};
									props: {
										config: {
											type: ObjectConstructor;
											default: () => void;
										};
									};
									computed: {
										internalConfig(): import("im.v2.const").AttachImageConfig;
									};
									template: string;
								};
							};
							props: {
								config: {
									type: ObjectConstructor;
									default: () => void;
								};
							};
							computed: {
								internalConfig(): import("im.v2.const").AttachLinkItemConfig;
								link(): string;
								name(): string;
								description(): string;
								html(): string;
								preview(): string;
								imageConfig(): import("im.v2.const").AttachImageConfig;
							};
							template: string;
						};
					};
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachLinkConfig;
					};
					template: string;
				};
				AttachMessage: {
					name: string;
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachMessageConfig;
						message(): string;
					};
					template: string;
				};
				AttachRich: {
					components: {
						AttachRichItem: {
							name: string;
							components: {
								AttachImage: {
									name: string;
									components: {
										AttachImageItem: {
											name: string;
											directives: {
												lazyload: {
													beforeMount(element: any, bindings: any): void;
													updated(element: any): void;
													unmounted(element: any): void;
												};
											};
											props: {
												config: {
													type: ObjectConstructor;
													default: () => void;
												};
											};
											computed: {
												internalConfig(): import("im.v2.const").AttachImageItemConfig;
												width(): number;
												height(): number;
												link(): string;
												name(): string;
												preview(): string;
												source(): string;
												imageSize(): import("main.core").JsonObject;
												hasWidth(): boolean;
											};
											methods: {
												open(): void;
												lazyLoadCallback(event: {
													element: HTMLElement;
													state: string;
												}): void;
											};
											template: string;
										};
									};
									props: {
										config: {
											type: ObjectConstructor;
											default: () => void;
										};
									};
									computed: {
										internalConfig(): import("im.v2.const").AttachImageConfig;
									};
									template: string;
								};
							};
							inject: string[];
							props: {
								config: {
									type: ObjectConstructor;
									default: () => void;
								};
								attachId: {
									type: StringConstructor;
									required: boolean;
								};
							};
							computed: {
								internalConfig(): import("im.v2.const").AttachRichItemConfig;
								link(): string;
								name(): string;
								description(): string;
								html(): string;
								preview(): string;
								previewSize(): {
									width: number;
									height: number;
								};
								imageConfig(): import("im.v2.const").AttachImageConfig;
								canShowDeleteIcon(): boolean;
								deleteRichLinkTitle(): string;
								imageStyles(): {
									width: string;
									height: string;
								} | {
									width?: undefined;
									height?: undefined;
								};
							};
							methods: {
								openLink(): void;
								deleteRichLink(): void;
							};
							template: string;
						};
					};
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
						attachId: {
							type: StringConstructor;
							required: boolean;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachRichConfig;
					};
					template: string;
				};
				AttachUser: {
					name: string;
					components: {
						AttachUserItem: {
							name: string;
							directives: {
								lazyload: {
									beforeMount(element: any, bindings: any): void;
									updated(element: any): void;
									unmounted(element: any): void;
								};
							};
							props: {
								config: {
									type: ObjectConstructor;
									default: () => void;
								};
							};
							computed: {
								internalConfig(): import("im.v2.const").AttachUserItemConfig;
								name(): string;
								avatar(): string;
								avatarType(): string;
								link(): string;
								avatarTypeClass(): string[] | string;
							};
							template: string;
						};
					};
					props: {
						config: {
							type: ObjectConstructor;
							default: () => void;
						};
					};
					computed: {
						internalConfig(): import("im.v2.const").AttachUserConfig;
					};
					template: string;
				};
			};
			props: {
				config: {
					type: ObjectConstructor;
					default: () => void;
				};
			};
			computed: {
				internalConfig(): import("im.v2.const").AttachConfig;
				blocks(): import("im.v2.const").AttachConfigBlock[];
				colorToken(): string;
			};
			methods: {
				getComponentForBlock(block: import("im.v2.const").AttachConfigBlock): import("ui.vue3").BitrixVueComponentProps | "";
			};
			template: string;
		};
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const MessageKeyboard: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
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
		user(): BX.Messenger.v2.Model.ImModelUser;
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
				onButtonActionClick(event: import("im/install/js/im/v2/component/elements/keyboard/src/types/events").ActionEvent): void;
				onButtonCustomCommandClick(event: import("im/install/js/im/v2/component/elements/keyboard/src/types/events").CustomCommandEvent): void;
				getActionManager(): import("im/install/js/im/v2/component/elements/keyboard/src/classes/action-manager").ActionManager;
				getBotService(): import("im/install/js/im/v2/component/elements/keyboard/src/classes/bot-service").BotService;
				getEmitter(): import("main.core.events").EventEmitter;
			};
			template: string;
		};
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const ReactionList: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>, {
		reactionService: ReactionService | null;
	}, {
		reactionsToAnimate: Set<string>;
	}, {
		message(): BX.Messenger.v2.Model.ImModelMessage;
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		reactionsData(): BX.Messenger.v2.Model.ImModelReactions;
		reactionCounters(): {
			[key: string]: number;
		};
		ownReactions(): Set<string>;
		reactionListToShow(): string[];
		needToShowReactionsContainer(): boolean;
		isChannel(): boolean;
		showAvatars(): boolean;
	}, {
		onReactionClick(reaction: string): void;
		onPickerReactionSelected(event: BX.Event.BaseEvent<{
			messageId: number;
			reaction: string;
		}>): Promise<void>;
		getReactionUsers(reaction: string): number[];
		getReactionService(): ReactionService;
		getEmitter(): BX.Event.EventEmitter;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		ReactionItem: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			messageId: {
				type: (NumberConstructor | StringConstructor)[];
				required: true;
			};
			type: {
				type: StringConstructor;
				required: true;
			};
			counter: {
				type: NumberConstructor;
				required: true;
			};
			users: {
				type: BX.Vue3.PropType<number[]>;
				required: true;
			};
			selected: {
				type: BooleanConstructor;
				required: true;
			};
			animate: {
				type: BooleanConstructor;
				required: true;
			};
			showAvatars: {
				type: BooleanConstructor;
				required: false;
				default: boolean;
			};
		}>, {
			showUsersTimeout: number;
		}, {
			showAdditionalUsers: boolean;
		}, {
			REACTION_SIZE: () => 16;
			needToShowUsers(): boolean;
			preparedUsers(): number[];
		}, {
			startShowUsersTimer(): void;
			clearShowUsersTimer(): void;
			onClick(): void;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, ("click" | "animationFinish")[], "click" | "animationFinish", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			messageId: {
				type: (NumberConstructor | StringConstructor)[];
				required: true;
			};
			type: {
				type: StringConstructor;
				required: true;
			};
			counter: {
				type: NumberConstructor;
				required: true;
			};
			users: {
				type: BX.Vue3.PropType<number[]>;
				required: true;
			};
			selected: {
				type: BooleanConstructor;
				required: true;
			};
			animate: {
				type: BooleanConstructor;
				required: true;
			};
			showAvatars: {
				type: BooleanConstructor;
				required: false;
				default: boolean;
			};
		}>> & Readonly<{
			onClick?: ((...args: any[]) => any) | undefined;
			onAnimationFinish?: ((...args: any[]) => any) | undefined;
		}>, {
			showAvatars: boolean;
		}, {}, {
			ReactionUser: BX.Messenger.v2.Component.Message.ReactionUser;
			AdditionalUsers: BX.Messenger.v2.Component.Message.AdditionalUsers;
			Reaction: typeof import("ui.reaction.item.vue").Reaction;
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	class ReactionService {
		setReaction(messageId: number, reaction: string): void;
		removeReaction(messageId: number, reaction: string): void;
	}

	const ReactionUser: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		userId: {
			type: NumberConstructor;
			required: true;
		};
	}>, {}, {}, {
		AvatarSize: () => Readonly<{
			XXS: "XXS";
			XS: "XS";
			S: "S";
			M: "M";
			L: "L";
			XL: "XL";
			XXL: "XXL";
			XXXL: "XXXL";
		}>;
		user(): BX.Messenger.v2.Model.ImModelUser;
		avatarStyle(): Object;
	}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		userId: {
			type: NumberConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		ChatAvatar: {
			name: string;
			props: {
				avatarDialogId: {
					type: (NumberConstructor | StringConstructor)[];
					default: string;
				};
				contextDialogId: {
					type: (StringConstructor | null)[];
					default: null;
				};
				size: {
					type: StringConstructor;
					default: "M";
				};
				withAvatarLetters: {
					type: BooleanConstructor;
					default: boolean;
				};
				withSpecialTypes: {
					type: BooleanConstructor;
					default: boolean;
				};
				withSpecialTypeIcon: {
					type: BooleanConstructor;
					default: boolean;
				};
				withTooltip: {
					type: BooleanConstructor;
					default: boolean;
				};
				customType: {
					type: StringConstructor;
					default: string;
				};
			};
			computed: {
				isUser(): boolean;
				user(): BX.Messenger.v2.Model.ImModelUser;
				customAvatarUrl(): string;
				avatarDialog(): import("im.v2.model").ImModelChat;
				isCollabChat(): boolean;
				isCollaber(): boolean;
				isGuest(): boolean;
				isExtranetChat(): boolean;
				isExtranet(): boolean;
				isAiAssistantMarta(): boolean;
				isAiAssistantBitrixGptInChat(): boolean;
				isSelfChat(): boolean;
				copilotRoleAvatarUrl(): string;
				avatarComponentConfig(): {
					condition: () => boolean;
					component: import("ui.vue3").BitrixVueComponentProps;
				}[];
				isAirDesignEnabled(): boolean;
				defaultAvatarComponent(): import("ui.vue3").BitrixVueComponentProps;
				avatarComponent(): import("ui.vue3").BitrixVueComponentProps;
			};
			created(): void;
			template: string;
		};
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const AdditionalUsers: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
		reaction: {
			type: StringConstructor;
			required: true;
		};
		show: {
			type: BooleanConstructor;
			required: true;
		};
		bindElement: {
			type: ObjectConstructor;
			required: true;
		};
	}>, {
		userService: UserService | null;
	}, {
		showPopup: boolean;
		loadingAdditionalUsers: boolean;
		additionalUsers: number[];
	}, {}, {
		loadUsers(): Promise<void>;
		onScroll(event: Event): Promise<void>;
		onPopupClose(): void;
		prepareAdditionalUsers(userIds: number[]): number[];
		getUserService(): UserService;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, "close"[], "close", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
		reaction: {
			type: StringConstructor;
			required: true;
		};
		show: {
			type: BooleanConstructor;
			required: true;
		};
		bindElement: {
			type: ObjectConstructor;
			required: true;
		};
	}>> & Readonly<{
		onClose?: ((...args: any[]) => any) | undefined;
	}>, {}, {}, {
		UserListPopup: typeof BX.Messenger.v2.Component.Elements.UserListPopup;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	class UserService extends BX.Messenger.v2.Service.BaseUserService<{
		reactions: ReactionItem[];
	}> {
		loadFirstPage: (messageId: number | string) => Promise<number[]>;
		loadNextPage: (messageId: number | string) => Promise<number[] | null>;
		hasMoreItemsToLoad: () => boolean;
		constructor(reaction: string);
		getRequestFilter(firstPage?: boolean): Record<string, any>;
		getRestMethodName(): string;
		getLastId(result: {
			reactions: ReactionItem[];
		}): number;
	}

	const ReactionSelector: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>, {
		picker: BX.UI.Reaction.Picker.ReactionPicker | null;
		showTimeout: number;
		hideTimeout: number;
	}, {}, {
		message(): BX.Messenger.v2.Model.ImModelMessage;
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		reactionsData(): BX.Messenger.v2.Model.ImModelReactions | null | undefined;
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
		getEmitter(): BX.Event.EventEmitter;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const Reply: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		dialogId: {
			type: StringConstructor;
			required: true;
		};
		replyId: {
			type: NumberConstructor;
			required: true;
		};
		isForward: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>, {}, {
		isExpanded: boolean;
		isExpandable: boolean;
	}, {
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		replyMessage(): BX.Messenger.v2.Model.ImModelMessage | null | undefined;
		replyMessageChat(): BX.Messenger.v2.Model.ImModelChat | null | undefined;
		replyAuthor(): BX.Messenger.v2.Model.ImModelUser | null | undefined;
		replyTitle(): string;
		/** Files attached to the original message — read once, reused by the file/gallery computed below */
		messageFiles(): BX.Messenger.v2.Model.ImModelFile[];
		messageFile(): BX.Messenger.v2.Model.ImModelFile | null | undefined;
		isImage(): boolean;
		isVideo(): boolean;
		/**
		 * Video note (round video message). Keeps FileType.video — there is no separate file type;
		 * the round-message flag lives on the file. Rendered as a compact round thumbnail (its
		 * urlPreview poster) instead of the rectangular video thumbnail — like a single media
		 * thumbnail, with no textual type caption (the round shape conveys the type). The
		 * IM_PARSER_ICON_TYPE_VIDEO_NOTE phrase is still used as the image alt (a11y).
		 */
		isVideoNote(): boolean;
		isFile(): boolean;
		isAudio(): boolean;
		isSticker(): boolean;
		/** Sticker image URI of the original message (null if not a sticker or sticker data is not in store) */
		stickerImageUri(): string | null;
		/** Number of files attached to the original message */
		galleryCount(): number;
		/** First files of the original message shown as an overlapped stack (max GALLERY_STACK_MAX) */
		galleryThumbnails(): BX.Messenger.v2.Model.ImModelFile[];
		/** Files beyond the ones shown in the stack — rendered as a "+N" badge */
		galleryRemainingCount(): number;
		/**
		 * Count modifier for the gallery stack. The stack items are absolutely positioned, so the
		 * container cannot size itself to its content (fit-content would collapse it). The fixed base
		 * width fits the 3-thumbnail layout; for 1/2 shown thumbnails the container must shrink to the
		 * actual right edge of the last (rotated) thumbnail — otherwise the flex gap to the caption
		 * grows and the stack↔text spacing looks inconsistent between 2- and 3-media quotes.
		 */
		galleryStackModifier(): string;
		/** True when the original bundles several media (image/video) — show the stack instead of a single thumbnail */
		isGallery(): boolean;
		/**
		 * The gallery stack is rendered only when there are several media AND the first file has a
		 * preview (otherwise the type icon is shown instead). Used both to gate the stack template
		 * and the preview media-offset so the extra top margin is not added when the icon is shown.
		 */
		showGalleryStack(): boolean;
		/** Pluralized "N media" caption for the gallery preview */
		mediaCountText(): string;
		showIcon(): boolean;
		truncatedFileName(): string;
		iconClass(): string;
		/** Human-readable size of the file reply (empty when the file has no known size) */
		fileSize(): string;
		isMessageDeleted(): boolean;
		replyText(): string;
		isQuoteFromTheSameChat(): boolean;
		replyContext(): string;
		canShowReply(): boolean;
		isActiveQuote(): boolean;
		quoteClasses(): Record<string, boolean>;
		toggleLabel(): string;
		/**
		 * The original always travels with the reply (server bundles it as additionalMessages/additionalEntities).
		 * So an absent original means it is inaccessible to the current user — show the "unavailable" fallback.
		 */
		isUnavailable(): boolean;
		/** True when the original is present and not deleted */
		hasOriginal(): boolean;
		/** True when the original is present but deleted */
		isDeleted(): boolean;
		/** Show media preview only when the original is present and not deleted */
		showMediaPreview(): boolean;
		/**
		 * Caption shown next to the media preview. For image/video and stickers with a thumbnail the type
		 * is already conveyed by the thumbnail, so the textual type prefix (image/video/sticker) would
		 * duplicate it — suppress it. Other types keep the full quote text.
		 */
		previewText(): string;
	}, {
		toggleExpanded(): void;
		updateToggleAvailability(): Promise<void>;
		hasSelectedText(): boolean;
		hasPreview(file: BX.Messenger.v2.Model.ImModelFile): boolean;
		onQuoteClick(event: MouseEvent): void;
		onNavigateToOriginal(): void;
		onQuoteKeydown(event: KeyboardEvent): void;
		loc(phraseCode: string): string;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		dialogId: {
			type: StringConstructor;
			required: true;
		};
		replyId: {
			type: NumberConstructor;
			required: true;
		};
		isForward: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>> & Readonly<{}>, {
		isForward: boolean;
	}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const AuthorTitle: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
	}>, {}, {}, {
		message(): BX.Messenger.v2.Model.ImModelMessage;
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		user(): BX.Messenger.v2.Model.ImModelUser;
		isSystemMessage(): boolean;
		isSelfMessage(): boolean;
		isUserChat(): boolean;
		isBotWithFakeAuthorNames(): boolean;
		isNetworkBot(): boolean;
		isSupportBot(): boolean;
		showTitle(): boolean;
		authorDialogId(): string;
		isCopilot(): boolean;
	}, {
		onAuthorNameClick(): void;
		getEmitter(): BX.Event.EventEmitter;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		MessageAuthorTitle: typeof BX.Messenger.v2.Component.Elements.MessageAuthorTitle;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const ContextMenu: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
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
		getEmitter(): BX.Event.EventEmitter;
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

	const RetryButton: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		message: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>, {
		contextMenu: RetryContextMenu | null;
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

	class RetryContextMenu extends BX.Messenger.v2.Lib.BaseMenu {
		context: BX.Messenger.v2.Model.ImModelMessage & {
			dialogId: string;
		};
		constructor();
		getMenuItems(): BX.UI.System.MenuItemOptions[] | null[];
		getRetryItem(): BX.UI.System.MenuItemOptions | null;
		getDeleteItem(): BX.UI.System.MenuItemOptions | null | undefined;
	}

	const MessageHeader: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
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
		OutlineIcons(): typeof BX.UI.IconSet.Outline;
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
		getEmitter(): BX.Event.EventEmitter;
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
		AuthorTitle: typeof AuthorTitle;
		BIcon: typeof BX.UI.IconSet.BIcon;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const MessageFooter: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>, {}, BX.JsonObject, {
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		message(): BX.Messenger.v2.Model.ImModelMessage;
		isChannelPost(): boolean;
		isSystemMessage(): boolean;
		showCommentsPanel(): boolean;
	}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		CommentsPanel: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {
			AvatarSize: () => Readonly<{
				XXS: "XXS";
				XS: "XS";
				S: "S";
				M: "M";
				L: "L";
				XL: "XL";
				XXL: "XXL";
				XXXL: "XXXL";
			}>;
			dialog(): BX.Messenger.v2.Model.ImModelChat;
			message(): BX.Messenger.v2.Model.ImModelMessage;
			commentInfo(): import("im.v2.model").ImModelCommentInfo;
			commentsChatId(): number;
			commentsCount(): number;
			commentsCountText(): string;
			noComments(): boolean;
			lastUsers(): import("im.v2.model").ImModelUser[];
			unreadCount(): string;
			isSubscribed(): boolean;
			showSubscribeIcon(): boolean;
			subscribeIconTitle(): string;
			isRealMessage(): boolean;
		}, {
			onCommentsClick(): void;
			onSubscribeIconClick(): void;
			getEmitter(): import("main.core.events").EventEmitter;
			loc(phraseCode: string): string;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {
			ChatAvatar: {
				name: string;
				props: {
					avatarDialogId: {
						type: (NumberConstructor | StringConstructor)[];
						default: string;
					};
					contextDialogId: {
						type: (StringConstructor | null)[];
						default: null;
					};
					size: {
						type: StringConstructor;
						default: "M";
					};
					withAvatarLetters: {
						type: BooleanConstructor;
						default: boolean;
					};
					withSpecialTypes: {
						type: BooleanConstructor;
						default: boolean;
					};
					withSpecialTypeIcon: {
						type: BooleanConstructor;
						default: boolean;
					};
					withTooltip: {
						type: BooleanConstructor;
						default: boolean;
					};
					customType: {
						type: StringConstructor;
						default: string;
					};
				};
				computed: {
					isUser(): boolean;
					user(): import("im.v2.model").ImModelUser;
					customAvatarUrl(): string;
					avatarDialog(): BX.Messenger.v2.Model.ImModelChat;
					isCollabChat(): boolean;
					isCollaber(): boolean;
					isGuest(): boolean;
					isExtranetChat(): boolean;
					isExtranet(): boolean;
					isAiAssistantMarta(): boolean;
					isAiAssistantBitrixGptInChat(): boolean;
					isSelfChat(): boolean;
					copilotRoleAvatarUrl(): string;
					avatarComponentConfig(): {
						condition: () => boolean;
						component: import("ui.vue3").BitrixVueComponentProps;
					}[];
					isAirDesignEnabled(): boolean;
					defaultAvatarComponent(): import("ui.vue3").BitrixVueComponentProps;
					avatarComponent(): import("ui.vue3").BitrixVueComponentProps;
				};
				created(): void;
				template: string;
			};
			FadeAnimation: {
				name: string;
				props: {
					duration: {
						type: NumberConstructor;
						default: number;
					};
				};
				emits: string[];
				computed: {
					formattedDuration(): string;
				};
				methods: {
					setDuration(element: HTMLElement): void;
					clearDuration(element: HTMLElement): void;
					onAfterEnter(element: HTMLElement): void;
				};
				template: string;
			};
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const DefaultMessageContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
		withMessageStatus: {
			type: BooleanConstructor;
			default: boolean;
		};
		withText: {
			type: BooleanConstructor;
			default: boolean;
		};
		withAttach: {
			type: BooleanConstructor;
			default: boolean;
		};
		withReply: {
			type: BooleanConstructor;
			default: boolean;
		};
		withBuilder: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>, {}, {}, {
		message(): BX.Messenger.v2.Model.ImModelMessage;
		isReply(): boolean;
		formattedText(): string;
		canSetReactions(): boolean;
		isForward(): boolean;
		hasBuilderBlocks(): boolean;
	}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
		withMessageStatus: {
			type: BooleanConstructor;
			default: boolean;
		};
		withText: {
			type: BooleanConstructor;
			default: boolean;
		};
		withAttach: {
			type: BooleanConstructor;
			default: boolean;
		};
		withReply: {
			type: BooleanConstructor;
			default: boolean;
		};
		withBuilder: {
			type: BooleanConstructor;
			default: boolean;
		};
	}>> & Readonly<{}>, {
		withMessageStatus: boolean;
		withText: boolean;
		withAttach: boolean;
		withReply: boolean;
		withBuilder: boolean;
	}, {}, {
		MessageStatus: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			isOverlay: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>, {}, {}, {
			message(): BX.Messenger.v2.Model.ImModelMessage;
			formattedDate(): string;
			isSelfMessage(): boolean;
			messageStatus(): $Values<typeof import("im.v2.const").OwnMessageStatus>;
		}, {
			loc(phraseCode: string): string;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			isOverlay: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>> & Readonly<{}>, {
			isOverlay: boolean;
		}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		MessageAttach: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {
			dialog(): import("im.v2.model").ImModelChat;
			user(): import("im.v2.model").ImModelUser;
			dialogColor(): string;
		}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {
			Attach: {
				name: string;
				components: {
					AttachDelimiter: {
						name: string;
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachDelimiterConfig;
							styles(): Object;
						};
						template: string;
					};
					AttachFile: {
						name: string;
						components: {
							AttachFileItem: {
								name: string;
								props: {
									config: {
										type: ObjectConstructor;
										default: () => void;
									};
								};
								computed: {
									internalConfig(): import("im.v2.const").AttachFileItemConfig;
									fileName(): string | null;
									fileSize(): number | null;
									link(): string;
									fileShortName(): string;
									formattedFileSize(): string;
									iconClasses(): string[];
									fileIcon(): string;
								};
								methods: {
									openLink(): void;
								};
								template: string;
							};
						};
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachFileConfig;
						};
						template: string;
					};
					AttachGrid: {
						name: string;
						components: {
							AttachGridItem: {
								name: string;
								props: {
									config: {
										type: ObjectConstructor;
										default: () => void;
									};
								};
								computed: {
									DisplayType: () => {
										block: string;
										line: string;
										row: string;
									};
									internalConfig(): import("im.v2.const").AttachGridItemConfig;
									display(): $Values<{
										block: string;
										line: string;
										row: string;
									}>;
									width(): string;
									value(): string;
									colorToken(): string;
									name(): string;
									link(): string;
								};
								template: string;
							};
						};
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachGridConfig;
						};
						template: string;
					};
					AttachHtml: {
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachHtmlConfig;
							html(): string;
						};
						template: string;
					};
					AttachImage: {
						name: string;
						components: {
							AttachImageItem: {
								name: string;
								directives: {
									lazyload: {
										beforeMount(element: any, bindings: any): void;
										updated(element: any): void;
										unmounted(element: any): void;
									};
								};
								props: {
									config: {
										type: ObjectConstructor;
										default: () => void;
									};
								};
								computed: {
									internalConfig(): import("im.v2.const").AttachImageItemConfig;
									width(): number;
									height(): number;
									link(): string;
									name(): string;
									preview(): string;
									source(): string;
									imageSize(): import("main.core").JsonObject;
									hasWidth(): boolean;
								};
								methods: {
									open(): void;
									lazyLoadCallback(event: {
										element: HTMLElement;
										state: string;
									}): void;
								};
								template: string;
							};
						};
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachImageConfig;
						};
						template: string;
					};
					AttachLink: {
						name: string;
						components: {
							AttachLinkItem: {
								name: string;
								components: {
									AttachImage: {
										name: string;
										components: {
											AttachImageItem: {
												name: string;
												directives: {
													lazyload: {
														beforeMount(element: any, bindings: any): void;
														updated(element: any): void;
														unmounted(element: any): void;
													};
												};
												props: {
													config: {
														type: ObjectConstructor;
														default: () => void;
													};
												};
												computed: {
													internalConfig(): import("im.v2.const").AttachImageItemConfig;
													width(): number;
													height(): number;
													link(): string;
													name(): string;
													preview(): string;
													source(): string;
													imageSize(): import("main.core").JsonObject;
													hasWidth(): boolean;
												};
												methods: {
													open(): void;
													lazyLoadCallback(event: {
														element: HTMLElement;
														state: string;
													}): void;
												};
												template: string;
											};
										};
										props: {
											config: {
												type: ObjectConstructor;
												default: () => void;
											};
										};
										computed: {
											internalConfig(): import("im.v2.const").AttachImageConfig;
										};
										template: string;
									};
								};
								props: {
									config: {
										type: ObjectConstructor;
										default: () => void;
									};
								};
								computed: {
									internalConfig(): import("im.v2.const").AttachLinkItemConfig;
									link(): string;
									name(): string;
									description(): string;
									html(): string;
									preview(): string;
									imageConfig(): import("im.v2.const").AttachImageConfig;
								};
								template: string;
							};
						};
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachLinkConfig;
						};
						template: string;
					};
					AttachMessage: {
						name: string;
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachMessageConfig;
							message(): string;
						};
						template: string;
					};
					AttachRich: {
						components: {
							AttachRichItem: {
								name: string;
								components: {
									AttachImage: {
										name: string;
										components: {
											AttachImageItem: {
												name: string;
												directives: {
													lazyload: {
														beforeMount(element: any, bindings: any): void;
														updated(element: any): void;
														unmounted(element: any): void;
													};
												};
												props: {
													config: {
														type: ObjectConstructor;
														default: () => void;
													};
												};
												computed: {
													internalConfig(): import("im.v2.const").AttachImageItemConfig;
													width(): number;
													height(): number;
													link(): string;
													name(): string;
													preview(): string;
													source(): string;
													imageSize(): import("main.core").JsonObject;
													hasWidth(): boolean;
												};
												methods: {
													open(): void;
													lazyLoadCallback(event: {
														element: HTMLElement;
														state: string;
													}): void;
												};
												template: string;
											};
										};
										props: {
											config: {
												type: ObjectConstructor;
												default: () => void;
											};
										};
										computed: {
											internalConfig(): import("im.v2.const").AttachImageConfig;
										};
										template: string;
									};
								};
								inject: string[];
								props: {
									config: {
										type: ObjectConstructor;
										default: () => void;
									};
									attachId: {
										type: StringConstructor;
										required: boolean;
									};
								};
								computed: {
									internalConfig(): import("im.v2.const").AttachRichItemConfig;
									link(): string;
									name(): string;
									description(): string;
									html(): string;
									preview(): string;
									previewSize(): {
										width: number;
										height: number;
									};
									imageConfig(): import("im.v2.const").AttachImageConfig;
									canShowDeleteIcon(): boolean;
									deleteRichLinkTitle(): string;
									imageStyles(): {
										width: string;
										height: string;
									} | {
										width?: undefined;
										height?: undefined;
									};
								};
								methods: {
									openLink(): void;
									deleteRichLink(): void;
								};
								template: string;
							};
						};
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
							attachId: {
								type: StringConstructor;
								required: boolean;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachRichConfig;
						};
						template: string;
					};
					AttachUser: {
						name: string;
						components: {
							AttachUserItem: {
								name: string;
								directives: {
									lazyload: {
										beforeMount(element: any, bindings: any): void;
										updated(element: any): void;
										unmounted(element: any): void;
									};
								};
								props: {
									config: {
										type: ObjectConstructor;
										default: () => void;
									};
								};
								computed: {
									internalConfig(): import("im.v2.const").AttachUserItemConfig;
									name(): string;
									avatar(): string;
									avatarType(): string;
									link(): string;
									avatarTypeClass(): string[] | string;
								};
								template: string;
							};
						};
						props: {
							config: {
								type: ObjectConstructor;
								default: () => void;
							};
						};
						computed: {
							internalConfig(): import("im.v2.const").AttachUserConfig;
						};
						template: string;
					};
				};
				props: {
					config: {
						type: ObjectConstructor;
						default: () => void;
					};
				};
				computed: {
					internalConfig(): import("im.v2.const").AttachConfig;
					blocks(): import("im.v2.const").AttachConfigBlock[];
					colorToken(): string;
				};
				methods: {
					getComponentForBlock(block: import("im.v2.const").AttachConfigBlock): import("ui.vue3").BitrixVueComponentProps | "";
				};
				template: string;
			};
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		ReactionList: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			messageId: {
				type: (NumberConstructor | StringConstructor)[];
				required: true;
			};
		}>, {
			reactionService: BX.Messenger.v2.Component.Message.ReactionService | null;
		}, {
			reactionsToAnimate: Set<string>;
		}, {
			message(): BX.Messenger.v2.Model.ImModelMessage;
			dialog(): import("im.v2.model").ImModelChat;
			reactionsData(): import("im.v2.model").ImModelReactions;
			reactionCounters(): {
				[key: string]: number;
			};
			ownReactions(): Set<string>;
			reactionListToShow(): string[];
			needToShowReactionsContainer(): boolean;
			isChannel(): boolean;
			showAvatars(): boolean;
		}, {
			onReactionClick(reaction: string): void;
			onPickerReactionSelected(event: import("main.core.events").BaseEvent<{
				messageId: number;
				reaction: string;
			}>): Promise<void>;
			getReactionUsers(reaction: string): number[];
			getReactionService(): BX.Messenger.v2.Component.Message.ReactionService;
			getEmitter(): import("main.core.events").EventEmitter;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			messageId: {
				type: (NumberConstructor | StringConstructor)[];
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {
			ReactionItem: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
				messageId: {
					type: (NumberConstructor | StringConstructor)[];
					required: true;
				};
				type: {
					type: StringConstructor;
					required: true;
				};
				counter: {
					type: NumberConstructor;
					required: true;
				};
				users: {
					type: BX.Vue3.PropType<number[]>;
					required: true;
				};
				selected: {
					type: BooleanConstructor;
					required: true;
				};
				animate: {
					type: BooleanConstructor;
					required: true;
				};
				showAvatars: {
					type: BooleanConstructor;
					required: false;
					default: boolean;
				};
			}>, {
				showUsersTimeout: number;
			}, {
				showAdditionalUsers: boolean;
			}, {
				REACTION_SIZE: () => 16;
				needToShowUsers(): boolean;
				preparedUsers(): number[];
			}, {
				startShowUsersTimer(): void;
				clearShowUsersTimer(): void;
				onClick(): void;
			}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, ("click" | "animationFinish")[], "click" | "animationFinish", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
				messageId: {
					type: (NumberConstructor | StringConstructor)[];
					required: true;
				};
				type: {
					type: StringConstructor;
					required: true;
				};
				counter: {
					type: NumberConstructor;
					required: true;
				};
				users: {
					type: BX.Vue3.PropType<number[]>;
					required: true;
				};
				selected: {
					type: BooleanConstructor;
					required: true;
				};
				animate: {
					type: BooleanConstructor;
					required: true;
				};
				showAvatars: {
					type: BooleanConstructor;
					required: false;
					default: boolean;
				};
			}>> & Readonly<{
				onClick?: ((...args: any[]) => any) | undefined;
				onAnimationFinish?: ((...args: any[]) => any) | undefined;
			}>, {
				showAvatars: boolean;
			}, {}, {
				ReactionUser: BX.Messenger.v2.Component.Message.ReactionUser;
				AdditionalUsers: BX.Messenger.v2.Component.Message.AdditionalUsers;
				Reaction: typeof import("ui.reaction.item.vue").Reaction;
			}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		Reply: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			dialogId: {
				type: StringConstructor;
				required: true;
			};
			replyId: {
				type: NumberConstructor;
				required: true;
			};
			isForward: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>, {}, {
			isExpanded: boolean;
			isExpandable: boolean;
		}, {
			dialog(): import("im.v2.model").ImModelChat;
			replyMessage(): BX.Messenger.v2.Model.ImModelMessage | null | undefined;
			replyMessageChat(): import("im.v2.model").ImModelChat | null | undefined;
			replyAuthor(): import("im.v2.model").ImModelUser | null | undefined;
			replyTitle(): string;
			messageFiles(): import("im.v2.model").ImModelFile[];
			messageFile(): import("im.v2.model").ImModelFile | null | undefined;
			isImage(): boolean;
			isVideo(): boolean;
			isVideoNote(): boolean;
			isFile(): boolean;
			isAudio(): boolean;
			isSticker(): boolean;
			stickerImageUri(): string | null;
			galleryCount(): number;
			galleryThumbnails(): import("im.v2.model").ImModelFile[];
			galleryRemainingCount(): number;
			galleryStackModifier(): string;
			isGallery(): boolean;
			showGalleryStack(): boolean;
			mediaCountText(): string;
			showIcon(): boolean;
			truncatedFileName(): string;
			iconClass(): string;
			fileSize(): string;
			isMessageDeleted(): boolean;
			replyText(): string;
			isQuoteFromTheSameChat(): boolean;
			replyContext(): string;
			canShowReply(): boolean;
			isActiveQuote(): boolean;
			quoteClasses(): Record<string, boolean>;
			toggleLabel(): string;
			isUnavailable(): boolean;
			hasOriginal(): boolean;
			isDeleted(): boolean;
			showMediaPreview(): boolean;
			previewText(): string;
		}, {
			toggleExpanded(): void;
			updateToggleAvailability(): Promise<void>;
			hasSelectedText(): boolean;
			hasPreview(file: import("im.v2.model").ImModelFile): boolean;
			onQuoteClick(event: MouseEvent): void;
			onNavigateToOriginal(): void;
			onQuoteKeydown(event: KeyboardEvent): void;
			loc(phraseCode: string): string;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			dialogId: {
				type: StringConstructor;
				required: true;
			};
			replyId: {
				type: NumberConstructor;
				required: true;
			};
			isForward: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>> & Readonly<{}>, {
			isForward: boolean;
		}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		TextContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			text: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			text: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		BuilderContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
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
			messageBlocks(): Array<{
				type: string;
				text: string;
			}>;
			hasBlocks(): boolean;
			maxWidthStyles(): {
				maxWidth?: string;
			};
		}, {
			getComponentNameByType(type: string): BX.Vue3.Component | string;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {
			SourceListButton: BX.Messenger.v2.Component.Message.SourceListButton;
			CardBlock: BX.Messenger.v2.Component.Message.CardBlock;
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const SourceListButton: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		messageBlocks: {
			type: BX.Vue3.PropType<Array<{
				sources?: Record<string, unknown>;
			}>>;
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>, {}, {
		showSlider: boolean;
	}, {
		ChipSize: () => Readonly<{
			Lg: "l";
			Md: "m";
			Sm: "s";
			Xs: "xs";
		}>;
		ChipDesign: () => Readonly<{
			Filled: "filled";
			FilledSuccess: "filled-success";
			FilledAlert: "filled-alert";
			FilledWarning: "filled-warning";
			FilledNoAccent: "filled-no-accent";
			FilledInverted: "filled-inverted";
			FilledSuccessInverted: "filled-success-inverted";
			FilledAlertInverted: "filled-alert-inverted";
			FilledWarningInverted: "filled-warning-inverted";
			FilledNoAccentInverted: "filled-no-accent-inverted";
			FilledBitrixGpt: "filled-bitrix-gpt";
			Tinted: "tinted";
			TintedSuccess: "tinted-success";
			TintedAlert: "tinted-alert";
			TintedWarning: "tinted-warning";
			TintedNoAccent: "tinted-no-accent";
			OutlineAccent: "outline-accent";
			OutlineAccent2: "outline-accent-2";
			OutlineSuccess: "outline-success";
			OutlineAlert: "outline-alert";
			OutlineWarning: "outline-warning";
			Outline: "outline";
			OutlineNoAccent: "outline-no-accent";
			OutlineCopilot: "outline-copilot";
			OutlineBitrixGpt: "outline-bitrix-gpt";
			ShadowNoAccent: "shadow-no-accent";
			Shadow: "shadow";
			ShadowAccent: "shadow-accent";
			ShadowDisabled: "shadow-disabled";
			ShadowOutlineAccent2: "shadow-outline-accent-2";
			ShadowOutline: "shadow-outline";
			Disabled: "disabled";
		}>;
		OutlineIcons(): typeof BX.UI.IconSet.Outline;
		hasSources(): boolean;
	}, {
		handleButtonClick(): void;
		handleSliderClose(): void;
		loc(phraseCode: string): string;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		messageBlocks: {
			type: BX.Vue3.PropType<Array<{
				sources?: Record<string, unknown>;
			}>>;
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		Chip: typeof BX.UI.System.Chip.Vue.Chip;
		SourceListSlider: typeof SourceListSlider;
		BIcon: typeof BX.UI.IconSet.BIcon;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const SourceListSlider: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		messageBlocks: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Const.AnyBlockType[]>;
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>, {
		sliderId: string;
		contentContainer: HTMLElement | null;
	}, {}, {
		blocks(): BX.Messenger.v2.Const.AnyBlockType[];
		title(): string;
		allSources(): SourceEntry[];
	}, {
		openSlider(): void;
		closeSlider(): void;
		createLayoutContent(): Promise<any>;
		getSourceTitle(source: {
			url: string;
			title: string;
		}): string;
		loc(phraseCode: string): string;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, "close"[], "close", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		messageBlocks: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Const.AnyBlockType[]>;
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>> & Readonly<{
		onClose?: ((...args: any[]) => any) | undefined;
	}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const CardBlock: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		message: {
			type: ObjectConstructor;
			required: true;
		};
		block: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Const.CardBlockType>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>, {}, {}, {
		cardBlock(): BX.Messenger.v2.Const.CardBlockType;
		imageSource(): string;
		hasTitle(): boolean;
		hasText(): boolean;
		hasButtons(): boolean;
		formattedText(): string;
		purifiedText(): string;
		buttons(): BX.Messenger.v2.Const.AnyButtonBlock[][];
	}, {
		getButtonUniqueKey(button: BX.Messenger.v2.Const.AnyButtonBlock): string;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		message: {
			type: ObjectConstructor;
			required: true;
		};
		block: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Const.CardBlockType>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		BaseBlock: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			message: {
				type: ObjectConstructor;
				required: true;
			};
			block: {
				type: ObjectConstructor;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			message: {
				type: ObjectConstructor;
				required: true;
			};
			block: {
				type: ObjectConstructor;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		TextContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			text: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			text: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
		ButtonBlock: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			message: {
				type: BX.Vue3.PropType<import("im.v2.model").ImModelMessage>;
				required: true;
			};
			block: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Const.AnyButtonBlock>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
			loading: {
				type: BooleanConstructor;
				default: boolean;
			};
			disabled: {
				type: BooleanConstructor;
				default: boolean;
			};
			wide: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>, {}, {}, {
			ButtonSize: () => typeof import("ui.buttons").ButtonSize;
			AirButtonStyle: () => typeof import("ui.buttons").AirButtonStyle;
			button(): BX.Messenger.v2.Const.AnyButtonBlock;
			buttonStyle(): $Values<typeof import("ui.buttons").AirButtonStyle>;
		}, {
			onButtonClick(event: PointerEvent): void;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, "click"[], "click", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			message: {
				type: BX.Vue3.PropType<import("im.v2.model").ImModelMessage>;
				required: true;
			};
			block: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Const.AnyButtonBlock>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
			loading: {
				type: BooleanConstructor;
				default: boolean;
			};
			disabled: {
				type: BooleanConstructor;
				default: boolean;
			};
			wide: {
				type: BooleanConstructor;
				default: boolean;
			};
		}>> & Readonly<{
			onClick?: ((...args: any[]) => any) | undefined;
		}>, {
			disabled: boolean;
			loading: boolean;
			wide: boolean;
		}, {}, {
			UiButton: import("ui.vue3").BitrixVueComponentProps | {
				button: import("ui.buttons").Button | null;
			};
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const CompactCommentsPanel: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>, {}, {}, {
		dialog(): BX.Messenger.v2.Model.ImModelChat;
		message(): BX.Messenger.v2.Model.ImModelMessage;
		isChannelPost(): boolean;
		isSystemMessage(): boolean;
		showCommentsPanel(): boolean;
	}, {
		hasComments(totalCount: number): boolean;
		hasUnreadComments(unreadCount: string): boolean;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		CommentsPanel: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {
			AvatarSize: () => Readonly<{
				XXS: "XXS";
				XS: "XS";
				S: "S";
				M: "M";
				L: "L";
				XL: "XL";
				XXL: "XXL";
				XXXL: "XXXL";
			}>;
			dialog(): BX.Messenger.v2.Model.ImModelChat;
			message(): BX.Messenger.v2.Model.ImModelMessage;
			commentInfo(): import("im.v2.model").ImModelCommentInfo;
			commentsChatId(): number;
			commentsCount(): number;
			commentsCountText(): string;
			noComments(): boolean;
			lastUsers(): import("im.v2.model").ImModelUser[];
			unreadCount(): string;
			isSubscribed(): boolean;
			showSubscribeIcon(): boolean;
			subscribeIconTitle(): string;
			isRealMessage(): boolean;
		}, {
			onCommentsClick(): void;
			onSubscribeIconClick(): void;
			getEmitter(): import("main.core.events").EventEmitter;
			loc(phraseCode: string): string;
		}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			item: {
				type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
				required: true;
			};
			dialogId: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {
			ChatAvatar: {
				name: string;
				props: {
					avatarDialogId: {
						type: (NumberConstructor | StringConstructor)[];
						default: string;
					};
					contextDialogId: {
						type: (StringConstructor | null)[];
						default: null;
					};
					size: {
						type: StringConstructor;
						default: "M";
					};
					withAvatarLetters: {
						type: BooleanConstructor;
						default: boolean;
					};
					withSpecialTypes: {
						type: BooleanConstructor;
						default: boolean;
					};
					withSpecialTypeIcon: {
						type: BooleanConstructor;
						default: boolean;
					};
					withTooltip: {
						type: BooleanConstructor;
						default: boolean;
					};
					customType: {
						type: StringConstructor;
						default: string;
					};
				};
				computed: {
					isUser(): boolean;
					user(): import("im.v2.model").ImModelUser;
					customAvatarUrl(): string;
					avatarDialog(): BX.Messenger.v2.Model.ImModelChat;
					isCollabChat(): boolean;
					isCollaber(): boolean;
					isGuest(): boolean;
					isExtranetChat(): boolean;
					isExtranet(): boolean;
					isAiAssistantMarta(): boolean;
					isAiAssistantBitrixGptInChat(): boolean;
					isSelfChat(): boolean;
					copilotRoleAvatarUrl(): string;
					avatarComponentConfig(): {
						condition: () => boolean;
						component: import("ui.vue3").BitrixVueComponentProps;
					}[];
					isAirDesignEnabled(): boolean;
					defaultAvatarComponent(): import("ui.vue3").BitrixVueComponentProps;
					avatarComponent(): import("ui.vue3").BitrixVueComponentProps;
				};
				created(): void;
				template: string;
			};
			FadeAnimation: {
				name: string;
				props: {
					duration: {
						type: NumberConstructor;
						default: number;
					};
				};
				emits: string[];
				computed: {
					formattedDuration(): string;
				};
				methods: {
					setDuration(element: HTMLElement): void;
					clearDuration(element: HTMLElement): void;
					onAfterEnter(element: HTMLElement): void;
				};
				template: string;
			};
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const BuilderTextContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		text: {
			type: StringConstructor;
			required: true;
		};
	}>, {}, {}, {
		formattedText(): string;
	}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		text: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		TextContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			text: {
				type: StringConstructor;
				required: true;
			};
		}>, {}, {}, {}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			text: {
				type: StringConstructor;
				required: true;
			};
		}>> & Readonly<{}>, {}, {}, {}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const SourceHandler: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		block: {
			type: ObjectConstructor;
			required: true;
		};
		messageId: {
			type: NumberConstructor;
			required: true;
		};
	}>, {
		hideTimeout: number;
	}, {
		showPopup: boolean;
		currentSource: SourceItem | null;
		bindElement: Element | null;
	}, {
		popupId(): string;
	}, {
		onClick(event: PointerEvent): void;
		onMouseOver(event: MouseEvent): void;
		onMouseLeave(): void;
		onPopupMouseEnter(): void;
		startHideTimer(): void;
		clearHideTimer(): void;
		getSourceForId(sourceId: string): SourceItem | null | undefined;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		block: {
			type: ObjectConstructor;
			required: true;
		};
		messageId: {
			type: NumberConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		SourcePopup: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
			id: {
				type: StringConstructor;
				required: true;
			};
			source: {
				type: BX.Vue3.PropType<SourceItem>;
				required: true;
			};
			bindElement: {
				type: BX.Vue3.PropType<HTMLElement>;
				required: true;
			};
		}>, {}, {}, {
			sourceItem(): SourceItem;
			popupConfig(): import("main.popup").PopupOptions;
			metaData(): SourceItem["metaData"] | null | void;
			title(): string;
			description(): string | null | undefined;
		}, {}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, ("close" | "mouseEnter" | "mouseLeave")[], "close" | "mouseEnter" | "mouseLeave", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
			id: {
				type: StringConstructor;
				required: true;
			};
			source: {
				type: BX.Vue3.PropType<SourceItem>;
				required: true;
			};
			bindElement: {
				type: BX.Vue3.PropType<HTMLElement>;
				required: true;
			};
		}>> & Readonly<{
			onClose?: ((...args: any[]) => any) | undefined;
			onMouseEnter?: ((...args: any[]) => any) | undefined;
			onMouseLeave?: ((...args: any[]) => any) | undefined;
		}>, {}, {}, {
			MessengerPopup: {
				name: string;
				provide(): import("main.core").JsonObject;
				props: {
					id: {
						type: StringConstructor;
						required: boolean;
					};
					config: {
						type: ObjectConstructor;
						required: boolean;
						default(): {};
					};
				};
				emits: string[];
				computed: {
					popupContainer(): string;
				};
				created(): void;
				mounted(): void;
				beforeUnmount(): void;
				methods: {
					getPopupInstance(): import("main.popup").Popup;
					getDefaultConfig(): import("main.popup").PopupOptions;
					getPopupConfig(): import("main.popup").PopupOptions;
					closePopup(): void;
					dragStart(): void;
					enableAutoHide(): void;
					disableAutoHide(): void;
					adjustPosition(): void;
				};
				template: string;
			};
		}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const BuilderContent: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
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
		messageBlocks(): Array<{
			type: string;
			text: string;
		}>;
		hasBlocks(): boolean;
		maxWidthStyles(): {
			maxWidth?: string;
		};
	}, {
		getComponentNameByType(type: string): BX.Vue3.Component | string;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, {}, string, BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
		dialogId: {
			type: StringConstructor;
			required: true;
		};
	}>> & Readonly<{}>, {}, {}, {
		SourceListButton: typeof SourceListButton;
		CardBlock: typeof CardBlock;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const AudioItem: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelFile>;
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>, {}, {}, {
		ProgressBarSize: () => Readonly<{
			S: "S";
			L: "L";
		}>;
		file(): BX.Messenger.v2.Model.ImModelFile;
	}, {
		onCancelClick(event: PointerEvent): void;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, "cancelClick"[], "cancelClick", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		item: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelFile>;
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>> & Readonly<{
		onCancelClick?: ((...args: any[]) => any) | undefined;
	}>, {}, {}, {
		AudioPlayer: typeof BX.Messenger.v2.Component.Elements.AudioPlayer;
		ProgressBar: typeof BX.Messenger.v2.Component.Elements.ProgressBar;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const BaseFileItem: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		id: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>, {}, {}, {
		ProgressBarSize: () => Readonly<{
			S: "S";
			L: "L";
		}>;
		OutlineIcons(): typeof BX.UI.IconSet.Outline;
		file(): BX.Messenger.v2.Model.ImModelFile;
		fileShortName(): string;
		fileSize(): string;
		iconClass(): string;
		canBeOpenedWithViewer(): boolean;
		viewerAttributes(): any;
		isLoaded(): boolean;
		imageStyles(): {
			backgroundImage: string;
		};
		hasPreview(): boolean;
	}, {
		download(): void;
		loc(phraseCode: string, replacements?: {
			[key: string]: string;
		}): string;
		openContextMenu(event: PointerEvent): void;
		onCancelClick(event: unknown): void;
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, ("cancelClick" | "openContextMenu")[], "cancelClick" | "openContextMenu", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		id: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
		messageId: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
	}>> & Readonly<{
		onCancelClick?: ((...args: any[]) => any) | undefined;
		onOpenContextMenu?: ((...args: any[]) => any) | undefined;
	}>, {}, {}, {
		ProgressBar: typeof BX.Messenger.v2.Component.Elements.ProgressBar;
		BIcon: typeof BX.UI.IconSet.BIcon;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;

	const VideoItem: BX.Vue3.DefineComponent<BX.Vue3.ExtractPropTypes<{
		id: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
		message: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
	}>, {}, {}, {
		messageItem(): BX.Messenger.v2.Model.ImModelMessage;
		file(): BX.Messenger.v2.Model.ImModelFile;
		autoplay(): boolean;
		canBeOpenedWithViewer(): boolean;
		viewerAttributes(): any;
		imageSize(): {
			width: string;
			height: string;
			"object-fit"?: string;
		};
		isLoaded(): boolean;
		isForward(): boolean;
	}, {
		download(): void;
		onCancelClick(event: unknown): void;
		getHandleStatus(): Array<string>;
		getStatusMap(): {
			[key: string]: {
				iconClass: string;
				labelText: string;
			};
		};
	}, BX.Vue3.ComponentOptionsMixin, BX.Vue3.ComponentOptionsMixin, "cancelClick"[], "cancelClick", BX.Vue3.PublicProps, Readonly<BX.Vue3.ExtractPropTypes<{
		id: {
			type: (NumberConstructor | StringConstructor)[];
			required: true;
		};
		message: {
			type: BX.Vue3.PropType<BX.Messenger.v2.Model.ImModelMessage>;
			required: true;
		};
	}>> & Readonly<{
		onCancelClick?: ((...args: any[]) => any) | undefined;
	}>, {}, {}, {
		DefaultVideoPlayer: typeof BX.Messenger.v2.Component.Elements.DefaultVideoPlayer;
		ProgressBar: typeof BX.Messenger.v2.Component.Elements.ProgressBar;
	}, {}, string, BX.Vue3.ComponentProvideOptions, true, {}, any>;
}
