import { BIcon, Outline } from 'ui.icon-set.api.vue';

import { useLoc } from '../../../../shared/composables';

import { CONSTRUCTION_TYPES, CONSTRUCTION_GROUPS } from '../../constants/index';
import { type Construction, type TRuleCard } from '../../types';

import './style.css';

type GroupedConstructions = {
	'base-settings': Array<Construction>,
	conditions: Array<Construction>,
	actions: Array<Construction>,
	filters: Array<Construction>,
	outputs: Array<Construction>,
};

// @vue/component
export const RuleCard = {
	name: 'RuleCard',
	components: { BIcon },
	props:
	{
		/** @type TRuleCard */
		ruleCard:
		{
			type: Object,
			required: true,
		},
	},
	emits: ['addConstruction', 'renameRuleCard'],
	setup(): {...}
	{
		const { getMessage } = useLoc();

		return {
			getMessage,
			iconColor: 'var(--ui-color-palette-gray-50)',
			iconSet: Outline,
		};
	},
	data(): { isRenaming: boolean, draftTitle: string }
	{
		return {
			isRenaming: false,
			draftTitle: '',
		};
	},
	computed:
	{
		conditionSet(): Set<string>
		{
			return new Set(Object.values(CONSTRUCTION_TYPES.CONDITION));
		},
		groupedConstructions(): GroupedConstructions
		{
			return this.ruleCard.constructions.reduce((acc, construction) => {
				// base-settings must appear first; it gets its own group so the
				// slot name matches the CSS modifier and the add-button is suppressed.
				if (construction.type === CONSTRUCTION_TYPES.BASE_SETTINGS)
				{
					return {
						...acc,
						'base-settings': [...(acc['base-settings'] ?? []), construction],
					};
				}

				if (this.conditionSet.has(construction.type))
				{
					return {
						...acc,
						conditions: [...(acc.conditions ?? []), construction],
					};
				}

				if (construction.type === CONSTRUCTION_TYPES.ACTION)
				{
					return {
						...acc,
						actions: [...(acc.actions ?? []), construction],
					};
				}

				if (construction.type === CONSTRUCTION_TYPES.FILTER)
				{
					return {
						...acc,
						filters: [...(acc.filters ?? []), construction],
					};
				}

				if (construction.type === CONSTRUCTION_TYPES.OUTPUT)
				{
					return {
						...acc,
						outputs: [...(acc.outputs ?? []), construction],
					};
				}

				return acc;
			}, {});
		},
		/**
		 * Displayed group title: ruleCard.groupTitle if set, otherwise falls back to the localized default.
		 */
		displayTitle(): string
		{
			return this.ruleCard.groupTitle || this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_RULE_CARD_TITLE');
		},
	},
	methods:
	{
		onAddConstruction(groupName: string): void
		{
			this.$emit('addConstruction', groupName);
		},
		getAddConstructionBtnTitle(groupName: string): string
		{
			return groupName === CONSTRUCTION_GROUPS.conditions
				? this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_CONDITION_TOOLBAR_ITEM')
				: this.getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_ACTION_TOOLBAR_ITEM')
			;
		},
		isNotOutputsGroup(groupName: string): boolean
		{
			// Suppress the add-construction button for output, filter, and base-settings groups —
			// none of these allow user-initiated additions from within the card.
			return (
				groupName !== CONSTRUCTION_GROUPS.outputs
				&& groupName !== CONSTRUCTION_GROUPS.filters
				&& groupName !== CONSTRUCTION_TYPES.BASE_SETTINGS
			);
		},
		/**
		 * Activates the inline rename input.
		 */
		startRename(): void
		{
			this.draftTitle = this.ruleCard.groupTitle || '';
			this.isRenaming = true;
			this.$nextTick(() => {
				const input = this.$el?.querySelector('[data-role="group-title-input"]');
				if (input)
				{
					input.focus();
					input.select();
				}
			});
		},
		/**
		 * Confirms the rename and emits renameRuleCard event for the parent to persist via store.
		 */
		confirmRename(): void
		{
			if (!this.isRenaming)
			{
				return;
			}
			this.isRenaming = false;
			this.$emit('renameRuleCard', this.ruleCard, this.draftTitle);
		},
		/**
		 * Cancels rename without saving.
		 */
		cancelRename(): void
		{
			this.isRenaming = false;
			this.draftTitle = '';
		},
	},
	template: `
		<div
			data-name="rule-card"
			class="editor-chart-node-settings-rule-card"
			:data-test-id="$testId('complexNodeRuleSettingsRuleCard', ruleCard.id)"
			:data-id="ruleCard.id"
		>
			<div class="editor-chart-node-settings-rule-card__top">
				<BIcon
					:name="iconSet.DRAG_M"
					class="editor-chart-node-settings-rule-card__dnd-icon"
					draggable="true"
					:color="iconColor"
					:size="20"
				/>
				<template v-if="isRenaming">
					<input
						class="editor-chart-node-settings-rule-card__top_title-input"
						:data-test-id="$testId('complexNodeRuleSettingsRenameRuleCard')"
						data-role="group-title-input"
						:aria-label="getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_GROUP_TITLE_INPUT_ARIA_LABEL')"
						v-model="draftTitle"
						@blur="confirmRename"
						@keyup.enter="confirmRename"
						@keyup.escape="cancelRename"
					/>
				</template>
				<template v-else>
					<span class="editor-chart-node-settings-rule-card__top_title">
						{{ displayTitle }}
					</span>
					<button
						type="button"
						class="editor-chart-node-settings-rule-card__rename-btn"
						:data-test-id="$testId('complexNodeRuleSettingsRenameRuleCardBtn', ruleCard.id)"
						:aria-label="getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_RENAME_GROUP_ARIA_LABEL')"
						@click.stop="startRename"
					>
						<BIcon
							:name="iconSet.EDIT_M"
							:size="20"
							:color="iconColor"
							aria-hidden="true"
						/>
					</button>
				</template>
				<slot name="deleteRuleCard" />
			</div>
			<div
				v-for="(group, groupName) in groupedConstructions"
				:key="groupName"
				:class="'--' + groupName"
				class="editor-chart-node-settings-rule-card__group"
			>
				<slot
					v-for="construction in group"
					name="construction"
					:key="construction.id"
					:construction="construction"
				/>
				<button
					v-if="isNotOutputsGroup(groupName)"
					type="button"
					class="editor-chart-node-settings-rule-card__group_add-construction-btn"
					:data-test-id="$testId('complexNodeRuleSettingsAddConstructionBtn', groupName)"
					@click="onAddConstruction(groupName)"
				>
					<BIcon
						:name="iconSet.PLUS_L"
						:size="18"
						aria-hidden="true"
					/>
					<span>
						{{ getAddConstructionBtnTitle(groupName) }}
					</span>
				</button>
			</div>
			<slot name="addConstructionButton" />
		</div>
	`,
};
