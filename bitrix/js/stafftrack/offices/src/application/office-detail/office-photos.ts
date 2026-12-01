import { Dom, Event, Loc, Tag, Type } from 'main.core';
import { Icon, Solid } from 'ui.icon-set.api.core';
import 'ui.icon-set.solid';

import { type OfficePhoto } from '../../lib/api/office-api';

const PHOTOS_TEST_ID = 'stafftrack-offices-detail-photos';
const EMPTY_TEST_ID = 'stafftrack-offices-detail-photos-empty';
const COUNTER_TEST_ID = 'stafftrack-offices-detail-photos-counter';
const BAR_TEST_ID = 'stafftrack-offices-detail-photos-bar';
const SLIDE_TEST_ID = 'stafftrack-offices-detail-photos-slide';
const TRACK_TEST_ID = 'stafftrack-offices-detail-photos-track';
const PREV_ZONE_TEST_ID = 'stafftrack-offices-detail-photos-prev';
const NEXT_ZONE_TEST_ID = 'stafftrack-offices-detail-photos-next';
const SLIDE_DURATION_MS = 7000;
const DURATION_PROPERTY = '--stafftrack-offices-photos-duration';
const ACTIVE_CLASS = '--active';
const RUNNING_CLASS = '--running';
const PAUSED_CLASS = '--paused';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const ICON_SIZE = 16;
const EMPTY_ICON_SIZE = 28;
const COUNTER_ICON_COLOR = 'var(--ui-color-design-filled-black-content-icon)';
const EMPTY_ICON_COLOR = 'var(--ui-color-base-4)';

function forceReflow(element: HTMLElement): void
{
	void element.offsetWidth;
}

function isMotionReduced(): boolean
{
	return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export class OfficePhotos
{
	#photos: OfficePhoto[];
	#container: HTMLElement;
	#track: HTMLElement | null = null;
	#bars: HTMLElement[] = [];
	#activeIndex: number = 0;
	#timerId: number | null = null;
	#timerStartedAt: number = 0;
	#timeLeftMs: number = SLIDE_DURATION_MS;
	#pausedByPointer: boolean = false;
	#pausedByFocus: boolean = false;

	constructor(photos: OfficePhoto[])
	{
		this.#photos = (Array.isArray(photos) ? photos : [])
			.filter((photo) => Type.isStringFilled(photo?.url))
		;
		this.#container = this.#photos.length === 0 ? this.#renderEmpty() : this.#renderCarousel();
	}

	getContainer(): HTMLElement
	{
		return this.#container;
	}

	activate(): void
	{
		if (this.#track === null)
		{
			return;
		}

		this.#showSlide(0);
	}

	destroy(): void
	{
		this.#stopTimer();
	}

	#showSlide(index: number): void
	{
		this.#activeIndex = index;

		Dom.style(this.#track, 'transform', `translateX(-${index * 100}%)`);
		this.#restartIndicator();
		this.#restartTimer();
	}

	#showNeighbour(step: number): void
	{
		const count = this.#photos.length;

		this.#showSlide((this.#activeIndex + step + count) % count);
	}

	#restartTimer(): void
	{
		this.#stopTimer();

		if (this.#photos.length < 2 || isMotionReduced())
		{
			return;
		}

		this.#timeLeftMs = SLIDE_DURATION_MS;

		if (!this.#isPaused())
		{
			this.#startTimer();
		}
	}

	#isPaused(): boolean
	{
		return this.#pausedByPointer || this.#pausedByFocus;
	}

	#startTimer(): void
	{
		this.#timerStartedAt = Date.now();
		this.#timerId = setTimeout(() => this.#showNeighbour(1), this.#timeLeftMs);
	}

	#stopTimer(): void
	{
		if (this.#timerId !== null)
		{
			clearTimeout(this.#timerId);
			this.#timerId = null;
		}
	}

	#pauseByPointer = (): void => {
		this.#pausedByPointer = true;
		this.#pause();
	};

	#resumeByPointer = (): void => {
		this.#pausedByPointer = false;
		this.#resume();
	};

	#pauseByFocus = (): void => {
		this.#pausedByFocus = true;
		this.#pause();
	};

	#resumeByFocus = (): void => {
		this.#pausedByFocus = false;
		this.#resume();
	};

	#pause(): void
	{
		Dom.addClass(this.#container, PAUSED_CLASS);

		if (this.#timerId !== null)
		{
			this.#timeLeftMs = Math.max(0, this.#timeLeftMs - (Date.now() - this.#timerStartedAt));
			this.#stopTimer();
		}
	}

	#resume(): void
	{
		if (this.#isPaused())
		{
			return;
		}

		Dom.removeClass(this.#container, PAUSED_CLASS);

		if (this.#timerId === null && this.#photos.length > 1 && !isMotionReduced())
		{
			this.#startTimer();
		}
	}

	#restartIndicator(): void
	{
		this.#bars.forEach((bar) => {
			Dom.removeClass(bar, ACTIVE_CLASS);
			Dom.removeClass(bar.firstElementChild, RUNNING_CLASS);
			Dom.attr(bar, 'aria-current', null);
		});

		const active = this.#bars[this.#activeIndex];

		if (active === undefined)
		{
			return;
		}

		const fill = active.firstElementChild as HTMLElement;

		forceReflow(fill);
		Dom.addClass(active, ACTIVE_CLASS);
		Dom.addClass(fill, RUNNING_CLASS);
		Dom.attr(active, 'aria-current', 'true');
	}

	#handlePrevClick = (): void => {
		this.#showNeighbour(-1);
	};

	#handleNextClick = (): void => {
		this.#showNeighbour(1);
	};

	#renderCarousel(): HTMLElement
	{
		this.#track = Tag.render`
			<div class="stafftrack-offices-detail__photos-track" data-testid="${TRACK_TEST_ID}">
				${this.#photos.map((photo) => this.#renderSlide(photo))}
			</div>
		`;

		const container = Tag.render`
			<div class="stafftrack-offices-detail__photos" data-testid="${PHOTOS_TEST_ID}">
				${this.#track}
				${this.#renderZones()}
				${this.#renderBars()}
				${this.#renderCounter()}
			</div>
		`;

		Dom.style(container, DURATION_PROPERTY, `${SLIDE_DURATION_MS}ms`);

		if (this.#photos.length > 1)
		{
			Event.bind(container, 'mouseenter', this.#pauseByPointer);
			Event.bind(container, 'mouseleave', this.#resumeByPointer);
			Event.bind(container, 'focusin', this.#pauseByFocus);
			Event.bind(container, 'focusout', this.#resumeByFocus);
		}

		return container;
	}

	#renderSlide(photo: OfficePhoto): HTMLElement
	{
		return Tag.render`
			<img
				class="stafftrack-offices-detail__photo"
				data-testid="${SLIDE_TEST_ID}"
				src="${photo.previewUrl ?? photo.url}"
				alt=""
				loading="lazy"
			>
		`;
	}

	#renderZones(): HTMLElement | null
	{
		if (this.#photos.length < 2)
		{
			return null;
		}

		const prev = this.#renderZone(
			'--prev',
			PREV_ZONE_TEST_ID,
			'STAFFTRACK_OFFICES_DETAIL_PHOTOS_PREV',
			this.#handlePrevClick,
		);
		const next = this.#renderZone(
			'--next',
			NEXT_ZONE_TEST_ID,
			'STAFFTRACK_OFFICES_DETAIL_PHOTOS_NEXT',
			this.#handleNextClick,
		);

		return Tag.render`
			<div class="stafftrack-offices-detail__photos-zones">${prev}${next}</div>
		`;
	}

	#renderZone(modifier: string, testId: string, phrase: string, onClick: () => void): HTMLElement
	{
		const zone: HTMLElement = Tag.render`
			<button
				type="button"
				class="stafftrack-offices-detail__photos-zone ${modifier}"
				data-testid="${testId}"
				aria-label="${Loc.getMessage(phrase) ?? ''}"
			></button>
		`;

		Event.bind(zone, 'click', onClick);

		return zone;
	}

	#renderBars(): HTMLElement | null
	{
		if (this.#photos.length < 2)
		{
			return null;
		}

		this.#bars = this.#photos.map((photo, index) => {
			const label = Loc.getMessage(
				'STAFFTRACK_OFFICES_DETAIL_PHOTOS_GO_TO',
				{ '#NUMBER#': String(index + 1) },
			) ?? '';
			const bar: HTMLElement = Tag.render`
				<button
					type="button"
					class="stafftrack-offices-detail__photos-bar"
					data-testid="${BAR_TEST_ID}"
					aria-label="${label}"
				>
					<span class="stafftrack-offices-detail__photos-bar-fill"></span>
				</button>
			`;

			Event.bind(bar, 'click', () => this.#showSlide(index));

			return bar;
		});

		return Tag.render`
			<div class="stafftrack-offices-detail__photos-bars">${this.#bars}</div>
		`;
	}

	#renderCounter(): HTMLElement
	{
		const label = Loc.getMessage(
			'STAFFTRACK_OFFICES_DETAIL_PHOTOS_COUNT',
			{ '#COUNT#': String(this.#photos.length) },
		) ?? '';

		return Tag.render`
			<div
				class="stafftrack-offices-detail__photos-counter"
				data-testid="${COUNTER_TEST_ID}"
				role="img"
				aria-label="${label}"
			>
				${new Icon({ icon: Solid.CAMERA, size: ICON_SIZE, color: COUNTER_ICON_COLOR }).render()}
				<span>${String(this.#photos.length)}</span>
			</div>
		`;
	}

	#renderEmpty(): HTMLElement
	{
		return Tag.render`
			<div class="stafftrack-offices-detail__photos --empty" data-testid="${EMPTY_TEST_ID}">
				${new Icon({ icon: Solid.CAMERA, size: EMPTY_ICON_SIZE, color: EMPTY_ICON_COLOR }).render()}
				<span>${Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_PHOTOS_EMPTY') ?? ''}</span>
			</div>
		`;
	}
}
