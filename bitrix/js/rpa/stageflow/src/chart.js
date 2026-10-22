import {Text, Dom, Tag, Type} from 'main.core';
import {Stage} from "./stage";

export class Chart
{
	backgroundColor;
	container;
	currentStage = 0;
	stages;
	isActive = false;
	onStageChange;

	constructor(params: {
		backgroundColor: string,
		currentStage: number,
		isActive: boolean,
		onStageChange: ?Function
	}, stages = [])
	{
		if(Type.isPlainObject(params))
		{
			if(Type.isString(params.backgroundColor) && params.backgroundColor.length === 6)
			{
				this.backgroundColor = params.backgroundColor;
			}
			if(params.currentStage)
			{
				this.currentStage = Text.toInteger(params.currentStage);
			}
			if(Type.isBoolean(params.isActive))
			{
				this.isActive = params.isActive;
			}
			if(Type.isFunction(params.onStageChange))
			{
				this.onStageChange = params.onStageChange;
			}
		}
		if(Type.isArray(stages))
		{
			this.fillStages(stages);
		}
		if(!this.currentStage && this.stages.length > 0)
		{
			this.currentStage = this.stages.keys().next().value;
		}
	}

	setCurrentStageId(stageId: number): Chart
	{
		this.currentStage = Text.toInteger(stageId);
		let isFilled = (this.currentStage > 0);
		this.stages.forEach((stage) =>
		{
			stage.isFilled = isFilled;
			if(!isFilled)
			{
				stage.removeBackLight();
			}
			else
			{
				stage.addBackLight(stage.getColor());
			}
			if(isFilled && stage.getId() === this.currentStage)
			{
				isFilled = false;
			}
			stage.render();
		});
		return this;
	}

	fillStages(stages: Array)
	{
		let isFilled = (this.currentStage > 0);
		this.stages = new Map();
		stages.forEach((data) =>
		{
			data.isFilled = isFilled;
			data.backgroundColor = this.backgroundColor;
			data.events = {
				onMouseEnter: this.onStageMouseHover.bind(this),
				onMouseLeave: this.onStageMouseLeave.bind(this),
				onClick: this.onStageClick.bind(this),
			};
			const stage = Stage.create(data);
			if(stage)
			{
				this.stages.set(stage.getId(), stage);
			}
			if(isFilled && stage.getId() === this.currentStage)
			{
				isFilled = false;
			}
		});
	}

	getStages(): Map
	{
		return this.stages;
	}

	getStageById(id: number): ?Stage
	{
		return this.stages.get(id);
	}

	render(): Element
	{
		const container = this.renderContainer();

		this.getStages().forEach((stage) =>
		{
			container.appendChild(stage.render());
		});

		return container;
	}

	renderContainer(): Element
	{
		if(this.container)
		{
			Dom.clean(this.container);
			return this.container;
		}

		this.container = Tag.render`<div class="rpa-stageflow-container"></div>`;

		return this.container;
	}

	onStageMouseHover(stage: Stage)
	{
		if(!this.isActive)
		{
			return;
		}
		for(let [id, currentStage] of this.stages)
		{
			currentStage.addBackLight(stage.getColor());
			if(id === stage.getId())
			{
				break;
			}
		}
	}

	onStageMouseLeave(stage: Stage)
	{
		if(!this.isActive)
		{
			return;
		}
		for(let [id, currentStage] of this.stages)
		{
			currentStage.removeBackLight();
			if(id === stage.getId())
			{
				break;
			}
		}
	}

	onStageClick(stage: Stage)
	{
		if(!this.isActive)
		{
			return;
		}
		if(stage.getId() !== this.currentStage && Type.isFunction(this.onStageChange))
		{
			this.onStageChange(stage);
		}
	}
}