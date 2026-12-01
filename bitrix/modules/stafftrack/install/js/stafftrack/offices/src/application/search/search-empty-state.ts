import { Dom, Event, Loc, Tag } from 'main.core';
import { Illustration, IllustrationName } from 'ui.system.illustration';

const OVERLAY_TEST_ID = 'stafftrack-offices-search-empty';
const ILLUSTRATION_SIZE = 120;
const ISOLATED_EVENTS = ['click', 'dblclick', 'contextmenu', 'mousedown', 'pointerdown', 'touchstart', 'wheel'];

export type SearchEmptyReason = 'none' | 'no_office' | 'dismissed';

type EmptyStateTexts = {
	titleId: string,
	descriptionId: string | null,
};

const TEXTS: Record<SearchEmptyReason, EmptyStateTexts> = Object.freeze({
	none: {
		titleId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NONE_TITLE',
		descriptionId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NONE_DESC',
	},
	no_office: {
		titleId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NO_OFFICE_TITLE',
		descriptionId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_NO_OFFICE_DESC',
	},
	dismissed: {
		titleId: 'STAFFTRACK_OFFICES_SEARCH_EMPTY_DISMISSED_TITLE',
		descriptionId: null,
	},
});

export type SearchEmptyStateOptions = {
	container: HTMLElement,
};

export class SearchEmptyState
{
	#container: HTMLElement;
	#overlay: HTMLElement | null = null;

	constructor(options: SearchEmptyStateOptions)
	{
		this.#container = options.container;
	}

	show(reason: SearchEmptyReason): void
	{
		Dom.remove(this.#overlay);
		this.#overlay = this.#renderOverlay(TEXTS[reason]);

		Dom.append(this.#overlay, this.#container);
	}

	hide(): void
	{
		Dom.remove(this.#overlay);
		this.#overlay = null;
	}

	#renderOverlay(texts: EmptyStateTexts): HTMLElement
	{
		const illustration = new Illustration({
			name: IllustrationName.MASCOT_STANDING_PUZZLED,
			size: ILLUSTRATION_SIZE,
		});

		const overlay = Tag.render`
			<div class="stafftrack-offices-search-empty" data-testid="${OVERLAY_TEST_ID}">
				<div class="stafftrack-offices-search-empty__content" role="status">
					${illustration.render()}
					<div class="stafftrack-offices-search-empty__title">${Loc.getMessage(texts.titleId) ?? ''}</div>
					${this.#renderDescription(texts.descriptionId)}
				</div>
			</div>
		`;

		ISOLATED_EVENTS.forEach((eventName) => {
			Event.bind(overlay, eventName, (event) => event.stopPropagation());
		});

		return overlay;
	}

	#renderDescription(descriptionId: string | null): HTMLElement | string
	{
		const description = descriptionId === null ? '' : Loc.getMessage(descriptionId) ?? '';
		if (description === '')
		{
			return '';
		}

		return Tag.render`<div class="stafftrack-offices-search-empty__description">${description}</div>`;
	}
}
