import { Type, Runtime, Event, Dom } from 'main.core';
import { LiveAnnouncer } from 'ui.a11y';
import { Chip, ChipDesign, ChipSize } from 'ui.system.chip.vue';
import { Text2Xs } from 'ui.system.typography.vue';
import { BInput, InputSize, InputDesign } from 'ui.system.input.vue';
import { Button as UiButton, AirButtonStyle, ButtonSize } from 'ui.vue3.components.button';
import { Popup } from 'ui.vue3.components.popup';
import { BMenu, type MenuOptions } from 'ui.system.menu.vue';

import { useLoc } from '../../../../shared/composables';

import { SourceList } from './source-list';
import {
	loadFunctionItems,
	getSystemVariableItems,
	getDocumentFieldItems,
	collectSchemaSourceItems,
	type NodeContext,
	type SourceItem,
} from './expression-sources';
import {
	assembleFormula,
	buildPreview,
	parseExpression,
	describeFormulaParts,
	CALC_OP,
	CALC_OPERATIONS,
	PREVIEW_KIND,
	PREVIEW_WARNING,
} from './formula-assembler';
import {
	getApplicableModifiers,
	isSourceTypeKnown,
	findModifierById,
	applyModifier,
	MODIFIERS,
	type SourceTypes,
} from './modifier-catalog';
import { calculatePopupHeightBelow, calculatePopupShiftUp, calculatePopupWidth } from './popup-fit';

import './style.css';

export type ExpressionBuilderMode = 'functions' | 'calculator' | 'modification';

export const EXPRESSION_BUILDER_MODES: { [key: string]: ExpressionBuilderMode } = Object.freeze({
	functions: 'functions',
	calculator: 'calculator',
	modification: 'modification',
});

// Where an in-window source pick lands: a calculator operand or the modification source.
type PickTarget = 'A' | 'B' | 'modifier' | null;

// The popup always opens below its trigger, never flips up, and main.popup shifts it left off
// the right edge on its own. forceBindPosition lets every re-fit recompute the placement.
const POPUP_BIND_OPTIONS = Object.freeze({
	position: 'bottom',
	forceBindPosition: true,
});

type ModeItem = {
	id: ExpressionBuilderMode,
	title: string,
};

type Section = {
	id: string,
	title: string,
	items: Array<SourceItem>,
};

function matchModifierId(modifierText: ?string): ?string
{
	if (!Type.isStringFilled(modifierText))
	{
		return null;
	}

	const normalized = modifierText.trim().toLowerCase();
	const modifier = MODIFIERS.find(
		(item) => item.id === normalized || item.nameInCode.toLowerCase() === normalized,
	);

	return modifier?.id ?? null;
}

// @vue/component
export const ExpressionBuilder = {
	name: 'ExpressionBuilder',
	components: { Popup, Chip, UiButton, BInput, BMenu, SourceList, BxText2Xs: Text2Xs },
	props:
	{
		bindElement:
		{
			type: Object,
			default: null,
		},
		initialValue:
		{
			type: String,
			default: '',
		},
		nodeContext:
		{
			type: Object,
			default: (): NodeContext => ({}),
		},
	},
	emits: ['apply', 'close'],
	setup(): Object
	{
		const { getMessage } = useLoc();

		return {
			getMessage,
			ChipSize,
			InputSize,
			InputDesign,
			AirButtonStyle,
			ButtonSize,
			EXPRESSION_BUILDER_MODES,
			CALC_OP,
		};
	},
	data(): {
		currentMode: ExpressionBuilderMode,
		operandA: string,
		operandB: string,
		operationId: string,
		modifierSource: string,
		modifierSourceTypes: SourceTypes,
		modifierId: ?string,
		pickingFor: PickTarget,
		functionItems: Array<SourceItem>,
		systemItems: Array<SourceItem>,
		schemaItems: Array<SourceItem>,
		documentItems: Array<SourceItem>,
		isLoadingFunctions: boolean,
		isLoadingSources: boolean,
		hasFunctionsError: boolean,
		isOperationMenuShown: boolean,
		}
	{
		return {
			currentMode: EXPRESSION_BUILDER_MODES.functions,
			operandA: '',
			operandB: '',
			operationId: CALC_OP.add,
			modifierSource: '',
			modifierSourceTypes: { type: null, baseType: null },
			modifierId: null,
			pickingFor: null,
			functionItems: [],
			systemItems: [],
			schemaItems: [],
			documentItems: [],
			isLoadingFunctions: false,
			isLoadingSources: false,
			hasFunctionsError: false,
			isOperationMenuShown: false,
		};
	},
	computed:
	{
		modes(): Array<ModeItem>
		{
			return [
				{
					id: EXPRESSION_BUILDER_MODES.functions,
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODE_FUNCTIONS'),
				},
				{
					id: EXPRESSION_BUILDER_MODES.calculator,
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODE_CALCULATOR'),
				},
				{
					id: EXPRESSION_BUILDER_MODES.modification,
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODE_MODIFICATION'),
				},
			];
		},
		operations(): Array<{ id: string, title: string }>
		{
			return CALC_OPERATIONS.map((operation) => ({
				id: operation.id,
				title: this.getMessage(operation.labelKey),
			}));
		},
		currentOperationTitle(): string
		{
			const operation = this.operations.find((item) => item.id === this.operationId);

			return operation ? operation.title : '';
		},
		operationMenuOptions(): MenuOptions
		{
			return {
				bindElement: this.$refs.operationAnchor,
				width: 220,
				// main.popup always gives the container role="dialog", so the menu needs its own name.
				ariaLabel: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OP_MENU_LABEL'),
				// The menu is a popup of its own in document.body, outside the window container the
				// window trap loops Tab inside, so without a trap around the menu itself its items
				// are unreachable from the keyboard. Closing it returns the focus to the button.
				// initialFocus: true is the first item; FocusTrap reads any string as a selector,
				// so the named 'first-tabbable' would fall back to focusing the container.
				focusTrap: {
					initialFocus: true,
					restoreFocus: () => this.getButtonElement('operationButton'),
				},
				autoHideHandler: this.shouldOperationMenuAutoHide,
				items: this.operations.map((operation) => ({
					title: operation.title,
					onClick: () => this.selectOperation(operation.id),
				})),
			};
		},
		functionSections(): Array<Section>
		{
			return [{ id: 'functions', title: '', items: this.functionItems }];
		},
		// A load failure is told apart from a portal without functions: the list must not pass an
		// empty result off as the answer when it never got one.
		functionsErrorText(): string
		{
			return this.hasFunctionsError
				? this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_FUNCTIONS_LOAD_ERROR')
				: '';
		},
		sourceSections(): Array<Section>
		{
			return [
				{
					id: 'documents',
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_SOURCE_SECTION_DOCUMENT'),
					items: this.documentItems,
				},
				{
					id: 'schema',
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_SOURCE_SECTION_SCHEMA'),
					items: this.schemaItems,
				},
				{
					id: 'system',
					title: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_SOURCE_SECTION_SYSTEM'),
					items: this.systemItems,
				},
			].filter((section) => Type.isArrayFilled(section.items));
		},
		isRoundOperation(): boolean
		{
			return this.operationId === CALC_OP.round;
		},
		secondOperandLabel(): string
		{
			return this.isRoundOperation
				? this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_N')
				: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_B');
		},
		canApplyCalculator(): boolean
		{
			return Type.isStringFilled(this.operandA.trim()) && Type.isStringFilled(this.operandB.trim());
		},
		assembledFormula(): string
		{
			return assembleFormula(this.operationId, [this.operandA.trim(), this.operandB.trim()]);
		},
		preview(): Object
		{
			return buildPreview([this.operandA.trim(), this.operandB.trim()], this.operationId);
		},
		previewText(): string
		{
			if (this.preview.kind === PREVIEW_KIND.dependsOnData)
			{
				return this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_PREVIEW_DEPENDS');
			}

			if (this.preview.kind === PREVIEW_KIND.warning)
			{
				return this.preview.code === PREVIEW_WARNING.divByZero
					? this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_WARNING_DIV_ZERO')
					: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_WARNING_NAN');
			}

			return this.getMessage(
				'BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_PREVIEW_RESULT',
				{ '#VALUE#': String(this.preview.value) },
			);
		},
		isPreviewWarning(): boolean
		{
			return this.preview.kind === PREVIEW_KIND.warning;
		},
		/**
		 * A guaranteed runtime error, so it is the only warning that blocks Apply: buildPreview
		 * raises div-by-zero for numeric literals only (any source-reference operand short-circuits
		 * to depends-on-data). not-a-number must NOT block — such an operand may well be a runtime
		 * numeric expression the preview cannot evaluate.
		 */
		isLiteralDivisionByZero(): boolean
		{
			return this.preview.kind === PREVIEW_KIND.warning
				&& this.preview.code === PREVIEW_WARNING.divByZero;
		},
		hasSelectedSource(): boolean
		{
			return Type.isStringFilled(this.modifierSource);
		},
		/**
		 * Where a source pick lands right now. Modification opens on the source list, so the pick
		 * target is implied there; both the list and the pick handler must read this one value.
		 */
		pickTarget(): PickTarget
		{
			if (this.pickingFor !== null)
			{
				return this.pickingFor;
			}

			const isModification = this.currentMode === EXPRESSION_BUILDER_MODES.modification;

			return (isModification && !this.hasSelectedSource) ? 'modifier' : null;
		},
		isPickingModifierSource(): boolean
		{
			return this.pickTarget === 'modifier';
		},
		modifierList(): Array<Object>
		{
			return this.hasSelectedSource ? getApplicableModifiers(this.modifierSourceTypes) : [];
		},
		showModifierWarning(): boolean
		{
			return this.hasSelectedSource && !isSourceTypeKnown(this.modifierSourceTypes);
		},
		noModifiersForType(): boolean
		{
			return this.hasSelectedSource
				&& isSourceTypeKnown(this.modifierSourceTypes)
				&& this.modifierList.length === 0;
		},
		selectedModifier(): ?Object
		{
			return findModifierById(this.modifierId);
		},
		modifierExpression(): string
		{
			return (this.hasSelectedSource && this.selectedModifier)
				? applyModifier(this.modifierSource, this.selectedModifier.wire)
				: '';
		},
		currentFormula(): string
		{
			if (this.currentMode === EXPRESSION_BUILDER_MODES.calculator && this.canApplyCalculator)
			{
				return this.assembledFormula;
			}

			if (this.currentMode === EXPRESSION_BUILDER_MODES.modification && this.modifierExpression)
			{
				return this.modifierExpression;
			}

			return this.initialValue ?? '';
		},
		formulaParts(): Array<{ type: string, text: string }>
		{
			return describeFormulaParts(this.currentFormula);
		},
		hasFormulaParts(): boolean
		{
			return this.formulaParts.length > 0;
		},
		canApplyCurrent(): boolean
		{
			if (this.currentMode === EXPRESSION_BUILDER_MODES.calculator)
			{
				return this.canApplyCalculator && !this.isLiteralDivisionByZero;
			}

			if (this.currentMode === EXPRESSION_BUILDER_MODES.modification)
			{
				return Type.isStringFilled(this.modifierExpression);
			}

			return false;
		},
		popupOptions(): Object
		{
			return {
				id: 'bizprocdesigner-expression-builder-popup',
				ariaLabel: this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_DIALOG_LABEL'),
				// Explicit trap: the portal setting that would turn it on by default is off outside
				// dev environments. Focus returns to the trigger on close; the apply path opts out
				// of the return (see suppressFocusRestore).
				focusTrap: {
					initialFocus: 'container',
					restoreFocus: this.bindElement,
				},
				// Rendered in document.body (default targetContainer) so the narrow, overflow:hidden
				// settings panel cannot clip it; the viewport is then the whole window.
				bindElement: this.bindElement,
				width: calculatePopupWidth({ viewportWidth: window.innerWidth }),
				autoHide: true,
				closeByEsc: true,
				cacheable: false,
				padding: 0,
				angle: true,
				// position:fixed container (main.popup setFixed) keeps the popup out of document
				// flow, so placing it low on the page does not grow document.scrollHeight and no
				// page scrollbar appears. The editor is a full-viewport SPA (page not scrolled), so
				// viewport coords == doc coords and the getBoundingClientRect-based height calc
				// stays correct.
				fixed: true,
				bindOptions: POPUP_BIND_OPTIONS,
				autoHideHandler: this.shouldAutoHide,
			};
		},
	},
	watch:
	{
		previewText(text: string): void
		{
			if (this.canApplyCalculator)
			{
				this.announcePreview(text);
			}
		},
		showModifierWarning(shown: boolean): void
		{
			if (shown)
			{
				LiveAnnouncer.announce(
					this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODIFICATION_UNKNOWN_TYPE_WARNING'),
				);
			}
		},
		// Every state that re-creates the calculator buttons or changes what they announce, see
		// syncButtonsAria.
		currentMode: 'scheduleButtonsAriaSync',
		pickTarget(target: PickTarget): void
		{
			this.scheduleButtonsAriaSync();

			// Entering the source list is what the sources are collected for, see ensureSourcesLoaded.
			if (target !== null)
			{
				void this.ensureSourcesLoaded();
			}
		},
		secondOperandLabel: 'scheduleButtonsAriaSync',
		isOperationMenuShown: 'scheduleButtonsAriaSync',
	},
	created(): void
	{
		this.prefillFromValue(this.initialValue);
		this.isDestroyed = false;
		// Not in data(): a promise is no part of the render state, see ensureSourcesLoaded.
		this.sourcesPromise = null;
		this.onWindowResize = Runtime.debounce(this.scheduleReposition, 100, this);
		// Debounced: the preview changes on every keystroke, one announcement per pause is enough.
		// Runtime.debounce gives no cancel, so a pending call is dropped by the flag instead —
		// after the window is closed the announcement would read out a stale preview.
		this.announcePreview = Runtime.debounce((text: string) => {
			if (!this.isDestroyed)
			{
				LiveAnnouncer.announce(text);
			}
		}, 400, this);
		void this.loadFunctions();
	},
	mounted(): void
	{
		Event.bind(window, 'resize', this.onWindowResize);
		this.scheduleReposition();
		this.syncButtonsAria();
	},
	beforeUnmount(): void
	{
		this.isDestroyed = true;
		Event.unbind(window, 'resize', this.onWindowResize);
	},
	methods:
	{
		scheduleReposition(): void
		{
			void this.$nextTick(() => {
				// Size first, place second: main.popup reads the popup height inside
				// adjustPosition(), so the height must already be on the element by then.
				this.applyViewportFit();
				this.adjustPopupPosition();
			});
		},
		/**
		 * Sizes the popup to what the window leaves around its trigger: the whole height below it
		 * less the margin from the edge, and a width a narrow window can hold. Lifts the popup up
		 * when the minimum height would take its footer past the bottom edge.
		 *
		 * Geometry-only: content never changes it, so the window keeps its size across modes and
		 * main.popup places the popup by the height it already has.
		 */
		applyViewportFit(): void
		{
			const rootEl = this.$refs.root;
			if (!rootEl || !Type.isDomNode(this.bindElement))
			{
				return;
			}

			const triggerBottom = this.bindElement.getBoundingClientRect().bottom;
			const viewportHeight = window.innerHeight;
			const chromeHeight = this.getPopupChromeHeight(rootEl);
			const height = calculatePopupHeightBelow({ triggerBottom, viewportHeight });

			Dom.style(rootEl, '--eb-height', `${Math.max(0, height - chromeHeight)}px`);

			const popupInstance = this.$refs.popup?.getPopupInstance?.();
			popupInstance?.setWidth(calculatePopupWidth({ viewportWidth: window.innerWidth }));
			popupInstance?.setOffset({
				offsetTop: -calculatePopupShiftUp({ triggerBottom, viewportHeight, popupHeight: height }),
			});
		},
		// Borders of main.popup's own container: our height sits on the content root, the window
		// budget applies to the container around it.
		getPopupChromeHeight(rootEl: HTMLElement): number
		{
			const containerEl = this.$refs.popup?.getPopupInstance?.()?.getPopupContainer?.();

			return containerEl ? Math.max(0, containerEl.offsetHeight - rootEl.offsetHeight) : 0;
		},
		/**
		 * Decides whether an outside click closes the builder (true hides it, see main.popup
		 * handleAutoHide). Everything the builder opens on top of itself (the operation menu, the
		 * HR selector) is a popup of its own in document.body, so without this a click on a menu
		 * item counts as a click outside the builder and closes it mid-interaction.
		 */
		shouldAutoHide({ target }: MouseEvent): boolean
		{
			const containerEl = this.$refs.popup?.getPopupInstance?.()?.getPopupContainer?.();
			if (!containerEl || !Type.isDomNode(target))
			{
				return true;
			}

			if (containerEl === target || containerEl.contains(target))
			{
				return false;
			}

			// Any popup layer, ours or one opened from it: main.popup gives them all this class.
			return target.closest('.popup-window') === null;
		},
		adjustPopupPosition(): void
		{
			this.$refs.popup?.getPopupInstance?.()?.adjustPosition(POPUP_BIND_OPTIONS);
		},
		/**
		 * UiButton builds its native button imperatively, so attributes put on the component in the
		 * template never reach it: they are written straight to the button elements. The whole
		 * markup is a slot of Popup, so this component itself never re-renders and cannot rely on
		 * updated(): every relevant state calls this through scheduleButtonsAriaSync.
		 *
		 * aria-haspopup is "dialog" because ui.system.menu renders a popup with role="dialog" and
		 * plain buttons inside, not a role="menu" list.
		 */
		syncButtonsAria(): void
		{
			const operationEl = this.getButtonElement('operationButton');
			Dom.attr(operationEl, 'aria-haspopup', 'dialog');
			Dom.attr(operationEl, 'aria-expanded', this.isOperationMenuShown ? 'true' : 'false');

			// Both source buttons carry the same text, so each one is named after its own operand.
			Dom.attr(
				this.getButtonElement('pickSourceA'),
				'aria-label',
				this.pickSourceLabel(this.getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_A')),
			);
			Dom.attr(
				this.getButtonElement('pickSourceB'),
				'aria-label',
				this.pickSourceLabel(this.secondOperandLabel),
			);
		},
		scheduleButtonsAriaSync(): void
		{
			void this.$nextTick(this.syncButtonsAria);
		},
		getButtonElement(ref: string): ?HTMLElement
		{
			return this.$refs[ref]?.button?.getContainer?.() ?? null;
		},
		pickSourceLabel(operandLabel: string): string
		{
			return this.getMessage(
				'BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_PICK_SOURCE_ARIA',
				{ '#OPERAND#': operandLabel },
			);
		},
		/**
		 * Outside click closes the operation menu, as the default handler of ui.system.menu does,
		 * but the focus stays where the click landed: the menu trap would otherwise pull it back to
		 * the operation button, off the control the user has just clicked.
		 */
		shouldOperationMenuAutoHide({ target }: MouseEvent): boolean
		{
			const popupInstance = this.$refs.operationMenu?.menu?.getPopup?.();
			const containerEl = popupInstance?.getPopupContainer?.();
			if (containerEl && Type.isDomNode(target) && (containerEl === target || containerEl.contains(target)))
			{
				return false;
			}

			popupInstance?.getFocusTrap?.()?.setRestoreFocus(false);

			return true;
		},
		// The applied value lands in the target field, which takes the focus itself
		// (see insertExpression), so the popup must not pull it back to the trigger on close.
		suppressFocusRestore(): void
		{
			this.$refs.popup?.getPopupInstance?.()?.getFocusTrap?.()?.setRestoreFocus(false);
		},
		focusSourceSearch(): void
		{
			void this.$nextTick(() => {
				this.$refs.sourceList?.focusSearch();
			});
		},
		// Leaving the source list drops the focused row from the DOM: put the focus on the control
		// that received the pick, so it does not fall back to the body.
		focusPickTarget(target: PickTarget): void
		{
			void this.$nextTick(() => {
				switch (target)
				{
					case 'A':
						this.$refs.operandA?.focus();
						break;
					case 'B':
						this.$refs.operandB?.focus();
						break;
					case 'modifier':
						this.$refs.sourceValue?.focus();
						break;
					default:
						break;
				}
			});
		},
		async loadFunctions(): Promise<void>
		{
			this.isLoadingFunctions = true;
			this.hasFunctionsError = false;
			try
			{
				this.functionItems = await loadFunctionItems();
			}
			catch
			{
				// The reason is already in the console (see loadFunctionItems); here it only has to
				// become a state the list can show instead of a plain "nothing found".
				this.hasFunctionsError = true;
			}
			finally
			{
				this.isLoadingFunctions = false;
			}
		},
		/**
		 * Sources are collected on the first entry into the source list, not when the window opens:
		 * it starts in Functions mode, while collecting walks the diagram ancestors and, on a cold
		 * cache, fetches the document fields. Memoized by the promise, so re-entering the list
		 * neither re-walks nor re-fetches, and a pick right after the entry waits for the same load.
		 */
		async ensureSourcesLoaded(): Promise<void>
		{
			this.sourcesPromise ??= this.loadSources();

			await this.sourcesPromise;
		},
		async loadSources(): Promise<void>
		{
			this.systemItems = getSystemVariableItems(this.getMessage);
			this.schemaItems = collectSchemaSourceItems(this.nodeContext);

			const documentItems = getDocumentFieldItems();
			if (documentItems instanceof Promise)
			{
				this.isLoadingSources = true;
				try
				{
					this.documentItems = await documentItems;
				}
				finally
				{
					this.isLoadingSources = false;
				}
			}
			else
			{
				this.documentItems = documentItems;
			}
		},
		prefillFromValue(value: string): void
		{
			const parsed = parseExpression(value);

			if (parsed.kind === 'reference' && parsed.modifier)
			{
				this.currentMode = EXPRESSION_BUILDER_MODES.modification;
				this.modifierSource = `{=${parsed.object}:${parsed.field}}`;
				this.modifierSourceTypes = { type: null, baseType: null };
				this.modifierId = matchModifierId(parsed.modifier);
			}
			else if (parsed.kind === 'arithmetic' && parsed.operationId)
			{
				this.currentMode = EXPRESSION_BUILDER_MODES.calculator;
				this.operandA = parsed.operandA;
				this.operandB = parsed.operandB;
				this.operationId = parsed.operationId;
			}
		},
		modeDesign(modeId: ExpressionBuilderMode): string
		{
			return this.currentMode === modeId ? ChipDesign.OutlineAccent2 : ChipDesign.Outline;
		},
		modifierDesign(modifierId: string): string
		{
			return this.modifierId === modifierId ? ChipDesign.OutlineAccent2 : ChipDesign.Outline;
		},
		partClass(part: { type: string }): Array<string>
		{
			return ['bizprocdesigner-expression-builder__part', `--${part.type}`];
		},
		selectMode(modeId: ExpressionBuilderMode): void
		{
			this.currentMode = modeId;
			this.pickingFor = null;
		},
		selectOperation(operationId: string): void
		{
			this.operationId = operationId;
			this.isOperationMenuShown = false;
		},
		selectModifier(modifierId: string): void
		{
			this.modifierId = modifierId;
		},
		startPicking(target: PickTarget): void
		{
			this.pickingFor = target;
			this.focusSourceSearch();
		},
		cancelPicking(): void
		{
			const target = this.pickTarget;
			this.pickingFor = null;
			this.focusPickTarget(target);
		},
		applyPickedSource(item: SourceItem): void
		{
			const target = this.pickTarget;

			switch (target)
			{
				case 'A':
					this.operandA = item.value;
					break;
				case 'B':
					this.operandB = item.value;
					break;
				case 'modifier':
					this.modifierSource = item.value;
					this.modifierSourceTypes = { type: item.type ?? null, baseType: item.baseType ?? null };
					this.modifierId = null;
					break;
				default:
					break;
			}

			this.pickingFor = null;
			this.focusPickTarget(target);
		},
		handleSourceSelect(item: SourceItem): void
		{
			this.applyPickedSource(item);
		},
		applyFunction(item: SourceItem): void
		{
			if (Type.isStringFilled(item?.value))
			{
				this.suppressFocusRestore();
				this.$emit('apply', item.value);
			}
		},
		handleApply(): void
		{
			if (this.currentMode === EXPRESSION_BUILDER_MODES.calculator && this.canApplyCurrent)
			{
				this.suppressFocusRestore();
				this.$emit('apply', this.assembledFormula);

				return;
			}

			if (this.currentMode === EXPRESSION_BUILDER_MODES.modification && this.modifierExpression)
			{
				this.suppressFocusRestore();
				this.$emit('apply', this.modifierExpression);
			}
		},
		handleClose(): void
		{
			this.$emit('close');
		},
	},
	template: `
		<Popup ref="popup" :options="popupOptions" @close="handleClose">
			<div
				ref="root"
				class="bizprocdesigner-expression-builder"
				data-testid="bizprocdesigner-expression-builder"
			>
				<div
					v-if="hasFormulaParts"
					class="bizprocdesigner-expression-builder__formula"
					data-testid="bizprocdesigner-expression-builder-formula"
				>
					<span
						v-for="(part, index) in formulaParts"
						:key="index"
						:class="partClass(part)"
					>{{ part.text }}</span>
				</div>
				<div
					class="bizprocdesigner-expression-builder__modes"
					role="group"
					:aria-label="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODES_GROUP_LABEL')"
					data-testid="bizprocdesigner-expression-builder-modes"
				>
					<Chip
						v-for="mode in modes"
						:key="mode.id"
						:text="mode.title"
						:size="ChipSize.Md"
						:design="modeDesign(mode.id)"
						role="button"
						:aria-pressed="currentMode === mode.id"
						:data-testid="'bizprocdesigner-expression-builder-mode-' + mode.id"
						@click="selectMode(mode.id)"
						@keydown.space.prevent="selectMode(mode.id)"
					/>
				</div>
				<div class="bizprocdesigner-expression-builder__body">
					<div
						v-if="currentMode === EXPRESSION_BUILDER_MODES.functions"
						class="bizprocdesigner-expression-builder__mode-body"
						data-testid="bizprocdesigner-expression-builder-panel-functions"
					>
						<BxText2Xs tag="p" className="bizprocdesigner-expression-builder__hint">
							{{ getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_FUNCTIONS_HINT') }}
						</BxText2Xs>
						<SourceList
							:sections="functionSections"
							:loading="isLoadingFunctions"
							:error="functionsErrorText"
							:searchPlaceholder="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_FUNCTIONS_SEARCH_PLACEHOLDER')"
							data-testid="bizprocdesigner-expression-builder-function-list"
							@select="applyFunction"
						/>
					</div>
					<div
						v-else-if="currentMode === EXPRESSION_BUILDER_MODES.calculator"
						class="bizprocdesigner-expression-builder__mode-body"
						data-testid="bizprocdesigner-expression-builder-panel-calculator"
					>
						<SourceList
							v-if="pickingFor === 'A' || pickingFor === 'B'"
							ref="sourceList"
							:sections="sourceSections"
							:loading="isLoadingSources"
							:searchPlaceholder="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_SOURCE_SEARCH_PLACEHOLDER')"
							showBack
							data-testid="bizprocdesigner-expression-builder-source-list"
							@select="handleSourceSelect"
							@back="cancelPicking"
						/>
						<template v-else>
							<div class="bizprocdesigner-expression-builder__operand">
								<BInput
									ref="operandA"
									v-model="operandA"
									:size="InputSize.Sm"
									:design="InputDesign.Grey"
									:label="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_A')"
									:ariaLabel="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_A')"
									:placeholder="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_PLACEHOLDER')"
									stretched
									data-testid="bizprocdesigner-expression-builder-operand-a"
								/>
								<UiButton
									ref="pickSourceA"
									:text="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_PICK_SOURCE')"
									:size="ButtonSize.EXTRA_SMALL"
									:style="AirButtonStyle.PLAIN_ACCENT"
									:dataset="{ testid: 'bizprocdesigner-expression-builder-pick-source-a' }"
									@click="startPicking('A')"
								/>
							</div>
							<div class="bizprocdesigner-expression-builder__operation">
								<div ref="operationAnchor" class="bizprocdesigner-expression-builder__operation-select">
									<UiButton
										ref="operationButton"
										:text="currentOperationTitle"
										:size="ButtonSize.SMALL"
										:style="AirButtonStyle.OUTLINE"
										dropdown
										wide
										:dataset="{ testid: 'bizprocdesigner-expression-builder-operation' }"
										@click="isOperationMenuShown = true"
									/>
								</div>
								<BMenu
									v-if="isOperationMenuShown"
									ref="operationMenu"
									:options="operationMenuOptions"
									@close="isOperationMenuShown = false"
								/>
							</div>
							<div class="bizprocdesigner-expression-builder__operand">
								<BInput
									ref="operandB"
									v-model="operandB"
									:size="InputSize.Sm"
									:design="InputDesign.Grey"
									:label="secondOperandLabel"
									:ariaLabel="secondOperandLabel"
									:placeholder="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_OPERAND_PLACEHOLDER')"
									stretched
									data-testid="bizprocdesigner-expression-builder-operand-b"
								/>
								<UiButton
									v-if="!isRoundOperation"
									ref="pickSourceB"
									:text="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CALC_PICK_SOURCE')"
									:size="ButtonSize.EXTRA_SMALL"
									:style="AirButtonStyle.PLAIN_ACCENT"
									:dataset="{ testid: 'bizprocdesigner-expression-builder-pick-source-b' }"
									@click="startPicking('B')"
								/>
							</div>
							<div
								v-if="canApplyCalculator"
								class="bizprocdesigner-expression-builder__preview"
								:class="{ '--warning': isPreviewWarning }"
								data-testid="bizprocdesigner-expression-builder-preview"
							>
								<BxText2Xs tag="p" className="bizprocdesigner-expression-builder__preview-text">
									{{ previewText }}
								</BxText2Xs>
							</div>
						</template>
					</div>
					<div
						v-else
						class="bizprocdesigner-expression-builder__mode-body"
						data-testid="bizprocdesigner-expression-builder-panel-modification"
					>
						<SourceList
							v-if="isPickingModifierSource"
							ref="sourceList"
							:sections="sourceSections"
							:loading="isLoadingSources"
							:searchPlaceholder="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_SOURCE_SEARCH_PLACEHOLDER')"
							:showBack="hasSelectedSource"
							data-testid="bizprocdesigner-expression-builder-source-list"
							@select="handleSourceSelect"
							@back="cancelPicking"
						/>
						<template v-else>
							<button
								ref="sourceValue"
								type="button"
								class="bizprocdesigner-expression-builder__source-value"
								:aria-label="getMessage(
									'BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODIFICATION_CHANGE_SOURCE_ARIA',
									{ '#SOURCE#': modifierSource },
								)"
								:title="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODIFICATION_CHANGE_SOURCE')"
								data-testid="bizprocdesigner-expression-builder-source-value"
								@click="startPicking('modifier')"
							>
								<BxText2Xs tag="span">{{ modifierSource }}</BxText2Xs>
							</button>
							<div
								v-if="showModifierWarning"
								class="bizprocdesigner-expression-builder__warning"
								data-testid="bizprocdesigner-expression-builder-warning"
							>
								<BxText2Xs tag="p" className="bizprocdesigner-expression-builder__warning-text">
									{{ getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODIFICATION_UNKNOWN_TYPE_WARNING') }}
								</BxText2Xs>
							</div>
							<div
								v-if="modifierList.length > 0"
								class="bizprocdesigner-expression-builder__operations"
								role="group"
								:aria-label="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODIFIERS_GROUP_LABEL')"
								data-testid="bizprocdesigner-expression-builder-modifiers"
							>
								<Chip
									v-for="modifier in modifierList"
									:key="modifier.id"
									:text="getMessage(modifier.labelKey)"
									:size="ChipSize.Md"
									:design="modifierDesign(modifier.id)"
									role="button"
									:aria-pressed="modifierId === modifier.id"
									:data-testid="'bizprocdesigner-expression-builder-modifier-' + modifier.id"
									@click="selectModifier(modifier.id)"
									@keydown.space.prevent="selectModifier(modifier.id)"
								/>
							</div>
							<BxText2Xs
								v-else-if="noModifiersForType"
								tag="p"
								className="bizprocdesigner-expression-builder__hint"
								data-testid="bizprocdesigner-expression-builder-no-modifiers"
							>
								{{ getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_MODIFICATION_NO_MODIFIERS') }}
							</BxText2Xs>
						</template>
					</div>
				</div>
				<div
					class="bizprocdesigner-expression-builder__footer"
					data-testid="bizprocdesigner-expression-builder-footer"
				>
					<UiButton
						v-if="currentMode !== EXPRESSION_BUILDER_MODES.functions"
						:text="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_APPLY')"
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.FILLED"
						:disabled="!canApplyCurrent"
						:dataset="{ testid: 'bizprocdesigner-expression-builder-apply' }"
						@click="handleApply"
					/>
					<UiButton
						:text="getMessage('BIZPROCDESIGNER_EDITOR_EXPRESSION_BUILDER_CANCEL')"
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.PLAIN_NO_ACCENT"
						:dataset="{ testid: 'bizprocdesigner-expression-builder-cancel' }"
						@click="handleClose"
					/>
				</div>
			</div>
		</Popup>
	`,
};
