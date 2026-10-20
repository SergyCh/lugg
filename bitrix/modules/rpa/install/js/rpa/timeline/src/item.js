import {Text, Tag, Type} from 'main.core';

import 'main.date';

export class Item
{
	constructor(params: {
		id: number|string,
		action: ?string,
		itemClassName: ?string,
		title: ?string,
		description: ?string,
		createdTimestamp: ?number,
		userId: number,
		data: ?{
			item: ?{name: ?string},
			stageFrom: ?{id: ?number, name: ?string},
			stageTo: ?{id: ?number, name: ?string},
			task: ?{id: ?number, title: ?string, description: ?string},
			fields: ?Array,
			scope: ?string,
		},
	})
	{
		this.id = params.id;
		this.createdTimestamp = null;
		this.action = '';
		this.title = '';
		this.description = '';
		this.userId = params.userId;
		this.data = {};
		if(Type.isPlainObject(params))
		{
			if(Type.isString(params.action))
			{
				this.action = params.action;
			}
			if(Type.isString(params.title))
			{
				this.title = params.title;
			}
			if(Type.isString(params.description))
			{
				this.description = params.description;
			}
			if(Type.isNumber(params.createdTimestamp))
			{
				this.createdTimestamp = params.createdTimestamp;
			}
			if(Type.isPlainObject(params.data))
			{
				this.data = params.data;
			}
		}
		this.layout = {};
		this.offset = 0;
		this.timeFormat = 'H:M';
		this.nameFormat = '';
		this.users = new Map();
		this.isLast = false;
	}

	setIsLast(isLast: boolean): Item
	{
		this.isLast = isLast;
		if(this.isRendered())
		{
			if(this.isLast)
			{
				this.getContainer().classList.add('rpa-item-detail-stream-section-last');
			}
			else
			{
				this.getContainer().classList.remove('rpa-item-detail-stream-section-last');
			}
		}
	}

	setUserData(users: ?Map): Item
	{
		if(users)
		{
			this.users = users;
		}

		return this;
	}

	setDateTimeOffset(offset: number): Item
	{
		if(Type.isInteger(offset))
		{
			this.offset = offset;
		}

		return this;
	}

	setTimeFormat(timeFormat: string): Item
	{
		if(Type.isString(timeFormat))
		{
			this.timeFormat = timeFormat;
		}

		return this;
	}

	setNameFormat(nameFormat: string): Item
	{
		if(Type.isString(nameFormat))
		{
			this.nameFormat = nameFormat;
		}

		return this;
	}

	getContainer(): ?Element
	{
		return this.layout.container;
	}

	isRendered(): boolean
	{
		return Type.isDomNode(this.getContainer());
	}

	getCreatedTime(): ?Date
	{
		if(this.createdTimestamp > 0)
		{
			this.createdTimestamp = Text.toInteger(this.createdTimestamp);
			return new Date(this.createdTimestamp + (1000 * this.offset));
		}

		return null;
	}

	formatTime(time): string
	{
		return BX.date.format(this.timeFormat, time);
	}

	getId(): string|number
	{
		return this.id;
	}

	getTitle(): ?string
	{
		return this.title;
	}

	getUserId(): number
	{
		return Text.toInteger(this.userId);
	}

	getScope(): ?string
	{
		if(Type.isString(this.data.scope))
		{
			return this.data.scope;
		}

		return null;
	}

	isScopeManual(): boolean
	{
		const scope = this.getScope();
		return (!scope || scope === 'manual');
	}

	isScopeAutomation(): boolean
	{
		return (this.getScope() === 'automation');
	}

	isScopeTask(): boolean
	{
		return (this.getScope() === 'task');
	}

	isScopeRest(): boolean
	{
		return (this.getScope() === 'rest');
	}

	render(): Element
	{
		this.layout.container = this.renderContainer();

		this.layout.container.appendChild(this.renderIcon());
		this.layout.container.appendChild(this.renderContent());

		return this.layout.container;
	}

	renderContainer(): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-section ${(this.isLast ? 'rpa-item-detail-stream-section-last' : '')}"></div>`;
	}

	renderContent(): Element
	{
		this.layout.content = Tag.render`<div class="rpa-item-detail-stream-section-content">${this.renderDescription()}</div>`;

		return this.layout.content;
	}

	renderDescription(): Element
	{
		this.layout.description = Tag.render`<div class="rpa-item-detail-stream-content-event"></div>`;

		let header = this.renderHeader();
		if(header)
		{
			this.layout.description.appendChild(header);
		}

		this.layout.description.appendChild(this.renderMain());

		return this.layout.description;
	}

	renderHeader(): ?Element
	{
		return null;
	}

	renderHeaderUser(userId: ?number, size: ?number = 21): Element
	{
		userId = Text.toInteger(userId);
		let userData = {
			link: 'javascript: void(0)',
			fullName: '',
			photo: null,
		};
		if(userId > 0)
		{
			userData = this.users.get(userId);
		}

		return Tag.render`<a class="rpa-item-detail-stream-content-employee" href="${userData.link}" target="_blank" title="${userData.fullName}" ${userData.photo ? 'style="background-image: url(\'' + userData.photo + '\'); background-size: ' + size + 'px;"' : ''}></a>`;
	}

	renderMain(): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-content-detail">${this.description}</div>`;
	}

	renderIcon(): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-section-icon"></div>`;
	}

	getItem(): ?{name: ?string}
	{
		if(Type.isPlainObject(this.data.item))
		{
			return this.data.item;
		}

		return null;
	}
}