import { Dom, Event, Loc, Tag, Type } from 'main.core';
import { SidePanel } from 'main.sidepanel';
import { Chip, ChipDesign, ChipSize } from 'ui.system.chip';
import { Outline } from 'ui.icon-set.api.core';
import 'ui.icon-set.outline';
import 'ui.design-tokens';
import 'ui.design-tokens.air';

import './style.css';

export type OfficesTileOptions = {
	count: number,
	url: string,
};

const TILE_TEST_ID = 'stafftrack-offices-tile';
const CHIP_TEST_ID = 'stafftrack-offices-tile-chip';
const COUNT_MESSAGE_ID = 'STAFFTRACK_OFFICES_TILE_COUNT';

export class OfficesTile
{
	#count: number;
	#url: string;
	#layout: HTMLElement | null = null;

	constructor(options: OfficesTileOptions)
	{
		this.#count = options.count;
		this.#url = options.url;
	}

	static create(options: OfficesTileOptions): OfficesTile | null
	{
		if (!Type.isNumber(options.count) || options.count < 1 || !Type.isStringFilled(options.url))
		{
			return null;
		}

		return new OfficesTile(options);
	}

	getLayout(): HTMLElement
	{
		this.#layout ??= this.#render();

		return this.#layout;
	}

	#render(): HTMLElement
	{
		const layout: HTMLElement = Tag.render`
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

		Event.bind(layout, 'click', this.#handleClick);
		Event.bind(layout, 'keydown', this.#handleKeydown);

		return layout;
	}

	#renderChip(): HTMLElement
	{
		const chip = new Chip({
			text: this.#getChipText(),
			icon: Outline.COMPANY,
			design: ChipDesign.Shadow,
			size: ChipSize.Md,
			rounded: true,
		});

		const chipNode = chip.render();
		Dom.attr(chipNode, 'tabindex', '-1');

		return Tag.render`
			<div class="stafftrack-offices-tile__chip" data-testid="${CHIP_TEST_ID}">${chipNode}</div>
		`;
	}

	#getChipText(): string
	{
		return Loc.getMessagePlural(COUNT_MESSAGE_ID, this.#count, { '#COUNT#': String(this.#count) }) ?? '';
	}

	#handleClick = (): void => {
		SidePanel.Instance.open(this.#url, { cacheable: false });
	};

	#handleKeydown = (event: KeyboardEvent): void => {
		if (event.key !== 'Enter' && event.key !== ' ')
		{
			return;
		}

		event.preventDefault();
		this.#handleClick();
	};
}
