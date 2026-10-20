(function() {

	"use strict";

	/**
	 * @namespace BX.Disk.Model
	 */
	BX.namespace("BX.Disk.Model");

	/**
	 *
	 * @param {object} parameters
	 * @extends {BX.Disk.Model.Item}
	 * @constructor
	 */
	BX.Disk.Model.SharingItem = function(parameters)
	{
		BX.Disk.Model.Item.apply(this, arguments);

		this.templateId = this.templateId || 'sharing-item';
		this.surfaceId = parameters.surfaceId || '';
		this.selectorId = parameters.selectorId || '';
		this.rightsMenu = null;
	};

	BX.Disk.Model.SharingItem.prototype =
	{
		__proto__: BX.Disk.Model.Item.prototype,
		constructor: BX.Disk.Model.SharingItem,

		bindEvents: function ()
		{
			var container = this.getContainer();

			var deleteButton = this.getEntity(container, 'sharing-item-delete');
			if (deleteButton)
			{
				BX.bind(deleteButton, 'click', this.handleDeleteSharing.bind(this));
			}

			var changeRightButton = this.getEntity(container, 'sharing-item-change-right');
			if (changeRightButton)
			{
				var openRightsMenu = this.handleChangeRight.bind(this);

				BX.bind(changeRightButton, 'click', openRightsMenu);
				// role="button" carries no native activation, so the keys are served here
				BX.bind(changeRightButton, 'keydown', function(event) {
					if (event.key === 'Enter' || event.key === ' ')
					{
						event.preventDefault();
						openRightsMenu(event);
					}
				});
			}

			BX.addCustomEvent("Disk.FileView:onUnSelectSelectorItem", this.removeOnUnSelect.bind(this));
		},

		removeOnUnSelect: function(selectorData)
		{
			if(selectorData.item.id === this.state.entity.id)
			{
				this.remove();
				this.deleteSharing();
			}
		},

		deleteSharing: function()
		{
			if (this.state.sharing.id)
			{
				BX.ajax.runAction('disk.api.sharing.delete', {
					data: {
						sharingId: this.state.sharing.id
					}
				}).then(function (response) {

					if (BX.UI.SelectorManager)
					{
						var selectorInstance = BX.UI.SelectorManager.instances[this.selectorId];
						if (selectorInstance)
						{
							selectorInstance.getRenderInstance().deleteItem({
								entityType: this.state.entity.type,
								itemId: this.state.entity.id
							});
						}
					}
					else
					{
						BX.SocNetLogDestination.deleteItem(this.state.entity.id, this.state.entity.type, this.selectorId);
					}
				}.bind(this));
			}
		},

		handleDeleteSharing: function(event)
		{
			this.remove();
			this.deleteSharing();
		},

		changeRight: function(taskName)
		{
			// render() replaces the container the menu is bound to, so it closes first
			this.rightsMenu.close();

			// close() has just put the focus back on the trigger render() is about to drop
			var hadFocusInside = this.hasFocusInside();

			this.state.sharing.taskName = taskName;
			this.state.sharing.name = BX.Disk.getRightLabelByTaskName(taskName);

			this.render();

			if (hadFocusInside)
			{
				this.focusChangeRightTrigger();
			}

			this.save();
		},

		hasFocusInside: function()
		{
			var container = this.getContainer();
			var active = document.activeElement;

			return !!container && !!active && container.contains(active);
		},

		focusChangeRightTrigger: function()
		{
			var trigger = this.getEntity(this.getContainer(), 'sharing-item-change-right');
			if (trigger)
			{
				trigger.focus({preventScroll: true});
			}
		},

		buildRightItems: function()
		{
			var sharing = this.state.sharing;
			var self = this;

			return RIGHTS
				.filter(function(right) {
					return pseudoCompareTaskName(sharing.maxTaskName, right.taskName) >= 0;
				})
				.map(function(right) {
					return {
						title: BX.message(right.message),
						isSelected: sharing.taskName === right.taskName,
						onClick: function() {
							self.changeRight(right.taskName);
						}
					};
				});
		},

		handleChangeRight: function(event)
		{
			if (this.rightsMenu)
			{
				// the instance still closing keeps the items of the first show, the mark included
				this.rightsMenu.updateItems(this.buildRightItems());
			}
			else
			{
				this.rightsMenu = new BX.UI.System.Menu({
					// the sharing id keeps the layer of a second recipient apart, the id of the
					// surface root - the one of a second surface in the same document
					id: 'disk-file-view-rights-' + this.surfaceId + '-' + this.state.sharing.id,
					items: this.buildRightItems(),
					angle: true,
					offsetLeft: 20,
					// the panel is injected anew on every open and the layer lives in the body,
					// outside the slider: it is not kept past its closing
					cacheable: false,
					overlay: {
						opacity: 0.01
					},
					// closing belongs to changeRight, before render() drops the trigger node
					closeOnItemClick: false,
					events: {
						onDestroy: function() {
							this.rightsMenu = null;
						}.bind(this)
					}
				});
			}

			this.rightsMenu.show(BX.getEventTarget(event));
		},

		remove: function()
		{
			if (this.rightsMenu)
			{
				this.rightsMenu.destroy();
				this.rightsMenu = null;
			}

			BX.Disk.Model.Item.prototype.remove.apply(this, arguments);
		},

		save: function ()
		{
			BX.ajax.runAction('disk.api.sharing.changeTaskName', {
				data: {
					sharingId: this.state.sharing.id,
					newTaskName: this.state.sharing.taskName
				}
			}).then(function (response) {});
		}
	};

	/**
	 *
	 * @param {object} parameters
	 * @extends {BX.Disk.Model.SharingItem}
	 * @constructor
	 */
	BX.Disk.Model.DraftSharingItem = function(parameters)
	{
		BX.Disk.Model.SharingItem.apply(this, arguments);

		if (!this.state.sharing)
		{
			this.state.sharing = {
				canDelete: true,
				canChange: true,
				name: BX.Disk.getRightLabelByTaskName('disk_access_read'),
				taskName: 'disk_access_read',
				maxTaskName: 'disk_access_full'
			};
		}
	};

	BX.Disk.Model.DraftSharingItem.prototype =
	{
		__proto__: BX.Disk.Model.Item.prototype,
		constructor: BX.Disk.Model.DraftSharingItem,

		getAdditionalContainerClasses: function()
		{
			return [
				'disk-item-container-disabled'
			];
		},

		save: function ()
		{
			BX.ajax.runAction('disk.api.file.addSharing', {
				data: {
					fileId: this.state.object.id,
					entity: this.state.entity.id,
					taskName: this.state.sharing.taskName
				}
			}).then(function (response) {
				if (response.data && response.data.sharing.id)
				{
					this.state.sharing.id = response.data.sharing.id;

					this.replaceByRealItem();

					var sliderByWindow = BX.SidePanel.Instance.getSliderByWindow(window);
					if (sliderByWindow)
					{
						BX.SidePanel.Instance.postMessageAll(window, 'Disk.File:onAddSharing', {
							objectId: this.state.object.id
						});
					}
				}
			}.bind(this));
		},

		replaceByRealItem: function()
		{
			var savedSharingItem = new BX.Disk.Model.SharingItem({
				templateId: this.templateId,
				surfaceId: this.surfaceId,
				selectorId: this.selectorId,
				state: this.state
			});

			savedSharingItem.render();
			this.getContainer().parentNode.replaceChild(savedSharingItem.getContainer(), this.getContainer());
			this.remove();
		}
	};

	var RIGHTS = [
		{taskName: 'disk_access_read', message: 'DISK_JS_SHARING_LABEL_RIGHT_READ'},
		{taskName: 'disk_access_add', message: 'DISK_JS_SHARING_LABEL_RIGHT_ADD'},
		{taskName: 'disk_access_edit', message: 'DISK_JS_SHARING_LABEL_RIGHT_EDIT'},
		{taskName: 'disk_access_full', message: 'DISK_JS_SHARING_LABEL_RIGHT_FULL'}
	];

	function pseudoCompareTaskName(taskName1, taskName2)
	{
		var taskName1Pos;
		var taskName2Pos;
		switch (taskName1)
		{
			case 'disk_access_read':
				taskName1Pos = 2;
				break;
			case 'disk_access_add':
				taskName1Pos = 3;
				break;
			case 'disk_access_edit':
				taskName1Pos = 4;
				break;
			case 'disk_access_full':
				taskName1Pos = 5;
				break;
			default:
				//unknown task names
				return 0;
		}
		switch (taskName2)
		{
			case 'disk_access_read':
				taskName2Pos = 2;
				break;
			case 'disk_access_add':
				taskName2Pos = 3;
				break;
			case 'disk_access_edit':
				taskName2Pos = 4;
				break;
			case 'disk_access_full':
				taskName2Pos = 5;
				break;
			default:
				//unknown task names
				return 0;
		}
		if (taskName1Pos == taskName2Pos)
		{
			return 0;
		}

		return taskName1Pos > taskName2Pos ? 1 : -1;
	}
})();