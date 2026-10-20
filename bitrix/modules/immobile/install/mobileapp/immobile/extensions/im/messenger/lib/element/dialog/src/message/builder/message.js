/**
 * @module im/messenger/lib/element/dialog/message/builder/message
 */
jn.define('im/messenger/lib/element/dialog/message/builder/message', (require, exports, module) => {
	const { Type } = require('type');
	const { clone } = require('utils/object');
	const { Color, Indent } = require('tokens');
	const { Icon } = require('assets/icons');
	const { Loc } = require('im/messenger/loc');
	const { Theme } = require('im/lib/theme');
	const {
		MessageType,
		MessageComponent,
		BuilderBlockType,
		BuilderButtonDesignMap,
		FileType,
	} = require('im/messenger/const');
	const { Image } = require('im/messenger/lib/element/dialog/message/element/image/image');
	const { Video } = require('im/messenger/lib/element/dialog/message/element/video/video');
	const { MessageHelper } = require('im/messenger/lib/helper');
	const { serviceLocator } = require('im/messenger/lib/di/service-locator');
	const { CustomMessage } = require('im/messenger/lib/element/dialog/message/custom/message');

	const AI_ASSISTANT_COLOR_TOKEN = 'ai-assistant';

	const AI_ASSISTANT_GRADIENT = {
		colors: [
			Color.bgBitrixGptGradient5.toHex(),
			Color.bgBitrixGptGradient4.toHex(),
			Color.bgBitrixGptGradient3.toHex(),
			Color.bgBitrixGptGradient2.toHex(),
			Color.bgBitrixGptGradient1.toHex(),
		],
		positions: [0.0167, 0.2182, 0.5244, 0.7641, 0.9721],
		angle: 264,
	};

	const AI_ASSISTANT_MY_MESSAGE_COLOR = Color.baseWhiteFixed.toHex();

	const MY_MESSAGE_COLOR_BLOCK_TYPES = new Set([
		BuilderBlockType.title,
		BuilderBlockType.orderedList,
		BuilderBlockType.unorderedList,
	]);

	/** @type {Record<string, string>} */
	const BuilderColorMap = {
		base: Color.base1.toHex(),
		primary: Color.chatMyPrimary2.toHex(),
		secondary: Color.base2.toHex(),
		alert: Color.accentMainAlert.toHex(),
		success: Color.accentSoftElementGreen.toHex(),
		tertiary: Color.base3.toHex(),
	};

	/** @type {Record<string, string>} */
	const BuilderMyMessageColorMap = {
		base: Color.base1.toHex(),
		primary: Color.chatMyPrimary2.toHex(),
		secondary: Color.chatOtherBase1_1.toHex(),
		alert: Color.chatMyChannelAlert.toHex(),
		success: Color.chatMyColorShade.toHex(),
		tertiary: Color.chatOtherBase1_2.toHex(),
	};

	/** @type {Record<string, string>} */
	const BuilderBackgroundColorMap = {
		plain: Color.chatOtherMessage1.toHex(),
	};


	/**
	 * @class BuilderMessage
	 */
	class BuilderMessage extends CustomMessage
	{
		/**
		 * @param {MessagesModelState} modelMessage
		 * @param {CreateMessageOptions|{}} options
		 */
		constructor(modelMessage, options = {})
		{
			super(modelMessage, options);
			/** @type {BuilderConfig|{}} */
			this.builder = {};
			this.mediaList = [];

			this.setMessage(modelMessage.text, options);
			this.#prepareBuilder(modelMessage);
		}

		/**
		 * @return {DialogWidgetItem}
		 */
		toDialogWidgetItem()
		{
			const item = {
				...super.toDialogWidgetItem(),
				builder: this.#getBuilderWithoutSource(),
			};

			if (this.mediaList.length > 0)
			{
				item.mediaList = this.mediaList;
			}

			return item;
		}

		#getBuilderWithoutSource()
		{
			if (!this.builder?.blocks)
			{
				return this.builder;
			}

			return {
				...this.builder,
				blocks: this.builder.blocks.map(({ sources, ...block }) => block),
			};
		}

		/**
		 * @param {MessagesModelState} modelMessage
		 */
		#prepareBuilder(modelMessage)
		{
			const store = serviceLocator.get('core').getStore();
			const builder = modelMessage.builder ?? store.getters['messagesModel/builderModel/getByMessageId'](modelMessage.id);
			this.builder = clone(builder);

			this.#resolveBlockColors();
			this.#addUnsupportedBlockStub();
			this.#addSourceButton();
			this.#convertCardButtons();
			this.#prepareMediaList();
			this.#applyBackground();
		}

		#applyBackground()
		{
			const backgroundColor = BuilderBackgroundColorMap[this.builder?.background];
			if (backgroundColor)
			{
				this.setIsBackgroundOn(true);
				this.setBackgroundColor(backgroundColor);
			}
		}

		#prepareMediaList()
		{
			const messageHelper = MessageHelper.createById(this.id);
			const files = messageHelper.getBuilderMediaFiles();

			this.mediaList = [];
			for (const file of files)
			{
				if (file.type === FileType.image)
				{
					this.mediaList.push(Image.createByFileModel(file).toMessageFormat());
				}
				else if (file.type === FileType.video)
				{
					this.mediaList.push(Video.createByFileModel(file).toMessageFormat());
				}
			}
		}

		#resolveBlockColors()
		{
			if (!this.builder?.blocks)
			{
				return;
			}

			const isMyDarkMessage = this.me && Theme.getInstance().getId() === 'dark';
			this.builder.blocks = BuilderMessage.resolveColors(this.builder.blocks, isMyDarkMessage);
		}

		/**
		 * @param {Array<BaseBuilderBlockType>} blocks
		 * @param {boolean} [isMe=false]
		 * @return {Array<BaseBuilderBlockType>}
		 */
		static resolveColors(blocks, isMe = false)
		{
			return blocks.map((block) => BuilderMessage.#resolveColorToken(block, isMe));
		}

		/**
		 * @param {object} target
		 * @param {boolean} isMe
		 * @param {boolean} useMyColorMap
		 * @return {object}
		 */
		static #resolveColor(target, isMe, useMyColorMap)
		{
			if (!target.color)
			{
				return target;
			}

			const colorMap = useMyColorMap ? BuilderMyMessageColorMap : BuilderColorMap;
			const resolved = { ...target };
			if (resolved.color === AI_ASSISTANT_COLOR_TOKEN)
			{
				delete resolved.color;
				if (isMe)
				{
					resolved.color = AI_ASSISTANT_MY_MESSAGE_COLOR;
				}
				else
				{
					resolved.colorGradient = AI_ASSISTANT_GRADIENT;
				}
			}
			else if (colorMap[resolved.color])
			{
				resolved.color = colorMap[resolved.color];
			}

			return resolved;
		}

		/**
		 * @param {BaseBuilderBlockType} block
		 * @param {boolean} isMe
		 * @return {BaseBuilderBlockType}
		 */
		static #resolveColorToken(block, isMe)
		{
			const useMyColorMap = isMe && MY_MESSAGE_COLOR_BLOCK_TYPES.has(block.type);
			const resolved = BuilderMessage.#resolveColor(block, isMe, useMyColorMap);

			if (resolved.icon?.color)
			{
				resolved.icon = BuilderMessage.#resolveColor(resolved.icon, isMe, useMyColorMap);
			}

			if (Type.isArrayFilled(resolved.elements))
			{
				resolved.elements = resolved.elements.map((element) => {
					const resolvedElement = BuilderMessage.#resolveColor(element, isMe, useMyColorMap);
					if (resolvedElement.icon?.color)
					{
						resolvedElement.icon = BuilderMessage.#resolveColor(resolvedElement.icon, isMe, useMyColorMap);
					}

					return resolvedElement;
				});
			}

			return resolved;
		}

		/**
		 * @param {string} design
		 * @return {string}
		 */
		static #resolveButtonDesign(design)
		{
			return BuilderButtonDesignMap[design] ?? 'filled';
		}

		#convertCardButtons()
		{
			if (!Type.isArrayFilled(this.builder?.blocks))
			{
				return;
			}

			this.builder.blocks = this.builder.blocks.map((block) => {
				if (block.type !== 'card' || !Type.isArrayFilled(block.buttons))
				{
					return block;
				}

				return {
					...block,
					buttons: block.buttons.map((row, rowIndex) => {
						return row.map((button, buttonIndex) => ({
							...button,
							id: `${block.id}-${rowIndex}-${buttonIndex}`,
							text: button.title || '',
							design: BuilderMessage.#resolveButtonDesign(button.design),
							height: Indent.S.getName(),
							disabled: button.isDisabled ?? false,
							hasLoader: button.isLoading ?? false,
						}));
					}),
				};
			});
		}

		#addUnsupportedBlockStub()
		{
			const text = Loc.getMessage('IMMOBILE_BUILDER_MESSAGE_UNSUPPORTED_BLOCK_STUB_TEXT');

			const coloredText = `[color=${Color.accentMainAlert.toHex()}]${text}[/color]`;

			let url = 'https://play.google.com/store/apps/details?id=com.bitrix24.android';
			if (Application.getPlatform() === 'ios')
			{
				url = 'https://apps.apple.com/ru/app/bitrix24/id561683423';
			}

			this.builder.unsupportedBlock = {
				text: `[url=${url}]${coloredText}[/url]`,
				iconColor: Color.accentMainAlert.toHex(),
			};
		}

		#addSourceButton()
		{
			const hasSources = this.builder.blocks?.some((block) => block.sources);
			if (!hasSources)
			{
				return;
			}

			this.builder.sourceButton = {
				icon: Icon.EARTH.getIconName(),
				text: Loc.getMessage('IMMOBILE_BUILDER_MESSAGE_SOURCE_BUTTON_TEXT'),
			};
		}

		/**
		 * @abstract
		 * @return {string}
		 */
		static getComponentId()
		{
			return MessageComponent.builderMessage;
		}

		/**
		 * @abstract
		 * @return {object | undefined}
		 */
		get metaData()
		{
			return {};
		}

		/**
		 * @abstract
		 * @return {string}
		 */
		getType()
		{
			return MessageType.builder;
		}

		/** @override */
		getComponentParams()
		{
			return this.getModelMessage()?.params?.COMPONENT_PARAMS ?? {};
		}
	}

	module.exports = {
		BuilderMessage,
	};
});
