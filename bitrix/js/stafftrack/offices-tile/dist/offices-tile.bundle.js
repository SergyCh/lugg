/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, main_sidepanel, ui_system_chip, ui_iconSet_api_core) {
	'use strict';

	const TILE_TEST_ID = 'stafftrack-offices-tile';
	const CHIP_TEST_ID = 'stafftrack-offices-tile-chip';
	const COUNT_MESSAGE_ID = 'STAFFTRACK_OFFICES_TILE_COUNT';
	class OfficesTile {
		#count;
		#url;
		#layout = null;
		constructor(options) {
			this.#count = options.count;
			this.#url = options.url;
		}
		static create(options) {
			if (!main_core.Type.isNumber(options.count) || options.count < 1 || !main_core.Type.isStringFilled(options.url)) {
				return null;
			}
			return new OfficesTile(options);
		}
		getLayout() {
			this.#layout ??= this.#render();
			return this.#layout;
		}
		#render() {
			const layout = main_core.Tag.render`
			<div
				class="stafftrack-offices-tile"
				data-testid="${TILE_TEST_ID}"
				role="button"
				tabindex="0"
			>
				<div class="stafftrack-offices-tile__illustration" aria-hidden="true"></div>
				${this.#renderChip()}
			</div>
		`;
			main_core.Event.bind(layout, 'click', this.#handleClick);
			main_core.Event.bind(layout, 'keydown', this.#handleKeydown);
			return layout;
		}
		#renderChip() {
			const chip = new ui_system_chip.Chip({
				text: this.#getChipText(),
				icon: ui_iconSet_api_core.Outline.COMPANY,
				design: ui_system_chip.ChipDesign.Shadow,
				size: ui_system_chip.ChipSize.Md,
				rounded: true
			});
			const chipNode = chip.render();
			main_core.Dom.attr(chipNode, 'tabindex', '-1');
			return main_core.Tag.render`
			<div class="stafftrack-offices-tile__chip" data-testid="${CHIP_TEST_ID}">${chipNode}</div>
		`;
		}
		#getChipText() {
			return main_core.Loc.getMessagePlural(COUNT_MESSAGE_ID, this.#count, {
				'#COUNT#': String(this.#count)
			}) ?? '';
		}
		#handleClick = () => {
			main_sidepanel.SidePanel.Instance.open(this.#url, {
				cacheable: false
			});
		};
		#handleKeydown = event => {
			if (event.key !== 'Enter' && event.key !== ' ') {
				return;
			}
			event.preventDefault();
			this.#handleClick();
		};
	}

	exports.OfficesTile = OfficesTile;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.SidePanel, BX.UI.System.Chip, BX.UI.IconSet);
//# sourceMappingURL=offices-tile.bundle.js.map
