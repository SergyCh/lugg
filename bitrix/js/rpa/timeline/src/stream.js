import {Loc, Dom, Text, Event, Tag, Type, Reflection, Runtime, ajax as Ajax} from 'main.core';
import {Loader} from "main.loader";
import {Item} from './item';
import {History} from './history';
import {StageChange} from './stagechange';
import {FieldsChange} from './fieldschange';
import {TaskComplete} from './taskcomplete';

import 'main.date';

export class Stream
{
	constructor(params: {
		itemAddPullTag: ?string,
		items: ?Array,
		users: ?Object,
		nameFormat: ?string,
		pageSize: ?number,
		typeId: number,
		itemId: number,
	})
	{
		this.users = new Map();
		this.items = [];
		this.layout = {};
		this.dateSeparators = new Map();
		this.nameFormat = params.nameFormat;
		this.initItemClasses();
		this.currentPage = 1;
		if(Type.isPlainObject(params))
		{
			if(Type.isNumber(params.pageSize))
			{
				this.pageSize = params.pageSize;
			}
			if(!this.pageSize || this.pageSize <= 0)
			{
				this.pageSize = 20;
			}
			this.typeId = params.typeId;
			this.itemId = params.itemId;
			if(Type.isString(params.itemAddPullTag))
			{
				this.itemAddPullTag = params.itemAddPullTag;
			}
			if(Type.isPlainObject(params.users))
			{
				Object.keys(params.users).forEach((userId) =>
				{
					userId = Text.toInteger(userId);
					this.users.set(userId, params.users[userId])
				})
			}
			if(Type.isArray(params.items))
			{
				params.items.forEach((data) =>
				{
					const item = this.createItem(data);
					if(item)
					{
						this.addItem(item);
					}
				});
			}
		}
		this.initPull();
		this.bindEvents();

		this.progress = false;
	}

	initPull()
	{
		Event.ready(() =>
		{
			const Pull = BX.PULL;
			if(!Pull)
			{
				console.error('pull is not initialized');
				return;
			}
			if(this.itemAddPullTag)
			{
				Pull.subscribe({
					moduleId: 'rpa',
					command: this.itemAddPullTag,
					callback: this.onPullItemAdd.bind(this),
				});

				setInterval(() =>
				{
					Pull.extendWatch(this.itemAddPullTag);
				}, 900);
			}
		});
	}

	bindEvents()
	{
		this.onScrollHandler = Runtime.throttle(this.onScroll.bind(this), 100).bind(this);
		Event.ready(() =>
		{
			this.enableLoadOnScroll();
		});
	}

	initItemClasses()
	{
		this.itemClasses = new Map();
		this.itemClasses.set('item_create', History);
		this.itemClasses.set('stage_change', StageChange);
		this.itemClasses.set('fields_change', FieldsChange);
		this.itemClasses.set('task_complete', TaskComplete);

		const eventName = 'Rpa:Timeline:Stream:OnGetItemClasses';
		const itemClasses = [];
		Event.EventEmitter.emit(eventName, {
			itemClasses
		});
		if(Type.isArray(itemClasses))
		{
			itemClasses.forEach(({action, itemClassName}) =>
			{
				if(Type.isString(action))
				{
					let itemClass = null;
					if(Type.isString(itemClassName))
					{
						itemClass = Reflection.getClass(itemClassName);
					}
					else if(Type.isFunction(itemClassName))
					{
						itemClass = itemClassName;
					}
					if(Type.isFunction(itemClass))
					{
						this.itemClasses.set(action, itemClass);
					}
				}
			});
		}
	}

	createItem(data: {}): ?Item
	{
		const itemClassName = this.getItemClassName(data);
		const item = new itemClassName(data);
		if(item instanceof Item)
		{
			return item
				.setUserData(this.users)
				.setDateTimeOffset(this.getUserTimeZoneOffset())
				.setTimeFormat(this.getTimeFormat())
				.setNameFormat(this.nameFormat);
		}

		return null;
	}

	addItem(item: Item): Stream
	{
		if(item instanceof Item)
		{
			this.items.push(item);
		}

		return this;
	}

	getItems(): Array
	{
		return this.items;
	}

	getItem(id: string|number): ?Item
	{
		let result = null;
		let key = 0;
		while(true)
		{
			if(!this.items[key])
			{
				break;
			}
			const item = this.items[key];
			if(item.getId() === id)
			{
				result = item;
				break;
			}
			key++;
		}

		return result;
	}

	render(): Element
	{
		if(!this.layout.container)
		{
			this.layout.container = Tag.render`<div class="rpa-item-detail-stream-container"></div>`;
		}

		if(!this.layout.editor)
		{
			this.layout.container.appendChild(this.renderEditor());
		}

		if(!this.layout.content)
		{
			this.layout.content = Tag.render`<div class="rpa-item-detail-stream-content"></div>`;
			this.layout.container.appendChild(this.layout.content);
		}

		this.layout.content.appendChild(this.renderItems());

		return this.layout.container;
	}

	renderEditor(): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-section rpa-item-detail-stream-section-new rpa-item-detail-stream-section-disabled">
			<div class="rpa-item-detail-stream-section-icon"></div>
			<div class="rpa-item-detail-stream-section-content">
				<div class="rpa-item-detail-stream-section-new-header">
					<a class="rpa-item-detail-stream-section-new-action rpa-item-detail-stream-section-new-action-active" href="#">${Loc.getMessage('RPA_TIMELINE_EDITOR_COMMENT')}</a>
				</div>
				<div class="rpa-item-detail-stream-section-new-detail">
					<textarea rows="1" class="rpa-item-detail-stream-section-new-comment-textarea" placeholder="${Loc.getMessage('RPA_TIMELINE_EDITOR_COMMENT_PLACEHOLDER')}"></textarea>
					<div class="rpa-item-detail-stream-section-new-comment-btn-container">
						<button class="ui-btn ui-btn-xs ui-btn-primary">${Loc.getMessage('RPA_TIMELINE_EDITOR_COMMENT_SEND')}</button>
						<span class="ui-btn ui-btn-xs ui-btn-link">${Loc.getMessage('RPA_TIMELINE_EDITOR_COMMENT_CANCEL')}</span>
					</div>
				</div>
			</div>
		</div>`;
	}

	renderItems(): Element
	{
		if(!this.layout.itemsContainer)
		{
			this.layout.itemsContainer = Tag.render`<div class="rpa-item-detail-stream-container-list"></div>`;
		}

		const lastItem = this.items[this.items.length - 1];
		this.items.forEach((item: Item) =>
		{
			item.setIsLast((item === lastItem));
			if(!item.isRendered())
			{
				const day = this.constructor.getDayFromDate(item.getCreatedTime());
				if(!this.getDateSeparator(day))
				{
					const dateSeparator = this.createDateSeparator(day);
					Dom.append(dateSeparator, this.layout.itemsContainer);
				}
				Dom.append(item.render(), this.layout.itemsContainer);
			}
		});

		return this.layout.itemsContainer;
	}

	getDateSeparator(day: string): ?Element
	{
		return this.dateSeparators.get(day);
	}

	createDateSeparator(day: string): Element
	{
		const separator = this.renderDateSeparator(day);
		this.dateSeparators.set(day, separator);

		return separator;
	}

	static getDayFromDate(date: Date): ?string
	{
		if(date instanceof Date)
		{
			if(Stream.isToday(date))
			{
				return BX.date.format('today');
			}

			return BX.date.format('d F Y', date);
		}

		return null;
	}

	static isToday(date: Date): boolean
	{
		return (BX.date.format('d F Y', date) === BX.date.format('d F Y'));
	}

	renderDateSeparator(day: string): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-section rpa-item-detail-stream-section-history-label">
			<div class="rpa-item-detail-stream-section-content">
				<div class="rpa-item-detail-stream-history-text">${day}</div>
			</div>
		</div>`;
	}

	getItemClassName(data: {
		action: ?string,
		itemClassName: ?string
	}): ?Function
	{
		let itemClassName = null;
		if(Type.isPlainObject(data) && Type.isString(data.itemClassName))
		{
			itemClassName = data.itemClassName;
		}

		if(itemClassName)
		{
			itemClassName = Reflection.getClass(itemClassName);
		}
		if(!Type.isFunction(itemClassName))
		{
			if(Type.isPlainObject(data) && Type.isString(data.action))
			{
				itemClassName = this.itemClasses.get(data.action);
			}
			if(!itemClassName)
			{
				itemClassName = History;
			}
		}

		return itemClassName;
	}

	onPullItemAdd(params: {
		timeline: ?Object
	})
	{
		if(Type.isPlainObject(params.timeline))
		{
			const item = this.createItem(params.timeline);
			if(item)
			{
				if(this.getItem(item.getId()))
				{
					return;
				}
				this.items.unshift(item);
				const day = this.constructor.getDayFromDate(item.getCreatedTime());
				if(day)
				{
					if(this.getDateSeparator(day))
					{
						Dom.insertAfter(item.render(), this.getDateSeparator(day));
					}
					else
					{
						const separator = this.createDateSeparator(day);
						Dom.prepend(separator, this.layout.itemsContainer);
						Dom.prepend(item.render(), this.layout.itemsContainer);
					}
				}
			}
		}
	}

	getUserTimeZoneOffset(): number
	{
		if(!this.userTimeZoneOffset)
		{
			this.userTimeZoneOffset = Text.toInteger(Loc.getMessage('USER_TZ_OFFSET'));
		}

		return this.userTimeZoneOffset;
	}

	getTimeFormat(): string
	{
		if(!this.timeFormat)
		{
			const datetimeFormat = Loc.getMessage("FORMAT_DATETIME").replace(/:SS/, "");
			const dateFormat = Loc.getMessage("FORMAT_DATE");
			this.timeFormat = BX.date.convertBitrixFormat(datetimeFormat.trim().replace(dateFormat, ""));
		}

		return this.timeFormat;
	}

	startProgress()
	{
		this.progress = true;
		if(!this.getLoader().isShown())
		{
			const lastItem = this.items[this.items.length - 1];
			if(lastItem && lastItem.isRendered())
			{
				this.getLoader().show(lastItem.getContainer());
			}
			else
			{
				this.getLoader().show(this.layout.container);
			}
		}
	}

	stopProgress()
	{
		this.progress = false;
		this.getLoader().hide();
	}

	isProgress()
	{
		return (this.progress === true);
	}

	getLoader()
	{
		if(!this.loader)
		{
			this.loader = new Loader({size: 150});
		}

		return this.loader;
	}

	enableLoadOnScroll()
	{
		Event.bind(window, 'scroll', this.onScrollHandler);
	}

	disableLoadOnScroll()
	{
		Event.unbind(window, 'scroll', this.onScrollHandler);
	}

	onScroll()
	{
		if(this.isProgress())
		{
			return;
		}
		const lastItem = this.items[this.items.length - 1];
		if(!lastItem)
		{
			this.disableLoadOnScroll();
			return;
		}
		if(!lastItem.isRendered())
		{
			return;
		}
		const pos = lastItem.getContainer().getBoundingClientRect();
		if(pos.top <= document.documentElement.clientHeight)
		{
			this.loadItems()
		}
	}

	loadItems()
	{
		if(this.isProgress())
		{
			return;
		}
		this.startProgress();
		this.currentPage++;
		Ajax.runAction('rpa.timeline.listForItem', {
			analyticsLabel: 'rpaItemDetaulTimelineLoadOnScroll',
			data: {
				typeId: this.typeId,
				itemId: this.itemId,
			},
			navigation: {
				page: this.currentPage,
				size: this.pageSize,
			}
		}).then((response) =>
		{
			this.stopProgress();
			const items = response.data.timeline;
			if(Type.isArray(items))
			{
				if(items.length <= 0)
				{
					this.disableLoadOnScroll();
				}
				else
				{
					items.forEach((itemData) =>
					{
						const item = this.createItem(itemData);
						if(item)
						{
							this.addItem(item);
						}
						this.renderItems();
					})
				}
			}
			else
			{
				this.disableLoadOnScroll();
			}
		}).catch((response) =>
		{
			this.stopProgress();
			this.disableLoadOnScroll();
		});
	}
}