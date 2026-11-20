/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_popup, main_core) {
	'use strict';

	class OrderType {
		static ASC = 'asc';
		static DESC = 'desc';
	}

	class KanbanMenu {
		#mainMenu;
		#mainItem;
		static SELECTED = 'menu-popup-item-accept';
		static DESELECTED = 'menu-popup-item-none';
		constructor(item) {
			this.#mainItem = item;
			this.#mainMenu = this.#mainItem.getMenuWindow();
		}
		select(item) {
			main_core.Dom.removeClass(item.layout.item, KanbanMenu.DESELECTED);
			main_core.Dom.addClass(item.layout.item, KanbanMenu.SELECTED);
		}
		deselect(item) {
			main_core.Dom.removeClass(item.layout.item, KanbanMenu.SELECTED);
			main_core.Dom.addClass(item.layout.item, KanbanMenu.DESELECTED);
		}
		deselectAll() {
			this.getItems().forEach(element => {
				this.deselect(element);
			});
		}
		deselectSubItems() {
			this.getSubItems().forEach(element => {
				this.deselect(element);
			});
		}
		isCustomSortEnabled() {
			const items = this.getItems();
			const ascSort = items.find(item => item.params?.type === 'sub' && item.params?.order === OrderType.ASC);
			const descSort = items.find(item => item.params?.type === 'sub' && item.params?.order === OrderType.DESC);
			return Boolean(ascSort) && Boolean(descSort);
		}
		addItemsFromItemParams(onSelectCallback) {
			this.#mainItem.params.forEach(subItem => {
				subItem.params = BX.parseJSON(subItem.params);
				if (subItem.params?.order) {
					subItem.onclick = onSelectCallback;
				}
				this.#mainMenu.addMenuItem(subItem);
			});
		}
		removeSubItems() {
			this.getSubItems().forEach(subItem => {
				this.#mainMenu.removeMenuItem(subItem.getId());
			});
		}
		getSubItems() {
			return this.getItems().filter(element => element.params?.type === 'sub');
		}
		getItems() {
			return this.#mainMenu.getMenuItems();
		}
		find(order = '') {
			return this.getItems().find(element => element.params?.order === order);
		}
	}

	class KanbanAjaxComponent {
		#ajaxComponentPath;
		#ajaxComponentParams;
		constructor(parameters = {}) {
			this.#ajaxComponentPath = parameters?.ajaxComponentPath;
			this.#ajaxComponentParams = parameters?.ajaxComponentParams;
		}
		getPath() {
			return this.#ajaxComponentPath;
		}
		getParams() {
			return this.#ajaxComponentParams;
		}
	}

	class KanbanRequestSender {
		#ajaxComponent;
		constructor() {
			this.#init();
		}
		setOrder(order = '') {
			BX.ajax.runComponentAction('bitrix:tasks.kanban', 'setNewTaskOrder', {
				mode: 'class',
				data: {
					order: order,
					params: this.#ajaxComponent.getParams()
				}
			}).then(response => {
				const data = response.data;
				BX.onCustomEvent(this, 'onTaskSortChanged', [data]);
			});
		}
		#init() {
			this.#ajaxComponent = BX.Tasks.KanbanAjaxComponent.Parameters;
		}
	}

	class KanbanSort {
		#kanbanMenu;
		#requestSender;
		constructor() {
			this.#bindMethods();
		}
		static getInstance() {
			return new this();
		}
		enableCustomSort(event, item) {
			this.#requestSender = new KanbanRequestSender();
			this.#kanbanMenu = new KanbanMenu(item);
			if (this.#kanbanMenu.isCustomSortEnabled()) {
				return;
			}
			this.#kanbanMenu.addItemsFromItemParams(this.selectCustomOrder.bind(this));
			this.#kanbanMenu.deselectAll();
			this.#kanbanMenu.select(item);
			const selectedItem = this.#kanbanMenu.find(OrderType.DESC);
			this.#kanbanMenu.select(selectedItem);
			this.#setOrder(selectedItem);
		}
		disableCustomSort(event, item) {
			this.#requestSender = new KanbanRequestSender();
			this.#kanbanMenu = new KanbanMenu(item);
			if (!this.#kanbanMenu.isCustomSortEnabled()) {
				return;
			}
			this.#kanbanMenu.removeSubItems();
			this.#kanbanMenu.deselectAll();
			this.#kanbanMenu.select(item);
			this.#setOrder(item);
		}
		selectCustomOrder(event, item) {
			this.#requestSender = new KanbanRequestSender();
			this.#kanbanMenu = new KanbanMenu(item);
			if (!this.#kanbanMenu.isCustomSortEnabled()) {
				return;
			}
			this.#kanbanMenu.deselectSubItems();
			this.#kanbanMenu.select(item);
			this.#setOrder(item);
		}
		#bindMethods() {
			this.enableCustomSort = this.enableCustomSort.bind(this);
			this.disableCustomSort = this.disableCustomSort.bind(this);
			this.selectCustomOrder = this.selectCustomOrder.bind(this);
		}
		#setOrder(item) {
			const order = item?.params?.order || '';
			this.#requestSender.setOrder(order);
		}
	}

	exports.KanbanAjaxComponent = KanbanAjaxComponent;
	exports.KanbanSort = KanbanSort;

})(this.BX.Tasks = this.BX.Tasks || {}, BX.Main, BX);
//# sourceMappingURL=kanban-sort.bundle.js.map
