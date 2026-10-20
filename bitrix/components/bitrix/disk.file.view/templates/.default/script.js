BX.namespace("BX.Disk");
BX.Disk.FileViewClass = (function ()
{
	var historyTabsIsLoaded = false;
	var bpTabsIsLoaded = false;

	var FileViewClass = function (parameters)
	{
		this.componentName = parameters.componentName;
		this.surfaceId = parameters.surfaceId;
		this.signedParameters = parameters.signedParameters;

		this.selectorId = parameters.selectorId;
		//this.grid = parameters.grid;
		this.object = parameters.object || {};
		this.uf = parameters.uf || {};
		this.isViewByUnifiedLink = parameters.isViewByUnifiedLink || false;
		this.canDelete = !!parameters.canDelete;

		this.layout = parameters.layout;
		this.urls = parameters.urls;

		if (parameters.externalLinkInfo)
		{
			this.buildExternalLinkByState(parameters.externalLinkInfo);
		}

		this.gridId = parameters.gridId;
		this.grid = this.gridId? BX.Main.gridManager.getById(this.gridId) : null;

		this.ajaxUrl = '/bitrix/components/bitrix/disk.file.view/ajax.php';
		this.ajaxCurrentPageUrl = document.location.href;

		this.selectorInitialized = false;
		this.sharingAccessPopup = null;
		this.sharingAccessPopupOpenGeneration = 0;
		this.sharingAccessPopupSlider = null;
		this.sharingAccessPopupSliderCloseHandler = null;

		if(!parameters.withoutEventBinding)
			this.setEvents();

		if (BX.DiskUpload && BX.DiskUpload.getObj)
		{
			this.updateFileUploadUls(BX.DiskUpload.getObj('FolderList'));
		}

		this.render();

		this.workWithLocationHash();

		BX.ajax.runAction('disk.api.file.showSharingEntities', {
			analyticsLabel: 'file.view',
			data: {
				fileId: this.object.id
			}
		}).then(function (response) {

			if (BX.type.isArray(response.data))
			{
				response.data.forEach(function (item) {
					var sharingItem = new BX.Disk.Model.SharingItem({
						surfaceId: this.surfaceId,
						selectorId: this.selectorId,
						state: {
							entity: item.entity,
							sharing: item.sharing,
							object: {
								id: this.object.id
							}
						}
					});

					sharingItem.render();
					this.appendSharingItem(sharingItem);

					var selectorInstance = BX.UI.SelectorManager.instances[this.selectorId];
					if (selectorInstance)
					{
						selectorInstance.itemsSelected[item.entity.id] = BX.UI.SelectorManager.convertEntityType(item.entity.type);
					}

					BX.onCustomEvent('Disk.FileView:onShowSharingEntities', [{
						id: this.selectorId,
						openDialogWhenInit: false
					}]);
					this.selectorInitialized = true;
				}.bind(this));
			}
		}.bind(this));

	};

	FileViewClass.prototype.buildExternalLinkByState = function (state)
	{
		this.externalLink = {
			container: this.createExternalLinkPopupControl('disk-detail-sidebar-link-settings'),
			render: function () {},
			getContainer: function ()
			{
				return this.container;
			},
			adjustHeight: function () {},
		};
	};

	FileViewClass.prototype.createExternalLinkPopupControl = function(className)
	{
		const link = BX.create('div', {
			props: {
				className: className,
			},
			text: BX.message('DISK_FILE_VIEW_ACCESS_BY_LINK'),
		});

		BX.bind(link, 'click', this.openExternalLinkPopup.bind(this));

		return link;
	};

	FileViewClass.prototype.openExternalLinkPopup = function()
	{
		var openGeneration = ++this.sharingAccessPopupOpenGeneration;
		this.bindSharingAccessPopupToCurrentSlider();

		BX.Runtime.loadExtension('disk.sharing-access-popup').then(function(exports) {
			if (openGeneration !== this.sharingAccessPopupOpenGeneration)
			{
				return;
			}

			const popup = this.sharingAccessPopup || new exports.SharingPopupDialog();
			this.sharingAccessPopup = popup;

			popup.open({
				objectId: this.object.id,
				uniqueCode:
					BX.type.isStringFilled(this.object.uniqueCode)
						? this.object.uniqueCode
						: null
				,
				onAfterHide: this.onSharingAccessPopupHide.bind(this, popup),
			});
		}.bind(this));
	};

	FileViewClass.prototype.bindSharingAccessPopupToCurrentSlider = function()
	{
		var eventEmitter = BX.Event && BX.Event.EventEmitter ? BX.Event.EventEmitter : null;
		var slider = BX.SidePanel && BX.SidePanel.Instance
			? BX.SidePanel.Instance.getSliderByWindow(window)
			: null
		;

		if (!eventEmitter || !slider || this.sharingAccessPopupSlider === slider)
		{
			return;
		}

		this.unbindSharingAccessPopupFromSlider();

		this.sharingAccessPopupSlider = slider;
		this.sharingAccessPopupSliderCloseHandler = this.closeSharingAccessPopup.bind(this);
		eventEmitter.subscribe(
			slider,
			'SidePanel.Slider:onClose',
			this.sharingAccessPopupSliderCloseHandler,
		);
	};

	FileViewClass.prototype.unbindSharingAccessPopupFromSlider = function()
	{
		if (!this.sharingAccessPopupSlider || !this.sharingAccessPopupSliderCloseHandler)
		{
			return;
		}

		var eventEmitter = BX.Event && BX.Event.EventEmitter ? BX.Event.EventEmitter : null;
		if (eventEmitter)
		{
			eventEmitter.unsubscribe(
				this.sharingAccessPopupSlider,
				'SidePanel.Slider:onClose',
				this.sharingAccessPopupSliderCloseHandler,
			);
		}

		this.sharingAccessPopupSlider = null;
		this.sharingAccessPopupSliderCloseHandler = null;
	};

	FileViewClass.prototype.closeSharingAccessPopup = function()
	{
		this.sharingAccessPopupOpenGeneration++;

		const popup = this.sharingAccessPopup;
		this.sharingAccessPopup = null;
		this.unbindSharingAccessPopupFromSlider();

		if (popup)
		{
			popup.close();
		}
	};

	FileViewClass.prototype.onSharingAccessPopupHide = function(popup)
	{
		if (this.sharingAccessPopup === popup)
		{
			this.sharingAccessPopup = null;
			this.unbindSharingAccessPopupFromSlider();
		}
	};

	FileViewClass.prototype.setUrlToAjaxCurrentPage = function (url)
	{
		this.ajaxCurrentPageUrl = url;
	};

	FileViewClass.prototype.getUrlToAjaxCurrentPage = function ()
	{
		return this.ajaxCurrentPageUrl.replace(document.location.hash, '');
	};

	FileViewClass.prototype.render = function ()
	{
		if (this.externalLink && this.layout.externalLink && this.layout.externalLink.parentNode)
		{
			// the mounting point leaves the document with the control taking its place: a panel
			// opened later looks its own point up globally and must not find the one of this panel
			this.layout.externalLink.parentNode.replaceChild(this.externalLink.getContainer(), this.layout.externalLink);
		}
	};

	// role="button" carries no native activation, so the keys are served here: the click handler
	// of the node is the one thing that has to run, whichever of the two events brought us in
	FileViewClass.prototype.bindKeyboardActivation = function (node)
	{
		if (!node)
		{
			return;
		}

		BX.bind(node, 'keydown', function (event) {
			if (event.key === 'Enter' || event.key === ' ')
			{
				event.preventDefault();
				node.click();
			}
		});
	};

	FileViewClass.prototype.setEvents = function ()
	{
		this.bindKeyboardActivation(this.layout.copyInternalLinkButton);
		this.bindKeyboardActivation(this.layout.addSharingButton);
		this.bindKeyboardActivation(this.layout.editUf);
		if (this.layout.copyInternalLinkButton && this.layout.internalLinkInput)
		{
			var layout = this.layout;
			BX.clipboard.bindCopyClick(layout.copyInternalLinkButton, {
				// the field is rewritten when the link changes, so the value is read on copy
				text: function () {
					return layout.internalLinkInput.value;
				},
				showButtonIfNotSupported: true,
				// the confirmation balloon hides itself in a moment: it must not hold the focus
				popup: {
					hideTimeout: 2200,
					offsetLeft: -10,
					focusTrap: false
				}
			});
		}
		if (this.layout.deleteButton)
		{
			BX.bind(this.layout.deleteButton, 'click', this.openDeleteConfirm.bind(this));
		}
		if (this.layout.restoreButton)
		{
			BX.bind(this.layout.restoreButton, 'click', this.openConfirmRestoreFromTrash.bind(this));
		}
		if (this.layout.addSharingButton)
		{
			BX.bind(this.layout.addSharingButton, 'click', this.openSelector.bind(this));
		}
		if (this.layout.editUf)
		{
			BX.bind(this.layout.editUf, 'click', this.editUf.bind(this));
		}
		var openFileActions = this.openFileActions.bind(this);
		BX.bind(this.layout.moreActionsButton, 'click', openFileActions);
		// role="button" carries no native activation, so the keys are served here
		BX.bind(this.layout.moreActionsButton, 'keydown', function(event) {
			if (event.key === 'Enter' || event.key === ' ')
			{
				event.preventDefault();
				openFileActions(event);
			}
		});
		BX.bind(window, 'popstate', this.onPopState.bind(this));

		BX.addCustomEvent("onIframeElementLoadDataToView", BX.proxy(this.onIframeElementLoadDataToView, this));
		BX.addCustomEvent("onIframeElementConverted", BX.proxy(this.onIframeElementConverted, this));
		BX.addCustomEvent("onBeforeElementShow", BX.proxy(this.onBeforeElementShow, this));
		BX.addCustomEvent('SidePanel.Slider:onMessage', this.onSliderMessage.bind(this));
		BX.addCustomEvent("onPopupFileUploadClose", this.onPopupFileUploadClose.bind(this));
		BX.addCustomEvent(window, 'onDiskUploadAgentInitialized', this.onDiskUploadAgentInitialized.bind(this));

		if(!!this.uf)
		{
			BX.bind(this.uf.editButton, 'click', BX.delegate(this.onClickEditUfButton, this));
		}
	};

	FileViewClass.prototype.onDiskUploadAgentInitialized = function (fileUpload)
	{
		this.updateFileUploadUls(fileUpload);
	};

	FileViewClass.prototype.updateFileUploadUls = function (fileUpload)
	{
		if (!this.isViewByUnifiedLink || !BX.type.isStringFilled(this.object.uls) || !fileUpload)
		{
			return;
		}

		fileUpload.updateUls(this.object.uls);
	};

	FileViewClass.prototype.onSliderMessage = function(event)
	{
		var eventData = event.getData();
		if (
			event.getEventId() === 'Disk.File:onRestoredFromVersion' ||
			event.getEventId() === 'Disk.Version:onDeleted' ||
			event.getEventId() === 'Disk.OnlyOffice:onSaved'
		)
		{
			window.location.reload();
		}
		if (event.getEventId() === 'Disk.File:onNewVersionUploaded')
		{
			if (event.getData().object.id == this.object.id)
			{
				window.location.reload();
			}
		}
		if (event.getEventId() === 'Disk.File.Uf:onUpdated')
		{
			this.reloadUf();
		}
	};

	FileViewClass.prototype.onPopupFileUploadClose = function (diskUpload, fileId)
	{
		if (fileId == this.object.id)
		{
			document.location.reload();
		}
	};

	FileViewClass.prototype.onBeforeElementShow = function(viewer, element, status)
	{
		if(element.hasOwnProperty('image') || !BX.message('disk_restriction'))
		{
			return;
		}
		status.prevent = true;

		BX.PopupWindowManager.create('bx-disk-business-tools-info', null, {
			content: BX('bx-bitrix24-business-tools-info'),
			closeIcon: true,
			onPopupClose: function ()
			{
				this.destroy();
			},
			autoHide: true,
			zIndex: 11000
		}).show();
	};

	FileViewClass.prototype.onIframeElementConverted = function(element, newName, oldName)
	{
		this.setUrlToAjaxCurrentPage(
			this.ajaxCurrentPageUrl.replace(encodeURIComponent(oldName), encodeURIComponent(newName))
		);
	};

	FileViewClass.prototype.onIframeElementLoadDataToView = function(element, responseData)
	{
		if(responseData && responseData.status === "restriction" && BX('bx-bitrix24-business-tools-info'))
		{
			setTimeout(function ()
			{
				if (BX.CViewer && BX.CViewer.objNowInShow) {
					if(element.currentModalWindow)
					{
						element.currentModalWindow.close();
					}
					BX.CViewer.objNowInShow.close();
				}

			}, 100);
			BX.PopupWindowManager.create('bx-disk-business-tools-info', null, {
				content: BX('bx-bitrix24-business-tools-info'),
				closeIcon: true,
				onPopupClose: function ()
				{
					this.destroy();
				},
				autoHide: true,
				zIndex: 11000
			}).show();
		}

	};

	FileViewClass.prototype.onClickEditUfButton = function(e)
	{
		BX.PreventDefault(e);

		BX.Disk.ajax({
			url: BX.Disk.addToLinkParam(document.location.href.replace(document.location.hash, ''), 'action', 'editUserField'),
			method: 'POST',
			dataType: 'html',
			data: {},
			onsuccess: BX.delegate(function (data)
			{
				var showContentNode = BX.findChild(this.uf.contentContainer, {className: 'bx-disk-uf-show-content'});
				var editContentNode = BX.findChild(this.uf.contentContainer, {className: 'bx-disk-uf-edit-content'});
				if(showContentNode)
				{
					BX.hide(showContentNode);
				}
				BX.adjust(editContentNode, {html: data});
				//BX.remove(loader);
			}, this)
		});
	};

	FileViewClass.prototype.openConfirmRestoreFromTrash = function ()
	{
		var name = this.object.name;
		var objectId = this.object.id;
		var messageDescription = BX.message('DISK_FILE_TRASH_RESTORE_FILE_CONFIRM_1');
		var self = this;

		var buttons = [
			new BX.PopupWindowButton({
				text: BX.message('DISK_FILE_VIEW_FILE_RESTORE'),
				className: "popup-window-button-accept",
				events: {
					click: function (e) {
						this.addClassName('popup-window-button-wait');

						let restoreAction = 'disk.api.file.restore';

						let restoreData = {
							fileId: objectId,
						};

						if (self.isViewByUnifiedLink && BX.type.isStringFilled(self.object.uniqueCode))
						{
							restoreAction = 'disk.api.unifiedlinkactions.restore';

							restoreData = {
								uniqueCode: self.object.uniqueCode,
							};
						}

						BX.ajax.runAction(restoreAction, {
							analyticsLabel: 'file.view',
							data: restoreData,
						}).then(function (response) {
							BX.PopupWindowManager.getCurrentPopup().close();

							var sliderByWindow = BX.SidePanel.Instance.getSliderByWindow(window);
							if (sliderByWindow)
							{
								sliderByWindow.close();
								BX.SidePanel.Instance.postMessageAll(window, 'Disk.File:onRestore', {
									objectId: objectId
								});
							}

							const restoredObjectId =
								response.data.file && response.data.file.id
									? response.data.file.id
									: response.data.object && response.data.object.id
							;

							if (restoredObjectId)
							{
								const reloadUrlParams = {};
								const uls = response.data.object?.uls;

								if (BX.type.isStringFilled(uls))
								{
									reloadUrlParams._uls = uls;
								}

								document.location.href = BX.Disk.getUrlToShowObjectInGrid(
									restoredObjectId,
									reloadUrlParams,
								);
							}
						});
					}
				}
			}),
			new BX.PopupWindowButton({
				text: BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'),
				events: {
					click: function (e){
						BX.PopupWindowManager.getCurrentPopup().close();
					}
				}
			})
		];

		BX.Disk.modalWindow({
			modalId: 'bx-link-unlink-confirm',
			title: BX.message('DISK_FILE_TRASHCAN_TRASH_RESTORE_TITLE'),
			contentClassName: 'tac',
			contentStyle: {
				paddingTop: '70px',
				paddingBottom: '70px'
			},
			content: messageDescription.replace('#NAME#', name),
			buttons: buttons
		});
	};

	FileViewClass.prototype.openConfirmRestore = function (parameters)
	{
		var name = parameters.object.name;
		var objectId = parameters.object.id;
		var versionId = parameters.version.id;
		var messageDescription = BX.message('DISK_FILE_VIEW_VERSION_RESTORE_CONFIRM_1');
		var buttons = [
			new BX.PopupWindowButton({
				text: BX.message('DISK_FILE_VIEW_VERSION_RESTORE_BUTTON'),
				className: "popup-window-button-accept",
				events: {
					click: BX.delegate(function (e) {
						BX.PopupWindowManager.getCurrentPopup().close();
						BX.PreventDefault(e);

						BX.Disk.ajax({
							method: 'POST',
							dataType: 'json',
							url: BX.Disk.addToLinkParam(this.ajaxUrl, 'action', 'restoreFromVersion'),
							data: {
								objectId: objectId,
								versionId: versionId
							},
							onsuccess: BX.delegate(function (data) {
								if (!data) {
									return;
								}
								this.grid.instance.reload();
								BX.Disk.showModalWithStatusAction(data);
							}, this)
						});

						return false;
					}, this)
				}
			}),
			new BX.PopupWindowButton({
				text: BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'),
				events: {
					click: function (e) {
						BX.PopupWindowManager.getCurrentPopup().close();
						BX.PreventDefault(e);
						return false;
					}
				}
			})
		];

		BX.Disk.modalWindow({
			modalId: 'bx-link-unlink-confirm',
			title: BX.message('DISK_FILE_VIEW_VERSION_RESTORE_TITLE'),
			contentClassName: 'tac',
			contentStyle: {
				paddingTop: '70px',
				paddingBottom: '70px'
			},
			content: messageDescription.replace('#NAME#', name),
			buttons: buttons
		});
	};

	FileViewClass.prototype.openDeleteConfirm = function ()
	{
		var name = this.object.name;
		var objectId = this.object.id;

		var messageDescription = this.canDelete ?
			BX.message('DISK_FILE_VIEW_TRASH_DELETE_DESTROY_FILE_CONFIRM') :
			BX.message('DISK_FILE_VIEW_TRASH_DELETE_FILE_CONFIRM')
		;

		if(this.object.isDeleted)
		{
			messageDescription = BX.message('DISK_FILE_VIEW_TRASH_DELETE_DESTROY_DELETED_FILE_CONFIRM');
		}

		var buttons = [];

		if (!this.object.isDeleted)
		{
			buttons.push(new BX.PopupWindowCustomButton({
					text: BX.message('DISK_FILE_VIEW_TRASH_DELETE_BUTTON'),
					className: "ui-btn ui-btn-success",
					events: {
						click: function (e) {
							this.addClassName('ui-btn-clock');

							BX.ajax.runAction('disk.api.file.markDeleted', {
								analyticsLabel: 'file.view',
								data: {
									fileId: objectId
								}
							}).then(function (response) {
								BX.PopupWindowManager.getCurrentPopup().close();

								var sliderByWindow = BX.SidePanel.Instance.getSliderByWindow(window);
								if (sliderByWindow)
								{
									sliderByWindow.close();
									BX.SidePanel.Instance.postMessageAll(window, 'Disk.File:onMarkDeleted', {
										objectId: objectId
									});
								}
							});
						}
					}
				})
			);
		}

		if (this.canDelete)
		{
			var self = this;
			buttons.push(new BX.PopupWindowCustomButton({
					text: BX.message('DISK_FILE_VIEW_TRASH_DESTROY_BUTTON'),
					className: 'ui-btn ui-btn-light-border',
					events: {
						click: function (e) {
							this.addClassName('ui-btn-clock');

							BX.ajax.runAction('disk.api.file.delete', {
								analyticsLabel: 'file.view',
								data: {
									fileId: objectId
								}
							}).then(function (response) {
								BX.PopupWindowManager.getCurrentPopup().close();

								var sliderByWindow = BX.SidePanel.Instance.getSliderByWindow(window);
								if (sliderByWindow)
								{
									sliderByWindow.close();
									BX.SidePanel.Instance.postMessageAll(window, 'Disk.File:onDelete', {
										objectId: objectId
									});
								}
								else
								{
									document.location.href = self.urls.trashcanList;
								}
							});
						}
					}
				})
			)
		}

		buttons.push(new BX.PopupWindowCustomButton({
			text: BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'),
			className: 'ui-btn ui-btn-link',
			events: {
				click: function (e) {
					BX.PopupWindowManager.getCurrentPopup().close();
				}
			}})
		);

		BX.Disk.modalWindow({
			modalId: 'bx-link-unlink-confirm',
			title: BX.message('DISK_FILE_VIEW_VERSION_DELETE_TITLE'),
			contentClassName: 'disk-popup-text-content',
			content: messageDescription.replace('#NAME#', name),
			buttons: buttons
		});
	};

	FileViewClass.prototype.openConfirmDeleteVersion = function (parameters)
	{
		var name = parameters.object.name;
		var objectId = parameters.object.id;
		var versionId = parameters.version.id;
		var messageDescription = BX.message('DISK_FILE_VIEW_VERSION_DELETE_VERSION_CONFIRM');
		var buttons = [
			new BX.PopupWindowButton({
				text: BX.message('DISK_FILE_VIEW_VERSION_DELETE_VERSION_BUTTON'),
				className: "popup-window-button-accept",
				events: {
					click: BX.delegate(function (e) {
						BX.PopupWindowManager.getCurrentPopup().close();
						BX.PreventDefault(e);

						BX.Disk.ajax({
							method: 'POST',
							dataType: 'json',
							url: BX.Disk.addToLinkParam(this.ajaxUrl, 'action', 'deleteVersion'),
							data: {
								objectId: objectId,
								versionId: versionId
							},
							onsuccess: BX.delegate(function (data) {
								if (!data) {
									return;
								}
								this.grid.instance.removeRow(versionId);

								BX.Disk.showModalWithStatusAction(data);
							}, this)
						});

						return false;
					}, this)
				}
			}),
			new BX.PopupWindowButton({
				text: BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'),
				events: {
					click: function (e) {
						BX.PopupWindowManager.getCurrentPopup().close();
						BX.PreventDefault(e);
						return false;
					}
				}
			})
		];

		BX.Disk.modalWindow({
			modalId: 'bx-link-unlink-confirm',
			title: BX.message('DISK_FILE_VIEW_VERSION_DELETE_VERSION_TITLE'),
			contentClassName: 'tac',
			contentStyle: {
				paddingTop: '70px',
				paddingBottom: '70px'
			},
			content: messageDescription.replace('#NAME#', name),
			buttons: buttons
		});
	};

	FileViewClass.prototype.deleteBizProc = function (idBizProc)
	{
		BX.Disk.ajax({
			method: 'POST',
			dataType: 'json',
			url: BX.Disk.addToLinkParam(this.ajaxUrl, 'action', 'deleteBizProc'),
			data: {
				idBizProc: idBizProc,
				fileId: this.object.id
			},
			onsuccess: BX.delegate(function (response) {
				if(response)
				{
					BX.remove(BX(idBizProc));
				}
			}, this)
		});
	};

	FileViewClass.prototype.stopBizProc = function (idBizProc)
	{
		BX.Disk.ajax({
			method: 'POST',
			dataType: 'json',
			url: BX.Disk.addToLinkParam(this.ajaxUrl, 'action', 'stopBizProc'),
			data: {
				idBizProc: idBizProc,
				fileId: this.object.id
			},
			onsuccess: BX.delegate(function (response) {
				if(response.status == 'success')
				{
					var url = document.location.href.replace("#tab-bp", '');
					url += "#tab-bp";
					document.location.href = url;
					location.reload();
				}
				else
				{
					response.errors = response.errors || [{}];
					BX.Disk.showModalWithStatusAction({
						status: 'error',
						message: response.errors.pop().message
					})
				}
			}, this)
		});
	};

	FileViewClass.prototype.openSlider = function (url)
	{
		BX.SidePanel.Instance.open(url, {
			allowChangeHistory: false
		});
	};

	FileViewClass.prototype.showLogBizProc = function (key)
	{
		this.openSlider(BX.Disk.addToLinkParam(this.urls.fileShowBp, 'log_workflow', key));
	};

	FileViewClass.prototype.sortBizProcLog = function ()
	{
		var newOnclickStr = BX.findChildByClassName(BX('workarea-content'), 'bx-sortable').getAttribute('onclick').replace('log_sort=1&', '');
		newOnclickStr = newOnclickStr.replace('?log_workflow', '?log_sort=1&log_workflow');
		newOnclickStr = newOnclickStr.replace('&action=showBp', '');
		BX.findChildByClassName(BX('workarea-content'), 'bx-sortable').setAttribute('onclick', newOnclickStr);
	}

	FileViewClass.prototype.fixUrlForSort = function ()
	{
		var url = document.location.href.replace('&log_sort=1', '');
		url += "#tab-bp";
		document.location.href = url;
	}

	FileViewClass.prototype.onPopState = function (e)
	{
		var state = e.state;
		if(state && state.disk)
		{
			window.location.reload();
		}
	};

	FileViewClass.prototype.openFileActions = function (event)
	{
		if (!this.actionsMenu)
		{
			this.actionsMenu = new BX.UI.System.Menu({
				// the id of the surface root keeps the layer of a second surface of the same
				// component open in the same document apart
				id: 'disk-file-view-actions-' + this.surfaceId,
				items: this.buildFileActionsItems(),
				angle: true,
				offsetLeft: 20,
				// the layer lives in the body, outside the surface it belongs to: it is not kept
				// past its closing
				cacheable: false,
				overlay: {
					opacity: 0.01
				},
				events: {
					onDestroy: function() {
						this.actionsMenu = null;
					}.bind(this)
				}
			});
		}

		this.actionsMenu.show(BX.getEventTarget(event));
	};

	FileViewClass.prototype.buildFileActionsItems = function ()
	{
		var self = this;
		var items = [
			{
				title: BX.message('DISK_FILE_VIEW_FILE_GO_TO_HISTORY'),
				onClick: function () {
					if (self.object.isHistoryBlocked)
					{
						top.BX.UI.InfoHelper.show('limit_office_version_storage');
					}
					else
					{
						BX.SidePanel.Instance.open(self.urls.fileHistory);
					}
				}
			}
		];

		if (this.object.hasUf)
		{
			items.push({
				title: BX.message('DISK_FILE_VIEW_FILE_GO_TO_SHOW_USERFIELDS'),
				onClick: function () {
					BX.SidePanel.Instance.open(self.urls.fileShowUf, {
						allowChangeHistory: false
					});
				}
			});
		}

		if (this.object.hasBp)
		{
			items.push({
				title: BX.message('DISK_FILE_VIEW_FILE_GO_TO_SHOW_BP'),
				onClick: function () {
					BX.SidePanel.Instance.open(self.urls.fileShowBp, {
						allowChangeHistory: false
					});
				}
			});
		}

		return items;
	};

	FileViewClass.prototype.editUf = function ()
	{
		BX.SidePanel.Instance.open(this.urls.fileEditUf, {
			allowChangeHistory: false
		});
	};

	FileViewClass.prototype.reloadUf = function ()
	{
		BX.ajax.runComponentAction('bitrix:disk.file.view', 'showUfSidebar', {
			mode: 'class',
			data: {
				fileId: this.object.id
			}
		}).then(function (response) {
			BX.cleanNode(this.layout.sidebarUfValuesSection);
			this.layout.sidebarUfValuesSection.innerHTML = response.data.html;
		}.bind(this));
	};

	FileViewClass.prototype.openSelector = function ()
	{
		if (!this.selectorInitialized)
		{
			BX.onCustomEvent('Disk.FileView:onShowSharingEntities', [{
				id: this.selectorId,
				openDialogWhenInit: true
			}]);
			this.selectorInitialized = true;
		}
		else
		{
			BX.onCustomEvent('Disk.FileView:openSelector', [{
				id: this.selectorId
			}]);
		}
	};

	FileViewClass.prototype.onUnSelectSelectorItem = function (data)
	{
		BX.onCustomEvent("Disk.FileView:onUnSelectSelectorItem", [data]);
	};

	// the sharing section of this card, not the one of a panel opened over it
	FileViewClass.prototype.appendSharingItem = function (sharingItem)
	{
		if (this.layout.sharingSection)
		{
			this.layout.sharingSection.appendChild(sharingItem.getContainer());
		}
	};

	FileViewClass.prototype.onSelectSelectorItem = function (data)
	{
		if (data.state !== 'select')
			return;

		BX.Main.selectorManagerV2.getById(this.selectorId).closeDialog();

		var sharingItem = new BX.Disk.Model.DraftSharingItem({
			surfaceId: this.surfaceId,
			selectorId: this.selectorId,
			state: {
				entity: {
					id: data.item.id,
					name: data.item.name,
					link: data.item.link,
					avatar: data.item.avatar
				},
				object: {
					id: this.object.id
				}
			}
		});

		sharingItem.render();
		sharingItem.save();

		this.appendSharingItem(sharingItem);
	};

	FileViewClass.prototype.workWithLocationHash = function()
	{
		setTimeout(BX.delegate(function(){
			this.onHashChange();
		}, this), 350);
	};

	FileViewClass.prototype.onHashChange = function()
	{
		var matches = document.location.hash.match(/hl-([0-9]+)/g);
		if(matches)
		{
			var command = (document.location.hash.match(/!([a-zA-Z]+)/g) || []).pop();
			for (var i in matches) {
				if (!matches.hasOwnProperty(i)) {
					continue;
				}
				var hl = matches[i];
				var number = hl.match(/hl-([0-9]+)/);
				if(number && number[1] && command)
				{
					switch (command.toLowerCase())
					{
						case '!history':
							this.openSlider(this.urls.fileHistory);
							break;
					}
				}
			}
		}
	};

	return FileViewClass;
})();
