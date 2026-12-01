/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/office-delete
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/office-delete', (require, exports, module) => {
	const { Loc } = require('loc');
	const { Alert, ButtonType } = require('alert');
	const { requireLazy } = require('require-lazy');
	const { showErrorToast } = require('toast');
	const {
		loadOffice,
		LoadOfficeOutcomeKind,
		DeleteOfficeOutcomeKind,
	} = require('stafftrack/layout/check-in-v3/office-detail/src/api');

	const OFFICE_SELECTOR_EXTENSION = 'stafftrack:office-selector';

	const Choice = {
		delete: 'delete',
		transfer: 'transfer',
		cancel: 'cancel',
	};

	const OfficeDeleteFlowOutcomeKind = {
		cancelled: 'cancelled',
		deleted: 'deleted',
		gone: 'gone',
		denied: 'denied',
		failed: 'failed',
	};

	// The office of transfer cannot take the staff any more: the person chooses again instead of starting over.
	const TRANSFER_REFUSAL_PHRASES = {
		[DeleteOfficeOutcomeKind.targetNotFound]: 'M_STAFFTRACK_OFFICE_DETAIL_DELETE_TARGET_GONE',
		[DeleteOfficeOutcomeKind.invalidTarget]: 'M_STAFFTRACK_OFFICE_DETAIL_DELETE_INVALID_TARGET',
	};

	/**
	 * @param {{ title: string, description: string, buttons: { choice: string, text: string, type: string }[] }} dialog
	 * @return {Promise<string>} the choice of the pressed button
	 */
	const confirmByAlert = ({ title, description, buttons }) => new Promise((resolve) => {
		Alert.confirm(
			title,
			description,
			buttons.map(({ choice, text, type }) => ({ text, type, onPress: () => resolve(choice) })),
		);
	});

	/**
	 * @param {{ excludedIds: number[], allowCreation: boolean, parentWidget?: object }} options
	 * @return {Promise<OfficeSelectorItem[]>}
	 */
	const openSelectorLazily = async (options) => {
		const {
			openOfficeSelector,
			OfficeSelectorAccessError,
		} = await requireLazy(OFFICE_SELECTOR_EXTENSION, false) ?? {};
		if (!openOfficeSelector)
		{
			throw new Error('Office selector is not loaded');
		}

		try
		{
			return await openOfficeSelector(options);
		}
		catch (error)
		{
			// the selector has already told the person why it is not available, so nothing is chosen
			if (OfficeSelectorAccessError && error instanceof OfficeSelectorAccessError)
			{
				return [];
			}

			throw error;
		}
	};

	/**
	 * The alert and the selector outlive a card closed under them, so what is chosen there is not acted on.
	 *
	 * @param {function(): boolean} isActive
	 * @param {function(object): Promise<*>} step
	 * @return {function(object): Promise<*>}
	 */
	const dropChoiceOnClosedCard = (isActive, step) => async (options) => {
		const choice = await step(options);

		return isActive() ? choice : null;
	};

	const readStaffCount = (office) => {
		const count = Number(office?.assignedCount);

		return Number.isInteger(count) && count > 0 ? count : 0;
	};

	const buildTitle = (office) => Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DELETE_TITLE', {
		'#TITLE#': office.title,
	});

	const buildButton = (choice, phraseId, type) => ({ choice, text: Loc.getMessage(phraseId), type });

	const buildDeleteButton = () => buildButton(
		Choice.delete,
		'M_STAFFTRACK_OFFICE_DETAIL_DELETE_CONFIRM',
		ButtonType.DESTRUCTIVE,
	);

	const buildCancelButton = () => buildButton(
		Choice.cancel,
		'M_STAFFTRACK_OFFICE_DETAIL_DELETE_CANCEL',
		ButtonType.CANCEL,
	);

	const buildFirstConfirmation = (office, staffCount) => ({
		title: buildTitle(office),
		description: staffCount > 0
			? Loc.getMessagePlural('M_STAFFTRACK_OFFICE_DETAIL_DELETE_STAFF_LEFT', staffCount, {
				'#COUNT#': staffCount,
			})
			: Loc.getMessage('M_STAFFTRACK_OFFICE_DETAIL_DELETE_IRREVERSIBLE'),
		buttons: [
			buildDeleteButton(),
			// the full label of the transfer is cut or stacked by the Android alert, so it stays short
			...(staffCount > 0
				? [buildButton(Choice.transfer, 'M_STAFFTRACK_OFFICE_DETAIL_DELETE_TRANSFER', ButtonType.DEFAULT)]
				: []
			),
			buildCancelButton(),
		],
	});

	const buildTransferConfirmation = (office, staffCount, target) => ({
		title: buildTitle(office),
		description: Loc.getMessagePlural('M_STAFFTRACK_OFFICE_DETAIL_DELETE_STAFF_MOVED', staffCount, {
			'#COUNT#': staffCount,
			'#TARGET#': target.title,
		}),
		buttons: [buildDeleteButton(), buildCancelButton()],
	});

	/**
	 * A lost answer is told by the office itself; who moved where is not known then.
	 *
	 * @param {function(number): Promise<LoadOfficeOutcome>} readOffice
	 * @param {number} officeId
	 * @return {Promise<object>}
	 */
	const readLostDeletion = async (readOffice, officeId) => {
		const outcome = await readOffice(officeId);

		return outcome?.kind === LoadOfficeOutcomeKind.notFound
			? { kind: OfficeDeleteFlowOutcomeKind.deleted, target: null, movedCount: null }
			: { kind: OfficeDeleteFlowOutcomeKind.failed };
	};

	/**
	 * @param {{ kind: string, movedCount?: number }} outcome
	 * @param {?{ id: number, title: string }} target
	 * @param {function(number): Promise<LoadOfficeOutcome>} readOffice
	 * @param {number} officeId
	 * @return {Promise<object>}
	 */
	const readFlowOutcome = async (outcome, target, readOffice, officeId) => {
		switch (outcome?.kind)
		{
			case DeleteOfficeOutcomeKind.deleted:
				return { kind: OfficeDeleteFlowOutcomeKind.deleted, target, movedCount: outcome.movedCount };
			case DeleteOfficeOutcomeKind.notFound:
				return { kind: OfficeDeleteFlowOutcomeKind.gone };
			case DeleteOfficeOutcomeKind.accessDenied:
				return { kind: OfficeDeleteFlowOutcomeKind.denied };
			case DeleteOfficeOutcomeKind.unknown:
				return readLostDeletion(readOffice, officeId);
			default:
				return { kind: OfficeDeleteFlowOutcomeKind.failed };
		}
	};

	/**
	 * Confirms the deletion, lets the whole staff move to another office and asks the card to delete.
	 *
	 * @param {{
	 *     office: { id: number, title: string, assignedCount?: number },
	 *     parentWidget?: object,
	 *     requestDeletion: function(number): Promise<{ kind: string, movedCount?: number }>,
	 *     confirm?: function(object): Promise<string>,
	 *     openSelector?: function(object): Promise<OfficeSelectorItem[]>,
	 *     loadOffice?: function(number): Promise<LoadOfficeOutcome>,
	 *     isActive?: function(): boolean,
	 * }} params
	 * @return {Promise<{
	 *     kind: string,
	 *     target?: ?{ id: number, title: string },
	 *     movedCount?: ?number,
	 * }>}
	 */
	const runOfficeDeleteFlow = async (params) => {
		const {
			office,
			parentWidget,
			requestDeletion,
			confirm = confirmByAlert,
			openSelector = openSelectorLazily,
			loadOffice: readOffice = loadOffice,
			isActive = () => true,
		} = params;
		const confirmOnCard = dropChoiceOnClosedCard(isActive, confirm);
		const chooseOnCard = dropChoiceOnClosedCard(isActive, openSelector);
		const staffCount = readStaffCount(office);

		const choice = await confirmOnCard(buildFirstConfirmation(office, staffCount));
		if (choice !== Choice.delete && choice !== Choice.transfer)
		{
			return { kind: OfficeDeleteFlowOutcomeKind.cancelled };
		}

		let target = null;
		if (choice === Choice.transfer)
		{
			let selection = null;
			try
			{
				selection = await chooseOnCard({ excludedIds: [office.id], allowCreation: false, parentWidget });
			}
			catch
			{
				return { kind: OfficeDeleteFlowOutcomeKind.failed };
			}

			const [chosen] = Array.isArray(selection) ? selection : [];
			if (!chosen)
			{
				return { kind: OfficeDeleteFlowOutcomeKind.cancelled };
			}

			target = { id: chosen.id, title: chosen.title };

			const transferChoice = await confirmOnCard(buildTransferConfirmation(office, staffCount, target));
			if (transferChoice !== Choice.delete)
			{
				return { kind: OfficeDeleteFlowOutcomeKind.cancelled };
			}
		}

		const outcome = await requestDeletion(target?.id ?? 0);
		const refusalPhraseId = TRANSFER_REFUSAL_PHRASES[outcome?.kind];
		if (refusalPhraseId)
		{
			showErrorToast({ message: Loc.getMessage(refusalPhraseId) }, parentWidget);

			return runOfficeDeleteFlow(params);
		}

		return readFlowOutcome(outcome, target, readOffice, office.id);
	};

	module.exports = {
		runOfficeDeleteFlow,
		OfficeDeleteFlowOutcomeKind,
	};
});
