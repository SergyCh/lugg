/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, ui_entitySelector, ui_notification) {
	'use strict';

	const OFFICE_SELECTOR_NETWORK_ERROR = 'NETWORK_ERROR';
	class OfficeSelectorAccessError extends Error {
		code;
		constructor(code) {
			super(`Office selector is unavailable: ${code}`);
			this.name = 'OfficeSelectorAccessError';
			this.code = code;
		}
	}

	const PERMISSIONS_ACTION = 'stafftrack.Office.getPermissions';
	async function checkOfficeSelectorAccess() {
		const response = await main_core.ajax.runAction(PERMISSIONS_ACTION).catch(failure => {
			throw new OfficeSelectorAccessError(extractErrorCode(failure));
		});
		return {
			canCreate: response?.data?.canCreate === true
		};
	}
	function extractErrorCode(failure) {
		const errors = main_core.Type.isPlainObject(failure) ? failure.errors : null;
		const code = errors?.[0]?.code;
		return main_core.Type.isStringFilled(code) ? code : OFFICE_SELECTOR_NETWORK_ERROR;
	}

	const OFFICE_ENTITY_ID = 'stafftrack-office';
	const DIALOG_CONTEXT = 'stafftrack-office-selector';
	class OfficeSelector {
		#selection = null;
		#cancel = null;
		open(options = {}) {
			const selection = this.#select(options);
			selection.offices ??= selection.choice.then(offices => offices ?? []);
			return selection.offices;
		}
		choose(options = {}) {
			return this.#select(options).choice;
		}
		close() {
			this.#cancel?.();
		}
		createDialog(options) {
			return new ui_entitySelector.Dialog(options);
		}
		#select(options) {
			if (this.#selection === null) {
				this.#selection = {
					choice: this.#openAfterAccessCheck(options),
					offices: null
				};
			}
			return this.#selection;
		}
		async #openAfterAccessCheck(options) {
			let isClosed = false;
			this.#cancel = () => {
				isClosed = true;
			};
			try {
				await checkOfficeSelectorAccess();
			} catch (error) {
				this.#release();
				if (isClosed) {
					return null;
				}
				ui_notification.Center.notify({
					content: main_core.Loc.getMessage('STAFFTRACK_OFFICE_SELECTOR_ACCESS_ERROR') ?? ''
				});
				throw error;
			}
			if (isClosed) {
				this.#release();
				return null;
			}
			const excludedIds = this.#normalizeExcludedIds(options.excludedIds ?? []);
			return new Promise(resolve => {
				const dialog = this.createDialog(this.#buildDialogOptions(options, excludedIds));
				this.#cancel = () => {
					isClosed = true;
					dialog.hide();
				};
				dialog.subscribe('onHide', () => {
					const offices = this.#collectSelectedOffices(dialog, options.multiple ?? false, excludedIds);
					const isChosen = !isClosed && (dialog.isLoaded() || offices.length > 0);
					dialog.destroy();
					this.#release();
					resolve(isChosen ? offices : null);
				});
				dialog.show();
			});
		}
		#release() {
			this.#selection = null;
			this.#cancel = null;
		}
		#collectSelectedOffices(dialog, multiple, excludedIds) {
			const offices = dialog.getSelectedItems().filter(item => item.getEntityId() === OFFICE_ENTITY_ID).map(item => ({
				id: Number(item.getId()),
				title: item.getTitle()
			})).filter(office => !excludedIds.includes(office.id));
			return multiple ? offices : offices.slice(0, 1);
		}
		#normalizeExcludedIds(excludedIds) {
			return excludedIds.filter(id => Number.isInteger(id) && id > 0);
		}
		#buildEntityOptions(excludedIds) {
			const entityOptions = {
				id: OFFICE_ENTITY_ID,
				dynamicLoad: true,
				dynamicSearch: true,
				dynamicSearchMatchMode: 'all'
			};
			if (excludedIds.length > 0) {
				entityOptions.options = {
					excludedIds
				};
			}
			return entityOptions;
		}
		#buildDialogOptions({
			multiple = false,
			selectedIds = [],
			targetNode
		}, excludedIds) {
			const emptyTitle = main_core.Loc.getMessage('STAFFTRACK_OFFICE_SELECTOR_EMPTY');
			const dialogOptions = {
				targetNode,
				context: DIALOG_CONTEXT,
				entities: [this.#buildEntityOptions(excludedIds)],
				multiple,
				preselectedItems: selectedIds.map(id => [OFFICE_ENTITY_ID, id]),
				hideOnSelect: !multiple,
				enableSearch: true,
				header: main_core.Tag.render`<span>${main_core.Text.encode(main_core.Loc.getMessage('STAFFTRACK_OFFICE_SELECTOR_TITLE') ?? '')}</span>`,
				recentTabOptions: {
					id: 'recents',
					stub: true,
					stubOptions: {
						title: emptyTitle
					}
				},
				searchTabOptions: {
					id: 'search',
					stubOptions: {
						title: emptyTitle
					}
				}
			};
			return dialogOptions;
		}
	}

	exports.OFFICE_ENTITY_ID = OFFICE_ENTITY_ID;
	exports.OFFICE_SELECTOR_NETWORK_ERROR = OFFICE_SELECTOR_NETWORK_ERROR;
	exports.OfficeSelector = OfficeSelector;
	exports.OfficeSelectorAccessError = OfficeSelectorAccessError;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.UI.EntitySelector, BX.UI.Notification);
//# sourceMappingURL=office-selector.bundle.js.map
