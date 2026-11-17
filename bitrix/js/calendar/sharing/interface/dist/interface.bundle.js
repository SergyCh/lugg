/* eslint-disable */
this.BX = this.BX || {};
this.BX.Calendar = this.BX.Calendar || {};
(function (exports, main_core, main_core_events, main_popup, calendar_sharing_analytics, calendar_util, main_date, ui_entitySelector, ui_iconSet_actions, ui_avatar, ui_iconSet_api_core, ui_dialogs_messagebox, ui_buttons, main_qrcode, ui_designTokens, main_loader, ui_switcher, spotlight, ui_tour, ui_cnt, ui_infoHelper) {
	'use strict';

	function _classPrivateMethodInitSpec$8(e, a) { _checkPrivateRedeclaration$b(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$b(e, t, a) { _checkPrivateRedeclaration$b(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$b(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$b(s, a) { return s.get(_assertClassBrand$d(s, a)); }
	function _classPrivateFieldSet$b(s, a, r) { return s.set(_assertClassBrand$d(s, a), r), r; }
	function _assertClassBrand$d(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _calendarSettings$1 = /*#__PURE__*/new WeakMap();
	var _RangeModel_brand = /*#__PURE__*/new WeakSet();
	class RangeModel extends main_core_events.EventEmitter {
		constructor(params) {
			super();
			_classPrivateMethodInitSpec$8(this, _RangeModel_brand);
			_classPrivateFieldInitSpec$b(this, _calendarSettings$1, void 0);
			this.setEventNamespace('Calendar.Sharing.Range');
			const id = params.id,
				range = params.range,
				rule = params.rule,
				calendarSettings = params.calendarSettings,
				isNew = params.isNew;
			this.id = id;
			this.rule = rule;
			this.from = range.from;
			this.to = range.to;
			this.new = isNew;
			this.deletable = false;
			_classPrivateFieldSet$b(_calendarSettings$1, this, calendarSettings);
			this.setWeekDays(range.weekdays);
		}
		toArray() {
			return {
				from: this.getFrom(),
				to: this.to,
				weekdays: this.getWeekDays()
			};
		}
		getRule() {
			return this.rule;
		}
		getId() {
			return this.id;
		}
		getFromFormatted() {
			return this.formatMinutes(this.getFrom());
		}
		getFrom() {
			return this.from;
		}
		setFrom(value) {
			this.from = parseInt(value, 10);
			if (this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this) > this.to) {
				this.to = this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this);
			}
			this.updated();
		}
		getToFormatted() {
			return this.formatMinutes(this.getTo());
		}
		getTo() {
			return this.to;
		}
		setTo(value) {
			this.to = value;
			this.updated();
		}
		updateSlotSize() {
			const maxFrom = 24 * 60 - _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this);
			if (this.from > maxFrom) {
				this.from = maxFrom;
				this.to = this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this);
			} else if (this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this) > this.to) {
				this.to = this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this);
			}
			this.updated();
		}
		addWeekday(weekday) {
			if (this.weekdays.includes(weekday)) {
				return;
			}
			this.setWeekDays([...this.weekdays, weekday]);
		}
		removeWeekday(weekday) {
			this.setWeekDays(this.weekdays.filter(w => w !== weekday));
		}
		getWeekDays() {
			return this.weekdays;
		}
		setWeekDays(weekdays) {
			this.weekdays = this.sortWeekdays(weekdays);
			this.updated();
		}
		getWeekdaysTitle() {
			let forceLong = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
			if ([...this.weekdays].sort().join(',') === [1, 2, 3, 4, 5].sort().join(',')) {
				return main_core.Loc.getMessage('CALENDAR_SHARING_SETTINGS_WORKDAYS_MSGVER_1');
			}
			return this.formatWeekdays(forceLong);
		}
		formatWeekdays(forceLong) {
			const weekdaysLoc = calendar_util.Util.getWeekdaysLoc(forceLong || this.weekdays.length === 1);
			const weekdays = this.getWeekDays();
			if (weekdays.length === 0) {
				return '';
			}
			return weekdays.map(w => weekdaysLoc[w]).reduce((a, b) => "".concat(a, ", ").concat(b));
		}
		sortWeekdays(weekdays) {
			return weekdays.map(w => w < _classPrivateFieldGet$b(_calendarSettings$1, this).weekStart ? w + 10 : w).sort((a, b) => a - b).map(w => w % 10);
		}
		getAvailableTimeFrom() {
			const timeStamps = [];
			const maxFrom = 24 * 60 - _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this);
			for (let hour = 0; hour <= 24; hour++) {
				if (hour * 60 <= maxFrom) {
					timeStamps.push({
						value: hour * 60,
						name: calendar_util.Util.formatTime(hour, 0)
					});
				}
				if (hour !== 24 && hour * 60 + 30 <= maxFrom) {
					timeStamps.push({
						value: hour * 60 + 30,
						name: calendar_util.Util.formatTime(hour, 30)
					});
				}
			}
			return timeStamps;
		}
		getAvailableTimeTo() {
			const timeStamps = [];
			for (let hour = 0; hour <= 24; hour++) {
				if (hour * 60 >= this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this)) {
					timeStamps.push({
						value: hour * 60,
						name: calendar_util.Util.formatTime(hour, 0)
					});
				}
				if (hour !== 24 && hour * 60 + 30 >= this.from + _assertClassBrand$d(_RangeModel_brand, this, _getSlotSize).call(this)) {
					timeStamps.push({
						value: hour * 60 + 30,
						name: calendar_util.Util.formatTime(hour, 30)
					});
				}
			}
			return timeStamps;
		}
		isDeletable() {
			return this.deletable;
		}
		setDeletable(deletable) {
			this.deletable = deletable;
		}
		isNew() {
			return this.new;
		}
		setNew(isNew) {
			this.new = isNew;
		}
		getWeekStart() {
			return _classPrivateFieldGet$b(_calendarSettings$1, this).weekStart;
		}
		formatMinutes(minutes) {
			const date = new Date(calendar_util.Util.parseDate('01.01.2000').getTime() + minutes * 60 * 1000);
			return calendar_util.Util.formatTime(date);
		}
		updated() {
			this.emit('updated');
			this.getRule().updated();
		}
	}
	function _getSlotSize() {
		return this.rule.getSlotSize();
	}

	function _classPrivateMethodInitSpec$7(e, a) { _checkPrivateRedeclaration$a(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$a(e, t, a) { _checkPrivateRedeclaration$a(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$a(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$a(s, a) { return s.get(_assertClassBrand$c(s, a)); }
	function _classPrivateFieldSet$a(s, a, r) { return s.set(_assertClassBrand$c(s, a), r), r; }
	function _assertClassBrand$c(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _calendarSettings = /*#__PURE__*/new WeakMap();
	var _RuleModel_brand = /*#__PURE__*/new WeakSet();
	class RuleModel extends main_core_events.EventEmitter {
		constructor(params) {
			super();
			_classPrivateMethodInitSpec$7(this, _RuleModel_brand);
			babelHelpers.defineProperty(this, "AVAILABLE_INTERVALS", [30, 45, 60, 90, 120, 180]);
			babelHelpers.defineProperty(this, "MAX_RANGES", 5);
			babelHelpers.defineProperty(this, "DEFAULT_SLOT_SIZE", 60);
			_classPrivateFieldInitSpec$a(this, _calendarSettings, void 0);
			this.setEventNamespace('Calendar.Sharing.Rule');
			const rule = params.rule,
				calendarSettings = params.calendarSettings;
			_classPrivateFieldSet$a(_calendarSettings, this, calendarSettings);
			this.ranges = [];
			for (const range of rule.ranges) {
				this.addRange(range, false);
			}
			this.setSlotSize(rule.slotSize);
			this.sortRanges();
		}
		toArray() {
			return {
				slotSize: this.getSlotSize(),
				ranges: this.getSortedRanges().map(range => range.toArray())
			};
		}
		getDefaultRule() {
			return new RuleModel({
				rule: {
					slotSize: this.DEFAULT_SLOT_SIZE,
					ranges: [{
						from: _classPrivateFieldGet$a(_calendarSettings, this).workTimeStart,
						to: _classPrivateFieldGet$a(_calendarSettings, this).workTimeEnd,
						weekdays: _classPrivateFieldGet$a(_calendarSettings, this).workDays
					}]
				},
				calendarSettings: _classPrivateFieldGet$a(_calendarSettings, this)
			});
		}
		getAvailableIntervals() {
			return this.AVAILABLE_INTERVALS;
		}
		getFormattedSlotSize() {
			return calendar_util.Util.formatDuration(this.getSlotSize());
		}
		getSlotSize() {
			return this.slotSize;
		}
		setSlotSize(value) {
			const slotSize = parseInt(value, 10);
			this.slotSize = this.getAvailableIntervals().includes(slotSize) ? slotSize : this.DEFAULT_SLOT_SIZE;
			for (const range of this.getRanges()) {
				range.updateSlotSize();
			}
		}
		getRanges() {
			return this.ranges;
		}
		sortRanges() {
			this.ranges = this.getSortedRanges();
		}
		getSortedRanges() {
			return [...this.ranges].sort((a, b) => this.compareRanges(a, b));
		}
		compareRanges(firstRange, secondRange) {
			const firstWeekdaysWeight = this.getWeekdaysWeight(firstRange.getWeekDays());
			const secondWeekdaysWeight = this.getWeekdaysWeight(secondRange.getWeekDays());
			if (firstWeekdaysWeight !== secondWeekdaysWeight) {
				return firstWeekdaysWeight - secondWeekdaysWeight;
			}
			if (firstRange.getFrom() !== secondRange.getFrom()) {
				return firstRange.getFrom() - secondRange.getFrom();
			}
			return firstRange.getTo() - secondRange.getTo();
		}
		getWeekdaysWeight(weekdays) {
			return weekdays.reduce((accumulator, w, index) => {
				return accumulator + w * 10 ** (10 - index);
			}, 0);
		}
		addRange(range) {
			var _this$internalRangeId;
			let isNew = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : true;
			if (!this.canAddRange()) {
				return;
			}
			(_this$internalRangeId = this.internalRangeId) !== null && _this$internalRangeId !== void 0 ? _this$internalRangeId : this.internalRangeId = 1;
			this.ranges.push(new RangeModel({
				id: this.internalRangeId++,
				range: range !== null && range !== void 0 ? range : this.getDefaultRule().getRanges()[0],
				calendarSettings: _classPrivateFieldGet$a(_calendarSettings, this),
				isNew,
				rule: this
			}));
			_assertClassBrand$c(_RuleModel_brand, this, _updateRanges).call(this);
			this.updated();
		}
		removeRange(rangeToRemove) {
			if (!this.canRemoveRange()) {
				return false;
			}
			this.ranges = this.ranges.filter(range => {
				return range.getId() !== rangeToRemove.getId();
			});
			_assertClassBrand$c(_RuleModel_brand, this, _updateRanges).call(this);
			this.rangeDeleted();
			return true;
		}
		canAddRange() {
			return this.ranges.length < this.MAX_RANGES;
		}
		canRemoveRange() {
			return this.ranges.length > 1;
		}
		updated() {
			this.emit('updated');
		}
		rangeDeleted() {
			this.emit('rangeDeleted');
		}
	}
	function _updateRanges() {
		for (const range of this.ranges.slice(0, -1)) {
			range.setDeletable(true);
		}
		this.ranges.slice(-1)[0].setDeletable(this.ranges.length === 5);
	}

	function _classPrivateMethodInitSpec$6(e, a) { _checkPrivateRedeclaration$9(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$9(e, t, a) { _checkPrivateRedeclaration$9(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$9(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$9(s, a) { return s.get(_assertClassBrand$b(s, a)); }
	function _classPrivateFieldSet$9(s, a, r) { return s.set(_assertClassBrand$b(s, a), r), r; }
	function _assertClassBrand$b(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _params$3 = /*#__PURE__*/new WeakMap();
	var _rule = /*#__PURE__*/new WeakMap();
	var _memberIds = /*#__PURE__*/new WeakMap();
	var _SettingsModel_brand = /*#__PURE__*/new WeakSet();
	class SettingsModel {
		constructor(params) {
			_classPrivateMethodInitSpec$6(this, _SettingsModel_brand);
			_classPrivateFieldInitSpec$9(this, _params$3, void 0);
			_classPrivateFieldInitSpec$9(this, _rule, void 0);
			_classPrivateFieldInitSpec$9(this, _memberIds, void 0);
			_classPrivateFieldSet$9(_params$3, this, params);
			const _rule2 = params.rule,
				_calendarSettings = params.calendarSettings;
			_classPrivateFieldSet$9(_rule, this, _assertClassBrand$b(_SettingsModel_brand, this, _createRuleModel).call(this, _rule2, _calendarSettings));
		}
		getMinutesFromTime(time) {
			const dateString = new Date().toDateString();
			const date = new Date("".concat(dateString, " ").concat("".concat(time).replace('.', ':'), ":00"));
			const shortTimeFormat = main_date.DateTimeFormat.getFormat('SHORT_TIME_FORMAT');
			const parsedTime = calendar_util.Util.parseTime(main_date.DateTimeFormat.format(shortTimeFormat, date / 1000));
			return parsedTime.h * 60 + parsedTime.m;
		}
		getWorkingDays(weekHolidays) {
			const weekHolidaysInt = new Set(weekHolidays.map(day => calendar_util.Util.getIndByWeekDay(day)));
			return [0, 1, 2, 3, 4, 5, 6].filter(day => !weekHolidaysInt.has(day));
		}
		isDefaultRule() {
			return !this.isDifferentFrom(this.getRule().getDefaultRule());
		}
		isDifferentFrom(anotherRule) {
			return this.getChanges(anotherRule, this.getRule()).length > 0;
		}
		getChanges(rule) {
			const currentRule = this.getRule().toArray();
			const anotherRule = (rule !== null && rule !== void 0 ? rule : this.getRule().getDefaultRule()).toArray();
			const sizeChanged = currentRule.slotSize !== anotherRule.slotSize;
			const daysChanged = JSON.stringify(currentRule.ranges) !== JSON.stringify(anotherRule.ranges);
			const changes = [];
			if (daysChanged) {
				changes.push(calendar_sharing_analytics.Analytics.ruleChanges.custom_days);
			}
			if (sizeChanged) {
				changes.push(calendar_sharing_analytics.Analytics.ruleChanges.custom_length);
			}
			return changes;
		}
		sortRanges() {
			this.getRule().sortRanges();
		}
		getRule() {
			return _classPrivateFieldGet$9(_rule, this);
		}
		getUserInfo() {
			return _classPrivateFieldGet$9(_params$3, this).userInfo;
		}
		getContext() {
			return _classPrivateFieldGet$9(_params$3, this).context;
		}
		getLinkHash() {
			return _classPrivateFieldGet$9(_params$3, this).linkHash;
		}
		getSharingUrl() {
			return _classPrivateFieldGet$9(_params$3, this).sharingUrl;
		}
		isCollapsed() {
			return _classPrivateFieldGet$9(_params$3, this).collapsed;
		}
		sortJointLinksByFrequentUse() {
			return _classPrivateFieldGet$9(_params$3, this).sortJointLinksByFrequentUse;
		}
		getCalendarContext() {
			return _classPrivateFieldGet$9(_params$3, this).calendarContext;
		}
		changeSortJointLinksByFrequentUse() {
			_classPrivateFieldGet$9(_params$3, this).sortJointLinksByFrequentUse = !_classPrivateFieldGet$9(_params$3, this).sortJointLinksByFrequentUse;
			_assertClassBrand$b(_SettingsModel_brand, this, _updateSortByFrequentUse).call(this);
		}
		setMemberIds(memberIds) {
			_classPrivateFieldSet$9(_memberIds, this, memberIds);
		}
		getMemberIds() {
			return _classPrivateFieldGet$9(_memberIds, this);
		}
		async saveJointLink() {
			var _classPrivateFieldGet2, _classPrivateFieldGet3;
			const action = ((_classPrivateFieldGet2 = _classPrivateFieldGet$9(_params$3, this).calendarContext) === null || _classPrivateFieldGet2 === void 0 ? void 0 : _classPrivateFieldGet2.sharingObjectType) === 'group' ? 'calendar.api.sharinggroupajax.generateJointSharingLink' : 'calendar.api.sharingajax.generateUserJointSharingLink';
			const response = await BX.ajax.runAction(action, {
				data: {
					memberIds: this.getMemberIds(),
					groupId: (_classPrivateFieldGet3 = _classPrivateFieldGet$9(_params$3, this).calendarContext) === null || _classPrivateFieldGet3 === void 0 ? void 0 : _classPrivateFieldGet3.sharingObjectId
				}
			});
			return response.data;
		}
		save() {
			if (!this.isDifferentFrom(_assertClassBrand$b(_SettingsModel_brand, this, _createRuleModel).call(this, _classPrivateFieldGet$9(_params$3, this).rule, _classPrivateFieldGet$9(_params$3, this).calendarSettings))) {
				return null;
			}
			const changes = this.getChanges();
			calendar_sharing_analytics.Analytics.sendRuleUpdated(this.getContext(), changes);
			const newRule = this.getRule().toArray();
			return new Promise((resolve, reject) => {
				BX.ajax.runAction('calendar.api.sharingajax.saveLinkRule', {
					data: {
						linkHash: this.getLinkHash(),
						ruleArray: newRule
					}
				}).then(() => {
					main_core_events.EventEmitter.emit('CalendarSharing:RuleUpdated');
					_classPrivateFieldGet$9(_params$3, this).rule = newRule;
					resolve();
				}, error => {
					// eslint-disable-next-line no-console
					console.error(error);
					reject();
				});
			});
		}
		increaseFrequentUse() {
			void BX.ajax.runAction('calendar.api.sharingajax.increaseFrequentUse', {
				data: {
					hash: this.getLinkHash()
				}
			});
		}
		updateCollapsed(isCollapsed) {
			void BX.ajax.runAction('calendar.api.sharingajax.updateSharingSettingsCollapsed', {
				data: {
					collapsed: isCollapsed ? 'Y' : 'N'
				}
			});
		}
	}
	function _createRuleModel(rule, calendarSettings) {
		const weekStart = calendarSettings.weekStart,
			weekHolidays = calendarSettings.weekHolidays,
			workTimeStart = calendarSettings.workTimeStart,
			workTimeEnd = calendarSettings.workTimeEnd;
		return new RuleModel({
			rule,
			calendarSettings: {
				weekStart: calendar_util.Util.getIndByWeekDay(weekStart),
				workTimeStart: this.getMinutesFromTime(workTimeStart),
				workTimeEnd: this.getMinutesFromTime(workTimeEnd),
				workDays: this.getWorkingDays(weekHolidays)
			}
		});
	}
	function _updateSortByFrequentUse() {
		BX.ajax.runAction('calendar.api.sharingajax.setSortJointLinksByFrequentUse', {
			data: {
				sortByFrequentUse: _classPrivateFieldGet$9(_params$3, this).sortJointLinksByFrequentUse ? 'Y' : 'N'
			}
		});
	}

	var _templateObject$8;
	class Weekday {
		constructor(options) {
			this.wrap = null;
			this.name = options.name;
			this.index = options.index;
			this.active = options.active;
			this.onSelected = main_core.Type.isFunction(options.onSelected) ? options.onSelected : () => {};
			this.onDiscarded = main_core.Type.isFunction(options.onDiscarded) ? options.onDiscarded : () => {};
			this.onMouseDown = main_core.Type.isFunction(options.onMouseDown) ? options.onMouseDown : () => {};
			this.canBeDiscarded = main_core.Type.isFunction(options.canBeDiscarded) ? options.canBeDiscarded : () => {};
		}
		render() {
			const className = this.active ? '--selected' : '';
			this.wrap = main_core.Tag.render(_templateObject$8 || (_templateObject$8 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-popup-weekday ", "\" onmousedown=\"", "\">\n\t\t\t\t<div class=\"calendar-sharing__settings-popup-weekday-text\">", "</div>\n\t\t\t\t<div class=\"calendar-sharing__settings-popup-weekday-icon\"></div>\n\t\t\t</div>\n\t\t"])), className, e => this.handleMouseDown(e), this.name);
			return this.wrap;
		}
		handleMouseDown(event) {
			if (this.active) {
				this.discard();
			} else {
				this.select();
			}
			this.onMouseDown(event, this);
		}
		select() {
			this.active = true;
			main_core.Dom.addClass(this.wrap, '--selected');
			this.onSelected();
		}
		discard() {
			if (!this.canBeDiscarded()) {
				return;
			}
			this.active = false;
			main_core.Dom.removeClass(this.wrap, '--selected');
			this.onDiscarded();
		}
	}

	var _templateObject$7, _templateObject2$6, _templateObject3$5, _templateObject4$5, _templateObject5$5, _templateObject6$5, _templateObject7$5, _templateObject8$4;
	function _classPrivateMethodInitSpec$5(e, a) { _checkPrivateRedeclaration$8(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$8(e, t, a) { _checkPrivateRedeclaration$8(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$8(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateGetter$3(s, r, a) { return a(_assertClassBrand$a(s, r)); }
	function _classPrivateFieldGet$8(s, a) { return s.get(_assertClassBrand$a(s, a)); }
	function _classPrivateFieldSet$8(s, a, r) { return s.set(_assertClassBrand$a(s, a), r), r; }
	function _assertClassBrand$a(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _params$2 = /*#__PURE__*/new WeakMap();
	var _layout$8 = /*#__PURE__*/new WeakMap();
	var _Range_brand = /*#__PURE__*/new WeakSet();
	class Range {
		constructor(params) {
			_classPrivateMethodInitSpec$5(this, _Range_brand);
			_classPrivateFieldInitSpec$8(this, _params$2, void 0);
			_classPrivateFieldInitSpec$8(this, _layout$8, void 0);
			_classPrivateFieldSet$8(_params$2, this, params);
			_classPrivateFieldSet$8(_layout$8, this, {});
			this.showReadOnlyPopup = main_core.Type.isFunction(params.showReadOnlyPopup) ? params.showReadOnlyPopup : () => {};
			this.onRangeUpdated = _assertClassBrand$a(_Range_brand, this, _onRangeUpdated).bind(this);
			_assertClassBrand$a(_Range_brand, this, _bindEvents$2).call(this);
		}
		hasShownPopups() {
			const weekdaysPopupShown = this.weekdaysMenu.isShown();
			const startPopupShown = main_core.Dom.hasClass(_classPrivateFieldGet$8(_layout$8, this).fromTimeSelect, '--active');
			const endPopupShown = main_core.Dom.hasClass(_classPrivateFieldGet$8(_layout$8, this).toTimeSelect, '--active');
			return weekdaysPopupShown || startPopupShown || endPopupShown;
		}
		destroy() {
			_classPrivateFieldGet$8(_layout$8, this).wrap.remove();
			_assertClassBrand$a(_Range_brand, this, _unbindEvents).call(this);
		}
		render() {
			_classPrivateFieldGet$8(_layout$8, this).wrap = main_core.Tag.render(_templateObject$7 || (_templateObject$7 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-range\">\n\t\t\t\t", "\n\t\t\t\t<div class=\"calendar-sharing__settings-time-interval\">\n\t\t\t\t\t", "\n\t\t\t\t\t<div class=\"calendar-sharing__settings-dash\"></div>\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _assertClassBrand$a(_Range_brand, this, _renderWeekdaysSelect).call(this), _assertClassBrand$a(_Range_brand, this, _renderTimeFromSelect).call(this), _assertClassBrand$a(_Range_brand, this, _renderTimeToSelect).call(this), this.renderButton());
			if (_classPrivateGetter$3(_Range_brand, this, _get_model$2).isNew()) {
				_assertClassBrand$a(_Range_brand, this, _animate).call(this);
			}
			return _classPrivateFieldGet$8(_layout$8, this).wrap;
		}
		renderButton() {
			var _classPrivateFieldGet2;
			const button = _assertClassBrand$a(_Range_brand, this, _getButton).call(this);
			(_classPrivateFieldGet2 = _classPrivateFieldGet$8(_layout$8, this).button) === null || _classPrivateFieldGet2 === void 0 || _classPrivateFieldGet2.replaceWith(button);
			_classPrivateFieldGet$8(_layout$8, this).button = button;
			return _classPrivateFieldGet$8(_layout$8, this).button;
		}
		updateWeekdaysTitle() {
			_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect.title = _classPrivateGetter$3(_Range_brand, this, _get_model$2).formatWeekdays(false);
			_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect.innerText = _classPrivateGetter$3(_Range_brand, this, _get_model$2).getWeekdaysTitle(true);
			const weekdaysSelectWidth = _classPrivateFieldGet$8(_layout$8, this).weekdaysSelect.offsetWidth - 32;
			const weekdaysTextWidth = _assertClassBrand$a(_Range_brand, this, _getTextNodeWidth).call(this, _classPrivateFieldGet$8(_layout$8, this).weekdaysSelect.firstChild);
			const weekdaysWidthIsOverflowing = weekdaysSelectWidth < weekdaysTextWidth;
			if (weekdaysWidthIsOverflowing) {
				_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect.innerText = _classPrivateGetter$3(_Range_brand, this, _get_model$2).getWeekdaysTitle(false);
			}
		}
		formatAmPmSpan(time) {
			return time.toLowerCase().replace(/(am|pm)/g, '<span class="calendar-sharing__settings-time-am-pm">$1</span>');
		}
	}
	function _get_model$2(_this) {
		return _classPrivateFieldGet$8(_params$2, _this).model;
	}
	function _bindEvents$2() {
		_classPrivateGetter$3(_Range_brand, this, _get_model$2).subscribe('updated', this.onRangeUpdated);
	}
	function _unbindEvents() {
		_classPrivateGetter$3(_Range_brand, this, _get_model$2).unsubscribe('updated', this.onRangeUpdated);
	}
	function _onRangeUpdated() {
		this.updateWeekdaysTitle();
	}
	function _animate() {
		main_core.Dom.addClass(_classPrivateFieldGet$8(_layout$8, this).wrap, '--animate-show');
		setTimeout(() => {
			main_core.Dom.removeClass(_classPrivateFieldGet$8(_layout$8, this).wrap, '--animate-show');
			_classPrivateGetter$3(_Range_brand, this, _get_model$2).setNew(false);
		}, 300);
	}
	function _getButton() {
		if (_classPrivateGetter$3(_Range_brand, this, _get_model$2).isDeletable()) {
			return main_core.Tag.render(_templateObject2$6 || (_templateObject2$6 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div\n\t\t\t\t\tclass=\"calendar-sharing__settings-delete\"\n\t\t\t\t\tonclick=\"", "\"\n\t\t\t\t></div>\n\t\t\t"])), _assertClassBrand$a(_Range_brand, this, _onDeleteButtonClickHandler).bind(this));
		}
		return main_core.Tag.render(_templateObject3$5 || (_templateObject3$5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div\n\t\t\t\tclass=\"calendar-sharing__settings-add\"\n\t\t\t\tonclick=\"", "\"\n\t\t\t></div>\n\t\t"])), _assertClassBrand$a(_Range_brand, this, _onAddButtonClickHandler).bind(this));
	}
	function _onDeleteButtonClickHandler() {
		if (_classPrivateFieldGet$8(_params$2, this).readOnly) {
			this.showReadOnlyPopup(_classPrivateFieldGet$8(_layout$8, this).button);
		} else {
			_assertClassBrand$a(_Range_brand, this, _remove).call(this);
		}
	}
	function _onAddButtonClickHandler() {
		if (_classPrivateFieldGet$8(_params$2, this).readOnly) {
			this.showReadOnlyPopup(_classPrivateFieldGet$8(_layout$8, this).button);
		} else {
			_assertClassBrand$a(_Range_brand, this, _add).call(this);
		}
	}
	function _add() {
		_classPrivateGetter$3(_Range_brand, this, _get_model$2).getRule().addRange();
	}
	function _remove() {
		if (!_classPrivateGetter$3(_Range_brand, this, _get_model$2).getRule().removeRange(_classPrivateGetter$3(_Range_brand, this, _get_model$2))) {
			return;
		}
		main_core.Dom.addClass(_classPrivateFieldGet$8(_layout$8, this).wrap, '--animate-remove');
		setTimeout(() => this.destroy(), 300);
	}
	function _renderWeekdaysSelect() {
		const weekdaysLoc = calendar_util.Util.getWeekdaysLoc().map((loc, index) => {
			return {
				loc,
				index,
				active: _classPrivateGetter$3(_Range_brand, this, _get_model$2).getWeekDays().includes(index)
			};
		});
		weekdaysLoc.push(...weekdaysLoc.splice(0, _classPrivateGetter$3(_Range_brand, this, _get_model$2).getWeekStart()));
		_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect = main_core.Tag.render(_templateObject4$5 || (_templateObject4$5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div\n\t\t\t\tclass=\"calendar-sharing__settings-weekdays calendar-sharing__settings-select calendar-sharing__settings-select-arrow\"\n\t\t\t\ttitle=\"", "\"\n\t\t\t>\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _classPrivateGetter$3(_Range_brand, this, _get_model$2).formatWeekdays(), _classPrivateGetter$3(_Range_brand, this, _get_model$2).getWeekdaysTitle());
		const observer = new IntersectionObserver(() => {
			if (_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect.offsetWidth > 0) {
				this.updateWeekdaysTitle();
			}
		});
		observer.observe(_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect);
		main_core.Event.bind(_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect, 'click', _assertClassBrand$a(_Range_brand, this, _onWeekdaysSelectClickHandler).bind(this));
		this.weekdays = weekdaysLoc.map(weekdayLoc => _assertClassBrand$a(_Range_brand, this, _createWeekday).call(this, weekdayLoc));
		const weekdaysPopupId = "calendar-sharing-settings-weekdays-".concat(_classPrivateFieldGet$8(_params$2, this).model.id);
		this.weekdaysMenu = main_popup.PopupManager.getPopupById(weekdaysPopupId);
		if (!this.weekdaysMenu) {
			this.weekdaysMenu = _assertClassBrand$a(_Range_brand, this, _createWeekdaysPopup).call(this, weekdaysPopupId);
			this.weekdaysMenu.canBeClosed = true;
		}
		this.weekdaysMenu.setBindElement(_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect);
		return _classPrivateFieldGet$8(_layout$8, this).weekdaysSelect;
	}
	function _getTextNodeWidth(textNode) {
		const spanNode = BX.Tag.render(_templateObject5$5 || (_templateObject5$5 = babelHelpers.taggedTemplateLiteral(["<span style=\"position: absolute;\">", "</span>"])), textNode.cloneNode());
		textNode.replaceWith(spanNode);
		const textWidth = spanNode.offsetWidth;
		spanNode.replaceWith(textNode);
		return textWidth;
	}
	function _createWeekdaysPopup(id) {
		return new main_popup.Popup({
			id,
			content: main_core.Tag.render(_templateObject6$5 || (_templateObject6$5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__settings-popup-weekdays\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), this.weekdays.map(weekday => weekday.render())),
			autoHide: true,
			closeByEsc: true,
			angle: {
				position: 'top',
				offset: 105
			},
			autoHideHandler: () => this.weekdaysMenu.canBeClosed,
			events: {
				onPopupShow: () => main_core.Dom.addClass(_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect, '--active'),
				onPopupClose: () => main_core.Dom.removeClass(_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect, '--active')
			}
		});
	}
	function _createWeekday(weekdayLoc) {
		return new Weekday({
			name: weekdayLoc.loc,
			index: weekdayLoc.index,
			active: weekdayLoc.active,
			onSelected: () => _classPrivateGetter$3(_Range_brand, this, _get_model$2).addWeekday(weekdayLoc.index),
			onDiscarded: () => _classPrivateGetter$3(_Range_brand, this, _get_model$2).removeWeekday(weekdayLoc.index),
			canBeDiscarded: () => _classPrivateGetter$3(_Range_brand, this, _get_model$2).getWeekDays().length > 1,
			onMouseDown: _assertClassBrand$a(_Range_brand, this, _onWeekdayMouseDown).bind(this)
		});
	}
	function _onWeekdayMouseDown(event, currentWeekday) {
		this.weekdaysMenu.canBeClosed = false;
		const startX = event.clientX;
		const select = currentWeekday.active;
		this.controllableWeekdays = [];
		this.collectIntersectedWeekdays = e => {
			for (const weekday of this.weekdays) {
				const right = weekday.wrap.getBoundingClientRect().right;
				const left = weekday.wrap.getBoundingClientRect().left;
				if (startX > right && e.clientX < right || startX < left && e.clientX > left || left < startX && startX < right) {
					if (!this.controllableWeekdays.includes(weekday)) {
						this.controllableWeekdays.push(weekday);
					}
					weekday.intersected = true;
				}
			}
		};
		this.onMouseMove = e => {
			this.controllableWeekdays.forEach(controllableWeekday => {
				controllableWeekday.intersected = false;
			});
			this.collectIntersectedWeekdays(e);
			for (const weekday of this.controllableWeekdays) {
				if (weekday.intersected && select || !weekday.intersected && !select) {
					weekday.select();
				} else {
					weekday.discard();
				}
			}
		};
		main_core.Event.bind(document, 'mousemove', this.onMouseMove);
		main_core.Event.bind(document, 'mouseup', () => {
			main_core.Event.unbind(document, 'mousemove', this.onMouseMove);
			setTimeout(() => {
				this.weekdaysMenu.canBeClosed = true;
			}, 0);
		});
	}
	function _renderTimeFromSelect() {
		_classPrivateFieldGet$8(_layout$8, this).fromTimeSelect = _assertClassBrand$a(_Range_brand, this, _renderTimeSelect).call(this, _classPrivateGetter$3(_Range_brand, this, _get_model$2).getFromFormatted(), {
			getTimeStamps: () => _classPrivateGetter$3(_Range_brand, this, _get_model$2).getAvailableTimeFrom(),
			isSelected: minutes => _classPrivateGetter$3(_Range_brand, this, _get_model$2).getFrom() === minutes,
			onItemSelected: minutes => _classPrivateGetter$3(_Range_brand, this, _get_model$2).setFrom(minutes)
		}, 'calendar-sharing-settings-range-from');
		return _classPrivateFieldGet$8(_layout$8, this).fromTimeSelect;
	}
	function _renderTimeToSelect() {
		_classPrivateFieldGet$8(_layout$8, this).toTimeSelect = _assertClassBrand$a(_Range_brand, this, _renderTimeSelect).call(this, _classPrivateGetter$3(_Range_brand, this, _get_model$2).getToFormatted(), {
			getTimeStamps: () => _classPrivateGetter$3(_Range_brand, this, _get_model$2).getAvailableTimeTo(),
			isSelected: minutes => _classPrivateGetter$3(_Range_brand, this, _get_model$2).getTo() === minutes,
			onItemSelected: minutes => _classPrivateGetter$3(_Range_brand, this, _get_model$2).setTo(minutes)
		}, 'calendar-sharing-settings-range-to');
		return _classPrivateFieldGet$8(_layout$8, this).toTimeSelect;
	}
	function _renderTimeSelect(time, callbacks, dataId) {
		const timeSelect = main_core.Tag.render(_templateObject7$5 || (_templateObject7$5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div\n\t\t\t\tclass=\"calendar-sharing__settings-select calendar-sharing__settings-time calendar-sharing__settings-select-arrow\"\n\t\t\t\tdata-id=\"", "\"\n\t\t\t>\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), dataId, this.formatAmPmSpan(time));
		main_core.Event.bind(timeSelect, 'click', () => _assertClassBrand$a(_Range_brand, this, _onTimeSelectClickHandler).call(this, timeSelect, callbacks));
		return timeSelect;
	}
	function _onTimeSelectClickHandler(timeSelect, callbacks) {
		if (_classPrivateFieldGet$8(_params$2, this).readOnly) {
			this.showReadOnlyPopup(timeSelect);
		} else if (!main_core.Dom.hasClass(timeSelect, '--active')) {
			_assertClassBrand$a(_Range_brand, this, _showTimeMenu).call(this, timeSelect, callbacks);
		}
	}
	function _showTimeMenu(timeSelect, callbacks) {
		let timeMenu;
		const items = callbacks.getTimeStamps().map(timeStamp => {
			return {
				html: main_core.Tag.render(_templateObject8$4 || (_templateObject8$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t\t<div class=\"calendar-sharing__am-pm-container\">", "</div>\n\t\t\t\t"])), timeStamp.name),
				className: callbacks.isSelected(timeStamp.value) ? 'menu-popup-no-icon --selected' : 'menu-popup-no-icon',
				onclick: () => {
					timeSelect.innerHTML = timeStamp.name;
					callbacks.onItemSelected(timeStamp.value);
					timeMenu.close();
				}
			};
		});
		timeMenu = main_popup.MenuManager.create({
			id: "calendar-sharing-settings-time-menu".concat(Date.now()),
			className: 'calendar-sharing-settings-time-menu',
			bindElement: timeSelect,
			items,
			autoHide: true,
			closeByEsc: true,
			events: {
				onShow: () => main_core.Dom.addClass(timeSelect, '--active'),
				onClose: () => main_core.Dom.removeClass(timeSelect, '--active')
			},
			maxHeight: 300,
			minWidth: timeSelect.offsetWidth
		});
		timeMenu.show();
		const timezonesPopup = timeMenu.getPopupWindow();
		const popupContent = timezonesPopup.getContentContainer();
		const selectedTimezoneItem = popupContent.querySelector('.menu-popup-item.--selected');
		popupContent.scrollTop = selectedTimezoneItem.offsetTop - selectedTimezoneItem.offsetHeight * 2;
	}
	function _onWeekdaysSelectClickHandler() {
		if (_classPrivateFieldGet$8(_params$2, this).readOnly) {
			this.showReadOnlyPopup(_classPrivateFieldGet$8(_layout$8, this).weekdaysSelect);
		} else {
			this.weekdaysMenu.show();
		}
	}

	var _templateObject$6, _templateObject2$5, _templateObject3$4, _templateObject4$4, _templateObject5$4, _templateObject6$4, _templateObject7$4, _templateObject8$3, _templateObject9$1;
	function _classPrivateMethodInitSpec$4(e, a) { _checkPrivateRedeclaration$7(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$7(e, t, a) { _checkPrivateRedeclaration$7(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$7(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateGetter$2(s, r, a) { return a(_assertClassBrand$9(s, r)); }
	function _classPrivateFieldGet$7(s, a) { return s.get(_assertClassBrand$9(s, a)); }
	function _classPrivateFieldSet$7(s, a, r) { return s.set(_assertClassBrand$9(s, a), r), r; }
	function _assertClassBrand$9(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _params$1 = /*#__PURE__*/new WeakMap();
	var _layout$7 = /*#__PURE__*/new WeakMap();
	var _Settings_brand = /*#__PURE__*/new WeakSet();
	class Settings {
		constructor(params) {
			_classPrivateMethodInitSpec$4(this, _Settings_brand);
			_classPrivateFieldInitSpec$7(this, _params$1, void 0);
			_classPrivateFieldInitSpec$7(this, _layout$7, void 0);
			_classPrivateFieldSet$7(_params$1, this, params);
			_classPrivateFieldSet$7(_layout$7, this, {});
			this.readOnly = params.readOnly;
			_assertClassBrand$9(_Settings_brand, this, _bindEvents$1).call(this);
		}
		hasShownPopups() {
			var _classPrivateFieldGet2, _this$readOnlyPopup;
			const rangesWithPopup = (_classPrivateFieldGet2 = _classPrivateFieldGet$7(_layout$7, this).ranges.filter(range => range.hasShownPopups())) !== null && _classPrivateFieldGet2 !== void 0 ? _classPrivateFieldGet2 : [];
			const rangePopupShown = rangesWithPopup.length > 0;
			const slotSizePopupShown = main_core.Dom.hasClass(_classPrivateFieldGet$7(_layout$7, this).slotSizeSelect, '--active');
			const readOnlyPopupShown = (_this$readOnlyPopup = this.readOnlyPopup) === null || _this$readOnlyPopup === void 0 ? void 0 : _this$readOnlyPopup.isShown();
			return rangePopupShown || slotSizePopupShown || readOnlyPopupShown;
		}
		render() {
			const readOnlyClass = this.readOnly ? '--read-only' : '';
			const expandedClass = _classPrivateGetter$2(_Settings_brand, this, _get_model$1).isCollapsed() ? '--hide' : '';
			const contextClass = "--".concat(_classPrivateGetter$2(_Settings_brand, this, _get_model$1).getContext());
			_classPrivateFieldGet$7(_layout$7, this).wrap = main_core.Tag.render(_templateObject$6 || (_templateObject$6 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings ", " ", " ", "\">\n\t\t\t\t", "\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), readOnlyClass, expandedClass, contextClass, _assertClassBrand$9(_Settings_brand, this, _renderHeader).call(this), _assertClassBrand$9(_Settings_brand, this, _renderRule).call(this));
			return _classPrivateFieldGet$7(_layout$7, this).wrap;
		}
	}
	function _get_model$1(_this) {
		return _classPrivateFieldGet$7(_params$1, _this).model;
	}
	function _get_rule(_this2) {
		return _classPrivateGetter$2(_Settings_brand, _this2, _get_model$1).getRule();
	}
	function _bindEvents$1() {
		_classPrivateGetter$2(_Settings_brand, this, _get_rule).subscribe('updated', _assertClassBrand$9(_Settings_brand, this, _onRuleUpdated).bind(this));
		_classPrivateGetter$2(_Settings_brand, this, _get_rule).subscribe('rangeDeleted', _assertClassBrand$9(_Settings_brand, this, _onRangeDeleted).bind(this));
	}
	function _onRuleUpdated() {
		_assertClassBrand$9(_Settings_brand, this, _updateSubtitle).call(this);
		_assertClassBrand$9(_Settings_brand, this, _removeRuleHeight).call(this);
		_assertClassBrand$9(_Settings_brand, this, _renderRanges).call(this);
	}
	function _onRangeDeleted() {
		_assertClassBrand$9(_Settings_brand, this, _updateSubtitle).call(this);
		_assertClassBrand$9(_Settings_brand, this, _removeRuleHeight).call(this);
		_classPrivateFieldGet$7(_layout$7, this).ranges.forEach(range => range.renderButton());
	}
	function _renderHeader() {
		return main_core.Tag.render(_templateObject2$5 || (_templateObject2$5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-header-container\">\n\t\t\t\t<div class=\"calendar-sharing__settings-header\">\n\t\t\t\t\t<div class=\"calendar-sharing__settings-title\">\n\t\t\t\t\t\t", "\n\t\t\t\t\t</div>\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t\t<div class=\"calendar-sharing__settings-header-button\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t"])), main_core.Loc.getMessage('CALENDAR_SHARING_SETTINGS_TITLE_V2'), _assertClassBrand$9(_Settings_brand, this, _renderSubtitle).call(this), _assertClassBrand$9(_Settings_brand, this, _renderExpandRuleButton).call(this));
	}
	function _renderSubtitle() {
		_classPrivateFieldGet$7(_layout$7, this).subtitle = main_core.Tag.render(_templateObject3$4 || (_templateObject3$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-subtitle\">\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _assertClassBrand$9(_Settings_brand, this, _getSubtitleText).call(this));
		return _classPrivateFieldGet$7(_layout$7, this).subtitle;
	}
	function _updateSubtitle() {
		if (!_classPrivateFieldGet$7(_layout$7, this).subtitle) {
			return;
		}
		_classPrivateFieldGet$7(_layout$7, this).subtitle.innerText = _assertClassBrand$9(_Settings_brand, this, _getSubtitleText).call(this);
	}
	function _getSubtitleText() {
		if (_classPrivateGetter$2(_Settings_brand, this, _get_model$1).isDefaultRule()) {
			return main_core.Loc.getMessage('CALENDAR_SHARING_SETTINGS_SUBTITLE_DEFAULT');
		}
		return main_core.Loc.getMessage('CALENDAR_SHARING_SETTINGS_SUBTITLE_PERSONAL');
	}
	function _renderExpandRuleButton() {
		if (this.readOnly) {
			return '';
		}
		_classPrivateFieldGet$7(_layout$7, this).expandRuleArrow = main_core.Tag.render(_templateObject4$4 || (_templateObject4$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-select-arrow ", "\"></div>\n\t\t"])), _classPrivateGetter$2(_Settings_brand, this, _get_model$1).isCollapsed() ? '' : '--active');
		_classPrivateFieldGet$7(_layout$7, this).expandRuleButton = main_core.Tag.render(_templateObject5$4 || (_templateObject5$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-expand\">\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _classPrivateFieldGet$7(_layout$7, this).expandRuleArrow);
		main_core.Event.bind(_classPrivateFieldGet$7(_layout$7, this).expandRuleButton, 'click', _assertClassBrand$9(_Settings_brand, this, _toggleExpand).bind(this));
		return _classPrivateFieldGet$7(_layout$7, this).expandRuleButton;
	}
	function _renderRule() {
		_classPrivateFieldGet$7(_layout$7, this).rule = main_core.Tag.render(_templateObject6$4 || (_templateObject6$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-rule\">\n\t\t\t\t", "\n\t\t\t\t<div class=\"calendar-sharing__settings-slotSize\">\n\t\t\t\t\t<span class=\"calendar-sharing__settings-slotSize-title\">", "</span>\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t"])), _assertClassBrand$9(_Settings_brand, this, _renderRanges).call(this), main_core.Loc.getMessage('CALENDAR_SHARING_SETTINGS_SLOT_SIZE_V2'), _assertClassBrand$9(_Settings_brand, this, _renderSettingsSlotSizeSelect).call(this));
		return _classPrivateFieldGet$7(_layout$7, this).rule;
	}
	function _toggleExpand() {
		_assertClassBrand$9(_Settings_brand, this, _updateRuleHeight).call(this);
		setTimeout(() => {
			main_core.Dom.toggleClass(_classPrivateFieldGet$7(_layout$7, this).wrap, '--hide');
			main_core.Dom.toggleClass(_classPrivateFieldGet$7(_layout$7, this).expandRuleArrow, '--active');
			_classPrivateGetter$2(_Settings_brand, this, _get_model$1).updateCollapsed(main_core.Dom.hasClass(_classPrivateFieldGet$7(_layout$7, this).wrap, '--hide'));
		}, 0);
	}
	function _updateRuleHeight() {
		main_core.Dom.style(_classPrivateFieldGet$7(_layout$7, this).rule, 'height', "".concat(_assertClassBrand$9(_Settings_brand, this, _calculateRuleHeight).call(this), "px"));
	}
	function _renderRanges() {
		var _classPrivateFieldGet3, _classPrivateFieldGet4;
		(_classPrivateFieldGet3 = _classPrivateFieldGet$7(_layout$7, this).ranges) === null || _classPrivateFieldGet3 === void 0 || _classPrivateFieldGet3.forEach(range => range.destroy());
		_classPrivateFieldGet$7(_layout$7, this).ranges = _classPrivateGetter$2(_Settings_brand, this, _get_rule).getRanges().map(range => _assertClassBrand$9(_Settings_brand, this, _createRange).call(this, range));
		const rangesContainer = main_core.Tag.render(_templateObject7$4 || (_templateObject7$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__settings-range-list\">\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _classPrivateFieldGet$7(_layout$7, this).ranges.map(range => range.render()));
		(_classPrivateFieldGet4 = _classPrivateFieldGet$7(_layout$7, this).rangesContainer) === null || _classPrivateFieldGet4 === void 0 || _classPrivateFieldGet4.replaceWith(rangesContainer);
		_classPrivateFieldGet$7(_layout$7, this).rangesContainer = rangesContainer;
		_classPrivateFieldGet$7(_layout$7, this).ranges.forEach(range => range.updateWeekdaysTitle());
		return rangesContainer;
	}
	function _createRange(range) {
		return new Range({
			model: range,
			readOnly: this.readOnly,
			showReadOnlyPopup: _assertClassBrand$9(_Settings_brand, this, _showReadOnlyPopup).bind(this)
		});
	}
	function _renderSettingsSlotSizeSelect() {
		_classPrivateFieldGet$7(_layout$7, this).slotSizeText = main_core.Tag.render(_templateObject8$3 || (_templateObject8$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<span class=\"calendar-sharing__settings-select-link\">\n\t\t\t\t", "\n\t\t\t</span>\n\t\t"])), _classPrivateGetter$2(_Settings_brand, this, _get_rule).getFormattedSlotSize());
		_classPrivateFieldGet$7(_layout$7, this).slotSizeSelect = main_core.Tag.render(_templateObject9$1 || (_templateObject9$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<span class=\"calendar-sharing__settings-select-arrow --small-arrow\">\n\t\t\t\t", "\n\t\t\t</span>\n\t\t"])), _classPrivateFieldGet$7(_layout$7, this).slotSizeText);
		main_core.Event.bind(_classPrivateFieldGet$7(_layout$7, this).slotSizeSelect, 'click', _assertClassBrand$9(_Settings_brand, this, _slotSizeSelectClickHandler).bind(this));
		this.slotSizeMenu = main_popup.MenuManager.create({
			id: "calendar-sharing-settings-slotSize".concat(Date.now()),
			bindElement: _classPrivateFieldGet$7(_layout$7, this).slotSizeSelect,
			items: _classPrivateGetter$2(_Settings_brand, this, _get_model$1).getRule().getAvailableIntervals().map(minutes => {
				return {
					text: calendar_util.Util.formatDuration(minutes),
					onclick: () => {
						_classPrivateGetter$2(_Settings_brand, this, _get_rule).setSlotSize(minutes);
						_classPrivateFieldGet$7(_layout$7, this).slotSizeText.innerHTML = _classPrivateGetter$2(_Settings_brand, this, _get_rule).getFormattedSlotSize();
						this.slotSizeMenu.close();
					}
				};
			}),
			closeByEsc: true,
			events: {
				onShow: () => main_core.Dom.addClass(_classPrivateFieldGet$7(_layout$7, this).slotSizeSelect, '--active'),
				onClose: () => main_core.Dom.removeClass(_classPrivateFieldGet$7(_layout$7, this).slotSizeSelect, '--active')
			}
		});
		return _classPrivateFieldGet$7(_layout$7, this).slotSizeSelect;
	}
	function _calculateRuleHeight() {
		const topMarginHeight = 10;
		const bottomMarginHeight = 2;
		const marginsHeight = topMarginHeight + bottomMarginHeight;
		const slotSizeHeight = 15;
		const rangeHeight = 45;
		return rangeHeight * _classPrivateGetter$2(_Settings_brand, this, _get_model$1).getRule().getRanges().length + (marginsHeight + slotSizeHeight);
	}
	function _removeRuleHeight() {
		main_core.Dom.style(_classPrivateFieldGet$7(_layout$7, this).rule, 'height', null);
	}
	function _slotSizeSelectClickHandler() {
		if (this.readOnly) {
			_assertClassBrand$9(_Settings_brand, this, _showReadOnlyPopup).call(this, _classPrivateFieldGet$7(_layout$7, this).slotSizeSelect);
		} else {
			this.slotSizeMenu.show();
		}
	}
	function _showReadOnlyPopup(pivotNode) {
		_assertClassBrand$9(_Settings_brand, this, _closeReadOnlyPopup).call(this);
		_assertClassBrand$9(_Settings_brand, this, _getReadOnlyPopup).call(this, pivotNode).show();
	}
	function _getReadOnlyPopup(pivotNode) {
		var _classPrivateGetter$g;
		const readonlyHint = ((_classPrivateGetter$g = _classPrivateGetter$2(_Settings_brand, this, _get_model$1).getCalendarContext()) === null || _classPrivateGetter$g === void 0 ? void 0 : _classPrivateGetter$g.sharingObjectType) === 'group' ? 'CALENDAR_SHARING_SETTINGS_READ_ONLY_HINT_GROUP' : 'CALENDAR_SHARING_SETTINGS_READ_ONLY_HINT';
		this.readOnlyPopup = new main_popup.Popup({
			bindElement: pivotNode,
			className: 'calendar-sharing__settings-read-only-hint',
			content: main_core.Loc.getMessage(readonlyHint),
			angle: {
				offset: 0
			},
			width: 300,
			offsetLeft: pivotNode.offsetWidth / 2,
			darkMode: true,
			autoHide: true
		});
		main_core.Event.bind(this.readOnlyPopup.popupContainer, 'click', () => _assertClassBrand$9(_Settings_brand, this, _closeReadOnlyPopup).call(this));
		clearTimeout(this.closePopupTimeout);
		this.closePopupTimeout = setTimeout(() => _assertClassBrand$9(_Settings_brand, this, _closeReadOnlyPopup).call(this), 3000);
		return this.readOnlyPopup;
	}
	function _closeReadOnlyPopup() {
		var _this$readOnlyPopup2;
		(_this$readOnlyPopup2 = this.readOnlyPopup) === null || _this$readOnlyPopup2 === void 0 || _this$readOnlyPopup2.destroy();
	}

	var _templateObject$5;
	function _classPrivateFieldInitSpec$6(e, t, a) { _checkPrivateRedeclaration$6(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$6(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$6(s, a) { return s.get(_assertClassBrand$8(s, a)); }
	function _classPrivateFieldSet$6(s, a, r) { return s.set(_assertClassBrand$8(s, a), r), r; }
	function _assertClassBrand$8(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _bindElement$2 = /*#__PURE__*/new WeakMap();
	var _layout$6 = /*#__PURE__*/new WeakMap();
	var _popup$2 = /*#__PURE__*/new WeakMap();
	class HintInfo {
		constructor(props) {
			_classPrivateFieldInitSpec$6(this, _bindElement$2, void 0);
			_classPrivateFieldInitSpec$6(this, _layout$6, void 0);
			_classPrivateFieldInitSpec$6(this, _popup$2, void 0);
			_classPrivateFieldSet$6(_bindElement$2, this, props.bindElement);
			_classPrivateFieldSet$6(_layout$6, this, {});
			_classPrivateFieldSet$6(_popup$2, this, new main_popup.Popup({
				bindElement: _classPrivateFieldGet$6(_bindElement$2, this),
				bindOptions: {
					position: 'top'
				},
				angle: {
					offset: _classPrivateFieldGet$6(_bindElement$2, this).offsetWidth / 2 + 24
				},
				borderRadius: '24px',
				width: 425,
				content: this.getContent(),
				animation: 'fading-slide'
			}));
		}
		getContent() {
			if (!_classPrivateFieldGet$6(_layout$6, this).wrapper) {
				_classPrivateFieldGet$6(_layout$6, this).wrapper = main_core.Tag.render(_templateObject$5 || (_templateObject$5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-hint-wrapper\">\n\t\t\t\t\t<div class=\"calendar-sharing__user-selector-hint-text-wrapper\">\n\t\t\t\t\t\t<div class=\"calendar-sharing__user-selector-hint-text-title\">\n\t\t\t\t\t\t\t", "\n\t\t\t\t\t\t</div>\n\t\t\t\t\t\t<div class=\"calendar-sharing__user-selector-hint-text-desc\">\n\t\t\t\t\t\t\t", "\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t\t<div class=\"calendar-sharing__user-selector-hint-icon\"></div>\n\t\t\t\t</div>\n\t\t\t"])), main_core.Loc.getMessage('CALENDAR_SHARING_USER_SELECTOR_HINT_TITLE'), main_core.Loc.getMessage('CALENDAR_SHARING_USER_SELECTOR_HINT_DESC'));
			}
			return _classPrivateFieldGet$6(_layout$6, this).wrapper;
		}
		show() {
			var _classPrivateFieldGet2;
			(_classPrivateFieldGet2 = _classPrivateFieldGet$6(_popup$2, this)) === null || _classPrivateFieldGet2 === void 0 || _classPrivateFieldGet2.show();
		}
		close() {
			var _classPrivateFieldGet3;
			(_classPrivateFieldGet3 = _classPrivateFieldGet$6(_popup$2, this)) === null || _classPrivateFieldGet3 === void 0 || _classPrivateFieldGet3.close();
		}
	}

	var _templateObject$4, _templateObject2$4, _templateObject3$3, _templateObject4$3, _templateObject5$3, _templateObject6$3, _templateObject7$3;
	function _classPrivateMethodInitSpec$3(e, a) { _checkPrivateRedeclaration$5(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$5(e, t, a) { _checkPrivateRedeclaration$5(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$5(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$5(s, a) { return s.get(_assertClassBrand$7(s, a)); }
	function _classPrivateFieldSet$5(s, a, r) { return s.set(_assertClassBrand$7(s, a), r), r; }
	function _assertClassBrand$7(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _layout$5 = /*#__PURE__*/new WeakMap();
	var _userSelectorDialog = /*#__PURE__*/new WeakMap();
	var _selectedEntityList = /*#__PURE__*/new WeakMap();
	var _selectedEntityNodeList = /*#__PURE__*/new WeakMap();
	var _defaultUserEntity = /*#__PURE__*/new WeakMap();
	var _onMembersAdded = /*#__PURE__*/new WeakMap();
	var _model = /*#__PURE__*/new WeakMap();
	var _UserSelector_brand = /*#__PURE__*/new WeakSet();
	class UserSelector {
		constructor() {
			let props = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			_classPrivateMethodInitSpec$3(this, _UserSelector_brand);
			_classPrivateFieldInitSpec$5(this, _layout$5, void 0);
			_classPrivateFieldInitSpec$5(this, _userSelectorDialog, void 0);
			_classPrivateFieldInitSpec$5(this, _selectedEntityList, void 0);
			_classPrivateFieldInitSpec$5(this, _selectedEntityNodeList, void 0);
			_classPrivateFieldInitSpec$5(this, _defaultUserEntity, void 0);
			_classPrivateFieldInitSpec$5(this, _onMembersAdded, void 0);
			_classPrivateFieldInitSpec$5(this, _model, void 0);
			_classPrivateFieldSet$5(_layout$5, this, {});
			_classPrivateFieldSet$5(_userSelectorDialog, this, null);
			_classPrivateFieldSet$5(_selectedEntityList, this, {});
			_classPrivateFieldSet$5(_selectedEntityNodeList, this, {});
			_classPrivateFieldSet$5(_model, this, props.model);
			_classPrivateFieldSet$5(_defaultUserEntity, this, _classPrivateFieldGet$5(_model, this).getUserInfo());
			_classPrivateFieldSet$5(_onMembersAdded, this, props.onMembersAdded);
			this.openEntitySelector = this.openEntitySelector.bind(this);
		}
		render() {
			if (!_classPrivateFieldGet$5(_layout$5, this).wrapper) {
				const contextClass = "--".concat(_classPrivateFieldGet$5(_model, this).getContext());
				_classPrivateFieldGet$5(_layout$5, this).wrapper = main_core.Tag.render(_templateObject$4 || (_templateObject$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-main ", "\">\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), contextClass, _assertClassBrand$7(_UserSelector_brand, this, _renderTitle).call(this), this.renderUserSelectorWrapper());
			}
			return _classPrivateFieldGet$5(_layout$5, this).wrapper;
		}
		renderUserSelectorWrapper() {
			if (!_classPrivateFieldGet$5(_layout$5, this).userSelectorWrapper) {
				_classPrivateFieldGet$5(_layout$5, this).userSelectorWrapper = main_core.Tag.render(_templateObject2$4 || (_templateObject2$4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-wrapper\">\n\t\t\t\t\t", "\n\t\t\t\t\t<div class=\"calendar-sharing__user-selector-add\">\n\t\t\t\t\t\t<div class=\"ui-icon-set --plus-20\"></div>\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t"])), this.renderUserSelector());
				main_core.Event.bind(_classPrivateFieldGet$5(_layout$5, this).userSelectorWrapper, 'click', this.openEntitySelector);
			}
			return _classPrivateFieldGet$5(_layout$5, this).userSelectorWrapper;
		}
		renderUserSelector() {
			if (!_classPrivateFieldGet$5(_layout$5, this).userSelector) {
				const entityNode = this.getDefaultEntityNode();
				_classPrivateFieldGet$5(_layout$5, this).userSelector = main_core.Tag.render(_templateObject3$3 || (_templateObject3$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-container\" data-id=\"calendar-sharing-members\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), entityNode);
			}
			return _classPrivateFieldGet$5(_layout$5, this).userSelector;
		}
		getDefaultEntityNode() {
			const entityNode = this.renderUserEntity(_classPrivateFieldGet$5(_defaultUserEntity, this));
			const key = this.getEntityKey(_classPrivateFieldGet$5(_defaultUserEntity, this).id);
			_classPrivateFieldGet$5(_selectedEntityList, this)[key] = _classPrivateFieldGet$5(_defaultUserEntity, this);
			_classPrivateFieldGet$5(_selectedEntityNodeList, this)[key] = entityNode;
			_classPrivateFieldGet$5(_model, this).setMemberIds(this.getSelectedUserIdList());
			return entityNode;
		}
		renderUserEntity(entity) {
			if (entity.isCollabUser) {
				return main_core.Tag.render(_templateObject4$3 || (_templateObject4$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-entity-container\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), _assertClassBrand$7(_UserSelector_brand, this, _renderCollabAvatar).call(this, entity));
			}
			if (this.hasAvatar(entity.avatar)) {
				return main_core.Tag.render(_templateObject5$3 || (_templateObject5$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-entity-container\">\n\t\t\t\t\t<img class=\"calendar-sharing__user-selector-entity\" title=\"", "\" src=\"", "\" alt=\"\">\n\t\t\t\t</div>\n\t\t\t"])), main_core.Text.encode(entity.name), entity.avatar);
			}
			return main_core.Tag.render(_templateObject6$3 || (_templateObject6$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"ui-icon ui-icon-common-user calendar-sharing__user-selector-entity\" title=\"", "\"><i></i></div>\n\t\t"])), main_core.Text.encode(entity === null || entity === void 0 ? void 0 : entity.name));
		}
		hasAvatar(avatar) {
			return avatar && avatar !== '/bitrix/images/1.gif';
		}
		openEntitySelector() {
			if (!_classPrivateFieldGet$5(_layout$5, this).userSelector) {
				return;
			}
			const preselectedItem = ['user', _classPrivateFieldGet$5(_defaultUserEntity, this).id];
			if (!_classPrivateFieldGet$5(_userSelectorDialog, this)) {
				var _classPrivateFieldGet2;
				_classPrivateFieldSet$5(_userSelectorDialog, this, new ui_entitySelector.Dialog({
					width: 340,
					targetNode: _classPrivateFieldGet$5(_layout$5, this).userSelector,
					context: 'CALENDAR_SHARING',
					preselectedItems: [preselectedItem],
					enableSearch: true,
					zIndex: 4200,
					events: {
						'Item:onSelect': event => {
							this.onUserSelectorSelect(event);
						},
						'Item:onDeselect': event => {
							this.onUserSelectorDeselect(event);
						},
						'onHide': () => {
							if (this.hasChanges()) {
								_classPrivateFieldGet$5(_onMembersAdded, this).call(this);
							}
						}
					},
					entities: [{
						id: 'user',
						options: {
							intranetUsersOnly: !(((_classPrivateFieldGet2 = _classPrivateFieldGet$5(_model, this).getCalendarContext()) === null || _classPrivateFieldGet2 === void 0 ? void 0 : _classPrivateFieldGet2.sharingObjectType) === 'group'),
							emailUsers: false,
							inviteEmployeeLink: false,
							inviteGuestLink: false,
							analyticsSource: 'calendar'
						},
						filters: [{
							id: 'calendar.jointSharingFilter'
						}]
					}]
				}));
			}
			_classPrivateFieldGet$5(_userSelectorDialog, this).show();
		}
		isUserSelectorDialogOpened() {
			if (_classPrivateFieldGet$5(_userSelectorDialog, this)) {
				return _classPrivateFieldGet$5(_userSelectorDialog, this).isOpen();
			}
			return false;
		}
		onUserSelectorSelect(event) {
			var _item$customData$get;
			const item = event.data.item;
			const name = item.customData.get('name') ? "".concat(item.customData.get('name'), " ").concat((_item$customData$get = item.customData.get('lastName')) !== null && _item$customData$get !== void 0 ? _item$customData$get : '').trim() : String(item.customData.get('login'));
			const entity = {
				id: item.id,
				avatar: item.avatar,
				name,
				isCollabUser: item.entityType === 'collaber'
			};
			const entityNode = this.renderUserEntity(entity);
			if (_classPrivateFieldGet$5(_layout$5, this).userSelector) {
				main_core.Dom.append(entityNode, _classPrivateFieldGet$5(_layout$5, this).userSelector);
			}
			const key = this.getEntityKey(entity.id);
			_classPrivateFieldGet$5(_selectedEntityList, this)[key] = entity;
			_classPrivateFieldGet$5(_selectedEntityNodeList, this)[key] = entityNode;
			_classPrivateFieldGet$5(_model, this).setMemberIds(this.getSelectedUserIdList());
		}
		onUserSelectorDeselect(event) {
			const item = event.data.item;
			const key = this.getEntityKey(item.id);
			const entityNode = _classPrivateFieldGet$5(_selectedEntityNodeList, this)[key];
			if (entityNode) {
				main_core.Dom.remove(entityNode);
				delete _classPrivateFieldGet$5(_selectedEntityList, this)[key];
				delete _classPrivateFieldGet$5(_selectedEntityNodeList, this)[key];
			}
			_classPrivateFieldGet$5(_model, this).setMemberIds(this.getSelectedUserIdList());
		}
		clearSelectedUsers() {
			if (_classPrivateFieldGet$5(_layout$5, this).userSelector) {
				main_core.Dom.clean(_classPrivateFieldGet$5(_layout$5, this).userSelector);
				_classPrivateFieldSet$5(_selectedEntityList, this, {});
				_classPrivateFieldSet$5(_selectedEntityNodeList, this, {});
				const entityNode = this.getDefaultEntityNode();
				main_core.Dom.append(entityNode, _classPrivateFieldGet$5(_layout$5, this).userSelector);
			}
			if (_classPrivateFieldGet$5(_userSelectorDialog, this)) {
				_classPrivateFieldGet$5(_userSelectorDialog, this).destroy();
				_classPrivateFieldSet$5(_userSelectorDialog, this, null);
			}
		}
		hasChanges() {
			return this.getPeopleCount() > 1;
		}
		getPeopleCount() {
			return Object.keys(_classPrivateFieldGet$5(_selectedEntityList, this)).length;
		}
		getSelectedUserIdList() {
			const result = [];
			Object.values(_classPrivateFieldGet$5(_selectedEntityList, this)).forEach(entity => {
				result.push(entity.id);
			});
			return result;
		}
		getEntityKey(id) {
			return "user-".concat(id);
		}
	}
	function _renderTitle() {
		if (!_classPrivateFieldGet$5(_layout$5, this).title) {
			_classPrivateFieldGet$5(_layout$5, this).title = main_core.Tag.render(_templateObject7$3 || (_templateObject7$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__user-selector-title\">\n\t\t\t\t\t<div class=\"calendar-sharing__user-selector-title-icon\"></div>\n\t\t\t\t\t<div class=\"calendar-sharing__user-selector-title-text\">\n\t\t\t\t\t\t", "\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t"])), _assertClassBrand$7(_UserSelector_brand, this, _getTitleText).call(this));
			const infoNotify = _classPrivateFieldGet$5(_layout$5, this).title.querySelector('[ data-role="calendar-sharing_popup-joint-slots"]');
			if (infoNotify) {
				let hintInfo;
				let timer;
				main_core.Event.bind(infoNotify, 'mouseenter', () => {
					timer = setTimeout(() => {
						if (!hintInfo) {
							hintInfo = new HintInfo({
								bindElement: infoNotify
							});
						}
						hintInfo.show();
					}, 1000);
				});
				main_core.Event.bind(infoNotify, 'mouseleave', () => {
					clearTimeout(timer);
					if (hintInfo) {
						hintInfo.close();
					}
				});
			}
		}
		return _classPrivateFieldGet$5(_layout$5, this).title;
	}
	function _getTitleText() {
		switch (_classPrivateFieldGet$5(_model, this).getContext()) {
			case 'calendar':
				return main_core.Loc.getMessage('CALENDAR_SHARING_USER_SELECTOR_TITLE_V2');
			case 'crm':
				return main_core.Loc.getMessage('CALENDAR_SHARING_USER_SELECTOR_TITLE_CRM');
			default:
				return '';
		}
	}
	function _renderCollabAvatar(member) {
		return new ui_avatar.AvatarRoundGuest({
			size: 36,
			userName: member.name,
			userpicPath: this.hasAvatar(member.avatar) && member.avatar,
			baseColor: '#19cc45'
		}).getContainer();
	}

	var _templateObject$3, _templateObject2$3, _templateObject3$2, _templateObject4$2, _templateObject5$2, _templateObject6$2, _templateObject7$2, _templateObject8$2, _templateObject9, _templateObject0;
	function _classPrivateFieldInitSpec$4(e, t, a) { _checkPrivateRedeclaration$4(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$4(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$4(s, a) { return s.get(_assertClassBrand$6(s, a)); }
	function _classPrivateFieldSet$4(s, a, r) { return s.set(_assertClassBrand$6(s, a), r), r; }
	function _assertClassBrand$6(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	const MAX_AVATAR_COUNT = 4;
	var _props$1 = /*#__PURE__*/new WeakMap();
	var _layout$4 = /*#__PURE__*/new WeakMap();
	var _avatarPopup = /*#__PURE__*/new WeakMap();
	var _deletePopup = /*#__PURE__*/new WeakMap();
	class ListItem {
		constructor(props) {
			_classPrivateFieldInitSpec$4(this, _props$1, void 0);
			_classPrivateFieldInitSpec$4(this, _layout$4, void 0);
			_classPrivateFieldInitSpec$4(this, _avatarPopup, void 0);
			_classPrivateFieldInitSpec$4(this, _deletePopup, void 0);
			_classPrivateFieldSet$4(_props$1, this, props);
			_classPrivateFieldSet$4(_layout$4, this, {});
			_classPrivateFieldSet$4(_avatarPopup, this, null);
			_classPrivateFieldSet$4(_deletePopup, this, null);
			this.openAvatarList = this.openAvatarList.bind(this);
			this.onCopyButtonClick = this.onCopyButtonClick.bind(this);
			this.onDeleteButtonClick = this.onDeleteButtonClick.bind(this);
		}
		render() {
			if (!_classPrivateFieldGet$4(_layout$4, this).wrapper) {
				_classPrivateFieldGet$4(_layout$4, this).wrapper = main_core.Tag.render(_templateObject$3 || (_templateObject$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item\">\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), this.renderAvatarContainer(), this.renderDate(), this.renderCopyButton(), this.renderDeleteButton());
			}
			return _classPrivateFieldGet$4(_layout$4, this).wrapper;
		}
		renderAvatarContainer() {
			if (!_classPrivateFieldGet$4(_layout$4, this).avatarContainer) {
				const showMoreIcon = _classPrivateFieldGet$4(_props$1, this).members.length > MAX_AVATAR_COUNT;
				const moreCounter = _classPrivateFieldGet$4(_props$1, this).members.length - MAX_AVATAR_COUNT;
				_classPrivateFieldGet$4(_layout$4, this).avatarContainer = main_core.Tag.render(_templateObject2$3 || (_templateObject2$3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-avatar-container\">\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), this.renderAvatar(_classPrivateFieldGet$4(_props$1, this).userInfo), _classPrivateFieldGet$4(_props$1, this).members.slice(0, MAX_AVATAR_COUNT).map(member => this.renderAvatar(member)), showMoreIcon ? this.renderMore(moreCounter) : null);
				main_core.Event.bind(_classPrivateFieldGet$4(_layout$4, this).avatarContainer, 'click', this.openAvatarList);
			}
			return _classPrivateFieldGet$4(_layout$4, this).avatarContainer;
		}
		renderAvatar(user) {
			var _user$lastName;
			const name = "".concat(user.name, " ").concat((_user$lastName = user.lastName) !== null && _user$lastName !== void 0 ? _user$lastName : '').trim();
			if (this.hasAvatar(user.avatar)) {
				return main_core.Tag.render(_templateObject3$2 || (_templateObject3$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<img class=\"calendar-sharing__dialog-link-list-item-avatar\" title=\"", "\" alt=\"\" src=\"", "\">\n\t\t\t"])), main_core.Text.encode(name), user.avatar);
			}
			return main_core.Tag.render(_templateObject4$2 || (_templateObject4$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"ui-icon ui-icon-common-user calendar-sharing__dialog-link-list-item-avatar\" title=\"", "\"><i></i></div>\n\t\t"])), main_core.Text.encode(name));
		}
		hasAvatar(avatar) {
			return avatar && avatar !== '/bitrix/images/1.gif';
		}
		renderMore(counter) {
			return main_core.Tag.render(_templateObject5$2 || (_templateObject5$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-more\">\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-more-text\">", "</div>\n\t\t\t</div>\n\t\t"])), "+".concat(counter));
		}
		openAvatarList() {
			if (!_classPrivateFieldGet$4(_avatarPopup, this)) {
				const uid = BX.util.getRandomString(6);
				_classPrivateFieldSet$4(_avatarPopup, this, main_popup.MenuManager.create({
					id: "calendar-sharing-dialog_".concat(uid),
					bindElement: _classPrivateFieldGet$4(_layout$4, this).avatarContainer,
					bindOptions: {
						position: 'top'
					},
					autoHide: true,
					closeByEsc: true,
					className: 'calendar-sharing__dialog-link-list-user-popup-container',
					items: this.getAvatarPopupItems(),
					maxHeight: 250,
					maxWidth: 300
				}));
				_classPrivateFieldGet$4(_avatarPopup, this).getPopupWindow().subscribe('onClose', () => {
					this.setPopupState(false);
				});
				const menuContainer = _classPrivateFieldGet$4(_avatarPopup, this).getMenuContainer();

				// eslint-disable-next-line init-declarations
				let timeout;
				main_core.Event.bind(menuContainer, 'mouseleave', () => {
					clearTimeout(timeout);
					timeout = setTimeout(() => {
						this.closeAvatarList();
					}, 500);
				});
				main_core.Event.bind(menuContainer, 'mouseenter', () => {
					clearTimeout(timeout);
				});
			}
			_classPrivateFieldGet$4(_avatarPopup, this).show();
			this.setPopupState(true);
		}
		closeAvatarList() {
			if (_classPrivateFieldGet$4(_avatarPopup, this)) {
				_classPrivateFieldGet$4(_avatarPopup, this).close();
			}
		}
		getAvatarPopupItems() {
			const result = [];
			result.push(this.getAvatarPopupItem(_classPrivateFieldGet$4(_props$1, this).userInfo));
			_classPrivateFieldGet$4(_props$1, this).members.forEach(member => {
				result.push(this.getAvatarPopupItem(member));
			});
			return result;
		}
		getAvatarPopupItem(user) {
			var _user$lastName2;
			const avatar = user.avatar;
			const name = "".concat(user.name, " ").concat((_user$lastName2 = user.lastName) !== null && _user$lastName2 !== void 0 ? _user$lastName2 : '').trim();
			const userPath = _classPrivateFieldGet$4(_props$1, this).pathToUser.replace('#USER_ID#', user.id);
			return {
				html: main_core.Tag.render(_templateObject6$2 || (_templateObject6$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<a href=\"", "\" target=\"_blank\" class=\"calendar-sharing__dialog-link-list-user-popup-item\">\n\t\t\t\t\t<span class=\"ui-icon ui-icon-common-user calendar-sharing__dialog-link-list-user-popup-item-avatar\">\n\t\t\t\t\t\t<i style=\"", "\"></i>\n\t\t\t\t\t</span>\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-user-popup-item-text\">\n\t\t\t\t\t\t", "\n\t\t\t\t\t</div>\n\t\t\t\t</a>\n\t\t\t"])), userPath, this.hasAvatar(avatar) ? "background-image: url('".concat(avatar, "')") : '', main_core.Text.encode(name))
			};
		}
		renderDate() {
			if (!_classPrivateFieldGet$4(_layout$4, this).date) {
				const date = _classPrivateFieldGet$4(_props$1, this).dateCreate ? new Date(_classPrivateFieldGet$4(_props$1, this).dateCreate) : new Date();
				const formattedDate = calendar_util.Util.formatDate(date);
				_classPrivateFieldGet$4(_layout$4, this).date = main_core.Tag.render(_templateObject7$2 || (_templateObject7$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-date\" title=\"", "\">", "</div>\n\t\t\t"])), main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_DATE_CREATE'), formattedDate);
			}
			return _classPrivateFieldGet$4(_layout$4, this).date;
		}
		renderCopyButton() {
			if (!_classPrivateFieldGet$4(_layout$4, this).copyButton) {
				const icon = new ui_iconSet_api_core.Icon({
					icon: ui_iconSet_api_core.Main.LINK_3,
					size: 14
				});
				_classPrivateFieldGet$4(_layout$4, this).copyButton = main_core.Tag.render(_templateObject8$2 || (_templateObject8$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-copy-container\">\n\t\t\t\t\t", "\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-copy-text\">", "</div>\n\t\t\t\t</div>\n\t\t\t"])), icon.render(), main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_COPY'));
				main_core.Event.bind(_classPrivateFieldGet$4(_layout$4, this).copyButton, 'click', this.onCopyButtonClick);
			}
			return _classPrivateFieldGet$4(_layout$4, this).copyButton;
		}
		onCopyButtonClick() {
			main_core_events.EventEmitter.emit('CalendarSharing:onJointLinkCopy', {
				id: _classPrivateFieldGet$4(_props$1, this).id,
				shortUrl: _classPrivateFieldGet$4(_props$1, this).shortUrl,
				hash: _classPrivateFieldGet$4(_props$1, this).hash,
				members: _classPrivateFieldGet$4(_props$1, this).members
			});
		}
		renderDeleteButton() {
			if (_classPrivateFieldGet$4(_props$1, this).members.length === 0) {
				return main_core.Tag.render(_templateObject9 || (_templateObject9 = babelHelpers.taggedTemplateLiteral(["<div class=\"calendar-sharing__dialog-link-list-item-delete\"></div>"])));
			}
			if (!_classPrivateFieldGet$4(_layout$4, this).deleteButton) {
				const icon = new ui_iconSet_api_core.Icon({
					icon: ui_iconSet_api_core.Actions.CROSS_30,
					size: 18
				});
				_classPrivateFieldGet$4(_layout$4, this).deleteButton = main_core.Tag.render(_templateObject0 || (_templateObject0 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-item-delete\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), icon.render());
				main_core.Event.bind(_classPrivateFieldGet$4(_layout$4, this).deleteButton, 'click', this.onDeleteButtonClick);
			}
			return _classPrivateFieldGet$4(_layout$4, this).deleteButton;
		}
		onDeleteButtonClick() {
			if (!_classPrivateFieldGet$4(_deletePopup, this)) {
				_classPrivateFieldSet$4(_deletePopup, this, new ui_dialogs_messagebox.MessageBox({
					title: main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_DELETE_MESSAGE_TITLE_MSGVER_1'),
					message: main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_DELETE_MESSAGE_DESC_MSGVER_1'),
					buttons: this.getDeletePopupButtons(),
					popupOptions: {
						autoHide: true,
						closeByEsc: true,
						draggable: false,
						closeIcon: true,
						minWidth: 365,
						maxWidth: 385,
						minHeight: 180
					}
				}));
			}
			_classPrivateFieldGet$4(_deletePopup, this).show();
			this.setPopupState(true);
		}
		getDeletePopupButtons() {
			return [new ui_buttons.Button({
				size: ui_buttons.ButtonSize.MEDIUM,
				color: ui_buttons.ButtonColor.DANGER,
				text: main_core.Loc.getMessage('SHARING_WARNING_POPUP_SUBMIT_BUTTON_NEW_MSGVER_1'),
				events: {
					click: () => {
						this.deleteLink();
						_classPrivateFieldGet$4(_deletePopup, this).close();
						this.setPopupState(false);
					}
				}
			}), new ui_buttons.Button({
				size: ui_buttons.ButtonSize.MEDIUM,
				color: ui_buttons.ButtonColor.LIGHT_BORDER,
				text: main_core.Loc.getMessage('SHARING_WARNING_POPUP_CANCEL_BUTTON'),
				events: {
					click: () => {
						_classPrivateFieldGet$4(_deletePopup, this).close();
						this.setPopupState(false);
					}
				}
			})];
		}
		deleteLink() {
			if (_classPrivateFieldGet$4(_layout$4, this).wrapper) {
				BX.ajax.runAction('calendar.api.sharingajax.disableUserLink', {
					data: {
						hash: _classPrivateFieldGet$4(_props$1, this).hash
					}
				});
				main_core.Dom.addClass(_classPrivateFieldGet$4(_layout$4, this).wrapper, '--animate-delete');
				setTimeout(() => {
					main_core.Dom.remove(_classPrivateFieldGet$4(_layout$4, this).wrapper);
				}, 300);
				main_core_events.EventEmitter.emit('CalendarSharing:onJointLinkDelete', {
					id: _classPrivateFieldGet$4(_props$1, this).id
				});
			}
		}
		setPopupState(state) {
			var _classPrivateFieldGet2;
			(_classPrivateFieldGet2 = _classPrivateFieldGet$4(_props$1, this)) === null || _classPrivateFieldGet2 === void 0 || _classPrivateFieldGet2.setListItemPopupState(state);
		}
	}

	var _templateObject$2, _templateObject2$2, _templateObject3$1, _templateObject4$1, _templateObject5$1, _templateObject6$1, _templateObject7$1, _templateObject8$1;
	function _classPrivateMethodInitSpec$2(e, a) { _checkPrivateRedeclaration$3(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$3(e, t, a) { _checkPrivateRedeclaration$3(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$3(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateGetter$1(s, r, a) { return a(_assertClassBrand$5(s, r)); }
	function _classPrivateFieldGet$3(s, a) { return s.get(_assertClassBrand$5(s, a)); }
	function _classPrivateFieldSet$3(s, a, r) { return s.set(_assertClassBrand$5(s, a), r), r; }
	function _assertClassBrand$5(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	const DEFAULT_LIST_HEIGHT = 300;
	const LIST_PADDING_SUM = 45;
	var _props = /*#__PURE__*/new WeakMap();
	var _layout$3 = /*#__PURE__*/new WeakMap();
	var _linkList$1 = /*#__PURE__*/new WeakMap();
	var _popupOpenState = /*#__PURE__*/new WeakMap();
	var _pathToUser = /*#__PURE__*/new WeakMap();
	var _List_brand = /*#__PURE__*/new WeakSet();
	class List {
		constructor(props) {
			_classPrivateMethodInitSpec$2(this, _List_brand);
			_classPrivateFieldInitSpec$3(this, _props, void 0);
			_classPrivateFieldInitSpec$3(this, _layout$3, void 0);
			_classPrivateFieldInitSpec$3(this, _linkList$1, void 0);
			_classPrivateFieldInitSpec$3(this, _popupOpenState, false);
			_classPrivateFieldInitSpec$3(this, _pathToUser, void 0);
			_classPrivateFieldSet$3(_props, this, props);
			_classPrivateFieldSet$3(_layout$3, this, {});
			_classPrivateFieldSet$3(_linkList$1, this, null);
			_classPrivateFieldSet$3(_pathToUser, this, null);
			this.getLinkListInfo();
			this.setListItemPopupState = this.setListItemPopupState.bind(this);
			this.eventSubscribe();
		}
		eventSubscribe() {
			main_core_events.EventEmitter.subscribe('CalendarSharing:onJointLinkCopy', event => {
				this.onJointLinkCopy(event);
			});
			main_core_events.EventEmitter.subscribe('CalendarSharing:onJointLinkDelete', event => {
				this.onJointLinkDelete(event);
			});
		}
		getLinkListInfo() {
			BX.ajax.runAction('calendar.api.sharingajax.getAllUserLink').then(response => {
				if (response && response.data) {
					_classPrivateFieldSet$3(_linkList$1, this, response.data.userLinks);
					_classPrivateFieldSet$3(_pathToUser, this, response.data.pathToUser);
					this.updateLinkList();
					if (this.isListEmpty()) {
						this.hideSortingButton();
						return;
					}
					if (_classPrivateFieldGet$3(_linkList$1, this)) {
						this.showSortingButton();
					}
				}
			});
		}
		render() {
			if (!_classPrivateFieldGet$3(_layout$3, this).wrapper) {
				_classPrivateFieldGet$3(_layout$3, this).wrapper = main_core.Tag.render(_templateObject$2 || (_templateObject$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-wrapper\">\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), this.getTitleNode(), this.getListNode());
			}
			return _classPrivateFieldGet$3(_layout$3, this).wrapper;
		}
		getTitleNode() {
			if (!_classPrivateFieldGet$3(_layout$3, this).title) {
				_classPrivateFieldGet$3(_layout$3, this).title = main_core.Tag.render(_templateObject2$2 || (_templateObject2$2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-title-wrapper\">\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-title\">\n\t\t\t\t\t\t", "\n\t\t\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-title-text\">\n\t\t\t\t\t\t\t", "\n\t\t\t\t\t\t</div>\n\t\t\t\t\t</div>\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), this.getChevronBackIcon(), main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_TITLE'), this.getSortingButton());
			}
			return _classPrivateFieldGet$3(_layout$3, this).title;
		}
		getChevronBackIcon() {
			if (!_classPrivateFieldGet$3(_layout$3, this).backButton) {
				const icon = new ui_iconSet_api_core.Icon({
					icon: ui_iconSet_api_core.Actions.CHEVRON_LEFT,
					size: 24
				});
				_classPrivateFieldGet$3(_layout$3, this).backButton = main_core.Tag.render(_templateObject3$1 || (_templateObject3$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-back-button\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), icon.render());
				main_core.Event.bind(_classPrivateFieldGet$3(_layout$3, this).backButton, 'click', this.close.bind(this));
			}
			return _classPrivateFieldGet$3(_layout$3, this).backButton;
		}
		getSortingButton() {
			if (!_classPrivateFieldGet$3(_layout$3, this).sortingButton) {
				const icon = new ui_iconSet_api_core.Icon({
					icon: ui_iconSet_api_core.Actions.SORT,
					size: 14,
					color: '#2066b0'
				});
				_classPrivateFieldGet$3(_layout$3, this).sortingButton = main_core.Tag.render(_templateObject4$1 || (_templateObject4$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-sorting-button\">\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), icon.render(), this.getSortingButtonText());
				main_core.Event.bind(_classPrivateFieldGet$3(_layout$3, this).sortingButton, 'click', this.changeListSort.bind(this));
			}
			return _classPrivateFieldGet$3(_layout$3, this).sortingButton;
		}
		getSortingButtonText() {
			if (!_classPrivateFieldGet$3(_layout$3, this).sortingButtonText) {
				_classPrivateFieldGet$3(_layout$3, this).sortingButtonText = main_core.Tag.render(_templateObject5$1 || (_templateObject5$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-sorting-button-text\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), _assertClassBrand$5(_List_brand, this, _getSortingName).call(this));
			}
			return _classPrivateFieldGet$3(_layout$3, this).sortingButtonText;
		}
		getListNode() {
			if (!_classPrivateFieldGet$3(_layout$3, this).list) {
				_classPrivateFieldGet$3(_layout$3, this).list = main_core.Tag.render(_templateObject6$1 || (_templateObject6$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-container\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t"])), this.getListItemsNode());
			}
			return _classPrivateFieldGet$3(_layout$3, this).list;
		}
		getListItemsNode() {
			if (this.isListEmpty()) {
				return this.getEmptyStateNode();
			}
			const linkListItems = this.getListItems();
			return main_core.Tag.render(_templateObject7$1 || (_templateObject7$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__dialog-link-list\">\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), linkListItems.map(listItem => listItem.render()));
		}
		getEmptyStateNode() {
			if (!_classPrivateFieldGet$3(_layout$3, this).emptyState) {
				_classPrivateFieldGet$3(_layout$3, this).emptyState = main_core.Tag.render(_templateObject8$1 || (_templateObject8$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-empty-state-wrapper\">\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-empty-state-icon\"></div>\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-link-list-empty-state-text\">", "</div>\n\t\t\t\t</div>\n\t\t\t"])), main_core.Loc.getMessage('CALENDAR_SHARING_LIST_EMPTY_TITLE'));
			}
			return _classPrivateFieldGet$3(_layout$3, this).emptyState;
		}
		getListItems() {
			if (_classPrivateGetter$1(_List_brand, this, _get_model).sortJointLinksByFrequentUse()) {
				return this.getSortedByFrequentUseListItems();
			}
			return this.getSortedByDateListItems();
		}
		getSortedByFrequentUseListItems() {
			return Object.values(_classPrivateFieldGet$3(_linkList$1, this)).sort((a, b) => {
				if (a.frequentUse > b.frequentUse) {
					return -1;
				}
				if (a.frequentUse < b.frequentUse) {
					return 1;
				}
				if (a.id > b.id) {
					return -1;
				}
				if (a.id < b.id) {
					return 1;
				}
				return 0;
			}).map(item => new ListItem({
				...item,
				userInfo: _classPrivateGetter$1(_List_brand, this, _get_model).getUserInfo(),
				pathToUser: _classPrivateFieldGet$3(_pathToUser, this),
				setListItemPopupState: this.setListItemPopupState
			}));
		}
		getSortedByDateListItems() {
			return Object.keys(_classPrivateFieldGet$3(_linkList$1, this)).sort((a, b) => b - a).map(index => {
				return new ListItem({
					..._classPrivateFieldGet$3(_linkList$1, this)[index],
					userInfo: _classPrivateGetter$1(_List_brand, this, _get_model).getUserInfo(),
					pathToUser: _classPrivateFieldGet$3(_pathToUser, this),
					setListItemPopupState: this.setListItemPopupState
				});
			});
		}
		show(maxListHeight) {
			if (_classPrivateFieldGet$3(_layout$3, this).list && maxListHeight) {
				main_core.Dom.style(_classPrivateFieldGet$3(_layout$3, this).list, 'max-height', "".concat(maxListHeight - LIST_PADDING_SUM, "px"));
			}
			if (_classPrivateFieldGet$3(_layout$3, this).wrapper) {
				main_core.Dom.addClass(_classPrivateFieldGet$3(_layout$3, this).wrapper, '--show');
			}
		}
		close() {
			if (_classPrivateFieldGet$3(_layout$3, this).list) {
				main_core.Dom.style(_classPrivateFieldGet$3(_layout$3, this).list, 'max-height', "".concat(DEFAULT_LIST_HEIGHT, "px"));
			}
			if (_classPrivateFieldGet$3(_layout$3, this).wrapper) {
				main_core.Dom.removeClass(_classPrivateFieldGet$3(_layout$3, this).wrapper, '--show');
			}
			if (_classPrivateFieldGet$3(_props, this).onLinkListClose) {
				_classPrivateFieldGet$3(_props, this).onLinkListClose();
			}
		}
		updateLinkList() {
			if (_classPrivateFieldGet$3(_layout$3, this).list) {
				main_core.Dom.clean(this.getListNode());
				const listItems = this.getListItemsNode();
				main_core.Dom.append(listItems, _classPrivateFieldGet$3(_layout$3, this).list);
			}
		}
		changeListSort() {
			_classPrivateGetter$1(_List_brand, this, _get_model).changeSortJointLinksByFrequentUse();
			if (_classPrivateFieldGet$3(_layout$3, this).sortingButtonText) {
				main_core.Dom.adjust(_classPrivateFieldGet$3(_layout$3, this).sortingButtonText, {
					text: _assertClassBrand$5(_List_brand, this, _getSortingName).call(this)
				});
			}
			this.updateLinkList();
		}
		setListItemPopupState(state) {
			_classPrivateFieldSet$3(_popupOpenState, this, state);
		}
		isOpenListItemPopup() {
			return _classPrivateFieldGet$3(_popupOpenState, this);
		}
		onJointLinkCopy(event) {
			const id = event.data.id;
			const hash = event.data.hash;
			setTimeout(() => {
				if (_classPrivateFieldGet$3(_linkList$1, this)[id]) {
					_classPrivateFieldGet$3(_linkList$1, this)[id].frequentUse = _classPrivateFieldGet$3(_linkList$1, this)[id].frequentUse + 1;
					this.updateLinkList();
				}
			}, 1000);
			BX.ajax.runAction('calendar.api.sharingajax.increaseFrequentUse', {
				data: {
					hash
				}
			});
		}
		onJointLinkDelete(event) {
			const id = event.data.id;
			if (_classPrivateFieldGet$3(_linkList$1, this)[id]) {
				delete _classPrivateFieldGet$3(_linkList$1, this)[id];
			}
			if (this.isListEmpty()) {
				this.updateLinkList();
				this.hideSortingButton();
			}
		}
		isListEmpty() {
			return main_core.Type.isNil(_classPrivateFieldGet$3(_linkList$1, this)) || main_core.Type.isArray(_classPrivateFieldGet$3(_linkList$1, this)) && !main_core.Type.isArrayFilled(_classPrivateFieldGet$3(_linkList$1, this)) || main_core.Type.isObject(_classPrivateFieldGet$3(_linkList$1, this)) && !Object.keys(_classPrivateFieldGet$3(_linkList$1, this)).length;
		}
		hideSortingButton() {
			if (_classPrivateFieldGet$3(_layout$3, this).sortingButton) {
				main_core.Dom.addClass(_classPrivateFieldGet$3(_layout$3, this).sortingButton, '--hide');
			}
		}
		showSortingButton() {
			if (_classPrivateFieldGet$3(_layout$3, this).sortingButton) {
				main_core.Dom.removeClass(_classPrivateFieldGet$3(_layout$3, this).sortingButton, '--hide');
			}
		}
	}
	function _get_model(_this) {
		return _classPrivateFieldGet$3(_props, _this).model;
	}
	function _getSortingName() {
		return _classPrivateGetter$1(_List_brand, this, _get_model).sortJointLinksByFrequentUse() ? main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_SORT_RECENT') : main_core.Loc.getMessage('CALENDAR_SHARING_LINK_LIST_SORT_DATE');
	}

	var _templateObject$1, _templateObject2$1, _templateObject3, _templateObject4, _templateObject5, _templateObject6, _templateObject7, _templateObject8;
	function _classPrivateMethodInitSpec$1(e, a) { _checkPrivateRedeclaration$2(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$2(e, t, a) { _checkPrivateRedeclaration$2(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$2(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateGetter(s, r, a) { return a(_assertClassBrand$4(s, r)); }
	function _classPrivateFieldGet$2(s, a) { return s.get(_assertClassBrand$4(s, a)); }
	function _classPrivateFieldSet$2(s, a, r) { return s.set(_assertClassBrand$4(s, a), r), r; }
	function _assertClassBrand$4(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _params = /*#__PURE__*/new WeakMap();
	var _layout$2 = /*#__PURE__*/new WeakMap();
	var _settingsControl = /*#__PURE__*/new WeakMap();
	var _userSelectorControl = /*#__PURE__*/new WeakMap();
	var _linkList = /*#__PURE__*/new WeakMap();
	var _Layout_brand = /*#__PURE__*/new WeakSet();
	class Layout {
		constructor(_params2) {
			var _params2$settingsMode;
			_classPrivateMethodInitSpec$1(this, _Layout_brand);
			babelHelpers.defineProperty(this, "HELP_DESK_CODE_CALENDAR", 17198666);
			babelHelpers.defineProperty(this, "HELP_DESK_CODE_CRM", 17502612);
			babelHelpers.defineProperty(this, "CONTEXT", {
				CRM: 'crm',
				CALENDAR: 'calendar'
			});
			_classPrivateFieldInitSpec$2(this, _params, void 0);
			_classPrivateFieldInitSpec$2(this, _layout$2, void 0);
			_classPrivateFieldInitSpec$2(this, _settingsControl, void 0);
			_classPrivateFieldInitSpec$2(this, _userSelectorControl, void 0);
			_classPrivateFieldInitSpec$2(this, _linkList, void 0);
			_classPrivateFieldSet$2(_params, this, _params2);
			_classPrivateFieldSet$2(_layout$2, this, {});
			_assertClassBrand$4(_Layout_brand, this, _bindEvents).call(this);
			this.isGroupContext = ((_params2$settingsMode = _params2.settingsModel.getCalendarContext()) === null || _params2$settingsMode === void 0 ? void 0 : _params2$settingsMode.sharingObjectType) === 'group';
		}
		reset() {
			var _classPrivateFieldGet2;
			void _classPrivateGetter(_Layout_brand, this, _get_settingsModel).save();
			(_classPrivateFieldGet2 = _classPrivateFieldGet$2(_userSelectorControl, this)) === null || _classPrivateFieldGet2 === void 0 || _classPrivateFieldGet2.clearSelectedUsers();
			setTimeout(() => {
				var _classPrivateFieldGet3;
				return (_classPrivateFieldGet3 = _classPrivateFieldGet$2(_linkList, this)) === null || _classPrivateFieldGet3 === void 0 ? void 0 : _classPrivateFieldGet3.close();
			}, 200);
		}
		hasShownPopups() {
			var _classPrivateFieldGet4, _classPrivateFieldGet5;
			const isSettingsPopupShown = _classPrivateFieldGet$2(_settingsControl, this).hasShownPopups();
			const isUserSelectorDialogOpened = (_classPrivateFieldGet4 = _classPrivateFieldGet$2(_userSelectorControl, this)) === null || _classPrivateFieldGet4 === void 0 ? void 0 : _classPrivateFieldGet4.isUserSelectorDialogOpened();
			const isListItemPopupOpened = (_classPrivateFieldGet5 = _classPrivateFieldGet$2(_linkList, this)) === null || _classPrivateFieldGet5 === void 0 ? void 0 : _classPrivateFieldGet5.isOpenListItemPopup();
			return isSettingsPopupShown || isUserSelectorDialogOpened || isListItemPopupOpened;
		}
		render() {
			_classPrivateFieldGet$2(_layout$2, this).wrap = main_core.Tag.render(_templateObject$1 || (_templateObject$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__dialog-wrapper\">\n\t\t\t\t", "\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _assertClassBrand$4(_Layout_brand, this, _renderMain).call(this), this.isGroupContext ? null : _assertClassBrand$4(_Layout_brand, this, _renderLinkList).call(this));
			return _classPrivateFieldGet$2(_layout$2, this).wrap;
		}
		async saveJointLink() {
			var _classPrivateFieldGet6;
			if (_classPrivateFieldGet$2(_layout$2, this).buttonCopy && main_core.Dom.hasClass(_classPrivateFieldGet$2(_layout$2, this).buttonCopy, 'ui-btn-clock')) {
				return;
			}
			main_core.Dom.addClass(_classPrivateFieldGet$2(_layout$2, this).buttonCopy, 'ui-btn-clock');
			const link = await _classPrivateGetter(_Layout_brand, this, _get_settingsModel).saveJointLink();
			main_core.Dom.removeClass(_classPrivateFieldGet$2(_layout$2, this).buttonCopy, 'ui-btn-clock');
			await this.copyLink(link.url, link.hash);
			(_classPrivateFieldGet6 = _classPrivateFieldGet$2(_linkList, this)) === null || _classPrivateFieldGet6 === void 0 || _classPrivateFieldGet6.getLinkListInfo();
		}
		async copyLink(url, hash) {
			if (!url) {
				return false;
			}
			try {
				await _assertClassBrand$4(_Layout_brand, this, _copyToClipboard).call(this, url);
			} catch {
				return false;
			}
			calendar_util.Util.showNotification(main_core.Loc.getMessage('SHARING_COPY_LINK_NOTIFICATION'));
			main_core_events.EventEmitter.emit('CalendarSharing:LinkCopied', {
				url,
				hash
			});
			return true;
		}
	}
	function _get_settingsModel(_this) {
		return _classPrivateFieldGet$2(_params, _this).settingsModel;
	}
	function _bindEvents() {
		main_core.Event.bind(window, 'beforeunload', () => _classPrivateGetter(_Layout_brand, this, _get_settingsModel).save());
		main_core_events.EventEmitter.subscribe('CalendarSharing:onJointLinkCopy', async event => {
			const shortUrl = event.data.shortUrl;
			const linkHash = event.data.hash;
			await this.copyLink(shortUrl, linkHash);
			calendar_sharing_analytics.Analytics.sendLinkCopiedList(_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext(), {
				peopleCount: event.data.members.length + 1,
				ruleChanges: _classPrivateGetter(_Layout_brand, this, _get_settingsModel).getChanges()
			});
		});
	}
	function _renderMain() {
		var _classPrivateFieldGet7, _classPrivateFieldGet8;
		(_classPrivateFieldGet8 = (_classPrivateFieldGet7 = _classPrivateFieldGet$2(_layout$2, this)).main) !== null && _classPrivateFieldGet8 !== void 0 ? _classPrivateFieldGet8 : _classPrivateFieldGet7.main = main_core.Tag.render(_templateObject2$1 || (_templateObject2$1 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__dialog-content-wrapper --show\">\n\t\t\t\t", "\n\t\t\t\t<div class=\"calendar-sharing__dialog-body\">\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _assertClassBrand$4(_Layout_brand, this, _renderTop).call(this), _assertClassBrand$4(_Layout_brand, this, _renderDialogMessage).call(this), _assertClassBrand$4(_Layout_brand, this, _renderSettings).call(this), _assertClassBrand$4(_Layout_brand, this, _renderMembers).call(this), _assertClassBrand$4(_Layout_brand, this, _renderMainBottom).call(this));
		return _classPrivateFieldGet$2(_layout$2, this).main;
	}
	function _renderDialogMessage() {
		if (_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext() === this.CONTEXT.CRM || this.isGroupContext) {
			return '';
		}
		return main_core.Tag.render(_templateObject3 || (_templateObject3 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__dialog-message\">\n\t\t\t\t<div class=\"calendar-sharing__dialog-info-icon-container\">\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-info-icon\"></div>\n\t\t\t\t</div>\n\t\t\t\t<div class=\"calendar-sharing__dialog-notify\" onclick=\"", "\">\n\t\t\t\t\t", "\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t"])), _assertClassBrand$4(_Layout_brand, this, _onOpenLink).bind(this), main_core.Loc.getMessage('SHARING_INFO_POPUP_CONTENT_4_V3', {
			'#LINK#': _classPrivateGetter(_Layout_brand, this, _get_settingsModel).getSharingUrl()
		}));
	}
	async function _onOpenLink() {
		await _classPrivateGetter(_Layout_brand, this, _get_settingsModel).save();
		window.open(_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getSharingUrl(), '_blank').focus();
	}
	function _renderTop() {
		if (!_classPrivateFieldGet$2(_layout$2, this).mainTop) {
			var _classPrivateFieldGet9;
			_classPrivateFieldGet$2(_layout$2, this).mainTop = main_core.Tag.render(_templateObject4 || (_templateObject4 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__dialog-top\">\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-title\">\n\t\t\t\t\t\t<span>", "</span>\n\t\t\t\t\t\t", "\n\t\t\t\t\t\t", "\n\t\t\t\t\t</div>\n\t\t\t\t\t<div class=\"calendar-sharing__dialog-info\">\n\t\t\t\t\t\t", "\n\t\t\t\t\t</div>\n\t\t\t\t</div>\n\t\t\t"])), main_core.Loc.getMessage('SHARING_BUTTON_TITLE'), _assertClassBrand$4(_Layout_brand, this, _renderHowDoesItWorkIcon).call(this), (_classPrivateFieldGet9 = _classPrivateFieldGet$2(_params, this).externalIcon) !== null && _classPrivateFieldGet9 !== void 0 ? _classPrivateFieldGet9 : '', _assertClassBrand$4(_Layout_brand, this, _getSharingInfoMessage).call(this));
			const howDoesItWork = _classPrivateFieldGet$2(_layout$2, this).mainTop.querySelector('[data-role="calendar-sharing-how-does-it-work"]');
			main_core.Event.bind(howDoesItWork, 'click', _assertClassBrand$4(_Layout_brand, this, _openHelpDesk).bind(this));
			const infoNotify = _classPrivateFieldGet$2(_layout$2, this).mainTop.querySelector('[data-role="calendar-sharing_popup-open-link"]');
			if (infoNotify) {
				let infoNotifyHint;
				let timer;
				main_core.Event.bind(infoNotify, 'mouseenter', () => {
					timer = setTimeout(() => {
						if (!infoNotifyHint) {
							infoNotifyHint = new main_popup.Popup({
								bindElement: infoNotify,
								angle: {
									offset: infoNotify.offsetWidth / 2 + 16
								},
								width: 410,
								darkMode: true,
								content: main_core.Loc.getMessage('SHARING_INFO_POPUP_SLOT_DESC'),
								animation: 'fading-slide'
							});
						}
						infoNotifyHint.show();
					}, 1000);
				});
				main_core.Event.bind(infoNotify, 'mouseleave', () => {
					clearTimeout(timer);
					if (infoNotifyHint) {
						infoNotifyHint.close();
					}
				});
			}
		}
		return _classPrivateFieldGet$2(_layout$2, this).mainTop;
	}
	function _renderHowDoesItWorkIcon() {
		if (_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext() === this.CONTEXT.CRM) {
			return '';
		}
		const howDoesItWork = main_core.Tag.render(_templateObject5 || (_templateObject5 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<span\n\t\t\t\tclass=\"calendar-sharing__dialog-title-help\"\n\t\t\t\ttitle=\"", "\"\n\t\t\t></span>\n\t\t"])), main_core.Loc.getMessage('SHARING_INFO_POPUP_HOW_IT_WORK'));
		main_core.Event.bind(howDoesItWork, 'click', _assertClassBrand$4(_Layout_brand, this, _openHelpDesk).bind(this));
		return howDoesItWork;
	}
	function _openHelpDesk() {
		top.BX.Helper.show("redirect=detail&code=".concat(_assertClassBrand$4(_Layout_brand, this, _getContextHelpDeskCode).call(this)));
	}
	function _getSharingInfoMessage() {
		switch (_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext()) {
			case this.CONTEXT.CALENDAR:
				return main_core.Loc.getMessage('SHARING_INFO_POPUP_CONTENT_3_CALENDAR');
			case this.CONTEXT.CRM:
				return main_core.Loc.getMessage('SHARING_INFO_POPUP_CONTENT_3_CRM_MSGVER_2');
			default:
				return '';
		}
	}
	function _getContextHelpDeskCode() {
		switch (_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext()) {
			case this.CONTEXT.CALENDAR:
				return this.HELP_DESK_CODE_CALENDAR;
			case this.CONTEXT.CRM:
				return this.HELP_DESK_CODE_CRM;
			default:
				return 0;
		}
	}
	function _renderSettings() {
		_classPrivateFieldSet$2(_settingsControl, this, new Settings({
			readOnly: _classPrivateFieldGet$2(_params, this).readOnly,
			model: _classPrivateGetter(_Layout_brand, this, _get_settingsModel)
		}));
		return _classPrivateFieldGet$2(_settingsControl, this).render();
	}
	function _renderMembers() {
		_classPrivateFieldSet$2(_userSelectorControl, this, new UserSelector({
			model: _classPrivateGetter(_Layout_brand, this, _get_settingsModel),
			onMembersAdded: () => calendar_sharing_analytics.Analytics.sendMembersAdded(_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext(), _classPrivateFieldGet$2(_userSelectorControl, this).getPeopleCount())
		}));
		return _classPrivateFieldGet$2(_userSelectorControl, this).render();
	}
	function _renderMainBottom() {
		var _classPrivateFieldGet0, _classPrivateFieldGet1;
		if (_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext() === this.CONTEXT.CRM) {
			return '';
		}
		(_classPrivateFieldGet1 = (_classPrivateFieldGet0 = _classPrivateFieldGet$2(_layout$2, this)).mainBottom) !== null && _classPrivateFieldGet1 !== void 0 ? _classPrivateFieldGet1 : _classPrivateFieldGet0.mainBottom = main_core.Tag.render(_templateObject6 || (_templateObject6 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__dialog-bottom\">\n\t\t\t\t", "\n\t\t\t\t", "\n\t\t\t</div>\n\t\t"])), _assertClassBrand$4(_Layout_brand, this, _renderCopyLinkButton).call(this), this.isGroupContext ? null : _assertClassBrand$4(_Layout_brand, this, _renderLinkHistoryButton).call(this));
		return _classPrivateFieldGet$2(_layout$2, this).mainBottom;
	}
	function _renderCopyLinkButton() {
		if (!_classPrivateFieldGet$2(_layout$2, this).buttonCopy) {
			_classPrivateFieldGet$2(_layout$2, this).buttonCopy = main_core.Tag.render(_templateObject7 || (_templateObject7 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<span class=\"ui-btn ui-btn-success ui-btn-round ui-btn-no-caps calendar-sharing__dialog-copy\">\n\t\t\t\t\t", "\n\t\t\t\t</span>\n\t\t\t"])), main_core.Loc.getMessage('SHARING_DIALOG_SHARING_BLOCK_COPY_LINK_BUTTON'));
			main_core.Event.bind(_classPrivateFieldGet$2(_layout$2, this).buttonCopy, 'click', _assertClassBrand$4(_Layout_brand, this, _onButtonCopyClick).bind(this));
		}
		return _classPrivateFieldGet$2(_layout$2, this).buttonCopy;
	}
	async function _onButtonCopyClick() {
		var _classPrivateFieldGet10, _classPrivateFieldGet11;
		const params = {
			peopleCount: (_classPrivateFieldGet10 = (_classPrivateFieldGet11 = _classPrivateFieldGet$2(_userSelectorControl, this)) === null || _classPrivateFieldGet11 === void 0 ? void 0 : _classPrivateFieldGet11.getPeopleCount()) !== null && _classPrivateFieldGet10 !== void 0 ? _classPrivateFieldGet10 : 1,
			ruleChanges: _classPrivateGetter(_Layout_brand, this, _get_settingsModel).getChanges()
		};
		if (_classPrivateFieldGet$2(_userSelectorControl, this) && _classPrivateFieldGet$2(_userSelectorControl, this).hasChanges()) {
			calendar_sharing_analytics.Analytics.sendLinkCopied(_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext(), calendar_sharing_analytics.Analytics.linkTypes.multiple, params);
			void this.saveJointLink();
		} else if (await this.copyLink(_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getSharingUrl())) {
			calendar_sharing_analytics.Analytics.sendLinkCopied(_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext(), calendar_sharing_analytics.Analytics.linkTypes.solo, params);
			if (!this.isGroupContext) {
				_classPrivateGetter(_Layout_brand, this, _get_settingsModel).increaseFrequentUse();
			}
		}
	}
	function _renderLinkHistoryButton() {
		if (!_classPrivateFieldGet$2(_layout$2, this).buttonHistory) {
			_classPrivateFieldGet$2(_layout$2, this).buttonHistory = main_core.Tag.render(_templateObject8 || (_templateObject8 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<span\n\t\t\t\t\tclass=\"ui-btn ui-btn-round ui-btn-light ui-btn-no-caps calendar-sharing__dialog-people\"\n\t\t\t\t\tdata-id=\"calendar-sharing-history-btn\"\n\t\t\t\t>\n\t\t\t\t\t", "\n\t\t\t\t</span>\n\t\t\t"])), main_core.Loc.getMessage('SHARING_DIALOG_SHARING_BLOCK_JOINT_SLOTS_BUTTON'));
			main_core.Event.bind(_classPrivateFieldGet$2(_layout$2, this).buttonHistory, 'click', _assertClassBrand$4(_Layout_brand, this, _openLinkList).bind(this));
		}
		return _classPrivateFieldGet$2(_layout$2, this).buttonHistory;
	}
	function _renderLinkList() {
		if (_classPrivateGetter(_Layout_brand, this, _get_settingsModel).getContext() === this.CONTEXT.CRM) {
			return null;
		}
		return _assertClassBrand$4(_Layout_brand, this, _getLinkList).call(this).render();
	}
	function _getLinkList() {
		var _classPrivateFieldGet12;
		(_classPrivateFieldGet12 = _classPrivateFieldGet$2(_linkList, this)) !== null && _classPrivateFieldGet12 !== void 0 ? _classPrivateFieldGet12 : _classPrivateFieldSet$2(_linkList, this, new List({
			model: _classPrivateGetter(_Layout_brand, this, _get_settingsModel),
			onLinkListClose: _assertClassBrand$4(_Layout_brand, this, _closeLinkList).bind(this)
		}));
		return _classPrivateFieldGet$2(_linkList, this);
	}
	function _openLinkList() {
		main_core.Dom.removeClass(_classPrivateFieldGet$2(_layout$2, this).main, '--show');
		_classPrivateFieldGet$2(_linkList, this).show(_classPrivateFieldGet$2(_layout$2, this).main.offsetHeight);
	}
	function _closeLinkList() {
		main_core.Dom.addClass(_classPrivateFieldGet$2(_layout$2, this).main, '--show');
	}
	async function _copyToClipboard(textToCopy) {
		var _BX$clipboard;
		if (!main_core.Type.isString(textToCopy)) {
			return Promise.reject();
		}

		// navigator.clipboard defined only if window.isSecureContext === true
		// so or https should be activated, or localhost address
		if (navigator.clipboard) {
			// safari not allowed clipboard manipulation as result of ajax request
			// so timeout is hack for this, to prevent "not have permission"
			return new Promise((resolve, reject) => {
				setTimeout(() => navigator.clipboard.writeText(textToCopy).then(() => resolve()).catch(e => reject(e)), 0);
			});
		}
		return (_BX$clipboard = BX.clipboard) !== null && _BX$clipboard !== void 0 && _BX$clipboard.copy(textToCopy) ? Promise.resolve() : Promise.reject();
	}

	function _classPrivateMethodInitSpec(e, a) { _checkPrivateRedeclaration$1(e, a), a.add(e); }
	function _classPrivateFieldInitSpec$1(e, t, a) { _checkPrivateRedeclaration$1(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration$1(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet$1(s, a) { return s.get(_assertClassBrand$3(s, a)); }
	function _classPrivateFieldSet$1(s, a, r) { return s.set(_assertClassBrand$3(s, a), r), r; }
	function _assertClassBrand$3(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _popup$1 = /*#__PURE__*/new WeakMap();
	var _layout$1 = /*#__PURE__*/new WeakMap();
	var _dialogLayout = /*#__PURE__*/new WeakMap();
	var _settingsModel = /*#__PURE__*/new WeakMap();
	var _DialogNew_brand = /*#__PURE__*/new WeakSet();
	class DialogNew {
		constructor(options) {
			_classPrivateMethodInitSpec(this, _DialogNew_brand);
			_classPrivateFieldInitSpec$1(this, _popup$1, void 0);
			_classPrivateFieldInitSpec$1(this, _layout$1, void 0);
			_classPrivateFieldInitSpec$1(this, _dialogLayout, void 0);
			_classPrivateFieldInitSpec$1(this, _settingsModel, void 0);
			_classPrivateFieldSet$1(_layout$1, this, {});
			_classPrivateFieldGet$1(_layout$1, this).bindElement = options.bindElement;
			_classPrivateFieldSet$1(_settingsModel, this, new SettingsModel({
				context: options.context,
				linkHash: options.linkHash,
				sharingUrl: options.sharingUrl,
				userInfo: options.userInfo,
				rule: options.sharingRule,
				calendarSettings: options.calendarSettings,
				collapsed: options.settingsCollapsed,
				sortJointLinksByFrequentUse: options.sortJointLinksByFrequentUse,
				calendarContext: options.calendarContext
			}));
			this.bindEvents();
		}
		bindEvents() {
			main_core_events.EventEmitter.subscribe('CalendarSharing:LinkCopied', this.onSuccessfulCopyingLink.bind(this));
			main_core_events.EventEmitter.subscribe('SidePanel.Slider:onClose', event => this.checkAndClosePopupOnSlider(event));
		}
		getPopup() {
			var _classPrivateFieldGet2;
			(_classPrivateFieldGet2 = _classPrivateFieldGet$1(_popup$1, this)) !== null && _classPrivateFieldGet2 !== void 0 ? _classPrivateFieldGet2 : _classPrivateFieldSet$1(_popup$1, this, new main_popup.Popup({
				...(_classPrivateFieldGet$1(_layout$1, this).bindElement ? {
					bindElement: _classPrivateFieldGet$1(_layout$1, this).bindElement
				} : {}),
				targetContainer: document.body,
				className: 'calendar-sharing__dialog',
				closeByEsc: true,
				closeIcon: _assertClassBrand$3(_DialogNew_brand, this, _isExternalSharing).call(this) || !_classPrivateFieldGet$1(_layout$1, this).bindElement,
				autoHide: true,
				padding: 0,
				width: 470,
				angle: _assertClassBrand$3(_DialogNew_brand, this, _getAngleConfig).call(this),
				autoHideHandler: event => this.canBeClosed(event),
				content: this.getPopupWrapper(),
				animation: 'fading-slide',
				events: {
					onPopupShow: this.onPopupShow.bind(this),
					onPopupClose: this.onPopupClose.bind(this)
				}
			}));
			return _classPrivateFieldGet$1(_popup$1, this);
		}
		onPopupShow() {
			if (_classPrivateFieldGet$1(_layout$1, this).bindElement) {
				main_core.Dom.addClass(_classPrivateFieldGet$1(_layout$1, this).bindElement, 'ui-btn-hover');
			}
			calendar_sharing_analytics.Analytics.sendPopupOpened(_classPrivateFieldGet$1(_settingsModel, this).getContext());
		}
		onPopupClose() {
			if (_classPrivateFieldGet$1(_layout$1, this).bindElement) {
				main_core.Dom.removeClass(_classPrivateFieldGet$1(_layout$1, this).bindElement, 'ui-btn-hover');
			}
			_classPrivateFieldGet$1(_dialogLayout, this).reset();
		}
		canBeClosed(event) {
			const isClickInside = _classPrivateFieldGet$1(_layout$1, this).wrapper.contains(event.target);
			const layoutHasShownPopups = _classPrivateFieldGet$1(_dialogLayout, this).hasShownPopups();
			const topSlider = this.getTopSlider();
			const calendarOpenInTopSlider = topSlider && this.getCalendarSliderParams(topSlider);
			return !isClickInside && !layoutHasShownPopups && (!topSlider || calendarOpenInTopSlider || _assertClassBrand$3(_DialogNew_brand, this, _isExternalSharing).call(this));
		}
		getPopupWrapper() {
			if (!_classPrivateFieldGet$1(_layout$1, this).wrapper) {
				var _classPrivateFieldGet3;
				_classPrivateFieldSet$1(_dialogLayout, this, new Layout({
					readOnly: ((_classPrivateFieldGet3 = _classPrivateFieldGet$1(_settingsModel, this).getCalendarContext()) === null || _classPrivateFieldGet3 === void 0 ? void 0 : _classPrivateFieldGet3.sharingObjectType) === 'group',
					settingsModel: _classPrivateFieldGet$1(_settingsModel, this)
				}));
				_classPrivateFieldGet$1(_layout$1, this).wrapper = _classPrivateFieldGet$1(_dialogLayout, this).render();
			}
			_classPrivateFieldGet$1(_layout$1, this).wrapper = _classPrivateFieldGet$1(_dialogLayout, this).render();
			return _classPrivateFieldGet$1(_layout$1, this).wrapper;
		}
		onSuccessfulCopyingLink() {
			this.closePopup();
		}
		closePopup() {
			this.getPopup().close();
		}
		isShown() {
			return this.getPopup().isShown();
		}
		show() {
			_classPrivateFieldGet$1(_settingsModel, this).sortRanges();
			if (_classPrivateFieldGet$1(_layout$1, this).bindElement) {
				this.getPopup().adjustPosition({
					forceBindPosition: true
				});
			}
			this.getPopup().show();
		}
		destroy() {
			this.getPopup().destroy();
		}
		getTopSlider() {
			return _classPrivateFieldGet$1(_settingsModel, this).getContext() === 'calendar' ? BX.SidePanel.Instance.getTopSlider() : false;
		}
		getCalendarSliderParams(slider) {
			var _slider$iframeSrc;
			return (_slider$iframeSrc = slider.iframeSrc) === null || _slider$iframeSrc === void 0 ? void 0 : _slider$iframeSrc.match(/\/workgroups\/group\/(\d+)\/calendar\//i);
		}
		checkAndClosePopupOnSlider(event) {
			var _event$getData$, _classPrivateFieldGet4;
			if (!this.isShown()) {
				return;
			}
			const slider = event.getData() && ((_event$getData$ = event.getData()[0]) === null || _event$getData$ === void 0 ? void 0 : _event$getData$.slider);
			const sliderParams = slider && this.getCalendarSliderParams(slider);
			if (!sliderParams) {
				return;
			}
			const groupId = parseInt(sliderParams[1], 10);
			if (!groupId) {
				return;
			}
			const currentGroupId = (_classPrivateFieldGet4 = _classPrivateFieldGet$1(_settingsModel, this).getCalendarContext()) === null || _classPrivateFieldGet4 === void 0 ? void 0 : _classPrivateFieldGet4.sharingObjectId;
			if (currentGroupId && groupId !== currentGroupId) {
				return;
			}
			this.closePopup();
		}
	}
	function _isExternalSharing() {
		var _classPrivateFieldGet5;
		return Boolean((_classPrivateFieldGet5 = _classPrivateFieldGet$1(_settingsModel, this).getCalendarContext()) === null || _classPrivateFieldGet5 === void 0 ? void 0 : _classPrivateFieldGet5.externalSharing);
	}
	function _getAngleConfig() {
		if (_assertClassBrand$3(_DialogNew_brand, this, _isExternalSharing).call(this) || !_classPrivateFieldGet$1(_layout$1, this).bindElement) {
			return null;
		}
		return {
			offset: _classPrivateFieldGet$1(_layout$1, this).bindElement.offsetWidth / 2 + 16
		};
	}

	var _templateObject, _templateObject2;
	function _classPrivateFieldInitSpec(e, t, a) { _checkPrivateRedeclaration(e, t), t.set(e, a); }
	function _checkPrivateRedeclaration(e, t) { if (t.has(e)) throw new TypeError("Cannot initialize the same private elements twice on an object"); }
	function _classPrivateFieldGet(s, a) { return s.get(_assertClassBrand$2(s, a)); }
	function _classPrivateFieldSet(s, a, r) { return s.set(_assertClassBrand$2(s, a), r), r; }
	function _assertClassBrand$2(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	var _popup = /*#__PURE__*/new WeakMap();
	var _loader = /*#__PURE__*/new WeakMap();
	var _layout = /*#__PURE__*/new WeakMap();
	var _qrCode = /*#__PURE__*/new WeakMap();
	var _context = /*#__PURE__*/new WeakMap();
	class DialogQr {
		constructor(options) {
			babelHelpers.defineProperty(this, "QRCODE_SIZE", 114);
			babelHelpers.defineProperty(this, "QRCODE_COLOR_LIGHT", '#fff');
			babelHelpers.defineProperty(this, "QRCODE_COLOR_DARK", '#000');
			_classPrivateFieldInitSpec(this, _popup, void 0);
			_classPrivateFieldInitSpec(this, _loader, void 0);
			_classPrivateFieldInitSpec(this, _layout, void 0);
			_classPrivateFieldInitSpec(this, _qrCode, void 0);
			_classPrivateFieldInitSpec(this, _context, void 0);
			_classPrivateFieldSet(_popup, this, null);
			_classPrivateFieldSet(_loader, this, null);
			_classPrivateFieldSet(_layout, this, {
				qr: null
			});
			_classPrivateFieldSet(_qrCode, this, null);
			_classPrivateFieldSet(_context, this, options.context);
			this.sharingUrl = options.sharingUrl;
		}

		/**
		 *
		 * @returns {Popup}
		 */
		getPopup() {
			if (!_classPrivateFieldGet(_popup, this)) {
				_classPrivateFieldSet(_popup, this, new main_popup.Popup({
					className: 'calendar-sharing__qr',
					width: 315,
					padding: 0,
					content: this.getContent(),
					closeIcon: true,
					closeByEsc: true,
					autoHide: true,
					overlay: true,
					animation: 'fading-slide'
				}));
			}
			return _classPrivateFieldGet(_popup, this);
		}

		/**
		 *
		 * @returns {Loader}
		 */
		getLoader() {
			if (!_classPrivateFieldGet(_loader, this)) {
				_classPrivateFieldSet(_loader, this, new main_loader.Loader({
					size: 95
				}));
			}
			return _classPrivateFieldGet(_loader, this);
		}

		/**
		 *
		 * @returns {HTMLElement}
		 */
		getNodeQr() {
			if (!_classPrivateFieldGet(_layout, this).qr) {
				_classPrivateFieldGet(_layout, this).qr = main_core.Tag.render(_templateObject || (_templateObject = babelHelpers.taggedTemplateLiteral(["\n\t\t\t\t<div class=\"calendar-sharing__qr-block\"></div>\n\t\t\t"])));

				// qr emulation
				this.getLoader().show(_classPrivateFieldGet(_layout, this).qr);
				this.showQr();
			}
			return _classPrivateFieldGet(_layout, this).qr;
		}
		async showQr() {
			await this.initQrCode();
			this.QRCode = new QRCode(_classPrivateFieldGet(_layout, this).qr, {
				text: this.sharingUrl,
				width: this.QRCODE_SIZE,
				height: this.QRCODE_SIZE,
				colorDark: this.QRCODE_COLOR_DARK,
				colorLight: this.QRCODE_COLOR_LIGHT,
				correctLevel: QRCode.CorrectLevel.H
			});
			await this.getLoader().hide();
		}
		async initQrCode() {
			await main_core.Runtime.loadExtension(['main.qrcode']);
		}

		/**
		 *
		 * @returns {HTMLElement}
		 */
		getContent() {
			return main_core.Tag.render(_templateObject2 || (_templateObject2 = babelHelpers.taggedTemplateLiteral(["\n\t\t\t<div class=\"calendar-sharing__qr-content\">\n\t\t\t\t<div class=\"calendar-sharing__qr-title\">", "</div>\n\t\t\t\t", "\n\t\t\t\t<div class=\"calendar-sharing__qr-info\">", "</div>\n\t\t\t\t<a class=\"calendar-sharing__dialog-link\" href=\"", "\" target=\"_blank\">", "</a>\n\t\t\t</div>\n\t\t"])), this.getPhraseDependsOnContext('SHARING_INFO_POPUP_QR_TITLE'), this.getNodeQr(), main_core.Loc.getMessage('SHARING_INFO_POPUP_QR_INFO'), this.sharingUrl, main_core.Loc.getMessage('SHARING_INFO_POPUP_QR_OPEN_LINK'));
		}
		isShown() {
			return this.getPopup().isShown();
		}
		close() {
			this.getPopup().close();
		}
		show() {
			this.getPopup().show();
		}
		destroy() {
			this.getPopup().destroy();
		}
		getPhraseDependsOnContext(code) {
			return main_core.Loc.getMessage("".concat(code, "_").concat(_classPrivateFieldGet(_context, this).toUpperCase()));
		}
	}

	class SharingButton {
		constructor() {
			var _this$sharingConfig, _this$sharingConfig2, _this$sharingConfig3;
			let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_DELAY", 1000);
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_FIRST", 'first-feature');
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_NEW", 'new-feature');
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_REMIND", 'remind-feature');
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_JOINT", 'joint-sharing');
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_WITHOUT_TEXT_MODS", [this.PAY_ATTENTION_TO_NEW_FEATURE_FIRST]);
			babelHelpers.defineProperty(this, "PAY_ATTENTION_TO_NEW_FEATURE_WITH_TEXT_MODS", [this.PAY_ATTENTION_TO_NEW_FEATURE_NEW, this.PAY_ATTENTION_TO_NEW_FEATURE_REMIND]);
			this.wrap = options.wrap;
			this.userInfo = options.userInfo || null;
			this.sharingConfig = calendar_util.Util.getSharingConfig();
			this.sharingUrl = ((_this$sharingConfig = this.sharingConfig) === null || _this$sharingConfig === void 0 ? void 0 : _this$sharingConfig.url) || null;
			this.linkHash = ((_this$sharingConfig2 = this.sharingConfig) === null || _this$sharingConfig2 === void 0 ? void 0 : _this$sharingConfig2.hash) || null;
			this.sharingRule = ((_this$sharingConfig3 = this.sharingConfig) === null || _this$sharingConfig3 === void 0 ? void 0 : _this$sharingConfig3.rule) || null;
			this.payAttentionToNewFeatureMode = options.payAttentionToNewFeature;
			this.sharingFeatureLimit = options.sharingFeatureLimit;
			this.sharingSettingsCollapsed = options.sharingSettingsCollapsed;
			this.sortJointLinksByFrequentUse = options.sortJointLinksByFrequentUse;
		}
		show() {
			main_core.Dom.addClass(this.wrap, 'calendar-sharing__btn-wrap');
			this.button = new ui_buttons.SplitButton({
				text: main_core.Loc.getMessage('SHARING_BUTTON_TITLE'),
				round: true,
				size: ui_buttons.ButtonSize.EXTRA_SMALL,
				color: ui_buttons.ButtonColor.LIGHT_BORDER,
				icon: this.sharingFeatureLimit ? ui_buttons.ButtonIcon.LOCK : null,
				className: 'ui-btn-themes calendar-sharing__btn',
				onclick: (button, event) => {
					if (!button.getSwitcher().getNode().contains(event.target)) {
						this.handleSharingButtonClick();
					}
				},
				dataset: {
					id: 'calendar_sharing_btn'
				},
				switcher: {
					checked: this.isSharingEnabled() && !this.sharingFeatureLimit,
					color: ui_switcher.SwitcherColor.green,
					useAirDesign: true,
					handlers: {
						toggled: () => this.handleSwitcherToggled()
					}
				}
			});
			this.button.renderTo(this.wrap);
			main_core.Event.bind(this.button.getSwitcher().getNode(), 'click', this.handleSwitcherWrapClick.bind(this), {
				capture: true
			});
			if (this.payAttentionToNewFeatureMode === this.PAY_ATTENTION_TO_NEW_FEATURE_JOINT) {
				setTimeout(() => {
					if (BX.SidePanel.Instance.getTopSlider() === null) {
						this.payAttentionToNewFeatureWithText();
						BX.ajax.runAction('calendar.api.sharingajax.disableOptionPayAttentionToNewSharingFeature');
					}
				}, this.PAY_ATTENTION_TO_NEW_FEATURE_DELAY);
			}
		}
		handleSharingButtonClick() {
			if (this.sharingFeatureLimit) {
				ui_infoHelper.FeaturePromotersRegistry.getPromoter({
					featureId: 'calendar_sharing'
				}).show();
				return;
			}
			if (this.isSharingEnabled()) {
				this.openDialog();
			} else {
				this.button.getSwitcher().toggle();
			}
		}
		handleSwitcherWrapClick(event) {
			if (this.button.getSwitcher().isChecked()) {
				this.showWarningPopup();
				event.stopPropagation();
			}
		}
		handleSwitcherToggled() {
			if (this.sharingFeatureLimit && this.button.getSwitcher().isChecked()) {
				ui_infoHelper.FeaturePromotersRegistry.getPromoter({
					featureId: 'calendar_sharing'
				}).show();
				this.button.getSwitcher().toggle();
				return;
			}
			if (this.isToggledAfterErrorOccurred()) {
				return;
			}
			if (this.button.getSwitcher().isChecked()) {
				this.enableSharing();
			} else {
				this.disableSharing();
			}
		}
		isToggledAfterErrorOccurred() {
			return this.button.getSwitcher().isChecked() === this.isSharingEnabled();
		}
		isSharingEnabled() {
			return main_core.Type.isString(this.sharingUrl);
		}
		enableSharing() {
			const action = 'calendar.api.sharingajax.enableUserSharing';
			const event = 'Calendar.Sharing.copyLinkButton:onSharingEnabled';
			BX.ajax.runAction(action).then(response => {
				this.sharingUrl = response.data.url;
				this.linkHash = response.data.hash;
				this.sharingRule = response.data.rule;
				this.openDialog();
				main_core_events.EventEmitter.emit(event, {
					isChecked: this.button.getSwitcher().isChecked(),
					url: response.data.url
				});
			}).catch(() => {
				this.button.getSwitcher().toggle();
			});
		}
		openDialog() {
			var _this$pulsar, _this$newDialog;
			(_this$pulsar = this.pulsar) === null || _this$pulsar === void 0 || _this$pulsar.close();
			main_core.Dom.remove(this.counterNode);
			(_this$newDialog = this.newDialog) !== null && _this$newDialog !== void 0 ? _this$newDialog : this.newDialog = new DialogNew({
				bindElement: this.button.getContainer(),
				sharingUrl: this.sharingUrl,
				linkHash: this.linkHash,
				sharingRule: this.sharingRule,
				context: 'calendar',
				calendarSettings: {
					weekHolidays: calendar_util.Util.config.week_holidays,
					weekStart: calendar_util.Util.config.week_start,
					workTimeStart: calendar_util.Util.config.work_time_start,
					workTimeEnd: calendar_util.Util.config.work_time_end
				},
				userInfo: this.userInfo,
				settingsCollapsed: this.sharingSettingsCollapsed,
				sortJointLinksByFrequentUse: this.sortJointLinksByFrequentUse
			});
			if (!this.newDialog.isShown()) {
				this.newDialog.show();
			}
		}
		disableSharing() {
			const action = 'calendar.api.sharingajax.disableUserSharing';
			const event = 'Calendar.Sharing.copyLinkButton:onSharingDisabled';
			this.warningPopup.close();
			BX.ajax.runAction(action).then(() => {
				this.sharingUrl = null;
				if (this.newDialog) {
					this.newDialog.destroy();
					this.newDialog = null;
				}
				main_core_events.EventEmitter.emit(event, {
					isChecked: this.button.getSwitcher().isChecked()
				});
			}).catch(() => {
				this.button.getSwitcher().toggle();
			});
		}
		showWarningPopup() {
			if (!this.warningPopup) {
				this.warningPopup = new ui_dialogs_messagebox.MessageBox({
					title: main_core.Loc.getMessage('SHARING_WARNING_POPUP_TITLE_1'),
					message: main_core.Loc.getMessage('SHARING_WARNING_POPUP_CONTENT_2'),
					buttons: this.getWarningPopupButtons(),
					popupOptions: {
						autoHide: true,
						closeByEsc: true,
						draggable: false,
						closeIcon: true,
						minWidth: 365,
						maxWidth: 385,
						minHeight: 180
					}
				});
			}
			this.warningPopup.show();
		}
		getWarningPopupButtons() {
			return [this.getSubmitButton(), this.getCancelButton()];
		}
		getSubmitButton() {
			return new ui_buttons.Button({
				size: ui_buttons.ButtonSize.MEDIUM,
				color: ui_buttons.ButtonColor.DANGER,
				text: main_core.Loc.getMessage('SHARING_WARNING_POPUP_SUBMIT_BUTTON_NEW_MSGVER_1'),
				events: {
					click: () => this.handleSubmitButtonClick()
				}
			});
		}
		getCancelButton() {
			return new ui_buttons.Button({
				size: ui_buttons.ButtonSize.MEDIUM,
				color: ui_buttons.ButtonColor.LIGHT_BORDER,
				text: main_core.Loc.getMessage('SHARING_WARNING_POPUP_CANCEL_BUTTON'),
				events: {
					click: () => this.handleCancelButtonClick()
				}
			});
		}
		handleSubmitButtonClick() {
			this.button.getSwitcher().toggle();
			this.warningPopup.close();
		}
		handleCancelButtonClick() {
			this.warningPopup.close();
		}
		payAttentionToNewFeature(mode) {
			if (this.PAY_ATTENTION_TO_NEW_FEATURE_WITHOUT_TEXT_MODS.includes(mode)) {
				this.payAttentionToNewFeatureWithoutText();
			}
			if (this.PAY_ATTENTION_TO_NEW_FEATURE_WITH_TEXT_MODS.includes(mode)) {
				this.payAttentionToNewFeatureWithText();
			}
		}
		payAttentionToNewFeatureWithoutText() {
			this.pulsar = this.getPulsar(this.wrap, false);
			this.pulsar.show();
			main_core.Event.bind(this.pulsar.container, 'click', () => {
				this.handleSharingButtonClick();
			});
			this.counterNode = new ui_cnt.Counter({
				value: 1,
				color: ui_cnt.Counter.Color.DANGER,
				size: ui_cnt.Counter.Size.MEDIUM,
				animation: false
			}).getContainer();
			main_core.Dom.addClass(this.counterNode, 'calendar-sharing__new-feature-counter');
			main_core.Dom.append(this.counterNode, this.wrap);
		}
		payAttentionToNewFeatureWithText() {
			const title = main_core.Loc.getMessage('CALENDAR_PAY_ATTENTION_TO_NEW_FEATURE_JOINT_TITLE');
			const text = main_core.Loc.getMessage('CALENDAR_PAY_ATTENTION_TO_NEW_FEATURE_JOINT_TEXT');
			const guide = this.getGuide(title, text);
			const pulsar = this.getPulsar(this.wrap);
			guide.showNextStep();
			guide.getPopup().setAngle({
				offset: 210
			});
			pulsar.show();
		}
		getGuide(title, text) {
			const guide = new ui_tour.Guide({
				simpleMode: true,
				onEvents: true,
				steps: [{
					target: this.wrap,
					title,
					text,
					position: 'bottom',
					condition: {
						top: true,
						bottom: false,
						color: 'primary'
					}
				}]
			});
			const guidePopup = guide.getPopup();
			main_core.Dom.addClass(guidePopup.popupContainer, 'calendar-popup-ui-tour-animate');
			guidePopup.setWidth(400);
			main_core.Dom.style(guidePopup.getContentContainer(), 'paddingRight', getComputedStyle(guidePopup.closeIcon).width);
			return guide;
		}
		getPulsar(target) {
			let hideOnHover = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : true;
			const pulsar = new BX.SpotLight({
				targetElement: target,
				targetVertex: 'middle-center',
				lightMode: true
			});
			if (hideOnHover) {
				pulsar.bindEvents({
					onTargetEnter: () => pulsar.close()
				});
			}
			return pulsar;
		}
	}

	class GroupSharingButton extends SharingButton {
		constructor() {
			let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			super(options);
			this.calendarContext = options.calendarContext;
		}

		/**
		 * @override
		 */
		openDialog() {
			var _this$pulsar;
			(_this$pulsar = this.pulsar) === null || _this$pulsar === void 0 || _this$pulsar.close();
			main_core.Dom.remove(this.counterNode);
			if (!this.newDialog) {
				this.newDialog = new DialogNew({
					bindElement: this.button.getContainer(),
					sharingUrl: this.sharingUrl,
					linkHash: this.linkHash,
					sharingRule: this.sharingRule,
					context: 'calendar',
					calendarSettings: {
						weekHolidays: calendar_util.Util.config.week_holidays,
						weekStart: calendar_util.Util.config.week_start,
						workTimeStart: calendar_util.Util.config.work_time_start,
						workTimeEnd: calendar_util.Util.config.work_time_end
					},
					userInfo: this.userInfo,
					settingsCollapsed: this.sharingSettingsCollapsed,
					sortJointLinksByFrequentUse: this.sortJointLinksByFrequentUse,
					calendarContext: this.calendarContext
				});
			}
			if (!this.newDialog.isShown()) {
				this.newDialog.show();
			}
		}

		/**
		 * @override
		 */
		enableSharing() {
			const event = 'Calendar.Sharing.copyLinkButton:onSharingEnabled';
			BX.ajax.runAction('calendar.api.sharinggroupajax.enableSharing', {
				data: {
					groupId: this.calendarContext.sharingObjectId
				}
			}).then(response => {
				this.sharingUrl = response.data.url;
				this.linkHash = response.data.hash;
				this.sharingRule = response.data.rule;
				this.openDialog();
				main_core_events.EventEmitter.emit(event, {
					isChecked: this.switcher.isChecked(),
					url: response.data.url
				});
			}).catch(() => {
				this.switcher.toggle();
			});
		}

		/**
		 * @override
		 */
		disableSharing() {
			const event = 'Calendar.Sharing.copyLinkButton:onSharingDisabled';
			this.warningPopup.close();
			BX.ajax.runAction('calendar.api.sharinggroupajax.disableSharing', {
				data: {
					groupId: this.calendarContext.sharingObjectId
				}
			}).then(() => {
				this.sharingUrl = null;
				if (this.newDialog) {
					this.newDialog.destroy();
					this.newDialog = null;
				}
				main_core_events.EventEmitter.emit(event, {
					isChecked: this.switcher.isChecked()
				});
			}).catch(() => {
				this.switcher.toggle();
			});
		}
	}

	class GroupSharing extends GroupSharingButton {
		constructor() {
			let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			super(options);
			this.bindElement = options.bindElement;
			this.calendarSettings = options.calendarSettings;
			this.context = options.context;
			if (options.sharingConfig) {
				var _this$sharingConfig, _this$sharingConfig2, _this$sharingConfig3;
				this.sharingConfig = options.sharingConfig;
				this.sharingUrl = ((_this$sharingConfig = this.sharingConfig) === null || _this$sharingConfig === void 0 ? void 0 : _this$sharingConfig.url) || null;
				this.linkHash = ((_this$sharingConfig2 = this.sharingConfig) === null || _this$sharingConfig2 === void 0 ? void 0 : _this$sharingConfig2.hash) || null;
				this.sharingRule = ((_this$sharingConfig3 = this.sharingConfig) === null || _this$sharingConfig3 === void 0 ? void 0 : _this$sharingConfig3.rule) || null;
			}
		}

		/**
		 * @override
		 */
		openDialog() {
			var _this$newDialog;
			(_this$newDialog = this.newDialog) !== null && _this$newDialog !== void 0 ? _this$newDialog : this.newDialog = new DialogNew({
				bindElement: this.bindElement,
				sharingUrl: this.sharingUrl,
				linkHash: this.linkHash,
				sharingRule: this.sharingRule,
				context: this.context,
				calendarSettings: {
					weekHolidays: this.calendarSettings.week_holidays,
					weekStart: this.calendarSettings.week_start,
					workTimeStart: this.calendarSettings.work_time_start,
					workTimeEnd: this.calendarSettings.work_time_end
				},
				userInfo: this.userInfo,
				settingsCollapsed: this.sharingSettingsCollapsed,
				sortJointLinksByFrequentUse: this.sortJointLinksByFrequentUse,
				calendarContext: this.calendarContext
			});
			if (!this.newDialog.isShown()) {
				this.newDialog.show();
			}
		}

		/**
		 * @override
		 */
		async enableSharing() {
			const response = await main_core.ajax.runAction('calendar.api.sharinggroupajax.enableSharing', {
				data: {
					groupId: this.calendarContext.sharingObjectId
				}
			});
			main_core_events.EventEmitter.emit('Calendar.Sharing.copyLinkButton:onSharingEnabled', {
				isChecked: true,
				url: response.data.url
			});
		}
	}

	var _GroupSharingController;
	function _assertClassBrand$1(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	class GroupSharingController {
		static async getGroupSharing(groupId, bindElement) {
			if (_groupSharing._ && _groupId._ === groupId && (_bindElement$1._ === bindElement || !bindElement)) {
				return _groupSharing._;
			}
			const config = await _assertClassBrand$1(GroupSharingController, this, _getSharingConfig$1).call(this, groupId);
			_groupSharing._ = new GroupSharing({
				bindElement,
				context: 'calendar',
				calendarContext: {
					sharingObjectType: 'group',
					sharingObjectId: groupId,
					externalSharing: true
				},
				userInfo: {
					id: config.user.id,
					name: config.user.name,
					avatar: config.user.avatar,
					isCollabUser: config.user.isCollabUser
				},
				sharingConfig: config.link,
				calendarSettings: config.userCalendarSettings
			});
			_config$1._ = config;
			_groupId._ = groupId;
			_bindElement$1._ = bindElement;
			return _assertClassBrand$1(GroupSharingController, this, _groupSharing)._;
		}
	}
	_GroupSharingController = GroupSharingController;
	async function _getSharingConfig$1(groupId) {
		if (_assertClassBrand$1(_GroupSharingController, this, _groupId)._ === groupId && _assertClassBrand$1(_GroupSharingController, this, _config$1)._) {
			return Promise.resolve(_assertClassBrand$1(_GroupSharingController, this, _config$1)._);
		}
		return _assertClassBrand$1(_GroupSharingController, this, _requestSharingConfig$1).call(this, groupId);
	}
	async function _requestSharingConfig$1(groupId) {
		const response = await main_core.ajax.runAction('calendar.api.sharinggroupajax.enableAndGetSharingConfig', {
			data: {
				groupId
			}
		});
		return response.data;
	}
	var _groupSharing = {
		_: null
	};
	var _groupId = {
		_: null
	};
	var _bindElement$1 = {
		_: null
	};
	var _config$1 = {
		_: null
	};

	class UserSharing extends SharingButton {
		constructor() {
			let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
			super(options);
			this.bindElement = options.bindElement;
			this.calendarSettings = options.calendarSettings;
			this.context = options.context;
			if (options.sharingConfig) {
				var _this$sharingConfig, _this$sharingConfig2, _this$sharingConfig3;
				this.sharingConfig = options.sharingConfig;
				this.sharingUrl = ((_this$sharingConfig = this.sharingConfig) === null || _this$sharingConfig === void 0 ? void 0 : _this$sharingConfig.url) || null;
				this.linkHash = ((_this$sharingConfig2 = this.sharingConfig) === null || _this$sharingConfig2 === void 0 ? void 0 : _this$sharingConfig2.hash) || null;
				this.sharingRule = ((_this$sharingConfig3 = this.sharingConfig) === null || _this$sharingConfig3 === void 0 ? void 0 : _this$sharingConfig3.rule) || null;
			}
		}

		/**
		 * @override
		 */
		openDialog() {
			var _this$newDialog;
			(_this$newDialog = this.newDialog) !== null && _this$newDialog !== void 0 ? _this$newDialog : this.newDialog = new DialogNew({
				bindElement: this.bindElement,
				sharingUrl: this.sharingUrl,
				linkHash: this.linkHash,
				sharingRule: this.sharingRule,
				context: this.context,
				calendarSettings: {
					weekHolidays: this.calendarSettings.week_holidays,
					weekStart: this.calendarSettings.week_start,
					workTimeStart: this.calendarSettings.work_time_start,
					workTimeEnd: this.calendarSettings.work_time_end
				},
				userInfo: this.userInfo,
				settingsCollapsed: this.sharingSettingsCollapsed,
				sortJointLinksByFrequentUse: this.sortJointLinksByFrequentUse
			});
			if (!this.newDialog.isShown()) {
				this.newDialog.show();
			}
		}

		/**
		 * @override
		 */
		async enableSharing() {
			const response = await main_core.ajax.runAction('calendar.api.sharingajax.enableAndGetSharingConfig');
			main_core_events.EventEmitter.emit('Calendar.Sharing.copyLinkButton:onSharingEnabled', {
				isChecked: true,
				url: response.data.link.url
			});
		}
	}

	var _UserSharingController;
	function _assertClassBrand(e, t, n) { if ("function" == typeof e ? e === t : e.has(t)) return arguments.length < 3 ? t : n; throw new TypeError("Private element is not present on this object"); }
	class UserSharingController {
		static async getUserSharing(userId, bindElement) {
			if (_userSharing._ && _userId._ === userId && (_bindElement._ === bindElement || !bindElement)) {
				return _userSharing._;
			}
			const config = await _assertClassBrand(UserSharingController, this, _getSharingConfig).call(this, userId);
			_userSharing._ = new UserSharing({
				bindElement,
				context: 'calendar',
				userInfo: {
					id: config.user.id,
					name: config.user.name,
					avatar: config.user.avatar
				},
				sharingConfig: config.link,
				calendarSettings: config.userCalendarSettings
			});
			_config._ = config;
			_userId._ = userId;
			_bindElement._ = bindElement;
			return _assertClassBrand(UserSharingController, this, _userSharing)._;
		}
	}
	_UserSharingController = UserSharingController;
	async function _getSharingConfig(userId) {
		if (_assertClassBrand(_UserSharingController, this, _userId)._ === userId && _assertClassBrand(_UserSharingController, this, _config)._) {
			return Promise.resolve(_assertClassBrand(_UserSharingController, this, _config)._);
		}
		return _assertClassBrand(_UserSharingController, this, _requestSharingConfig).call(this, userId);
	}
	async function _requestSharingConfig(userId) {
		const response = await main_core.ajax.runAction('calendar.api.sharingajax.enableAndGetSharingConfig', {
			data: {
				userId
			}
		});
		return response.data;
	}
	var _userSharing = {
		_: null
	};
	var _userId = {
		_: null
	};
	var _bindElement = {
		_: null
	};
	var _config = {
		_: null
	};

	class Interface {
		constructor(options) {
			var _options$payAttention, _options$sharingFeatu, _options$sharingSetti, _options$sortJointLin, _options$calendarCont;
			this.buttonWrap = options.buttonWrap;
			this.userInfo = options.userInfo || null;
			this.payAttentionToNewFeature = (_options$payAttention = options.payAttentionToNewFeature) !== null && _options$payAttention !== void 0 ? _options$payAttention : false;
			this.sharingFeatureLimit = (_options$sharingFeatu = options.sharingFeatureLimit) !== null && _options$sharingFeatu !== void 0 ? _options$sharingFeatu : false;
			this.sharingSettingsCollapsed = (_options$sharingSetti = options.sharingSettingsCollapsed) !== null && _options$sharingSetti !== void 0 ? _options$sharingSetti : false;
			this.sortJointLinksByFrequentUse = (_options$sortJointLin = options.sortJointLinksByFrequentUse) !== null && _options$sortJointLin !== void 0 ? _options$sortJointLin : false;
			this.calendarContext = (_options$calendarCont = options.calendarContext) !== null && _options$calendarCont !== void 0 ? _options$calendarCont : null;
		}
		showSharingButton() {
			this.sharingButton = new SharingButton({
				wrap: this.buttonWrap,
				userInfo: this.userInfo,
				payAttentionToNewFeature: this.payAttentionToNewFeature,
				sharingFeatureLimit: this.sharingFeatureLimit,
				sharingSettingsCollapsed: this.sharingSettingsCollapsed,
				sortJointLinksByFrequentUse: this.sortJointLinksByFrequentUse
			});
			this.sharingButton.show();
		}
		showGroupSharingButton() {
			this.sharingButton = new GroupSharingButton({
				wrap: this.buttonWrap,
				userInfo: this.userInfo,
				payAttentionToNewFeature: this.payAttentionToNewFeature,
				sharingFeatureLimit: this.sharingFeatureLimit,
				sharingSettingsCollapsed: this.sharingSettingsCollapsed,
				sortJointLinksByFrequentUse: this.sortJointLinksByFrequentUse,
				calendarContext: this.calendarContext
			});
			this.sharingButton.show();
		}
	}

	exports.DialogNew = DialogNew;
	exports.DialogQr = DialogQr;
	exports.GroupSharing = GroupSharing;
	exports.GroupSharingController = GroupSharingController;
	exports.Interface = Interface;
	exports.Layout = Layout;
	exports.RangeModel = RangeModel;
	exports.RuleModel = RuleModel;
	exports.SettingsModel = SettingsModel;
	exports.SharingButton = SharingButton;
	exports.UserSharing = UserSharing;
	exports.UserSharingController = UserSharingController;

})(this.BX.Calendar.Sharing = this.BX.Calendar.Sharing || {}, BX, BX.Event, BX.Main, BX.Calendar.Sharing, BX.Calendar, BX.Main, BX.UI.EntitySelector, BX, BX.UI, BX.UI.IconSet, BX.UI.Dialogs, BX.UI, BX, BX, BX, BX.UI, BX, BX.UI.Tour, BX.UI, BX.UI);
//# sourceMappingURL=interface.bundle.js.map
