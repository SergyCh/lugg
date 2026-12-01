/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, main_sidepanel, ui_system_skeleton, ui_designTokens, ui_designTokens_air, ui_iconSet_outline, stafftrack_snapshotPin) {
	'use strict';

	const SNAPSHOT_ACTION = 'stafftrack.EmployeeOffice.getSnapshot';
	const LAST_POINT_SNAPSHOT_ACTION = 'stafftrack.CheckInRoute.getLastPointSnapshot';
	async function requestOfficeSnapshot(employeeId) {
		try {
			const response = await main_core.ajax.runAction(SNAPSHOT_ACTION, {
				data: {
					employeeId
				}
			});
			return response?.data?.snapshotUrl ?? null;
		} catch {
			return null;
		}
	}
	async function requestLastPointSnapshot(employeeId) {
		try {
			const response = await main_core.ajax.runAction(LAST_POINT_SNAPSHOT_ACTION, {
				data: {
					employeeId
				}
			});
			return response?.data?.snapshotUrl ?? null;
		} catch {
			return null;
		}
	}

	const CARD_SELECTOR = '[data-testid="stafftrack-employee-office-card"]';
	const PLACEHOLDER_SELECTOR = '[data-role="stafftrack-employee-office-snapshot-placeholder"]';
	const SNAPSHOT_ROLE = 'stafftrack-employee-office-snapshot';
	const SNAPSHOT_SELECTOR = `[data-role="${SNAPSHOT_ROLE}"]`;
	const FRAME_SELECTOR = '[data-role="stafftrack-employee-office-snapshot-frame"]';
	const PIN_SELECTOR = '[data-role="stafftrack-snapshot-pin"]';
	const SNAPSHOT_CLASS = 'stafftrack-employee-office-card__snapshot';
	const SKELETON_CLASS = 'stafftrack-employee-office-card__snapshot-skeleton';
	const ROUTE_MODE = 'route';
	const OPEN_KEYS = new Set(['Enter', ' ', 'Spacebar']);
	const FOCUS_OFFICE_PARAM = 'office_id';
	class ProfileOfficeCard {
		static #requestedEmployees = new Set();
		static init(container) {
			this.#pinSnapshot(container);
			const mapUrl = this.#getMapUrl(container);
			if (mapUrl === '') {
				return;
			}
			const openMap = () => {
				main_sidepanel.SidePanel.Instance.open(mapUrl, {
					cacheable: false
				});
			};
			main_core.Event.bind(container, 'click', openMap);
			main_core.Event.bind(container, 'keydown', event => {
				if (!OPEN_KEYS.has(event.key)) {
					return;
				}
				event.preventDefault();
				openMap();
			});
		}
		static #getMapUrl(container) {
			const mapUrl = container.dataset.mapUrl ?? '';
			const officeId = Number(container.dataset.officeId);
			if (mapUrl === '' || !Number.isInteger(officeId) || officeId <= 0) {
				return mapUrl;
			}
			return main_core.Uri.addParam(mapUrl, {
				[FOCUS_OFFICE_PARAM]: officeId
			});
		}
		static requestSnapshot(employeeId) {
			if (!Number.isInteger(employeeId) || employeeId <= 0) {
				return;
			}
			if (this.#requestedEmployees.has(employeeId)) {
				return;
			}
			const card = this.#findCard(employeeId);
			if (card !== null && card.dataset.mode !== ROUTE_MODE) {
				return;
			}
			this.#requestedEmployees.add(employeeId);
			if (card === null) {
				void this.#orderOfficeSnapshot(employeeId);
				return;
			}
			void this.#drawLastPointSnapshot(card, employeeId);
		}
		static #findCard(employeeId) {
			return document.querySelector(`${CARD_SELECTOR}[data-employee-id="${employeeId}"]`);
		}
		static async #orderOfficeSnapshot(employeeId) {
			if ((await requestOfficeSnapshot(employeeId)) === null) {
				this.#requestedEmployees.delete(employeeId);
			}
		}
		static async #drawLastPointSnapshot(card, employeeId) {
			const placeholder = card.querySelector(PLACEHOLDER_SELECTOR);
			if (placeholder === null) {
				return;
			}
			const skeleton = this.#renderSkeleton();
			main_core.Dom.append(skeleton, placeholder);
			const snapshotUrl = await requestLastPointSnapshot(employeeId);
			main_core.Dom.remove(skeleton);
			if (snapshotUrl === null) {
				this.#requestedEmployees.delete(employeeId);
				return;
			}
			main_core.Dom.replace(placeholder, this.#renderSnapshot(snapshotUrl));
			this.#pinSnapshot(card);
		}
		static #pinSnapshot(card) {
			const snapshot = card.querySelector(SNAPSHOT_SELECTOR);
			const frame = card.querySelector(FRAME_SELECTOR);
			if (snapshot === null || frame === null) {
				return;
			}
			const placePin = () => {
				if (frame.querySelector(PIN_SELECTOR) === null) {
					main_core.Dom.append(this.#renderPin(card), frame);
				}
			};
			if (snapshot.complete && snapshot.naturalWidth > 0) {
				placePin();
				return;
			}
			main_core.Event.bind(snapshot, 'load', placePin);
		}
		static #renderPin(card) {
			if (card.dataset.mode === ROUTE_MODE) {
				return stafftrack_snapshotPin.SnapshotPin.renderPoint();
			}
			return stafftrack_snapshotPin.SnapshotPin.renderOffice();
		}
		static #renderSkeleton() {
			const skeleton = ui_system_skeleton.Line();
			main_core.Dom.addClass(skeleton, SKELETON_CLASS);
			return skeleton;
		}
		static #renderSnapshot(snapshotUrl) {
			const snapshot = main_core.Tag.render`
			<img class="${SNAPSHOT_CLASS}" alt="" data-role="${SNAPSHOT_ROLE}">
		`;
			snapshot.src = snapshotUrl;
			return snapshot;
		}
	}

	exports.ProfileOfficeCard = ProfileOfficeCard;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.SidePanel, BX.UI.System, window, window, window, BX.Stafftrack);
//# sourceMappingURL=profile-office-card.bundle.js.map
