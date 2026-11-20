import { Loc, Text, Type } from 'main.core';
import { EventEmitter, type BaseEvent } from 'main.core.events';
import { UI } from 'ui.notification';
import { LiveAnnouncer } from 'ui.a11y';

type Params = {
	content: string,
	timerValue?: number,
}

export class CheckListNotifier extends EventEmitter
{
	/**
	 * Toast: "N added" or "N added, M skipped"; also announced politely to screen readers.
	 * Both counts are plural-aware, so each one agrees with its noun.
	 */
	static notifyItemsAdded(added: number, skipped: number): void
	{
		const parts = [
			Loc.getMessagePlural('TASKS_V2_CHECK_LIST_ADD_RESULT_ADDED', added, { '#added#': added }),
		];

		if (skipped > 0)
		{
			parts.push(
				Loc.getMessagePlural('TASKS_V2_CHECK_LIST_ADD_RESULT_SKIPPED', skipped, { '#skipped#': skipped }),
			);
		}

		CheckListNotifier.#notifyResult(parts.join('. '), 'polite');
	}

	static notifyAllDuplicates(): void
	{
		CheckListNotifier.#notifyResult(
			Loc.getMessage('TASKS_V2_CHECK_LIST_ADD_RESULT_ALL_DUPLICATES'),
			'polite',
		);
	}

	/**
	 * Error toast with a "Retry" action, announced assertively. Retry renders as a non-focusable
	 * span, so screen readers are told the action can be re-triggered rather than reading the toast.
	 */
	static notifyServerError(onRetry: () => void): void
	{
		const content = Loc.getMessage('TASKS_V2_CHECK_LIST_ADD_RESULT_ERROR');

		UI.Notification.Center.notify({
			content,
			actions: [{
				title: Loc.getMessage('TASKS_V2_CHECK_LIST_ADD_RESULT_RETRY'),
				events: {
					mouseup: (event: Event, balloon: BX.UI.Notification.Balloon): void => {
						balloon.close();
						onRetry();
					},
				},
			}],
		});

		LiveAnnouncer.announce(
			Loc.getMessage('TASKS_V2_CHECK_LIST_ADD_RESULT_ERROR_ANNOUNCE'),
			'assertive',
		);
	}

	static #notifyResult(content: string, politeness: string): void
	{
		UI.Notification.Center.notify({ content });

		LiveAnnouncer.announce(content, politeness);
	}

	#interval: ?number = null;
	#timerValue: number = 5;
	#counter: number = 5;
	#content: string = '';
	#completed: boolean = false;

	#balloonWithTimer: ?BX.UI.Notification.Balloon = null;

	constructor(params: Params)
	{
		super();

		this.setEventNamespace('Tasks.V2.CheckList.CheckListNotifier');

		this.#content = params.content;
		this.#timerValue = Type.isUndefined(params.timerValue) ? this.#timerValue : params.timerValue;
	}

	showBalloonWithTimer(): void
	{
		if (this.#balloonWithTimer !== null)
		{
			return;
		}

		this.#counter = this.#timerValue;

		const balloonId = `check-list-balloon-${Text.getRandom()}`;

		this.#balloonWithTimer = UI.Notification.Center.notify({
			id: balloonId,
			content: this.#getBalloonContent(),
			actions: [{
				title: Loc.getMessage('TASKS_V2_CHECK_LIST_BALLOON_CANCEL'),
				events: {
					mouseup: this.#handleCancelClick.bind(this),
				},
			}],
		});

		const handler = (baseEvent: BaseEvent) => {
			const closingBalloon = baseEvent.getTarget();
			if (closingBalloon.getId() === balloonId)
			{
				this.#handleClosingBalloon();

				EventEmitter.unsubscribe('UI.Notification.Balloon:onClose', handler);
			}
		};

		EventEmitter.subscribe('UI.Notification.Balloon:onClose', handler);

		this.#startTimer();
	}

	stopTimer(): void
	{
		if (this.#complete(true))
		{
			this.#balloonWithTimer?.close();
		}
	}

	#startTimer(): void
	{
		this.#interval = setInterval(() => {
			this.#counter--;

			this.#balloonWithTimer.update({ content: this.#getBalloonContent() });

			if (this.#counter <= 0)
			{
				this.stopTimer();
			}
		}, 1000);
	}

	#handleCancelClick()
	{
		if (this.#complete(false))
		{
			this.#balloonWithTimer?.close();
		}
	}

	#handleClosingBalloon()
	{
		this.#complete(true);
	}

	#complete(timerHasEnded: boolean): boolean
	{
		if (this.#completed)
		{
			return false;
		}

		this.#completed = true;
		clearInterval(this.#interval);
		this.#interval = null;
		this.emit('complete', timerHasEnded);

		return true;
	}

	#getBalloonContent(): string
	{
		return this.#content.replace('#countdown#', this.#counter);
	}
}
