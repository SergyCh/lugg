import {Dom, Type} from 'main.core';
import {BaseEvent, EventEmitter} from 'main.core.events';
import {RequestSender} from '../utility/request.sender';

type ListTypeItem = {
	NAME: string,
	VALUE: string
}

type FilterFieldValue = string | Array<string>;

type FilterFieldValues = {
	[fieldName: string]: FilterFieldValue
};

type ValueTypeField = {
	name: string,
	value: FilterFieldValue
}

type Params = {
	filterId: string,
	requestSender?: RequestSender
}

type PendingApplyFocus = {
	origin: HTMLElement,
	technicalTarget: ?HTMLElement,
	applyStarted: boolean,
	userMoved: boolean,
	stopTracking: null | (() => void)
};

export class Filter extends EventEmitter
{
	constructor(params: Params)
	{
		super(params);

		this.setEventNamespace('BX.Tasks.Scrum.Filter');

		this.filterId = params.filterId;
		this.requestSender = params.requestSender;

		this.searchFieldApplied = false;
		this.pendingApplyFocus = null;

		this.initUiFilterManager();
		this.bindHandlers();
	}

	initUiFilterManager()
	{
		/* eslint-disable */
		this.filterManager = BX.Main.filterManager.getById(this.filterId);
		/* eslint-enable */
	}

	bindHandlers()
	{
		EventEmitter.subscribe('BX.Main.Filter:beforeApply', this.onBeforeApplyFilter.bind(this));
		EventEmitter.subscribe('BX.Main.Filter:apply', this.onApplyFilter.bind(this));
	}

	onBeforeApplyFilter(event: BaseEvent): void
	{
		const [filterId] = event.getCompatData();
		if (this.filterId !== filterId || Type.isNil(this.pendingApplyFocus))
		{
			return;
		}

		if (this.pendingApplyFocus.applyStarted)
		{
			return;
		}

		this.pendingApplyFocus.applyStarted = true;
	}

	isSearchFieldApplied(): boolean
	{
		return this.searchFieldApplied;
	}

	getSearchContainer(): HTMLElement
	{
		return this.filterManager.getSearch().getContainer();
	}

	getSearchInput(): HTMLInputElement
	{
		return this.filterManager.getSearch().getInput();
	}

	getFilterManager()
	{
		return this.filterManager;
	}

	scrollToSearchContainer()
	{
		const filterSearchContainer = this.getSearchContainer();

		if (!this.isNodeInViewport(filterSearchContainer))
		{
			filterSearchContainer.scrollIntoView(true);
		}
	}

	onApplyFilter(event: BaseEvent)
	{
		const [filterId, values, filterInstance, promise, params] = event.getCompatData();

		if (filterInstance.getSearch().getSearchString())
		{
			this.searchFieldApplied = true;
		}
		else
		{
			this.searchFieldApplied = false;
		}

		if (this.filterId !== filterId)
		{
			return;
		}

		params.autoResolve = true;

		this.emit('applyFilter', {
			promise: promise
		});
	}

	addItemToListTypeField(name: string, item: ListTypeItem)
	{
		//todo set item to list after epic crud actions

		const fieldInstances = this.filterManager.getField(name);
		const fieldOptions = this.filterManager.getFieldByName(name);

		if (!fieldInstances || !fieldOptions)
		{
			return;
		}

		const found = fieldInstances.options.ITEMS.find((listItem) => listItem.NAME === item.NAME);
		if (!Type.isUndefined(found))
		{
			return;
		}

		fieldInstances.options.ITEMS.push(item);
		fieldOptions.ITEMS.push(item);

		const itemsNode = fieldInstances.node.querySelector('[data-name='+name+']');

		const items = Dom.attr(itemsNode, 'data-items');
		items.push(item);
		Dom.attr(itemsNode, 'data-items', items);
	}

	setValueToField(value: ValueTypeField)
	{
		this.#extendFilterFromCurrentFocus({[value.name]: value.value});
	}

	setValuesToField(values: ValueTypeField[])
	{
		this.#extendFilterFromCurrentFocus(
			values.reduce((res, value) => ({ ...res, [value.name]: value.value}), {})
		);
	}

	consumeApplyFocusOrigin(): ?HTMLElement
	{
		const pendingApplyFocus = this.pendingApplyFocus;
		this.#clearPendingApplyFocus(pendingApplyFocus);

		if (
			Type.isNil(pendingApplyFocus)
			|| !pendingApplyFocus.applyStarted
			|| pendingApplyFocus.userMoved
			|| document.activeElement !== pendingApplyFocus.technicalTarget
		)
		{
			return null;
		}

		return pendingApplyFocus.origin;
	}

	#extendFilterFromCurrentFocus(values: FilterFieldValues): void
	{
		this.#clearPendingApplyFocus();

		const activeElement = document.activeElement;
		const pendingApplyFocus: ?PendingApplyFocus = Type.isElementNode(activeElement)
			? {
				origin: activeElement,
				technicalTarget: null,
				applyStarted: false,
				userMoved: false,
				stopTracking: null,
			}
			: null;
		this.pendingApplyFocus = pendingApplyFocus;

		try
		{
			this.filterManager.getApi().extendFilter(values);
		}
		catch (error)
		{
			this.#clearPendingApplyFocus(pendingApplyFocus);

			throw error;
		}

		if (Type.isNil(pendingApplyFocus) || this.pendingApplyFocus !== pendingApplyFocus)
		{
			return;
		}

		if (!pendingApplyFocus.applyStarted || !Type.isElementNode(document.activeElement))
		{
			this.#clearPendingApplyFocus(pendingApplyFocus);

			return;
		}

		pendingApplyFocus.technicalTarget = document.activeElement;

		const onFocusIn = (event: FocusEvent) => {
			if (event.target !== pendingApplyFocus.technicalTarget)
			{
				pendingApplyFocus.userMoved = true;
			}
		};
		pendingApplyFocus.stopTracking = () => document.removeEventListener('focusin', onFocusIn);
		document.addEventListener('focusin', onFocusIn);
	}

	#clearPendingApplyFocus(pendingApplyFocus: ?PendingApplyFocus = this.pendingApplyFocus): void
	{
		if (Type.isNil(pendingApplyFocus) || this.pendingApplyFocus !== pendingApplyFocus)
		{
			return;
		}

		this.pendingApplyFocus = null;
		pendingApplyFocus.stopTracking?.();
	}

	getValueFromField(value: ValueTypeField): FilterFieldValue
	{
		const filterFieldsValues = this.filterManager.getFilterFieldsValues();
		return filterFieldsValues[value.name];
	}

	resetFilter()
	{
		this.filterManager.resetFilter();
	}

	applyFilter()
	{
		this.filterManager.applyFilter();
	}

	isNodeInViewport(element: HTMLElement): boolean
	{
		const rect = element.getBoundingClientRect();
		return (
			rect.top >= 0 &&
			rect.left >= 0 &&
			rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
			rect.right <= (window.innerWidth || document.documentElement.clientWidth)
		);
	}
}
