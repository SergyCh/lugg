/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, calendar_compacteventform, calendar_entry, calendar_util, calendar_sectionmanager) {
	'use strict';

	class LightCalendarContext {
		constructor() {
			let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			this.isCollabUser = options.isCollabUser || false;
			this.roomsManager = options.roomsManager || null;
			this.categoryManager = null;
			const type = options.type || 'user';
			const ownerId = parseInt(options.ownerId, 10) || 0;
			const userId = parseInt(options.userId, 10) || 0;
			calendar_util.Util.setCalendarContext(this);
			this.sectionManager = new calendar_sectionmanager.SectionManager({
				sections: options.sections || []
			}, {
				hiddenSections: options.hiddenSections || [],
				type,
				ownerId,
				userId
			});
			this.util = {
				type,
				ownerId,
				userId,
				config: {
					locationAccess: options.locationAccess || false,
					isCollabFeatureEnabled: options.isCollabFeatureEnabled || false,
					settings: options.settings || {},
					perm: options.perm || {}
				},
				userIsOwner() {
					return this.type === 'user' && this.userId === this.ownerId;
				},
				isUserCalendar() {
					return this.type === 'user';
				}
			};
		}
		get sectionController() {
			return this.sectionManager;
		}
		getCalendarType() {
			return this.util.type;
		}
		getOwnerId() {
			return this.util.ownerId;
		}
		getUserId() {
			return this.util.userId;
		}
		getView() {
			return {
				getEntryById: () => null
			};
		}
		reload() {}
		reloadDebounce() {}
		getDisplayedViewRange() {
			return {};
		}
		isExternalMode() {
			return false;
		}
	}

	function _classPrivateMethodInitSpec(e, a) { _checkPrivateRedeclaration(e, a), a.add(e); }
	function _classPrivateFieldInitSpec(e, t, a) { _checkPrivateRedeclaration(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldSet(s, a, r) { return s.set(_assertClassBrand(s, a), r), r; }
	function _classPrivateFieldGet(s, a) { return s.get(_assertClassBrand(s, a)); }
	function _assertClassBrand(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _type = /*#__PURE__*/new WeakMap();
	var _ownerId = /*#__PURE__*/new WeakMap();
	var _userId = /*#__PURE__*/new WeakMap();
	var _data = /*#__PURE__*/new WeakMap();
	var _formInstance = /*#__PURE__*/new WeakMap();
	var _lightContext = /*#__PURE__*/new WeakMap();
	var _CompactFormLauncher_brand = /*#__PURE__*/new WeakSet();
	class CompactFormLauncher {
		constructor() {
			_classPrivateMethodInitSpec(this, _CompactFormLauncher_brand);
			_classPrivateFieldInitSpec(this, _type, void 0);
			_classPrivateFieldInitSpec(this, _ownerId, void 0);
			_classPrivateFieldInitSpec(this, _userId, void 0);
			_classPrivateFieldInitSpec(this, _data, null);
			_classPrivateFieldInitSpec(this, _formInstance, null);
			_classPrivateFieldInitSpec(this, _lightContext, null);
		}
		async showNewEventForm() {
			let params = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			await _assertClassBrand(_CompactFormLauncher_brand, this, _loadData).call(this);
			_assertClassBrand(_CompactFormLauncher_brand, this, _showForm).call(this, 'edit', {
				...params,
				entry: null
			});
		}
		async showEventForm(entryData) {
			let params = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
			await _assertClassBrand(_CompactFormLauncher_brand, this, _loadData).call(this);
			_assertClassBrand(_CompactFormLauncher_brand, this, _showForm).call(this, 'view', {
				...params,
				entry: entryData
			});
		}
		destroy() {
			if (_classPrivateFieldGet(_formInstance, this)) {
				_classPrivateFieldGet(_formInstance, this).close();
				_classPrivateFieldSet(_formInstance, this, null);
			}
			_classPrivateFieldSet(_data, this, null);
		}
	}
	async function _loadData() {
		if (_classPrivateFieldGet(_formInstance, this)) {
			return;
		}
		const response = await main_core.ajax.runAction('calendar.api.calendarajax.getStandaloneCompactFormData');
		if (!(response !== null && response !== void 0 && response.data)) {
			throw new Error('Failed to load compact form data');
		}
		_classPrivateFieldSet(_data, this, response.data);
		_classPrivateFieldSet(_userId, this, _classPrivateFieldGet(_data, this).userId || _classPrivateFieldGet(_userId, this));
		if (!_classPrivateFieldGet(_ownerId, this)) {
			_classPrivateFieldSet(_ownerId, this, _classPrivateFieldGet(_userId, this));
		}
		_assertClassBrand(_CompactFormLauncher_brand, this, _applyData).call(this);
	}
	function _applyData() {
		// 1. Set user settings
		calendar_util.Util.setUserSettings(_classPrivateFieldGet(_data, this).userSettings);
		calendar_util.Util.setEventWithEmailGuestEnabled(_classPrivateFieldGet(_data, this).eventWithEmailGuestEnabled);

		// 2. Set user index
		calendar_entry.EntryManager.setUserIndex(_classPrivateFieldGet(_data, this).userIndex);

		// 3. Create and set light context (only if no context exists)
		if (calendar_util.Util.getCalendarContext()) {
			_classPrivateFieldSet(_lightContext, this, calendar_util.Util.getCalendarContext());
		} else {
			_classPrivateFieldSet(_lightContext, this, new LightCalendarContext({
				type: _classPrivateFieldGet(_type, this),
				ownerId: _classPrivateFieldGet(_ownerId, this),
				userId: _classPrivateFieldGet(_userId, this),
				isCollabUser: _classPrivateFieldGet(_data, this).isCollabUser || false,
				hiddenSections: _classPrivateFieldGet(_data, this).hiddenSections || [],
				sections: _classPrivateFieldGet(_data, this).sections || [],
				roomsManager: null,
				locationAccess: _classPrivateFieldGet(_data, this).locationAccess || false,
				isCollabFeatureEnabled: _classPrivateFieldGet(_data, this).isCollabFeatureEnabled || false,
				settings: _classPrivateFieldGet(_data, this).userSettings || {},
				perm: _classPrivateFieldGet(_data, this).perm || {}
			}));
			calendar_util.Util.setCalendarContext(_classPrivateFieldGet(_lightContext, this));
		}
	}
	function _showForm(mode, params) {
		var _classPrivateFieldGet2;
		(_classPrivateFieldGet2 = _classPrivateFieldGet(_formInstance, this)) !== null && _classPrivateFieldGet2 !== void 0 ? _classPrivateFieldGet2 : _classPrivateFieldSet(_formInstance, this, new calendar_compacteventform.CompactEventForm({
			type: _classPrivateFieldGet(_type, this),
			ownerId: _classPrivateFieldGet(_ownerId, this),
			userId: _classPrivateFieldGet(_userId, this)
		}));
		const showParams = {
			type: _classPrivateFieldGet(_type, this),
			ownerId: _classPrivateFieldGet(_ownerId, this),
			userId: _classPrivateFieldGet(_userId, this),
			sections: _classPrivateFieldGet(_lightContext, this).sectionManager.getSections(),
			trackingUserList: _classPrivateFieldGet(_data, this).trackingUsersList || [],
			userSettings: _classPrivateFieldGet(_data, this).userSettings,
			locationFeatureEnabled: _classPrivateFieldGet(_data, this).locationFeatureEnabled || false,
			locationList: _classPrivateFieldGet(_data, this).locationList || [],
			plannerFeatureEnabled: _classPrivateFieldGet(_data, this).plannerFeatureEnabled || false,
			...params
		};
		if (main_core.Type.isString(mode) && mode === 'view') {
			_classPrivateFieldGet(_formInstance, this).show(calendar_compacteventform.CompactEventForm.VIEW_MODE, showParams);
		} else {
			_classPrivateFieldGet(_formInstance, this).show(calendar_compacteventform.CompactEventForm.EDIT_MODE, showParams);
		}
	}

	exports.CompactFormLauncher = CompactFormLauncher;

})(this.BX.Calendar = this.BX.Calendar || {}, BX, BX.Calendar, BX.Calendar, BX.Calendar, BX.Calendar);
//# sourceMappingURL=compacteventform-launcher.bundle.js.map
