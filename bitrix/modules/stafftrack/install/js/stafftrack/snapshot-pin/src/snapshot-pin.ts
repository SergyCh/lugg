import { Dom, Event, Tag } from 'main.core';
import { Icon, Outline } from 'ui.icon-set.api.core';

import 'ui.design-tokens';
import 'ui.design-tokens.air';
import 'ui.icon-set.outline';

import './snapshot-pin.css';

const PIN_TEARDROP_PATH = 'M28 0C43.464 0 56 12.4582 56 27.8261C56 36.9772 51.5546 45.0951 44.693 50.1657'
	+ 'C38.8593 54.4768 32.225 58.1207 28 64C23.7741 58.1206 17.1391 54.4766 11.3052 50.1647'
	+ 'C4.4446 45.0939 0 36.9764 0 27.8261C0 12.4582 12.536 0 28 0Z';

export class SnapshotPin
{
	static renderEmployee(avatarUrl: string | null): HTMLElement
	{
		const photo: HTMLElement = Tag.render`<div class="stafftrack-snapshot-pin__photo"></div>`;
		Dom.append(this.#renderPhoto(avatarUrl), photo);

		return Tag.render`
			<div class="stafftrack-snapshot-pin --employee" data-role="stafftrack-snapshot-pin" data-kind="employee">
				<svg class="stafftrack-snapshot-pin__shape" viewBox="0 0 56 64" aria-hidden="true" focusable="false">
					<path d="${PIN_TEARDROP_PATH}"/>
				</svg>
				${photo}
			</div>
		`;
	}

	static renderOffice(): HTMLElement
	{
		return Tag.render`
			<div class="stafftrack-snapshot-pin --office" data-role="stafftrack-snapshot-pin" data-kind="office">
				<div class="stafftrack-snapshot-pin__bubble">
					<div class="stafftrack-snapshot-pin__glyph">
						${this.#renderIcon(Outline.COMPANY)}
					</div>
				</div>
				<div class="stafftrack-snapshot-pin__tail"></div>
			</div>
		`;
	}

	static renderPoint(): HTMLElement
	{
		return Tag.render`
			<div class="stafftrack-snapshot-pin --point" data-role="stafftrack-snapshot-pin" data-kind="point"></div>
		`;
	}

	static #renderPhoto(avatarUrl: string | null): HTMLElement
	{
		if (avatarUrl === null || avatarUrl === '')
		{
			return this.#renderPersonPlaceholder();
		}

		const image = Tag.render<HTMLImageElement>`
			<img class="stafftrack-snapshot-pin__image" alt="" data-role="stafftrack-snapshot-pin-avatar">
		`;
		Event.bind(image, 'error', () => {
			Dom.replace(image, this.#renderPersonPlaceholder());
		});
		image.src = avatarUrl;

		return image;
	}

	static #renderPersonPlaceholder(): HTMLElement
	{
		return Tag.render`
			<div class="stafftrack-snapshot-pin__placeholder" data-role="stafftrack-snapshot-pin-placeholder">
				${this.#renderIcon(Outline.PERSON)}
			</div>
		`;
	}

	static #renderIcon(icon: string): HTMLElement
	{
		return new Icon({ icon, responsive: true }).render();
	}
}
