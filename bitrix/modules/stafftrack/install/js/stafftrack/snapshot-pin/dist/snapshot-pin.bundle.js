/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, ui_iconSet_api_core) {
	'use strict';

	const PIN_TEARDROP_PATH = 'M28 0C43.464 0 56 12.4582 56 27.8261C56 36.9772 51.5546 45.0951 44.693 50.1657' + 'C38.8593 54.4768 32.225 58.1207 28 64C23.7741 58.1206 17.1391 54.4766 11.3052 50.1647' + 'C4.4446 45.0939 0 36.9764 0 27.8261C0 12.4582 12.536 0 28 0Z';
	class SnapshotPin {
		static renderEmployee(avatarUrl) {
			const photo = main_core.Tag.render`<div class="stafftrack-snapshot-pin__photo"></div>`;
			main_core.Dom.append(this.#renderPhoto(avatarUrl), photo);
			return main_core.Tag.render`
			<div class="stafftrack-snapshot-pin --employee" data-role="stafftrack-snapshot-pin" data-kind="employee">
				<svg class="stafftrack-snapshot-pin__shape" viewBox="0 0 56 64" aria-hidden="true" focusable="false">
					<path d="${PIN_TEARDROP_PATH}"/>
				</svg>
				${photo}
			</div>
		`;
		}
		static renderOffice() {
			return main_core.Tag.render`
			<div class="stafftrack-snapshot-pin --office" data-role="stafftrack-snapshot-pin" data-kind="office">
				<div class="stafftrack-snapshot-pin__bubble">
					<div class="stafftrack-snapshot-pin__glyph">
						${this.#renderIcon(ui_iconSet_api_core.Outline.COMPANY)}
					</div>
				</div>
				<div class="stafftrack-snapshot-pin__tail"></div>
			</div>
		`;
		}
		static renderPoint() {
			return main_core.Tag.render`
			<div class="stafftrack-snapshot-pin --point" data-role="stafftrack-snapshot-pin" data-kind="point"></div>
		`;
		}
		static #renderPhoto(avatarUrl) {
			if (avatarUrl === null || avatarUrl === '') {
				return this.#renderPersonPlaceholder();
			}
			const image = main_core.Tag.render`
			<img class="stafftrack-snapshot-pin__image" alt="" data-role="stafftrack-snapshot-pin-avatar">
		`;
			main_core.Event.bind(image, 'error', () => {
				main_core.Dom.replace(image, this.#renderPersonPlaceholder());
			});
			image.src = avatarUrl;
			return image;
		}
		static #renderPersonPlaceholder() {
			return main_core.Tag.render`
			<div class="stafftrack-snapshot-pin__placeholder" data-role="stafftrack-snapshot-pin-placeholder">
				${this.#renderIcon(ui_iconSet_api_core.Outline.PERSON)}
			</div>
		`;
		}
		static #renderIcon(icon) {
			return new ui_iconSet_api_core.Icon({
				icon,
				responsive: true
			}).render();
		}
	}

	exports.SnapshotPin = SnapshotPin;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.UI.IconSet);
//# sourceMappingURL=snapshot-pin.bundle.js.map
