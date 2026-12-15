/**
 * Окно подтверждения совещаний (luggar.docgen).
 * Показывает одно окно со списком совещаний без ответа; кнопки «Приду / Не приду» по каждой строке.
 * Закрыли без ответа — окно появится при следующей загрузке страницы
 * (или через snoozeMinutes, если в настройках задано больше 0).
 */
(function () {
	'use strict';

	if (window.LuggarMeetingConfirm) {
		return;
	}

	var cfg = null;
	var popup = null;
	var titleNode = null;
	var listNode = null;
	var items = [];
	var suppressSnooze = false;
	var loading = false;

	function now() {
		return Date.now();
	}

	function key(name) {
		return 'luggarMC_' + cfg.userId + '_' + name;
	}

	function getNum(name) {
		try {
			return parseInt(window.localStorage.getItem(key(name)) || '0', 10) || 0;
		} catch (e) {
			return 0;
		}
	}

	function setNum(name, value) {
		try {
			window.localStorage.setItem(key(name), String(value));
		} catch (e) {
			// localStorage недоступен — окно просто будет появляться на каждой странице.
		}
	}

	// snoozeMinutes = 0: крестик скрывает окно только до следующей загрузки страницы.
	function isSnoozed() {
		return cfg.snoozeMinutes > 0 && getNum('snoozeUntil') > now();
	}

	function init(config) {
		cfg = config;

		// Только в основном окне, не в слайдерах и фреймах.
		if (window.top !== window) {
			return;
		}

		// После закрытия слайдера события (открытого из окна) — показать список снова.
		BX.addCustomEvent('SidePanel.Slider:onCloseComplete', function () {
			if (suppressSnooze) {
				suppressSnooze = false;
				load(true);
			}
		});

		if (isSnoozed() || getNum('emptyUntil') > now()) {
			return;
		}

		load(false);
	}

	function load(force) {
		if (loading) {
			return;
		}
		loading = true;

		BX.ajax.runAction(cfg.action + '.list', {data: {}}).then(function (response) {
			loading = false;
			var list = (response && response.data && response.data.items) || [];

			if (!list.length) {
				setNum('emptyUntil', now() + cfg.recheckMinutes * 60000);
				if (popup && popup.isShown()) {
					closeQuiet();
				}
				return;
			}

			setNum('emptyUntil', 0);
			if (force || !isSnoozed()) {
				show(list);
			}
		}, function () {
			loading = false;
		});
	}

	function show(list) {
		items = list;

		if (!popup) {
			titleNode = BX.create('div', {props: {className: 'luggar-mc__title'}});
			listNode = BX.create('div', {props: {className: 'luggar-mc__list'}});

			var footer = BX.create('div', {
				props: {className: 'luggar-mc__footer'},
				children: [
					BX.create('div', {
						props: {className: 'luggar-mc__hint'},
						text: 'Окно будет появляться, пока вы не ответите на все приглашения.'
					}),
					BX.create('a', {
						props: {className: 'luggar-mc__calendar-link', href: cfg.calendarUrl},
						text: 'Открыть календарь'
					})
				]
			});

			var root = BX.create('div', {
				props: {className: 'luggar-mc'},
				children: [titleNode, listNode, footer]
			});

			popup = new BX.PopupWindow('luggar-meeting-confirm', null, {
				content: root,
				titleBar: 'Приглашения на совещания',
				width: 600,
				overlay: {backgroundColor: 'black', opacity: 30},
				closeIcon: true,
				closeByEsc: true,
				autoHide: false,
				draggable: false,
				events: {
					onPopupClose: function () {
						// Закрыли, не ответив на всё — отложить показ.
						if (items.length && !suppressSnooze && cfg.snoozeMinutes > 0) {
							setNum('snoozeUntil', now() + cfg.snoozeMinutes * 60000);
						}
					}
				}
			});
		}

		render();
		popup.show();
		popup.adjustPosition();
	}

	function render() {
		titleNode.textContent = 'Совещаний без ответа: ' + items.length;
		BX.cleanNode(listNode);
		items.forEach(function (item) {
			listNode.appendChild(createRow(item));
		});
		if (popup) {
			popup.adjustPosition();
		}
	}

	function createRow(item) {
		var btnYes = BX.create('button', {
			props: {className: 'ui-btn ui-btn-xs ui-btn-success', type: 'button'},
			text: 'Приду'
		});
		var btnNo = BX.create('button', {
			props: {className: 'ui-btn ui-btn-xs ui-btn-light-border', type: 'button'},
			text: 'Не приду'
		});
		var errorNode = BX.create('div', {props: {className: 'luggar-mc__error'}});

		var meta = [];
		if (item.location) {
			meta.push(item.location);
		}
		if (item.host) {
			meta.push('Организатор: ' + item.host);
		}

		var nameLink = BX.create('a', {
			props: {className: 'luggar-mc__name', href: item.url},
			text: item.title || 'Без названия'
		});

		var row = BX.create('div', {
			props: {className: 'luggar-mc__item' + (item.urgent ? ' luggar-mc__item--urgent' : '')},
			children: [
				BX.create('div', {
					props: {className: 'luggar-mc__info'},
					children: [
						BX.create('div', {
							props: {className: 'luggar-mc__when'},
							text: item.when + (item.recurring ? ' · повторяется' : '')
						}),
						nameLink,
						meta.length ? BX.create('div', {props: {className: 'luggar-mc__meta'}, text: meta.join(' · ')}) : null,
						errorNode
					].filter(Boolean)
				}),
				BX.create('div', {
					props: {className: 'luggar-mc__actions'},
					children: [btnYes, btnNo]
				})
			]
		});

		BX.bind(nameLink, 'click', function (e) {
			openEvent(e, item);
		});
		BX.bind(btnYes, 'click', function () {
			answer(item, 'Y', row, [btnYes, btnNo], errorNode);
		});
		BX.bind(btnNo, 'click', function () {
			answer(item, 'N', row, [btnYes, btnNo], errorNode);
		});

		return row;
	}

	function openEvent(e, item) {
		// Если доступен слайдер календаря — открываем событие в нём, окно вернётся после закрытия.
		if (BX.Calendar && BX.Calendar.SliderLoader) {
			e.preventDefault();
			suppressSnooze = true;
			popup.close();
			new BX.Calendar.SliderLoader(item.eventId, {
				entryDateFrom: new Date(item.ts * 1000)
			}).show();
		}
		// Иначе — обычный переход по ссылке в календарь.
	}

	function answer(item, status, row, buttons, errorNode) {
		BX.addClass(row, 'luggar-mc__item--busy');
		buttons.forEach(function (btn) {
			btn.disabled = true;
		});
		errorNode.textContent = '';

		BX.ajax.runAction(cfg.action + '.answer', {
			data: {eventId: item.eventId, status: status}
		}).then(function (response) {
			items = (response && response.data && response.data.items) || [];
			if (!items.length) {
				setNum('emptyUntil', now() + cfg.recheckMinutes * 60000);
				closeQuiet();
				return;
			}
			render();
		}, function (response) {
			BX.removeClass(row, 'luggar-mc__item--busy');
			buttons.forEach(function (btn) {
				btn.disabled = false;
			});
			var message = response && response.errors && response.errors[0] && response.errors[0].message;
			errorNode.textContent = message || 'Не удалось сохранить ответ, попробуйте ещё раз.';
		});
	}

	function closeQuiet() {
		items = [];
		if (popup) {
			popup.close();
		}
	}

	window.LuggarMeetingConfirm = {
		init: init,
		reload: function () {
			load(true);
		}
	};
})();
