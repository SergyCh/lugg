import { Event, Loc, Runtime, Tag, Text, Type } from 'main.core';
import { Popup } from 'main.popup';
import { FocusTrap } from 'ui.a11y';
import { AirButtonStyle, Button, ButtonSize, type ButtonOptions } from 'ui.buttons';
import { Center as NotificationCenter } from 'ui.notification';

import { officeApi, type Office, type OfficeApi, type OfficeDeleteResult } from '../../lib/api/office-api';

const DIALOG_EXTENSION = 'ui.system.dialog';
const OFFICE_SELECTOR_EXTENSION = 'stafftrack.office-selector';
// Long office titles wrap instead of stretching the window
const DIALOG_WIDTH = 500;
const STAFF_TEST_ID = 'stafftrack-offices-delete-staff';
const IRREVERSIBLE_TEST_ID = 'stafftrack-offices-delete-irreversible';
const CONFIRM_TEST_ID = 'stafftrack-offices-delete-confirm';
const CANCEL_TEST_ID = 'stafftrack-offices-delete-cancel';
const TRANSFER_TEST_ID = 'stafftrack-offices-delete-transfer';
const ERROR_BALLOON_ID = 'stafftrack-offices-delete-error';
const TARGET_GONE_BALLOON_ID = 'stafftrack-offices-delete-target-gone';
const INVALID_TARGET_BALLOON_ID = 'stafftrack-offices-delete-invalid-target';
const SELECTOR_ERROR_BALLOON_ID = 'stafftrack-offices-delete-selector-error';

export type OfficeDeleteTarget = {
	id: number,
	title: string,
};

export type OfficeDeleteOutcome =
	| { kind: 'deleted', officeId: number, target: OfficeDeleteTarget | null, movedCount: number | null }
	| { kind: 'gone', officeId: number }
	| { kind: 'denied', officeId: number }
	| { kind: 'targetGone', officeId: number, targetOfficeId: number }
;

export type OfficeTargetRequest = {
	excludedIds: number[],
	selectedIds: number[],
	targetNode: HTMLElement,
	signal: AbortSignal,
};

// Rejects when the selector does not load; null leaves the choice as it was
export type OfficeTargetOpener = (request: OfficeTargetRequest) => Promise<OfficeDeleteTarget[] | null>;

// The window of ui.system.dialog, described here so that the map does not load it before it is needed
type DeleteWindow = {
	show: () => void,
	hide: () => void,
	subscribeOnce: (eventName: string, handler: () => void) => void,
};

type DeleteWindowOptions = {
	title: string,
	content: HTMLElement,
	leftButtons: Button[],
	rightButtons: Button[],
	hasOverlay: boolean,
	width: number,
};

export type DeleteWindowClass = new (options: DeleteWindowOptions) => DeleteWindow;

type OfficeSelectorRequest = Omit<OfficeTargetRequest, 'signal'>;

type OfficeSelectorExports = {
	OfficeSelector: new () => {
		choose: (request: OfficeSelectorRequest) => Promise<OfficeDeleteTarget[] | null>,
		close: () => void,
	},
};

export type OfficeDeleteDialogOptions = {
	office: Office,
	onOutcome: (outcome: OfficeDeleteOutcome) => void,
	onClose?: () => void,
	api?: Pick<OfficeApi, 'deleteOffice' | 'getOffice'>,
	openSelector?: OfficeTargetOpener,
	loadDialog?: () => Promise<DeleteWindowClass>,
};

async function loadDeleteWindow(): Promise<DeleteWindowClass>
{
	const { Dialog } = (await Runtime.loadExtension(DIALOG_EXTENSION)) as unknown as { Dialog: DeleteWindowClass };

	return Dialog;
}

// show() reuses the request kept by the loader and reports its failure
export function preloadDeleteWindow(): void
{
	void loadDeleteWindow().catch(() => null);
}

async function openOfficeSelector(
	{ signal, ...request }: OfficeTargetRequest,
): Promise<OfficeDeleteTarget[] | null>
{
	const extension = await Runtime.loadExtension(OFFICE_SELECTOR_EXTENSION);
	const { OfficeSelector } = extension as unknown as OfficeSelectorExports;

	if (!Type.isFunction(OfficeSelector))
	{
		throw new TypeError(`${OFFICE_SELECTOR_EXTENSION} has no OfficeSelector`);
	}

	if (signal.aborted)
	{
		return null;
	}

	const selector = new OfficeSelector();
	Event.bindOnce(signal, 'abort', () => selector.close());

	// The selector explains a refusal to open by itself
	return selector.choose(request).catch(() => null);
}

// The window keeps its frame to itself, so the trap takes the closest block holding both the text and the buttons
function findWindowFrame(content: HTMLElement, button: HTMLElement): HTMLElement | null
{
	let frame = content.parentElement;

	while (frame !== null && !frame.contains(button))
	{
		frame = frame.parentElement;
	}

	return frame;
}

function createButton(textKey: string, style: string, testId: string, onClick: () => void): Button
{
	const buttonOptions: Partial<ButtonOptions> = {
		useAirDesign: true,
		text: Loc.getMessage(textKey) ?? '',
		style,
		size: ButtonSize.LARGE,
		dataset: { testid: testId },
	};
	const button = new Button(buttonOptions as ButtonOptions);

	Event.bind(button.getContainer(), 'click', onClick);

	return button;
}

export class OfficeDeleteDialog
{
	#office: Office;
	#onOutcome: (outcome: OfficeDeleteOutcome) => void;
	#onClose: (() => void) | null;
	#api: Pick<OfficeApi, 'deleteOffice' | 'getOffice'>;
	#openSelector: OfficeTargetOpener;
	#loadDialog: () => Promise<DeleteWindowClass>;
	#window: DeleteWindow | null = null;
	#isCloseRequested: boolean = false;
	#isCloseDeferred: boolean = false;
	#target: OfficeDeleteTarget | null = null;
	#isDeleting: boolean = false;
	#selection: AbortController | null = null;
	#content: HTMLElement | null = null;
	#staffLine: HTMLElement | null = null;
	#confirmButton: Button | null = null;
	#cancelButton: Button | null = null;
	#focusTrap: FocusTrap | null = null;

	constructor(options: OfficeDeleteDialogOptions)
	{
		this.#office = options.office;
		this.#onOutcome = options.onOutcome;
		this.#onClose = options.onClose ?? null;
		this.#api = options.api ?? officeApi;
		this.#openSelector = options.openSelector ?? openOfficeSelector;
		this.#loadDialog = options.loadDialog ?? loadDeleteWindow;
	}

	getOfficeId(): number
	{
		return this.#office.id;
	}

	isDeleting(): boolean
	{
		return this.#isDeleting;
	}

	async show(): Promise<boolean>
	{
		if (this.#window !== null)
		{
			return true;
		}

		this.#isCloseRequested = false;

		const DeleteWindowConstructor = await this.#loadDialog().catch(() => null);

		if (!Type.isFunction(DeleteWindowConstructor))
		{
			return false;
		}

		if (this.#isCloseRequested || this.#window !== null)
		{
			return true;
		}

		// The dialog builds its popup in show(), and the popup takes a focus trap by this same check
		const needsFocusTrap = !Popup.shouldUseFocusTrapByDefault();

		this.#window = this.#createWindow(DeleteWindowConstructor, needsFocusTrap);
		this.#window.show();

		return true;
	}

	close(): void
	{
		this.#isCloseRequested = true;
		this.#window?.hide();
	}

	#createWindow(DeleteWindowConstructor: DeleteWindowClass, needsFocusTrap: boolean): DeleteWindow
	{
		this.#confirmButton = createButton(
			'STAFFTRACK_OFFICES_DELETE_CONFIRM',
			AirButtonStyle.FILLED_ALERT,
			CONFIRM_TEST_ID,
			this.#handleConfirmClick,
		);
		this.#cancelButton = createButton(
			'STAFFTRACK_OFFICES_DELETE_CANCEL',
			AirButtonStyle.PLAIN,
			CANCEL_TEST_ID,
			() => this.close(),
		);
		const hasStaff = this.#office.assignedCount > 0;
		const transferButtons = hasStaff ? [this.#createTransferButton()] : [];
		this.#content = this.#renderContent(hasStaff);

		const deleteWindow = new DeleteWindowConstructor({
			title: Loc.getMessage('STAFFTRACK_OFFICES_DELETE_TITLE', { '#TITLE#': this.#office.title }) ?? '',
			content: this.#content,
			leftButtons: [this.#confirmButton, this.#cancelButton],
			rightButtons: transferButtons,
			hasOverlay: true,
			width: DIALOG_WIDTH,
		});

		if (needsFocusTrap)
		{
			deleteWindow.subscribeOnce('onAfterShow', () => {
				if (this.#window === deleteWindow)
				{
					this.#trapFocus();
				}
			});
		}

		deleteWindow.subscribeOnce('onHide', () => {
			this.#window = null;
			this.#releaseFocus();
			this.#selection?.abort();
			this.#selection = null;
		});
		// Only a closed window gives the page back to the focus, and a running request holds it till the answer
		deleteWindow.subscribeOnce('onAfterHide', () => {
			if (this.#isDeleting)
			{
				this.#isCloseDeferred = true;

				return;
			}

			this.#onClose?.();
		});

		return deleteWindow;
	}

	#trapFocus(): void
	{
		const cancelNode = this.#cancelButton?.getContainer() ?? null;
		const frame = this.#content === null || cancelNode === null ? null : findWindowFrame(this.#content, cancelNode);

		if (frame === null)
		{
			return;
		}

		// The page gets the focus back by itself once the window has closed
		this.#focusTrap = new FocusTrap(frame, {
			initialFocus: () => cancelNode,
			restoreFocus: false,
			isolateOutside: true,
		});
		this.#focusTrap.activate();
	}

	#releaseFocus(): void
	{
		this.#focusTrap?.destroy();
		this.#focusTrap = null;
	}

	#createTransferButton(): Button
	{
		const transferButton = createButton(
			'STAFFTRACK_OFFICES_DELETE_TRANSFER',
			AirButtonStyle.OUTLINE,
			TRANSFER_TEST_ID,
			() => {
				void this.#chooseTarget(transferButton.getContainer());
			},
		);

		return transferButton;
	}

	#renderContent(hasStaff: boolean): HTMLElement
	{
		this.#staffLine = hasStaff
			? Tag.render`<div data-testid="${STAFF_TEST_ID}">${Text.encode(this.#describeStaff())}</div>`
			: null
		;

		return Tag.render`
			<div>
				${this.#staffLine}
				<div data-testid="${IRREVERSIBLE_TEST_ID}">
					${Text.encode(Loc.getMessage('STAFFTRACK_OFFICES_DELETE_IRREVERSIBLE') ?? '')}
				</div>
			</div>
		`;
	}

	#describeStaff(): string
	{
		const count = this.#office.assignedCount;

		if (this.#target === null)
		{
			return Loc.getMessagePlural('STAFFTRACK_OFFICES_DELETE_STAFF_LEFT', count, {
				'#COUNT#': String(count),
			}) ?? '';
		}

		return Loc.getMessagePlural('STAFFTRACK_OFFICES_DELETE_STAFF_MOVED', count, {
			'#COUNT#': String(count),
			'#TARGET#': this.#target.title,
		}) ?? '';
	}

	#setTarget(target: OfficeDeleteTarget | null): void
	{
		this.#target = target;

		if (this.#staffLine !== null)
		{
			this.#staffLine.textContent = this.#describeStaff();
		}
	}

	async #chooseTarget(targetNode: HTMLElement): Promise<void>
	{
		if (this.#selection !== null || this.#isDeleting)
		{
			return;
		}

		const selection = new AbortController();
		this.#selection = selection;

		const officeId = this.#office.id;
		const offices = await this.#openSelector({
			excludedIds: [officeId],
			selectedIds: this.#target === null ? [] : [this.#target.id],
			targetNode,
			signal: selection.signal,
		}).catch(() => {
			if (!selection.signal.aborted)
			{
				this.#notify(SELECTOR_ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_SELECTOR_LOAD_ERROR');
			}

			return null;
		});

		if (this.#selection === selection)
		{
			this.#selection = null;
		}

		if (offices === null || selection.signal.aborted)
		{
			return;
		}

		this.#setTarget(offices.find((office) => office.id !== officeId) ?? null);
	}

	// The office is deleted for good, so a transfer still being chosen holds the deletion back
	#handleConfirmClick = (): void => {
		if (this.#isDeleting || this.#selection !== null)
		{
			return;
		}

		void this.#delete();
	};

	async #delete(): Promise<void>
	{
		const officeId = this.#office.id;
		const target = this.#target;

		this.#isDeleting = true;
		this.#confirmButton?.setWaiting(true);

		const result = await this.#api.deleteOffice(officeId, target?.id ?? 0);
		// A lost answer leaves the office either gone or in place, and only a fresh read tells which
		const isDeletedUnanswered = result.kind === 'unknown'
			&& (await this.#api.getOffice(officeId)).kind === 'notFound'
		;

		this.#isDeleting = false;
		this.#confirmButton?.setWaiting(false);

		if (isDeletedUnanswered)
		{
			this.#finish({ kind: 'deleted', officeId, target, movedCount: null });
		}
		else
		{
			this.#applyResult(result, target);
		}

		if (this.#isCloseDeferred)
		{
			this.#isCloseDeferred = false;
			this.#onClose?.();
		}
	}

	#applyResult(result: OfficeDeleteResult, target: OfficeDeleteTarget | null): void
	{
		const officeId = this.#office.id;

		switch (result.kind)
		{
			case 'deleted':
				this.#finish({
					kind: 'deleted',
					officeId,
					target: result.targetOfficeId === null ? null : target,
					movedCount: result.movedCount,
				});
				break;
			case 'notFound':
				this.#finish({ kind: 'gone', officeId });
				break;
			case 'accessDenied':
				this.#finish({ kind: 'denied', officeId });
				break;
			case 'targetNotFound':
				this.#setTarget(null);
				this.#notifyRefusal(TARGET_GONE_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_TARGET_GONE');
				if (target !== null)
				{
					this.#onOutcome({ kind: 'targetGone', officeId, targetOfficeId: target.id });
				}
				break;
			case 'invalidTarget':
				this.#setTarget(null);
				this.#notifyRefusal(INVALID_TARGET_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_INVALID_TARGET');
				break;
			default:
				this.#notify(ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ERROR');
		}
	}

	// Asking to choose another office makes sense only while the window is there to choose in
	#notifyRefusal(id: string, messageId: string): void
	{
		if (this.#window === null)
		{
			this.#notify(ERROR_BALLOON_ID, 'STAFFTRACK_OFFICES_DELETE_ERROR');

			return;
		}

		this.#notify(id, messageId);
	}

	// The map reacts to the outcome before the closed window gives the focus back
	#finish(outcome: OfficeDeleteOutcome): void
	{
		this.#onOutcome(outcome);
		this.close();
	}

	#notify(id: string, messageId: string): void
	{
		NotificationCenter.notify({
			id,
			content: Loc.getMessage(messageId) ?? '',
			testId: id,
			useAirDesign: true,
		});
	}
}
