import {Type, Tag, Loc} from 'main.core';
import {Item} from './item';

export class History extends Item
{
	renderContainer(): Element
	{
		const container = super.renderContainer();
		if(this.isScopeAutomation())
		{
			container.classList.add('rpa-item-detail-stream-section-icon-robot');
		}
		else
		{
			container.classList.add('rpa-item-detail-stream-section-info');
		}

		return container;
	}

	renderHeader(): ?Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-content-header">
			<div class="rpa-item-detail-stream-content-title">
				<span class="rpa-item-detail-stream-content-title-text">${this.getTitle()}</span>
				<span class="rpa-item-detail-stream-content-title-time">${this.formatTime(this.getCreatedTime())}</span>
			</div>
			${this.renderHeaderUser(this.getUserId())}
		</div>`
	}

	renderStageChangeTitle(): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-content-title">
			<span class="rpa-item-detail-stream-content-title-text">${Loc.getMessage('RPA_TIMELINE_STAGE_CHANGE_SUBTITLE')}</span>
		</div>`;
	}

	renderStageChange(): ?Element
	{
		const stageFrom = this.getStageFrom();
		const stageTo = this.getStageTo();

		if(stageFrom && stageTo)
		{
			return Tag.render`<div class="rpa-item-detail-stream-content-detail-info">
				<span class="rpa-item-detail-stream-content-detail-info-status">${stageFrom.name}</span>
				<span class="rpa-item-detail-stream-content-detail-info-separator"></span>
				<span class="rpa-item-detail-stream-content-detail-info-status">${stageTo.name}</span>
			</div>`;
		}

		return null;
	}

	getStageFrom(): ?{id: ?number, name: ?string}
	{
		if(Type.isPlainObject(this.data.stageFrom))
		{
			return this.data.stageFrom;
		}

		return null;
	}

	getStageTo(): ?{id: ?number, name: ?string}
	{
		if(Type.isPlainObject(this.data.stageTo))
		{
			return this.data.stageTo;
		}

		return null;
	}

	getFields(): ?Array
	{
		if(Type.isArray(this.data.fields))
		{
			return this.data.fields;
		}

		return null;
	}

	renderFieldsChange(): ?Element
	{
		const fields = this.getFields();
		if(fields)
		{
			const list = [];
			fields.forEach((field) =>
			{
				list.push(Tag.render`<div class="rpa-item-detail-stream-content-detail-field">${field.title}</div>`);
			});

			return Tag.render`<div class="rpa-item-detail-stream-content-detail-info">
				${list}
			</div>`;
		}

		return null;
	}

	renderFieldsChangeTitle(): Element
	{
		return Tag.render`<div class="rpa-item-detail-stream-content-title">
			<span class="rpa-item-detail-stream-content-title-text">${Loc.getMessage('RPA_TIMELINE_STAGE_CHANGE_SUBTITLE')}</span>
		</div>`;
	}
}