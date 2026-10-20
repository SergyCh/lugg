BX.namespace("BX.Disk");
BX.Disk.FileViewClass = (function ()
{
	var historyTabsIsLoaded = false;
	var bpTabsIsLoaded = false;

	// the panel is opened over the file card, so the markup of its sharing items is named apart:
	// the model looks the template up by id in the whole document
	var SHARING_ITEM_TEMPLATE_ID = 'disk-file-view-properties-sharing-item';

	var FileViewClass = function (parameters)
	{
		this.componentName = parameters.componentName;
		this.surfaceId = parameters.surfaceId;
		this.signedParameters = parameters.signedParameters;

		this.selectorId = parameters.selectorId;
		//this.grid = parameters.grid;
		this.object = parameters.object || {};
		this.uf = parameters.uf || {};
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

		this.render();

		BX.ajax.runAction('disk.api.file.showSharingEntities', {
			data: {
				fileId: this.object.id
			}
		}).then(function (response) {

			if (BX.type.isArray(response.data))
			{
				response.data.forEach(function (item) {
					var sharingItem = new BX.Disk.Model.SharingItem({
						templateId: SHARING_ITEM_TEMPLATE_ID,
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
			container: this.createExternalLinkPopupControl('disk-detail-properties-link-settings'),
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
		BX.bind(window, 'popstate', this.onPopState.bind(this));

		BX.addCustomEvent("onIframeElementLoadDataToView", BX.proxy(this.onIframeElementLoadDataToView, this));
		BX.addCustomEvent("onIframeElementConverted", BX.proxy(this.onIframeElementConverted, this));
		BX.addCustomEvent("onBeforeElementShow", BX.proxy(this.onBeforeElementShow, this));
		BX.addCustomEvent('SidePanel.Slider:onMessage', this.onSliderMessage.bind(this));

		if(!!this.uf)
		{
			BX.bind(this.uf.editButton, 'click', BX.delegate(this.onClickEditUfButton, this));
		}
	};

	FileViewClass.prototype.onSliderMessage = function(event)
	{
		var eventData = event.getData();
		if (event.getEventId() === 'Disk.File:onRestoredFromVersion' || event.getEventId() === 'Disk.Version:onDeleted')
		{
			window.location.reload();
		}
		if (event.getEventId() === 'Disk.File.Uf:onUpdated')
		{
			this.reloadUf();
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
		var messageDescription = BX.message('DISK_FILE_TRASH_RESTORE_FILE_CONFIRM');

		this.showAirMessageBox({
			title: BX.message('DISK_FILE_TRASHCAN_TRASH_RESTORE_TITLE'),
			message: this.formatAirMessageBoxFileName(messageDescription, name),
			buttonsFactory: function(messageBox) {
				var cancelButton = messageBox.getCancelButton({
					style: BX.UI.AirButtonStyle.PLAIN_NO_ACCENT
				});
				cancelButton.setText(BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'));
				cancelButton.setWide(true);

				return [
					new BX.UI.Button({
						text: BX.message('DISK_FILE_VIEW_FILE_RESTORE'),
						useAirDesign: true,
						style: BX.UI.AirButtonStyle.FILLED,
						wide: true,
						onclick: function(button) {
							button.setWaiting(true);

							BX.ajax.runAction('disk.api.file.restore', {
								data: {
									fileId: objectId
								}
							}).then(function (response) {
								messageBox.close();

								var sliderByWindow = BX.SidePanel.Instance.getSliderByWindow(window);
								if (sliderByWindow)
								{
									sliderByWindow.close();
									BX.SidePanel.Instance.postMessageAll(window, 'Disk.File:onRestore', {
										objectId: objectId
									});
								}
								else if(response.data.file.id)
								{
									document.location.href = BX.Disk.getUrlToShowObjectInGrid(response.data.ID);
								}
							}, function() {
								button.setWaiting(false);
							});
						}
					}),
					cancelButton
				];
			}.bind(this)
		});
	};

	FileViewClass.prototype.openConfirmRestore = function (parameters)
	{
		var name = parameters.object.name;
		var objectId = parameters.object.id;
		var versionId = parameters.version.id;
		var messageDescription = BX.message('DISK_FILE_VIEW_VERSION_RESTORE_CONFIRM');
		this.showAirMessageBox({
			title: BX.message('DISK_FILE_VIEW_VERSION_RESTORE_TITLE'),
			message: messageDescription.replace('#NAME#', BX.util.htmlspecialchars(name)),
			buttonsFactory: function(messageBox) {
				var cancelButton = messageBox.getCancelButton({
					style: BX.UI.AirButtonStyle.PLAIN_NO_ACCENT
				});
				cancelButton.setText(BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'));
				cancelButton.setWide(true);

				return [
					new BX.UI.Button({
						text: BX.message('DISK_FILE_VIEW_VERSION_RESTORE_BUTTON'),
						useAirDesign: true,
						style: BX.UI.AirButtonStyle.FILLED,
						wide: true,
						onclick: BX.delegate(function(button) {
							button.setWaiting(true);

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
										button.setWaiting(false);
										return;
									}

									messageBox.close();
									this.grid.instance.reload();
									BX.Disk.showModalWithStatusAction(data);
								}, this)
							});
						}, this)
					}),
					cancelButton
				];
			}.bind(this)
		});
	};

	FileViewClass.prototype.formatAirMessageBoxFileName = function(message, name)
	{
		var safeName = BX.util.htmlspecialchars(name);
		var chars = Array.from(name);
		var dotIndex = chars.lastIndexOf('.');
		var extLength = dotIndex > 0 ? chars.length - dotIndex : 0;
		var tailLength = Math.min(chars.length, Math.max(12, Math.min(extLength + 2, 20)));
		var head = BX.util.htmlspecialchars(chars.slice(0, chars.length - tailLength).join(''));
		var tail = BX.util.htmlspecialchars(chars.slice(chars.length - tailLength).join(''));
		var fileName = '<span class="disk-air-message-box-file-name-sr-only">' + safeName + '</span>'
			+ '<span class="disk-air-message-box-file-name" aria-hidden="true">' + head + '</span>'
			+ '<span class="disk-air-message-box-file-name-tail" aria-hidden="true">' + tail + '</span>';
		var wrapFileName = function(leftPart, rightPart) {
			return '<span'
				+ ' class="disk-air-message-box-file-name-wrapper"'
				+ ' data-testid="disk-air-message-box-file-name"'
				+ ' title="' + safeName + '">'
				+ leftPart
				+ fileName
				+ rightPart
				+ '</span>'
			;
		};

		return message
			.replace(/(["'])#NAME#\1(\?)/g, function(match, quote, questionMark) {
				return wrapFileName(quote, quote + '&nbsp;' + questionMark);
			})
			.replace(/(["'])#NAME#\1/g, function(match, quote) {
				return wrapFileName(quote, quote);
			})
			.replace(/#NAME#(\?)/g, function(match, questionMark) {
				return wrapFileName('', questionMark);
			})
			.replace(/#NAME#/g, function() {
				return wrapFileName('', '');
			})
		;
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

		this.showAirMessageBox({
			title: BX.message('DISK_FILE_VIEW_VERSION_DELETE_TITLE'),
			message: this.formatAirMessageBoxFileName(messageDescription, name),
			buttonsFactory: function(messageBox) {
				var buttons = [];
				var cancelButton = messageBox.getCancelButton({
					style: BX.UI.AirButtonStyle.PLAIN_NO_ACCENT
				});
				cancelButton.setText(BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'));

				if (!this.object.isDeleted)
				{
					buttons.push(new BX.UI.Button({
						text: BX.message('DISK_FILE_VIEW_TRASH_DELETE_BUTTON'),
						useAirDesign: true,
						style: BX.UI.AirButtonStyle.FILLED,
						onclick: function(button) {
							button.setWaiting(true);

							BX.ajax.runAction('disk.api.file.markDeleted', {
								data: {
									fileId: objectId
								}
							}).then(function () {
								messageBox.close();

								var sliderByWindow = BX.SidePanel.Instance.getSliderByWindow(window);
								if (sliderByWindow)
								{
									sliderByWindow.close();
									BX.SidePanel.Instance.postMessageAll(window, 'Disk.File:onMarkDeleted', {
										objectId: objectId
									});
								}
							}, function() {
								button.setWaiting(false);
							});
						}
					}));
				}

				if (this.canDelete)
				{
					var self = this;
					buttons.push(new BX.UI.Button({
						text: BX.message('DISK_FILE_VIEW_TRASH_DESTROY_BUTTON'),
						useAirDesign: true,
						style: BX.UI.AirButtonStyle.OUTLINE,
						onclick: function(button) {
							button.setWaiting(true);

							BX.ajax.runAction('disk.api.file.delete', {
								data: {
									fileId: objectId
								}
							}).then(function () {
								messageBox.close();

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
							}, function() {
								button.setWaiting(false);
							});
						}
					}));
				}

				buttons.push(cancelButton);

				return buttons;
			}.bind(this)
		});
	};

	FileViewClass.prototype.openConfirmDeleteVersion = function (parameters)
	{
		var name = parameters.object.name;
		var objectId = parameters.object.id;
		var versionId = parameters.version.id;
		var messageDescription = BX.message('DISK_FILE_VIEW_VERSION_DELETE_VERSION_CONFIRM');
		this.showAirMessageBox({
			title: BX.message('DISK_FILE_VIEW_VERSION_DELETE_VERSION_TITLE'),
			message: messageDescription.replace('#NAME#', BX.util.htmlspecialchars(name)),
			buttonsFactory: function(messageBox) {
				var cancelButton = messageBox.getCancelButton({
					style: BX.UI.AirButtonStyle.PLAIN_NO_ACCENT
				});
				cancelButton.setText(BX.message('DISK_FILE_VIEW_VERSION_CANCEL_BUTTON'));
				cancelButton.setWide(true);

				return [
					new BX.UI.Button({
						text: BX.message('DISK_FILE_VIEW_VERSION_DELETE_VERSION_BUTTON'),
						useAirDesign: true,
						style: BX.UI.AirButtonStyle.FILLED,
						wide: true,
						onclick: BX.delegate(function(button) {
							button.setWaiting(true);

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
										button.setWaiting(false);
										return;
									}

									messageBox.close();
									this.grid.instance.removeRow(versionId);

									BX.Disk.showModalWithStatusAction(data);
								}, this)
							});
						}, this)
					}),
					cancelButton
				];
			}.bind(this)
		});
	};

	FileViewClass.prototype.showAirMessageBox = function (options)
	{
		BX.Runtime.loadExtension('ui.dialogs.messagebox').then(function () {
			var maxWidth = options.maxWidth || 650;
			var messageBox = BX.UI.Dialogs.MessageBox.create({
				title: options.title,
				message: options.message,
				modal: true,
				useAirDesign: true,
				maxWidth: maxWidth,
				popupOptions: options.popupOptions || {},
			});

			if (BX.type.isFunction(options.buttonsFactory))
			{
				messageBox.setButtons(options.buttonsFactory(messageBox));
			}

			var popupContainer = messageBox.getPopupWindow().getPopupContainer();
			popupContainer.classList.add('disk-air-message-box-fit-content');

			messageBox.show();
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

	FileViewClass.prototype.onOpenSelector = function ()
	{
		//fix zIndex to show above sidepanel
		var selectorInstance = BX.UI.SelectorManager.instances[this.selectorId];
		if (
			selectorInstance
			&& selectorInstance.popups.container
			&& BX.SidePanel.Instance.isOpen()
		)
		{
			selectorInstance.popups.container.adjustPosition();
		}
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

	// the sharing section of this panel, not the one of the file card underneath it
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
			templateId: SHARING_ITEM_TEMPLATE_ID,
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

	return FileViewClass;
})();
