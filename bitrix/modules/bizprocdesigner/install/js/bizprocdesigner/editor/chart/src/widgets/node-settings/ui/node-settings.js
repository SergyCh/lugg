import { Dom, Event, Text, Type } from 'main.core';
import { EventEmitter } from 'main.core.events';
import { LiveAnnouncer } from 'ui.a11y';
import { isKeyboardBusyByOverlay, useBlockDiagram, useHistory, KEY_TOKEN, type InputState } from 'ui.block-diagram';
import { MessageBox } from 'ui.dialogs.messagebox';
import { type Ref } from 'ui.vue3';
import { type MenuItemOptions } from 'ui.vue3.components.menu';
import { mapState, mapWritableState, mapActions } from 'ui.vue3.pinia';

import { useAppStore } from '../../../entities/app';
import { diagramStore as useDiagramStore } from '../../../entities/blocks';
import {
	NodeSettingsLayout,
	useNodeSettingsStore,
	EVENT_NAMES,
	getPortsSignature,
	type NodeBrokenLinkRulePort,
} from '../../../entities/node-settings';
import { useLoc } from '../../../shared/composables';
import {
	BROKEN_LINK_FOCUS_RECAPTURE_WINDOW,
	BROKEN_LINK_FORM_WAIT_TIMEOUT,
	BROKEN_LINK_HIGHLIGHT_CLASS,
	BROKEN_LINK_HIGHLIGHT_DURATION,
	NODE_SETTINGS_TABS,
	PORT_TYPES,
} from '../../../shared/constants';
import { useNodeDataInspectorStore } from '../../../shared/stores/node-data-inspector-store';
import { type Port } from '../../../shared/types';
import { EditorChartTabs, SaveSettingsButton, CancelSettingsButton } from '../../../shared/ui';
import {
	getBackgroundImage,
	isEditableElement,
	resolveBrokenLinkFieldNames,
	resolveScrollBehavior,
	scrollRowIntoScrollArea,
	type BrokenLinkFormField,
} from '../../../shared/utils';
import { releaseFocusFromSettings } from '../../../shared/utils/focus-rescue';
import { BlockMediator } from '../../blocks/lib';
import { BasicNodeSettings } from './basic-node-settings';
import { NodeSettingsRules } from './node-settings-rules';
import { useDefaultTitle } from '../../../features/catalog';
import { useDataViewDefinitionStore } from '../../../features/data-view-editor';

type NodeSettingsSetup = {
	getMessage: () => string;
	getBackgroundImage: () => string;
	blockMediator: BlockMediator;
	makeSnapshot: () => void;
	inputState: InputState;
	blockElMap: Map<string, HTMLElement>;
	blockDiagramRef: Ref<?HTMLElement>;
};

// A refusal of the server that named a construction: the address it sent, where the store found that
// construction (useNodeSettingsStore.resolveConstructionLocation) and the refusal it arrived with.
type AddressedFailure = {
	constructionId: string,
	location: Object,
	reason: Object,
};

// The rows of the rules tab as the panel addresses them in its own DOM. One selector for every
// approach the panel makes: a second one would drift from the rows the first one means.
const RULE_CONSTRUCTION_ROW_SELECTOR = '.editor-chart-node-settings-rule-construction[data-id]';

// The warning a press into the approach was made in (TPL-02). The focus of such a press travels on to
// the row the approach ends at, just as the focus put on the row of a construction does.
const BROKEN_LINKS_NOTICE_SELECTOR = '.editor-chart-broken-links-notice';

// The mark the row an approach has led to carries for the eye, while the announcement speaks for the
// screen reader. It is a state and not a flash: the row keeps it until the next approach, so it is
// still marked when the smooth scrolling arrives at it.
const HIGHLIGHTED_ROW_CLASS = '--highlighted';
const HIGHLIGHTED_ROW_SELECTOR = `${RULE_CONSTRUCTION_ROW_SELECTOR}.${HIGHLIGHTED_ROW_CLASS}`;

// The rows of a form of a construction as its renderers address them (DTO-01): one id per control.
const FIELD_ROW_ID_PREFIX = 'row_';

// A legacy dialog draws a field able to hold an expression as a pair of controls standing on one
// row - `<field>` and `<field>_text` (Base::renderControlSelector, locateValueTarget). The
// expression, and with it the broken reference, is written in the second one, while the row both
// stand on is the row of the first.
const PAIRED_EXPRESSION_CONTROL_SUFFIX = '_text';

/**
 * Where an approach made for a broken reference ends (ALG-02): at the row of the field the reference
 * is written in, at a row of a field that cannot be brought on the screen, or at the card of the
 * construction - which is as far as the panel got before it asked the form.
 */
const FIELD_REQUEST_OUTCOME = Object.freeze({
	field: 'field',
	unreachable: 'unreachable',
	card: 'card',
});

/**
 * The form of a construction while it stands on the screen (TPL-01). The two answers are asked for at
 * the moment of the request and not kept: the values change while the person edits the form, and the
 * markup of the controls is written asynchronously.
 */
type ConstructionForm = {
	readFields: () => Array<BrokenLinkFormField>,
	getFormElement: () => HTMLElement | null,
};

/**
 * The single request of an approach waiting for the form of a construction to answer (ALG-02). Only
 * strings live here: what the request ends on is looked up in the DOM at that very moment, because a
 * node written down at the press is gone by the time a form has rendered over it.
 */
type PendingFieldRequest = {
	constructionId: string,
	link: string,
	// What the approach has already earned at the card of the construction, held back until the
	// request ends without a field to lead to.
	cardAnnouncement: string | null,
	// The warning the press was made in, where it came from one standing inside the form of the
	// construction: the focus of that press is the one allowed to travel on to the row of the field.
	originNotice: HTMLElement | null,
	timeoutId: ?number,
};

/**
 * A place of the node an approach leads to: the construction to reach, and the rule that construction
 * belongs to. The rows a blocked save reports and the references the broken-links warning lists are
 * named in the very same shape, so one approach serves both.
 *
 * The last three are named by the rows of a blocked save alone - they are what its announcement is
 * built from - and are absent from a reference of the warning.
 */
type ConstructionTarget = {
	constructionId: string,
	rulePort: NodeBrokenLinkRulePort | null,
	actionTitle?: string,
	hasAutofillConflict?: boolean,
	isServerReported?: boolean,
};

type ConstructionRow = {
	block: ConstructionTarget,
	element: HTMLElement | null,
	isRowHidden?: boolean,
};

/**
 * Where the shared approach ended: the target of the row it reached - which of the set that is, is not
 * known before the search - and nothing where no row could be brought on screen. The word the approach
 * earned travels with it, so that a caller that deferred the announcement says it itself.
 */
type ConstructionApproach = {
	reached: ConstructionTarget | null,
	announcement: string | null,
};

/**
 * What tells the approaches apart: what is announced once the row is reached, what is announced when
 * it cannot be reached at all, and whether the row is marked on arrival.
 *
 * `getReachedAnnouncement` is given the row that was actually found - which of the targets it is, is
 * not known before the search - and answers with nothing for a row that is to be reached silently.
 * `unreachableAnnouncement` left out keeps the approach silent about a row it could not bring on
 * screen: a blocked save leads to the inline errors of the row, and those are flagged whether the row
 * is scrolled to or not.
 *
 * `shouldDeferAnnouncement` hands the word over to the caller: the approach of the broken-links
 * warning goes on asking the form of the construction about its fields, and until that is answered it
 * is not yet known whether the card or a row of a field is the place the user was led to. The word the
 * approach earned is answered with instead of being spoken.
 */
type LeadToConstructionOptions = {
	targets: Array<ConstructionTarget>,
	getReachedAnnouncement: (target: ConstructionTarget) => string | null,
	unreachableAnnouncement?: string | null,
	shouldHighlightRow?: boolean,
	shouldDeferAnnouncement?: boolean,
	// The reference the approach was made for, and whether the construction it leads to has a form
	// described by fields. Read by leadToConstruction alone (ALG-02); the shared body knows neither.
	link?: string,
	hasFieldForm?: boolean,
};

/**
 * The rule as the panel knows it. A target names the rule by id and type alone, while the switcher of
 * the tab names the rule it shows by the title of its port: a rule opened by such a descriptor would
 * be named by the fallback phrase instead of by itself. The reserved container of a node without
 * input ports is no port of the node and never joins its ports - it stands for itself, and so does a
 * rule whose port is gone.
 */
function resolveRulePort(rulePort: NodeBrokenLinkRulePort, ports: ?Array<Port>): NodeBrokenLinkRulePort
{
	const port = (ports ?? []).find(
		(candidate) => candidate.id === rulePort.id && candidate.type === rulePort.type,
	);

	return port ?? rulePort;
}

/**
 * Brings the panel to the first of the given constructions its rules tab lays out: the tab is brought
 * back, the row is looked up, the rules mode that hides it is opened, and the row is scrolled to.
 * One approach and one announcement for the whole set of targets: without this every blocked row of a
 * press would scroll to itself (leaving the user at the last) and announce the same thing again.
 *
 * Answers with what the approach reached and with the word it earned - the one it spoke, or the one a
 * caller that deferred the announcement is to speak later.
 */
async function leadToConstructionRow(
	panel: Object,
	options: LeadToConstructionOptions,
): Promise<ConstructionApproach>
{
	const {
		targets,
		getReachedAnnouncement,
		unreachableAnnouncement = null,
		shouldHighlightRow = false,
		shouldDeferAnnouncement = false,
	} = options;
	if (targets.length === 0)
	{
		return { reached: null, announcement: null };
	}

	// The rows live on the rules tab. An approach made from another tab keeps that tab detached
	// (KeepAlive), where no row can be found or scrolled to - so the tab is brought back first, and
	// the search below runs against its rendered rows.
	if (panel.selectedTabId !== NODE_SETTINGS_TABS.rules)
	{
		useNodeSettingsStore().selectedTabId = NODE_SETTINGS_TABS.rules;
		await panel.$nextTick();
	}

	let row = panel.findFirstBlockedRow(targets);
	// Every row that is not on screen is worth a try, not only one the mode keeps hidden: the section
	// of a rule the overview never lists - a relation rule, the reserved container of a portless node -
	// is not in the DOM at all until the panel has shown that rule (renderedRuleSections), so its row
	// is missing rather than hidden. Opening the rule is what brings it in either way.
	if (row && !row.element)
	{
		await panel.revealBlockedRow(row.block);
		row = panel.findFirstBlockedRow(targets);
	}

	// A row that could not be brought on screen answers with a word of its own where the caller asked
	// for one: an approach that cannot take place must not pass for one that did.
	if (!row?.element && unreachableAnnouncement !== null)
	{
		if (!shouldDeferAnnouncement)
		{
			LiveAnnouncer.announce(unreachableAnnouncement);
		}

		return { reached: null, announcement: unreachableAnnouncement };
	}

	if (!row)
	{
		return { reached: null, announcement: null };
	}

	// Before the row is spoken of and scrolled to: the element the approach was made from is gone by
	// now - the switch of the tab takes the detached tab down with it - so a focus left on it would
	// land on <body>, and the place the user was led to would be marked for the eye alone. The row
	// takes the focus itself (RuleConstruction carries tabindex="-1" for it).
	row.element?.focus?.({ preventScroll: true });
	const announcement = getReachedAnnouncement(row.block);
	if (announcement && !shouldDeferAnnouncement)
	{
		LiveAnnouncer.announce(announcement);
	}
	// One place at a time carries a mark: an approach takes off whatever the previous one left -
	// the ring of a card or the accent of a row of a field - whether it marks a place of its own or not.
	clearApproachMarks(panel);
	if (shouldHighlightRow)
	{
		Dom.addClass(row.element, HIGHLIGHTED_ROW_CLASS);
	}

	// After the expansion of the rows has been rendered: a row grows as its form comes back, and
	// 'start' plus the scroll-padding-top of the layout lands it right below the sticky header.
	panel.$nextTick(() => {
		// The forms of a rule just expanded mount asynchronously, so the row may still be absent. The
		// expanded rule itself is on screen either way, and leading there beats leading nowhere.
		const target = row.element ?? panel.findRuleSectionElement(row.block?.rulePort?.id);
		target?.scrollIntoView({ behavior: resolveScrollBehavior(), block: 'start' });
	});

	// Reached is the row that came on screen. A caller that named no word for a row it could not reach -
	// the blocked save, whose inline errors flag themselves either way - walks on to here without one.
	return { reached: row.element ? row.block : null, announcement };
}

/**
 * A row that is no longer the place of an approach gives `tabindex` back, so that a click on the
 * caption of a field stops focusing a container nobody can act on. Taking the attribute off the row
 * the focus stands on would drop the focus to the body, so such a row keeps it until it is left.
 */
function releaseFieldRowFocus(row: HTMLElement): void
{
	if (document.activeElement === row)
	{
		Event.bindOnce(row, 'blur', () => Dom.attr(row, 'tabindex', null));

		return;
	}

	Dom.attr(row, 'tabindex', null);
}

/**
 * Takes off whatever mark the panel has left - the ring of a card or the accent of a row of a field.
 * One place at a time carries a mark: two of them would point at two places at once.
 *
 * A function over the panel and not a method of it, as the approach itself is: the shared body of the
 * approach is what calls it, and that body is given a panel and nothing more. The timer of the accent
 * goes with the mark it was armed for: left burning, it would fire over the mark the next approach has
 * just put up - the ring of a card is the whole visible answer such an approach gets - and take that
 * one off instead.
 */
function clearApproachMarks(panel: Object): void
{
	clearTimeout(panel.fieldMarkTimeoutId);
	Dom.removeClass(panel.$el?.querySelector?.(HIGHLIGHTED_ROW_SELECTOR), HIGHLIGHTED_ROW_CLASS);
	const markedRow = panel.$el?.querySelector?.(`.${BROKEN_LINK_HIGHLIGHT_CLASS}`);
	if (markedRow)
	{
		Dom.removeClass(markedRow, BROKEN_LINK_HIGHLIGHT_CLASS);
		releaseFieldRowFocus(markedRow);
	}
}

// @vue/component
export const NodeSettings = {
	name: 'NodeSettings',
	components: {
		BasicNodeSettings,
		NodeSettingsRules,
		EditorChartTabs,
		SaveSettingsButton,
		CancelSettingsButton,
		NodeSettingsLayout,
	},
	/**
	 * The approach is the panel's own: the rows it leads to are laid out in its DOM and the tab and the
	 * rules mode that hide them are its state. A surface that names a place to lead to - the broken-
	 * links warning of a section - stands deep inside the tabs and reaches the approach from there.
	 *
	 * The three below are the whole of what the forms of the constructions know about the approach
	 * (TPL-01): a form reports itself while it is on the screen, reports a loading that failed, and
	 * names a reference of its own to be led to. It reads no list of references, matches nothing and
	 * marks nothing.
	 */
	provide(): Object
	{
		return {
			leadToConstruction: this.leadToConstruction,
			registerConstructionForm: this.registerConstructionForm,
			reportConstructionFormFailed: this.reportConstructionFormFailed,
			leadToFieldInConstruction: this.leadToFieldInConstruction,
		};
	},
	setup(): NodeSettingsSetup
	{
		const { getMessage } = useLoc();
		const { makeSnapshot } = useHistory();
		const { inputState, blockElMap, blockDiagramRef } = useBlockDiagram();

		return {
			getMessage,
			getBackgroundImage,
			blockMediator: new BlockMediator(),
			makeSnapshot,
			inputState,
			blockElMap,
			blockDiagramRef,
		};
	},
	created(): void
	{
		// Kept off `data`: neither the claim nor the focus answer is display state.
		this.escapeClaim = null;
		this.isFieldFocused = isEditableElement(document.activeElement);
		// The forms of the constructions that are on the screen right now, by the construction each of
		// them shows (TPL-01), and the single request waiting for one of them to answer (ALG-02).
		this.constructionForms = new Map();
		this.pendingFieldRequest = null;
		this.fieldMarkTimeoutId = null;
		this.focusRecaptureCleanup = null;
	},
	mounted(): void
	{
		Event.bind(document, 'focusin', this.onFocusChanged);
		Event.bind(document, 'focusout', this.onFocusChanged);
		this.syncEscapeClaim();
	},
	beforeUnmount(): void
	{
		Event.unbind(document, 'focusin', this.onFocusChanged);
		Event.unbind(document, 'focusout', this.onFocusChanged);
		this.releaseEscapeClaim();
		// The timers and the listeners of the approach outlive the panel unless taken down with it.
		this.discardFieldRequest();
		this.cancelFocusRecapture();
		clearTimeout(this.fieldMarkTimeoutId);
	},
	watch: {
		// The node the panel is about has changed: a request raised over the previous one has nowhere
		// left to lead and goes without a word - the place it would name is off the screen already.
		block(): void
		{
			this.discardFieldRequest();
		},
		isShown(): void
		{
			this.syncEscapeClaim();
		},
		isDataViewEditorOpen(): void
		{
			this.syncEscapeClaim();
		},
	},
	computed:
	{
		...mapState(useDiagramStore, ['documentType', 'blocks', 'isWriteLocked']),
		...mapState(useDataViewDefinitionStore, { isDataViewEditorOpen: 'isOpen' }),
		...mapState(useNodeSettingsStore, [
			'isLoading',
			'isShown',
			'block',
			'nodeSettings',
			'ports',
			'prevSavedPorts',
			'isResolvingActionPrefill',
			'requiredFieldsBlocks',
			'currentRule',
		]),
		...mapWritableState(useNodeSettingsStore, ['isSaving', 'selectedTabId']),
		moreMenuItems(): Array<MenuItemOptions>
		{
			return this.block ? this.blockMediator.getSettingsBlockMenuOptions(this.block) : [];
		},
		tabs(): Map
		{
			return new Map(
				[
					[
						NODE_SETTINGS_TABS.basic,
						{
							id: NODE_SETTINGS_TABS.basic,
							title: this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_TAB_BASIC'),
							content: BasicNodeSettings,
						},
					],
					[
						NODE_SETTINGS_TABS.rules,
						{
							id: NODE_SETTINGS_TABS.rules,
							title: this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_TAB_RULES'),
							content: NodeSettingsRules,
						},
					],
				],
			);
		},
	},
	methods:
	{
		...mapActions(useAppStore, [
			'hideRightPanel',
		]),
		...mapActions(useNodeSettingsStore, [
			'discardFormSettings',
			'toggleVisibility',
			'reset',
			'prepareRuleSaveActivityContext',
			'saveRule',
			'saveForm',
			'syncRelation',
			'syncAuxPorts',
			'beginRequiredFieldsBlockPass',
			'reportRequiredFieldsBlock',
			'resolveConstructionLocation',
			'setCurrentRule',
			'setRelationsSurface',
			'expandConstruction',
			'markPortsAsSaved',
		]),
		...mapActions(useNodeDataInspectorStore, ['resetDataInspector']),
		...mapActions(useDiagramStore, [
			'updateBlockActivityField',
			'setPorts',
			'saveDraftWithStatus',
		]),
		// Every way out of the panel goes through here - the cross, Escape and a finished save - so
		// they all leave the keyboard in the same place: on the node the panel was about.
		hideSettings(): void
		{
			// A request raised over a panel that is going away has nowhere left to lead, and the card it
			// would name is going with the panel: it goes without a word.
			this.discardFieldRequest();
			this.returnFocusToCanvas();
			this.hideRightPanel();
			this.toggleVisibility(false);
			this.reset();
			this.resetDataInspector();
		},
		returnFocusToCanvas(): void
		{
			const blockElement = this.blockElMap?.get(this.block?.id) ?? null;

			releaseFocusFromSettings([blockElement, this.blockDiagramRef]);
		},
		async onClose(): Promise<void>
		{
			const isDiagramChanged = this.discardFormSettings();
			if (isDiagramChanged)
			{
				void this.saveDraftWithStatus();
			}

			this.hideSettings();
		},
		// Escape repeats the cross of this branch whole: closing here starts by discarding the
		// form, which `hideSettings()` alone does not do. The cross is blocked by CSS while a save
		// is in flight, and discarding the form under a pending save leaves its response without
		// the settings it writes back, so Escape stands down for the same stretch.
		onEscapeClose(): void
		{
			if (isKeyboardBusyByOverlay() || this.isSaving)
			{
				return;
			}

			this.onClose();
		},
		// Escape typed in a field belongs to the field, and closing here discards the whole form -
		// a press meant to undo the typing must not take the edits with it. The data view editor
		// window is a modal of its own and is unknown to `isKeyboardBusyByOverlay()`, so the claim
		// is given up for as long as it stands open.
		syncEscapeClaim(): void
		{
			if (this.isShown && !this.isFieldFocused && !this.isDataViewEditorOpen)
			{
				this.claimEscape();

				return;
			}

			this.releaseEscapeClaim();
		},
		// `focusout` names where the focus goes next, `focusin` where it landed; see `catalog.js`.
		onFocusChanged(event: FocusEvent): void
		{
			this.isFieldFocused = isEditableElement(
				event.type === 'focusout' ? event.relatedTarget : event.target,
			);
			this.syncEscapeClaim();
		},
		claimEscape(): void
		{
			if (this.escapeClaim === null)
			{
				this.escapeClaim = this.inputState.onExclusive(KEY_TOKEN.ESCAPE, this.onEscapeClose);
			}
		},
		releaseEscapeClaim(): void
		{
			this.escapeClaim?.();
			this.escapeClaim = null;
		},
		/**
		 * Leads the user to the block their press ran into, at the first blocked row of the tab. Each
		 * blocked row has already expanded itself, so the inline errors are there once the row is
		 * reached. A press blocked by another form (base settings, filter) reports no row and is left
		 * as it was: that form flags itself where the user already is.
		 *
		 * An approach of its own, so it takes the place of a request still waiting for a form, the way
		 * a new press does: that form has the whole of BROKEN_LINK_FORM_WAIT_TIMEOUT to register itself
		 * in, and its outcome would move the person off the row this approach has just led them to.
		 */
		async leadToRequiredFieldsBlock(): Promise<void>
		{
			this.discardFieldRequest();
			await leadToConstructionRow(this, {
				targets: this.requiredFieldsBlocks,
				getReachedAnnouncement: (target: ConstructionTarget) => {
					// Only the pre-save check of the panel speaks here: its phrase says the required fields of
					// the action are empty, which is true of that check by definition. A record built from a
					// refusal of the server reaches the same approach for reasons of another nature as well - a
					// value the field type rejects, a document type the user has no access to - and the phrase
					// would then name the wrong cause. That cause is already voiced by the message of the
					// refusal itself, which names the field.
					if (target.isServerReported === true)
					{
						return null;
					}

					// A conflict of the relation is answered by clearing the field, not by filling it in: telling
					// the user to fill the required fields would name the opposite of what the row asks for.
					return this.getMessage(
						target.hasAutofillConflict === true
							? 'BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_RELATION_CONFLICT_BLOCKED_ANNOUNCE'
							: 'BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_REQUIRED_FIELDS_BLOCKED_ANNOUNCE',
						{ '#ACTION#': target.actionTitle },
					);
				},
			});
		},
		/**
		 * Leads the user to a construction named from outside the panel - a press on a reference of the
		 * broken-links warning. The very approach a blocked save makes, told apart by what it announces
		 * and by the mark it leaves on the row it reaches.
		 *
		 * The card of the construction is only half of it (ALG-02). Where that construction has a form
		 * described by fields, the panel goes on to ask that form which of its fields the reference is
		 * written in, and the approach ends at a row of a field instead. The form may still be loading,
		 * so the answer is waited for - and until it arrives the word of the approach is held back, or
		 * the user would be told about the card and then moved somewhere else.
		 *
		 * A construction of another kind - a condition, a filter, an output - has no such form and
		 * nothing to be asked: the approach ends where it always did, at once. So does an approach that
		 * did not reach the card at all - there is no form on the screen to ask, and waiting for one
		 * would answer a press with silence.
		 */
		async leadToConstruction(options: LeadToConstructionOptions): Promise<void>
		{
			const { link = '', hasFieldForm = false } = options;
			const { reached, announcement } = await leadToConstructionRow(this, {
				...options,
				shouldDeferAnnouncement: true,
			});
			// The construction of the row the approach ended at, which is not bound to be the first of the
			// set: the search walks the targets until it finds one with a row on the screen.
			const constructionId = reached?.constructionId ?? null;
			if (!hasFieldForm || !Type.isStringFilled(constructionId) || !Type.isStringFilled(link))
			{
				if (announcement)
				{
					LiveAnnouncer.announce(announcement);
				}

				return;
			}

			this.requestFieldInConstruction(constructionId, link, announcement);
		},
		/**
		 * Registers the form of a construction for as long as it stands on the screen (TPL-01), and
		 * answers with the way to take it off - the form calls that on its own cleanup and unmount.
		 *
		 * Both answers are functions and not values: they are asked at the moment of a request, because
		 * the values change while the person edits the form and the markup of the controls is written
		 * asynchronously. A form rendered anew replaces the previous registration, and the cleanup of
		 * that previous one no longer takes the living form down with it.
		 */
		registerConstructionForm(
			constructionId: string,
			readFields: () => Array<BrokenLinkFormField>,
			getFormElement: () => HTMLElement | null,
		): () => void
		{
			const form: ConstructionForm = { readFields, getFormElement };
			this.constructionForms.set(constructionId, form);
			if (this.pendingFieldRequest?.constructionId === constructionId)
			{
				// A form reports itself in the middle of its own mounting, so the whole approach runs in
				// that stack: an error of the panel let out here would reach the loading of the form and
				// leave it in Status.Error. The press is lost, the form is not.
				try
				{
					this.resolveFieldRequest();
				}
				catch
				{
					this.discardFieldRequest();
				}
			}

			return () => {
				if (this.constructionForms.get(constructionId) !== form)
				{
					return;
				}

				this.constructionForms.delete(constructionId);
				if (this.pendingFieldRequest?.constructionId === constructionId)
				{
					this.finishFieldRequest(FIELD_REQUEST_OUTCOME.card);
				}
			};
		},
		/** The form of the construction could not be loaded: there will be no fields to ask about. */
		reportConstructionFormFailed(constructionId: string): void
		{
			if (this.pendingFieldRequest?.constructionId === constructionId)
			{
				this.finishFieldRequest(FIELD_REQUEST_OUTCOME.card);
			}
		},
		/**
		 * The second way into the approach (TPL-01): a press made inside the form of a construction that
		 * is already open. The half that leads to the card is not needed - the person is already there -
		 * and what is left is the very same request for a field.
		 *
		 * A request that ends at a field of its own that cannot be shown says so (the unreachable
		 * outcome). One that ends with no field at all - the reference has been edited out of the form
		 * meanwhile, the form is gone - has no card to fall back on and nothing truthful to say about a
		 * field that is not there, so it is answered for the eye alone.
		 *
		 * The ring of the card is put on all the same, as the first half of the panel path puts it: a
		 * press has to be answered for the eye too, and where the request ends without a field the ring
		 * is the whole of that answer. A request that does end at a field takes it off (markFieldRow).
		 */
		leadToFieldInConstruction(constructionId: string, link: string): void
		{
			clearApproachMarks(this);
			const card = this.findFirstBlockedRow([{ constructionId, rulePort: null }]);
			Dom.addClass(card?.element, HIGHLIGHTED_ROW_CLASS);

			this.requestFieldInConstruction(
				constructionId,
				link,
				null,
				document.activeElement?.closest?.(BROKEN_LINKS_NOTICE_SELECTOR) ?? null,
			);
		},
		/**
		 * Raises the single request of the approach, taking the place of whatever was waiting before:
		 * two requests at once would mark two places and speak twice. The one taken over says nothing -
		 * the press that took it over speaks for itself.
		 */
		requestFieldInConstruction(
			constructionId: string,
			link: string,
			cardAnnouncement: string | null,
			originNotice: HTMLElement | null = null,
		): void
		{
			this.discardFieldRequest();
			this.pendingFieldRequest = {
				constructionId,
				link,
				cardAnnouncement,
				originNotice,
				timeoutId: setTimeout(
					() => this.finishFieldRequest(FIELD_REQUEST_OUTCOME.card),
					BROKEN_LINK_FORM_WAIT_TIMEOUT,
				),
			};

			if (this.constructionForms.has(constructionId))
			{
				this.resolveFieldRequest();
			}
		},
		/**
		 * Asks the form of the construction the request is waiting for which of its fields the reference
		 * is written in, and ends the request at the first of them the user can be brought to. A field
		 * whose row the form does not lay out at all is no place to lead to and is passed over; one that
		 * is laid out but cannot be shown is what makes the approach say so instead of leading nowhere.
		 */
		resolveFieldRequest(): void
		{
			const { constructionId, link } = this.pendingFieldRequest;
			const form = this.constructionForms.get(constructionId);
			const formElement = form.getFormElement();
			const fields = form.readFields() ?? [];
			const ownerNames = new Set(resolveBrokenLinkFieldNames(link, fields));
			let unreachableTitle = null;
			// The fields keep the order of the form, and so do the owners among them: the first owner
			// the user can be brought to is where the approach ends.
			for (const field: BrokenLinkFormField of fields.filter((item) => ownerNames.has(item.name)))
			{
				// The row a field was read off the markup on comes with the field itself. Looking it up
				// again by `row_<name>` would lose a row the markup of the activity gave an id of its
				// own, which the addressing of the rows leaves alone.
				const row = field.row
					?? this.findFieldRow(formElement, field.name)
					?? this.findFieldRow(formElement, this.getPairedRowFieldName(field.name, fields));
				if (!row)
				{
					continue;
				}

				// A row folded away holds its height at zero and takes no box of its own: a scroll to it
				// would land nowhere.
				if (row.getClientRects().length > 0)
				{
					this.finishFieldRequest(
						FIELD_REQUEST_OUTCOME.field,
						row,
						Type.isStringFilled(field.title) ? field.title : link,
					);

					return;
				}

				// The first owner that could not be brought on screen names the word of the approach,
				// just as the one reached does: a reference is no name the person reads next to a field.
				unreachableTitle ??= Type.isStringFilled(field.title) ? field.title : link;
			}

			this.finishFieldRequest(
				unreachableTitle === null ? FIELD_REQUEST_OUTCOME.card : FIELD_REQUEST_OUTCOME.unreachable,
				null,
				unreachableTitle ?? '',
			);
		},
		/**
		 * The row of a field inside the form of a construction (DTO-01). Looked up within that form
		 * alone: the same id stands in the document as many times as the node has live constructions.
		 */
		findFieldRow(form: HTMLElement | null, name: string): HTMLElement | null
		{
			if (!form || !Type.isStringFilled(name))
			{
				return null;
			}

			return form.querySelector(`#${CSS.escape(FIELD_ROW_ID_PREFIX + name)}`);
		},
		/**
		 * The name the row of a paired expression control is addressed by: the one of the main control
		 * of the pair. Answers with nothing unless this very form holds both controls, so a control that
		 * is simply named `..._text` keeps being addressed by its own name and its own row.
		 */
		getPairedRowFieldName(name: string, fields: Array<BrokenLinkFormField>): string
		{
			if (!Type.isStringFilled(name) || !name.endsWith(PAIRED_EXPRESSION_CONTROL_SUFFIX))
			{
				return '';
			}

			const mainName = name.slice(0, -PAIRED_EXPRESSION_CONTROL_SUFFIX.length);

			return fields.some((field: BrokenLinkFormField) => field.name === mainName) ? mainName : '';
		},
		/**
		 * Ends the request with one of the three outcomes (ALG-02) and says the one word the approach is
		 * worth. Called where nothing is waiting - a second outcome for the same press, the closing of a
		 * panel that asked nothing - it does nothing at all.
		 *
		 * `title` is the caption of the field the two outcomes that know one speak of: the one reached
		 * and the one that could not be brought on screen. Both name the field the person reads, not the
		 * reference written in it.
		 */
		finishFieldRequest(outcome: string, row: HTMLElement | null = null, title: string = ''): void
		{
			const request: PendingFieldRequest | null = this.pendingFieldRequest;
			if (!request)
			{
				return;
			}

			this.discardFieldRequest();

			if (outcome === FIELD_REQUEST_OUTCOME.field)
			{
				this.markFieldRow(
					row,
					request.originNotice,
					this.constructionForms.get(request.constructionId)?.getFormElement() ?? null,
				);
				LiveAnnouncer.announce(
					this.getMessage('BIZPROCDESIGNER_EDITOR_BROKEN_LINK_GO_TO_FIELD_ANNOUNCE', { '#FIELD#': title }),
				);

				return;
			}

			if (outcome === FIELD_REQUEST_OUTCOME.unreachable)
			{
				LiveAnnouncer.announce(
					this.getMessage('BIZPROCDESIGNER_EDITOR_BROKEN_LINK_FIELD_HIDDEN_ANNOUNCE', {
						'#FIELD#': Type.isStringFilled(title) ? title : request.link,
					}),
				);

				return;
			}

			// The ring of the card stays where the approach left it: that is where the user was led. The
			// press made inside the form of the construction earned no word here - it was already there,
			// and there is no field to speak of.
			if (request.cardAnnouncement)
			{
				LiveAnnouncer.announce(request.cardAnnouncement);
			}
		},
		/** Lets the request go without a word: the press that took it over is the one that speaks. */
		discardFieldRequest(): void
		{
			if (this.pendingFieldRequest?.timeoutId)
			{
				clearTimeout(this.pendingFieldRequest.timeoutId);
			}

			this.pendingFieldRequest = null;
			this.cancelFocusRecapture();
		},
		/**
		 * Marks the row of the field the approach ended at. The focus follows only while it still stands
		 * where the press left it - on the row of the construction the first half of the approach led to,
		 * or inside the warning the press was made in: a person who has meanwhile gone elsewhere must not
		 * be pulled back, but the one who pressed and waited is led where the announcement says.
		 */
		markFieldRow(row: HTMLElement, originNotice: HTMLElement | null = null, form: HTMLElement | null = null): void
		{
			clearApproachMarks(this);

			const focused = document.activeElement;
			if (focused?.matches?.(RULE_CONSTRUCTION_ROW_SELECTOR) || originNotice?.contains?.(focused) === true)
			{
				Dom.attr(row, 'tabindex', '-1');
				row.focus({ preventScroll: true });
				this.armFocusRecapture(row, form);
			}

			this.scrollFieldRowIntoView(row);
			Dom.addClass(row, BROKEN_LINK_HIGHLIGHT_CLASS);
			this.fieldMarkTimeoutId = setTimeout(() => clearApproachMarks(this), BROKEN_LINK_HIGHLIGHT_DURATION);
		},
		/**
		 * Lets the row of the field take its focus back, once, from the form that is still mounting under
		 * it. A form registers itself in the middle of its own mounting (setRenderedForm), so on the cold
		 * path - the first press, the form loading - the tail of that mounting focuses a control of its
		 * own right after the approach has focused the row: the legacy dialog focuses its title control
		 * 100 ms after its markup runs (bizprocdesigner/admin/bizproc_activity_settings.php). The
		 * announcement says the person was led to the field, and the focus has to be where it says.
		 *
		 * Three things keep this from becoming a fight over the focus: it happens at most once, only
		 * within the short window after the approach placed the focus, and only for a focus that landed
		 * inside that very form. A move the person made themselves is theirs and is never taken back:
		 * the mounting of a form presses and types nothing, so a trusted press or keystroke tells the
		 * two apart. Any first move out of the row ends the interception, whichever way it is resolved.
		 */
		armFocusRecapture(row: HTMLElement, form: HTMLElement | null): void
		{
			this.cancelFocusRecapture();
			if (!form)
			{
				return;
			}

			let isMovedByUser = false;
			const noteUserMove = (event: Event) => {
				isMovedByUser = isMovedByUser || event.isTrusted;
			};

			const onFocusMoved = (event: FocusEvent) => {
				if (row.contains(event.target))
				{
					return;
				}

				const isTakenByMountingForm = !isMovedByUser && form.contains(event.target);
				this.cancelFocusRecapture();
				if (isTakenByMountingForm)
				{
					row.focus({ preventScroll: true });
				}
			};

			// Capture: a dialog that stops a focus or a key event on its way up must not hide it here.
			const options = { capture: true };
			Event.bind(document, 'focusin', onFocusMoved, options);
			Event.bind(document, 'pointerdown', noteUserMove, options);
			Event.bind(document, 'keydown', noteUserMove, options);
			const windowTimeoutId = setTimeout(
				() => this.cancelFocusRecapture(),
				BROKEN_LINK_FOCUS_RECAPTURE_WINDOW,
			);

			this.focusRecaptureCleanup = () => {
				clearTimeout(windowTimeoutId);
				Event.unbind(document, 'focusin', onFocusMoved, options);
				Event.unbind(document, 'pointerdown', noteUserMove, options);
				Event.unbind(document, 'keydown', noteUserMove, options);
			};
		},
		/** Takes the interception down: once it has resolved, once its window is out, and with the panel. */
		cancelFocusRecapture(): void
		{
			const cleanup = this.focusRecaptureCleanup;
			this.focusRecaptureCleanup = null;
			cleanup?.();
		},
		/**
		 * Brings the row of the field on screen by scrolling the area it lives in, the way the panel of
		 * simple nodes does (scrollToSettingsRow): `scrollIntoView` moves every scrollable ancestor, and
		 * at a large zoom on a narrow screen that carries the surroundings of the panel along with it.
		 */
		scrollFieldRowIntoView(row: HTMLElement): void
		{
			const container = this.findRowScrollContainer(row);
			if (!container)
			{
				row.scrollIntoView({ behavior: resolveScrollBehavior(), block: 'start' });

				return;
			}

			// The sticky header of the rules is what the `scroll-padding-top` of this area stands for,
			// so the shared scroll keeps the row from under it with nothing named here.
			scrollRowIntoScrollArea(row, container);
		},
		/** The scrolled area the row lives in, looked for no further up than the panel itself. */
		findRowScrollContainer(row: HTMLElement): HTMLElement | null
		{
			for (let element = row.parentElement; element; element = element.parentElement)
			{
				const { overflowY } = getComputedStyle(element);
				if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight)
				{
					return element;
				}

				if (element === this.$el)
				{
					return null;
				}
			}

			return null;
		},
		/**
		 * Brings onto the screen the mode that shows the rule of a row. The overview is the one mode
		 * that shows every ordinary rule of the node at once, and it is where a row of such a rule is
		 * reachable. A rule the overview never lists - a relation rule, the reserved container of a
		 * node without input ports - is shown by opening that very rule instead: in the overview its
		 * section stays rendered and hidden, so the row would otherwise be announced and never reached.
		 * A record naming no rule (a row of an action of the basic tab) is left to the overview.
		 */
		async revealBlockedRow(block: ConstructionTarget): Promise<void>
		{
			// The row of an ordinary rule is hidden by its own collapsing now, not only by the mode:
			// a collapsed rule keeps no row in the DOM until it has been expanded once.
			this.expandConstruction(block.constructionId);

			const rulePort = block.rulePort ?? null;
			// The surface first: a blocked row of an input is not reachable while the relations are on
			// screen, and the other way round. Then the rule itself - a relation and the reserved
			// container are shown alone, an input inside the list of inputs. Both are set without asking
			// whether that rule is the current one already: the surface of a relation rule is named nowhere
			// else, and setting them again is what keeps the panel where it is.
			this.setRelationsSurface(rulePort?.type === PORT_TYPES.inputRelation);
			const targetRule = rulePort && rulePort.type !== PORT_TYPES.input
				? resolveRulePort(rulePort, this.ports)
				: null
			;
			this.setCurrentRule(targetRule);

			await this.$nextTick();
		},
		/** Section of a rule as the tab renders it, for the fallback of leadToConstructionRow. */
		findRuleSectionElement(rulePortId: ?string): HTMLElement | null
		{
			if (!rulePortId)
			{
				return null;
			}

			return this.$el?.querySelector?.(`[data-rule-port-id="${rulePortId}"]`) ?? null;
		},
		/**
		 * The first of the given rows as the tab lays them out, with the element to bring into view.
		 * The rows the save press blocked are what this answers for by default, and any other set of
		 * places to lead to is asked for by naming it.
		 *
		 * The rows are read off the DOM and not off the order they were named in: a row that was mounted
		 * later (a section reached after the others, a card just added) is named later while sitting
		 * above them. A row rendered but hidden - its section belongs to another rules mode - cannot be
		 * led to as it is, so it is named with `isRowHidden` and no element; a row the panel cannot find
		 * at all is named the same way, only without the flag. Either way there is no element to bring
		 * into view, and the approach opens the rule of the row before looking again
		 * (leadToConstructionRow).
		 */
		findFirstBlockedRow(targets: Array<ConstructionTarget> = this.requiredFieldsBlocks): ConstructionRow | null
		{
			if (targets.length === 0)
			{
				return null;
			}

			const targetByConstructionId = new Map(targets.map((target) => [target.constructionId, target]));
			const rows = this.$el?.querySelectorAll?.(RULE_CONSTRUCTION_ROW_SELECTOR) ?? [];
			let hidden = null;
			for (const element of rows)
			{
				const block = targetByConstructionId.get(element.dataset.id);
				if (!block)
				{
					continue;
				}

				if (element.offsetParent !== null)
				{
					return { block, element };
				}
				hidden ??= { block, element: null, isRowHidden: true };
			}

			return hidden ?? { block: targets[0], element: null };
		},
		/**
		 * The addresses the errors of the given refusals name: the construction, where the store found
		 * it and the refusal it arrived with. A refusal carrying several errors carries one address for
		 * all of them, so every error of it answers with the same construction.
		 * An error without customData, an error whose customData names no construction and an address
		 * the store does not know are all legal: such a refusal belongs to no construction at all.
		 */
		resolveAddressedFailures(reasons: Array<Object>): Array<AddressedFailure>
		{
			const failures = [];
			reasons.forEach((reason: Object) => {
				(reason?.errors ?? []).forEach((error: Object) => {
					const constructionId = error?.customData?.constructionId;
					const location = constructionId ? this.resolveConstructionLocation(constructionId) : null;
					if (location)
					{
						failures.push({ constructionId, location, reason });
					}
				});
			});

			return failures;
		},
		/**
		 * Raises one of the refusals of a save and, when it names a construction, leads the user to that
		 * very row first (ALG-01). The target is the construction standing first in the traversal order
		 * of the panel, so the row reached does not depend on the order the requests answered in.
		 * Nothing named a construction - the first refusal is raised as before: the catch of onSave
		 * voices its message and nothing is opened.
		 */
		raiseSaveRefusal(reasons: Array<Object>): void
		{
			const target = this.resolveAddressedFailures(reasons).reduce(
				(first: AddressedFailure | null, failure: AddressedFailure) => {
					return first === null || failure.location.order < first.location.order ? failure : first;
				},
				null,
			);
			if (!target)
			{
				throw reasons[0];
			}

			this.reportRequiredFieldsBlock({
				constructionId: target.constructionId,
				// The rule of the row: without it the panel could not open the section a blocked row of a
				// relation rule or of the reserved container sits in.
				rulePort: target.location.rulePort,
				// No actionTitle: it is read by the announcement alone, and a record of the server is not
				// announced (see leadToRequiredFieldsBlock).
				isServerReported: true,
			});
			// Not awaited, exactly as the pre-save branch of onSave does it: the approach runs at its own
			// pace while the refusal travels on to the catch that voices it.
			this.leadToRequiredFieldsBlock();

			throw target.reason;
		},
		/**
		 * Sends every rule of the node, in parallel as before, and waits for all of them to settle: the
		 * refusal raised is chosen by the order of the rows on screen and not by the order of the
		 * answers, so one press always leads to the same row.
		 * Waiting for all of them is what that costs: the button stays busy until the last request
		 * settles, and for refusals carrying no address the message shown is the one of the first rule
		 * instead of the one of whichever rule answered first.
		 */
		async saveRules(): Promise<void>
		{
			const rulesIds = [...this.nodeSettings.rules.keys()];
			const activityContext = this.prepareRuleSaveActivityContext();
			const settled = await Promise.allSettled(
				rulesIds.map((ruleId) => this.saveRule(ruleId, this.documentType, activityContext)),
			);
			const reasons = settled
				.filter((outcome) => outcome.status === 'rejected')
				.map((outcome) => outcome.reason)
			;
			if (reasons.length > 0)
			{
				this.raiseSaveRefusal(reasons);
			}
		},
		syncRelations(): void
		{
			const relationsIds = [...this.nodeSettings.relations.keys()];
			relationsIds.forEach((relationId) => this.syncRelation(relationId));
		},
		async saveSettings(): Promise<void>
		{
			const { waitForCatalog, getDefaultTitle } = useDefaultTitle();
			await waitForCatalog();
			const activityData = await this.saveForm(
				this.documentType,
				getDefaultTitle(this.block.activity, this.block.node?.defaultTitle),
			);
			// Only after the server accepted the node: port sync deletes schema connections, so running
			// it before a save that may still fail would leave the diagram without a rollback.
			this.syncRelations();
			this.syncAuxPorts();
			this.markPortsAsSaved();
			this.updateBlockActivityField(this.block.id, activityData);
			const prevBlock = this.blocks.find((block) => block.id === this.block.id);
			const prevPortsSignature = getPortsSignature(this.prevSavedPorts ?? prevBlock?.ports);
			this.setPorts(this.block.id, this.ports);
			// The panel closes right after this save, so a refusal that stayed inside the store would
			// leave the person with a closed dialog and nothing saved: the store reports it in the
			// header and, for a coded refusal, in a toast of its own.
			await this.saveDraftWithStatus();
			if (getPortsSignature(this.ports) !== prevPortsSignature)
			{
				this.makeSnapshot();
			}
		},
		async onSave(): Promise<void>
		{
			// Settings travel to the server on their own action, outside the draft write the store
			// guards, so the lock is checked here and not only by hiding the button.
			if (this.isWriteLocked)
			{
				return;
			}

			// An action being added is still resolving what it inherits: saving now would persist the
			// rules without it and close the panel, and the insertion landing afterwards would be
			// rejected by its own context check — the user would see a successful save and lose the
			// action silently. The dimmed button is out of neither the mouse's nor the keyboard's
			// reach (aria-disabled keeps it live), so the press is answered instead of ignored.
			if (this.isResolvingActionPrefill)
			{
				LiveAnnouncer.announce(this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_ADD_PENDING_ANNOUNCE'));

				return;
			}

			this.isSaving = true;
			try
			{
				// A subscribed "Create" form returns true from its BEFORE_SUBMIT handler when it still has empty
				// required fields (already flagged inline). Block the save so an invalid node is not persisted;
				// the inline errors explain why, so no extra alert is raised.
				// The rows whose own form is off screen answer the same check and report themselves here
				// instead (see leadToRequiredFieldsBlock): the tab shows every rule of the node at once, so
				// one press can block several of them.
				this.beginRequiredFieldsBlockPass();
				const validations = await EventEmitter.emitAsync(EVENT_NAMES.BEFORE_SUBMIT_EVENT);
				if (Array.isArray(validations) && validations.some(Boolean))
				{
					this.leadToRequiredFieldsBlock();

					const error = new Error('Required fields validation failed');
					error.required = true;

					throw error;
				}

				await this.saveRules();
				// The same parse for the node itself: an address can reach it from a relation rule, the
				// only kind of rule this action normalizes.
				try
				{
					await this.saveSettings();
				}
				catch (error)
				{
					this.raiseSaveRefusal([error]);
				}
				this.hideSettings();
			}
			catch (error)
			{
				// The required-fields case is already flagged inline; everything else must be voiced,
				// including plain Error instances that carry no server error collection.
				if (error?.required !== true)
				{
					const message = error?.errors?.[0]?.message
						?? this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_SAVE_ERROR');
					MessageBox.alert(Text.encode(message));
				}
			}
			finally
			{
				this.isSaving = false;
			}
		},
	},
	template: `
		<NodeSettingsLayout
			:isLoading="isLoading"
			:isSaving="isSaving"
			:isShown="isShown"
			@close="onClose"
		>
			<template #header>
				<slot
					name="header"
					:block="block"
					:title="nodeSettings?.title"
					:moreMenuItems="moreMenuItems"
					:onDeletedBlock="onClose"
				/>
			</template>

			<template #tabs>
				<EditorChartTabs
					v-model="selectedTabId"
					:tabs="tabs"
				/>
			</template>

			<template #data-inspector-toggle>
				<slot name="data-inspector-toggle" />
			</template>

			<template #content>
				<KeepAlive>
					<component
						:is="tabs.get(this.selectedTabId).content"
					/>
				</KeepALive>
			</template>

			<template #actions>
				<SaveSettingsButton
					v-if="!isWriteLocked"
					:isSaving="isSaving"
					:isDisabled="isResolvingActionPrefill"
					:data-testid="$testId('complexNodeSettingsSave')"
					@click="onSave"
				/>
				<CancelSettingsButton
					:data-testid="$testId('complexNodeSettingsDiscard')"
					@click="onClose"
				/>
			</template>
		</NodeSettingsLayout>
	`,
};
