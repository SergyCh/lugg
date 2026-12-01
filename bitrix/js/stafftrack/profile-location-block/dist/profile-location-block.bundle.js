/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, main_sidepanel, ui_system_skeleton, ui_designTokens, ui_designTokens_air, stafftrack_snapshotPin, stafftrack_zoneTime) {
	'use strict';

	const GET_BLOCK_ACTION = 'stafftrack.EmployeeLocation.getBlock';
	const ROUTE_MODE = 'route';
	const OPEN_KEYS = new Set(['Enter', ' ', 'Spacebar']);
	const FOCUS_OFFICE_PARAM = 'office_id';
	class ProfileLocationBlock {
		#container;
		#employeeId;
		constructor(container, options) {
			this.#container = container;
			this.#employeeId = options.employeeId;
		}
		async render() {
			const skeleton = this.#renderBlockSkeleton();
			main_core.Dom.append(skeleton, this.#container);
			let block = null;
			try {
				block = await this.#requestBlock();
			} catch (error) {
				main_core.Dom.remove(skeleton);
				throw error;
			}
			if (block === null) {
				main_core.Dom.remove(skeleton);
				return false;
			}
			main_core.Dom.replace(skeleton, this.#renderBlock(block));
			return true;
		}
		#renderBlockSkeleton() {
			return main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block__skeleton"
				data-role="stafftrack-profile-location-skeleton"
			>
				${this.#renderSkeletonLine('stafftrack-profile-location-block__skeleton-title')}
				${this.#renderSkeletonLine('stafftrack-profile-location-block__skeleton-snapshot')}
			</div>
		`;
		}
		#renderSkeletonLine(className) {
			const line = ui_system_skeleton.Line();
			main_core.Dom.addClass(line, className);
			return line;
		}
		async #requestBlock() {
			const response = await main_core.ajax.runAction(GET_BLOCK_ACTION, {
				data: {
					employeeId: this.#employeeId
				}
			});
			return response?.data?.block ?? null;
		}
		#renderBlock(block) {
			const element = main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block --ui-context-content-light"
				data-testid="stafftrack-profile-location-block"
				data-mode="${main_core.Text.encode(block.mode)}"
				role="button"
				tabindex="0"
			>
				<div
					class="stafftrack-profile-location-block__title"
					data-role="stafftrack-profile-location-title"
				>${this.#getTitle(block)}</div>
				${this.#renderSnapshot(block)}
				${this.#renderName(block)}
				${this.#renderAddress(block)}
				${this.#renderTime(block)}
			</div>
		`;
			this.#bindOpenMap(element, this.#getMapUrl(block));
			return element;
		}
		#renderSnapshot(block) {
			if (block.snapshotUrl === null) {
				return this.#renderSnapshotPlaceholder();
			}
			const skeleton = this.#renderSkeletonLine('stafftrack-profile-location-block__snapshot-skeleton');
			skeleton.dataset.role = 'stafftrack-profile-location-snapshot-skeleton';
			const snapshot = main_core.Tag.render`
			<img
				class="stafftrack-profile-location-block__snapshot"
				alt=""
				data-role="stafftrack-profile-location-snapshot"
				hidden
			>
		`;
			const frame = main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block__snapshot-frame"
				data-role="stafftrack-profile-location-snapshot-frame"
			>${skeleton}${snapshot}</div>
		`;
			main_core.Event.bind(snapshot, 'load', () => {
				main_core.Dom.remove(skeleton);
				snapshot.hidden = false;
				main_core.Dom.append(this.#renderPin(block), frame);
			});
			main_core.Event.bind(snapshot, 'error', () => {
				main_core.Dom.replace(frame, this.#renderSnapshotPlaceholder());
			});
			snapshot.src = block.snapshotUrl;
			return frame;
		}
		#renderSnapshotPlaceholder() {
			return main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block__snapshot stafftrack-profile-location-block__snapshot--empty"
				data-role="stafftrack-profile-location-snapshot-placeholder"
			></div>
		`;
		}
		#renderPin(block) {
			if (block.mode === ROUTE_MODE) {
				return stafftrack_snapshotPin.SnapshotPin.renderEmployee(block.avatarUrl ?? null);
			}
			return stafftrack_snapshotPin.SnapshotPin.renderOffice();
		}
		#renderName(block) {
			if (block.officeTitle === null || block.officeTitle === '') {
				return '';
			}
			return main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block__name"
				data-role="stafftrack-profile-location-name"
			>${main_core.Text.encode(block.officeTitle)}</div>
		`;
		}
		#renderAddress(block) {
			if (block.address === null || block.address === '') {
				return '';
			}
			return main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block__address"
				data-role="stafftrack-profile-location-address"
			>${main_core.Text.encode(block.address)}</div>
		`;
		}
		#renderTime(block) {
			const timeLabel = this.#getTimeLabel(block);
			if (timeLabel === null) {
				return '';
			}
			return main_core.Tag.render`
			<div
				class="stafftrack-profile-location-block__time"
				data-role="stafftrack-profile-location-time"
			>${timeLabel}</div>
		`;
		}
		#getTitle(block) {
			const phrase = block.mode === ROUTE_MODE ? 'STAFFTRACK_PROFILE_LOCATION_BLOCK_TITLE_ROUTE' : 'STAFFTRACK_PROFILE_LOCATION_BLOCK_TITLE_OFFICE';
			return main_core.Loc.getMessage(phrase) ?? '';
		}
		#getTimeLabel(block) {
			if (block.time === null || block.time <= 0) {
				return null;
			}
			const zoneOffset = stafftrack_zoneTime.zoneOffsetOfCheckIn(block) ?? block.timezoneOffset;
			return stafftrack_zoneTime.formatTimeInZone(block.time, zoneOffset) || null;
		}
		#getMapUrl(block) {
			if (block.mapUrl === '' || block.officeId === null || block.officeId <= 0) {
				return block.mapUrl;
			}
			return main_core.Uri.addParam(block.mapUrl, {
				[FOCUS_OFFICE_PARAM]: block.officeId
			});
		}
		#bindOpenMap(element, mapUrl) {
			if (mapUrl === '') {
				return;
			}
			const openMap = () => {
				main_sidepanel.SidePanel.Instance.open(mapUrl, {
					cacheable: false
				});
			};
			main_core.Event.bind(element, 'click', openMap);
			main_core.Event.bind(element, 'keydown', event => {
				if (!OPEN_KEYS.has(event.key)) {
					return;
				}
				event.preventDefault();
				openMap();
			});
		}
	}

	exports.ProfileLocationBlock = ProfileLocationBlock;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.SidePanel, BX.UI.System, window, window, BX.Stafftrack, BX.Stafftrack.ZoneTime);
//# sourceMappingURL=profile-location-block.bundle.js.map
