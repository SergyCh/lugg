import { Dom, Event, Loc, Tag } from 'main.core';
import { LiveAnnouncer } from 'ui.a11y';
import { AirButtonStyle, Button, ButtonSize, type ButtonOptions } from 'ui.buttons';
import { Center as NotificationCenter } from 'ui.notification';

import { type OfficeAccessRequestStatus } from '../../lib/api/office-api';

const NO_ACCESS_TEST_ID = 'stafftrack-offices-detail-no-access';
const REQUEST_BUTTON_TEST_ID = 'stafftrack-offices-detail-access-request';
const ACCESS_STATUS_TEST_ID = 'stafftrack-offices-detail-access-status';
const REQUEST_ERROR_BALLOON_ID = 'stafftrack-offices-detail-access-request-error';

const STATUS_MESSAGES: Partial<Record<OfficeAccessRequestStatus, string>> = {
	pending: 'STAFFTRACK_OFFICES_DETAIL_ACCESS_PENDING',
	rejected: 'STAFFTRACK_OFFICES_DETAIL_ACCESS_REJECTED',
};

export type OfficeNoAccessOptions = {
	status: OfficeAccessRequestStatus,
	// Resolves true once the request is sent: the block is drawn anew by its owner then
	onRequest: () => Promise<boolean>,
};

export class OfficeNoAccess
{
	#container: HTMLElement;
	#requestButton: Button | null = null;
	#onRequest: () => Promise<boolean>;

	constructor(options: OfficeNoAccessOptions)
	{
		this.#onRequest = options.onRequest;

		const statusText = this.#getStatusText(options.status);

		this.#container = Tag.render`
			<div class="stafftrack-offices-detail__no-access" data-testid="${NO_ACCESS_TEST_ID}">
				<div class="stafftrack-offices-detail__no-access-text">
					${Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_NO_ACCESS_EXPLANATION') ?? ''}
				</div>
				${this.#renderStatus(options.status, statusText)}
				${options.status === 'pending' ? null : this.#renderRequestButton()}
			</div>
		`;

		if (statusText !== null)
		{
			LiveAnnouncer.announce(statusText);
		}
	}

	getContainer(): HTMLElement
	{
		return this.#container;
	}

	#getStatusText(status: OfficeAccessRequestStatus): string | null
	{
		const messageId = STATUS_MESSAGES[status];

		return messageId === undefined ? null : (Loc.getMessage(messageId) ?? '');
	}

	#renderStatus(status: OfficeAccessRequestStatus, text: string | null): HTMLElement | null
	{
		if (text === null)
		{
			return null;
		}

		return Tag.render`
			<div class="stafftrack-offices-detail__access-status --${status}" data-testid="${ACCESS_STATUS_TEST_ID}">
				${text}
			</div>
		`;
	}

	#renderRequestButton(): HTMLElement
	{
		const buttonOptions: Partial<ButtonOptions> = {
			useAirDesign: true,
			text: Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ACCESS_REQUEST') ?? '',
			style: AirButtonStyle.OUTLINE,
			size: ButtonSize.MEDIUM,
			wide: true,
			dataset: { testid: REQUEST_BUTTON_TEST_ID },
		};

		this.#requestButton = new Button(buttonOptions as ButtonOptions);

		Event.bind(this.#requestButton.getContainer(), 'click', this.#handleRequestClick);

		return this.#requestButton.render();
	}

	#handleRequestClick = async (): Promise<void> => {
		const button = this.#requestButton;

		if (button === null || button.isWaiting())
		{
			return;
		}

		const hadFocus = this.#keepFocusInsideCard(button);

		button.setWaiting(true);

		const isSent = await this.#onRequest().catch(() => false);

		if (isSent)
		{
			return;
		}

		button.setWaiting(false);

		if (hadFocus && document.activeElement === this.#container)
		{
			button.getContainer().focus();
		}

		NotificationCenter.notify({
			id: REQUEST_ERROR_BALLOON_ID,
			content: Loc.getMessage('STAFFTRACK_OFFICES_DETAIL_ACCESS_REQUEST_ERROR') ?? '',
			testId: REQUEST_ERROR_BALLOON_ID,
			useAirDesign: true,
		});
	};

	// A waiting button is disabled and would drop the focus out of the card
	#keepFocusInsideCard(button: Button): boolean
	{
		if (document.activeElement !== button.getContainer())
		{
			return false;
		}

		Dom.attr(this.#container, 'tabindex', '-1');
		this.#container.focus();

		return true;
	}
}
