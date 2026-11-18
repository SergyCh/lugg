import { Tag, Text } from 'main.core';
import { MenuManager } from 'main.popup';
import { Icon } from 'ui.icon-set.api.core';
import { BIcon, Outline } from 'ui.icon-set.api.vue';
import { mapActions, mapState } from 'ui.vue3.pinia';

import { CONSTRUCTION_TYPES, NODE_BLOCK_TYPES, useNodeSettingsStore, getAvailableBlockDescriptors } from '../../../../entities/node-settings';
import { useLoc } from '../../../../shared/composables';
import { PORT_TYPES } from '../../../../shared/constants';

import './style.css';

// @vue/component
export const AddConstruction = {
	name: 'AddConstruction',
	components: { BIcon },
	props:
	{
		/** @type TRuleCard */
		ruleCard:
		{
			type: [Object, null],
			default: null,
		},
	},
	setup(): { getMessage: () => string; iconSet: Outline }
	{
		const { getMessage } = useLoc();

		return {
			getMessage,
			iconSet: Outline,
		};
	},
	data(): { isMoreMenuOpen: boolean }
	{
		return {
			isMoreMenuOpen: false,
		};
	},
	created(): void
	{
		// menu instance must stay non-reactive (main.popup Menu)
		this.menu = null;
	},
	beforeUnmount(): void
	{
		this.closeMoreMenu();
	},
	computed:
	{
		...mapState(useNodeSettingsStore, ['nodeSettings', 'currentRule', 'currentSettingsItems', 'hasBaseSettings']),
		/**
		 * All toolbar descriptors split into primary buttons (placement:'button')
		 * and 'more' menu items (placement:'more').
		 */
		allActions(): Array
		{
			const availableBlocks = this.nodeSettings?.availableBlocks ?? {};
			const currentRuleType = this.currentRule?.type ?? '';

			const descriptors = getAvailableBlockDescriptors(availableBlocks, {
				surface: 'rules',
				currentRuleType,
			});

			return descriptors
				.filter((d) => d.toolbar)
				.map((d) => ({
					id: d.toolbar.constructionType,
					type: d.type,
					text: this.getMessage(d.toolbar.labelMessageCode),
					dataset: { testId: d.toolbar.testId },
					className: d.toolbar.className,
					placement: d.toolbar.placement ?? 'button',
				}));
		},
		/**
		 * Primary toolbar buttons — placement:'button' (condition / action / filter / output),
		 * plus the base-settings chip (last, truncated on the mockup 935:82879) when applicable.
		 */
		buttonActions(): Array
		{
			const items = this.allActions.filter((a) => a.placement === 'button');

			// Re-add chip is a primary chip per mockup 935:82879. Hidden when hasBaseSettings (uniqueness).
			// Defense in depth: also require an active input port — base-settings lives only in
			// input-port rules, never in relations. Without this check, switching to a relation
			// port while base-settings exists in rules would still show the re-add item because
			// currentSettingsItems would point to relations (a different collection).
			const baseSettingsAvailable = (this.nodeSettings?.availableBlocks?.[NODE_BLOCK_TYPES.BASE_SETTINGS]?.available) === true;
			const isInputPort = this.currentRule?.type === PORT_TYPES.input;
			if (baseSettingsAvailable && isInputPort && !this.hasBaseSettings)
			{
				items.push({
					id: CONSTRUCTION_TYPES.BASE_SETTINGS,
					type: CONSTRUCTION_TYPES.BASE_SETTINGS,
					text: this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_BASE_SETTINGS_TOOLBAR_ITEM'),
					dataset: { testId: 'complexNodeRuleSettingsToolbarItemBaseSettings' },
					className: 'base-settings',
					placement: 'button',
				});
			}

			return items;
		},
		/**
		 * Items for the three-dot 'more' menu — placement:'more' (e.g. group).
		 */
		moreActions(): Array
		{
			return this.allActions.filter((a) => a.placement === 'more');
		},
	},
	methods:
	{
		...mapActions(useNodeSettingsStore, ['addConstruction', 'addRuleCard']),
		onAddConstruction(actionId: string): void
		{
			// Base-settings re-add: use the first existing rule card, or create one if needed.
			// Uniqueness is enforced by addConstruction (hasBaseSettings guard).
			if (actionId === CONSTRUCTION_TYPES.BASE_SETTINGS)
			{
				const rule = this.currentSettingsItems.get(this.currentRule.id);
				let ruleCard = rule?.ruleCards[0] ?? null;
				if (!ruleCard)
				{
					ruleCard = this.addRuleCard();
				}

				const construction = this.addConstruction(ruleCard, actionId);
				this.scrollToConstruction(construction, ruleCard);

				return;
			}

			// Target card = the LAST group in the list (even a non-empty one),
			// so condition-action-output chains collect into one group via the toolbar chips.
			// A new group is created only when there are none at all; explicit new groups
			// come from the "..." menu "Group" item (onCreateGroup).
			const rule = this.currentSettingsItems.get(this.currentRule.id);
			const lastRuleCard = rule?.ruleCards[rule.ruleCards.length - 1] ?? null;
			const targetCard = lastRuleCard ?? this.addRuleCard();
			const construction = this.addConstruction(targetCard, actionId);
			this.scrollToConstruction(construction, targetCard);
		},
		/**
		 * Handles 'more' menu item click.
		 * Group (type === 'group', no constructionType) calls addRuleCard() only.
		 * Other 'more' items dispatch to onAddConstruction as fallback.
		 */
		onMoreAction(action: Object): void
		{
			if (action.type === 'group')
			{
				this.onCreateGroup();

				return;
			}

			if (action.id)
			{
				this.onAddConstruction(action.id);
			}
		},
		/**
		 * Creates a new empty group (RuleCard) — always a new empty one.
		 */
		onCreateGroup(): void
		{
			const ruleCard = this.addRuleCard();
			this.scrollToRuleCard(ruleCard.id);
		},
		/**
		 * Scrolls to the freshly added construction row so the user lands exactly on the new
		 * block. Falls back to the whole card when there is no construction (e.g. the
		 * base-settings uniqueness guard returned nothing).
		 */
		scrollToConstruction(construction: Object | null, ruleCard: Object | null): void
		{
			const constructionId = construction?.id ?? null;
			if (!constructionId)
			{
				this.scrollToRuleCard(ruleCard?.id);

				return;
			}

			this.scrollIntoLayout(
				`.editor-chart-node-settings-rule-construction[data-id="${CSS.escape(constructionId)}"]`,
			);
		},
		scrollToRuleCard(ruleCardId: string): void
		{
			if (!ruleCardId)
			{
				return;
			}

			this.scrollIntoLayout(
				`.editor-chart-node-settings-rule-card[data-id="${CSS.escape(ruleCardId)}"]`,
			);
		},
		scrollIntoLayout(selector: string): void
		{
			// 'start' + the layout's scroll-padding-top (measured to the pinned header height)
			// lands the new block right below the sticky header, consistently — 'nearest' was
			// unstable, aligning to top or bottom depending on block height vs. viewport.
			this.$nextTick(() => {
				const container = this.$el?.closest('.editor-chart-node-settings-rules-layout');
				container?.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			});
		},
		renderMoreMenuItemContent(action: Object): HTMLElement
		{
			const classes = ['editor-chart-node-settings-add-construction-menu-item'];
			if (action.className)
			{
				classes.push(`--${action.className}`);
			}
			const icon = new Icon({ icon: this.iconSet.PLUS_M, size: 18 }).render();

			return Tag.render`
				<span class="${classes.join(' ')}">${icon}<span>${Text.encode(action.text)}</span></span>
			`;
		},
		onShowMoreMenu({ currentTarget }: PointerEvent): void
		{
			if (this.menu)
			{
				this.closeMoreMenu();

				return;
			}

			this.menu = MenuManager.create({
				id: 'add-construction-more-menu',
				bindElement: currentTarget,
				items: this.moreActions.map((action) => ({
					id: String(action.type),
					html: this.renderMoreMenuItemContent(action),
					dataset: action.dataset?.testId ? { testId: action.dataset.testId } : null,
					onclick: () => {
						this.closeMoreMenu();
						this.onMoreAction(action);
					},
				})),
				closeByEsc: true,
				autoHide: true,
				cacheable: false,
				events: {
					onClose: () => {
						this.isMoreMenuOpen = false;
						this.menu = null;
					},
				},
			});
			this.isMoreMenuOpen = true;
			this.menu.show();
		},
		closeMoreMenu(): void
		{
			this.menu?.close();
		},
	},
	template: `
		<div
			class="editor-chart-node-settings-add-construction-toolbar"
			:data-test-id="$testId('complexNodeRuleSettingsAddConstructionToolbar')"
		>
			<button
				v-for="action in buttonActions"
				type="button"
				class="editor-chart-node-settings-add-construction-toolbar__item"
				:class="'--' + action.className"
				:key="action.id"
				:data-test-id="action.dataset && action.dataset.testId"
				@click="onAddConstruction(action.id)"
			>
				<BIcon
					:name="iconSet.PLUS_M"
					:size="16"
				/>
				<span>{{ action.text }}</span>
			</button>

			<button
				v-if="moreActions.length > 0"
				type="button"
				class="editor-chart-node-settings-add-construction-toolbar__more-trigger"
				:aria-label="getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_TOOLBAR_MORE_ARIA_LABEL')"
				aria-haspopup="true"
				:aria-expanded="isMoreMenuOpen"
				:data-test-id="$testId('complexNodeRuleSettingsToolbarMoreTrigger')"
				@click="onShowMoreMenu"
			>
				<BIcon
					:name="iconSet.MORE_M"
					:size="24"
				/>
			</button>
		</div>
	`,
};
