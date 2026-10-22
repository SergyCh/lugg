import {
	computed,
	defineComponent,
	nextTick,
	onBeforeUnmount,
	ref,
	shallowRef,
	toRefs,
	type PropType,
} from 'ui.vue3';

import { CrmSettingsHubActiveCapabilityChip } from '../active-capability-chip/active-capability-chip';
import { CrmSettingsHubCapabilitiesPanel } from '../capabilities-panel/capabilities-panel';
import { type CapabilityPackSectionsChange } from '../capability-pack/capability-pack';
import { CrmSettingsHubEmptyState } from '../empty-state/empty-state';
import { CrmSettingsHubHubSidebar } from '../hub-sidebar/hub-sidebar';
import { CrmSettingsHubMatrixDialog } from '../matrix-dialog/matrix-dialog';
import { CrmSettingsHubSettingsGroupPanel } from '../settings-group-panel/settings-group-panel';
import { type MatrixSettingAction } from '../setting-row/setting-row';
import {
	provideSettingsState,
	type SettingsStateController,
	type SettingsStateInput,
} from '../../context/settings-state';
import { capabilityCatalog } from '../../data/capability-catalog';
import {
	createUpdateSetting,
	type SettingsUpdateService,
} from '../../feature/update-setting/update-setting';
import { activateConfigTarget, type ConfigTarget } from '../../lib/config-target';
import { HubFilter } from '../../model/hub-filter';
import {
	type Capability,
	type HubSectionRegistration,
	type SettingId,
	type SettingRegistration,
	type SettingsSectionRegistration,
} from '../../model/types';
import { sectionRegistry } from '../../registry/section-registry';
import { settingRegistry } from '../../registry/setting-registry';

import './root.css';

type SettingAction = ConfigTarget | MatrixSettingAction;

function findCapability(id: string): Capability | null
{
	for (const group of capabilityCatalog.groups)
	{
		const capability = group.capabilities.find((item) => item.id === id);
		if (capability !== undefined)
		{
			return capability;
		}
	}

	return null;
}

function collectVisibleSettingIds(
	section: SettingsSectionRegistration,
	filter: HubFilter,
	settingsStateContext: SettingsStateController,
): ReadonlySet<SettingId>
{
	const ids = new Set<SettingId>();

	for (const block of section.blocks)
	{
		const availableSettings = block.settings
			.filter((setting) => settingsStateContext.isVisible(setting.id))
			.map((setting): SettingRegistration => ({
				...setting,
				searchText: [
					...setting.searchText,
					...settingsStateContext.getSearchText(setting.id),
				],
			}))
		;
		for (const setting of filter.filterBlock(block.title, availableSettings))
		{
			ids.add(setting.id);
		}
	}

	return ids;
}

function createRootState()
{
	return {
		rootElement: ref<HTMLElement | null>(null),
		contentElement: ref<HTMLElement | null>(null),
		query: ref(''),
		selectedSectionId: ref<string | null>('capabilities'),
		activeCapabilityId: ref<string | null>(null),
		activeCapabilitySectionIds: shallowRef<readonly string[]>([]),
		activeMatrixSettingId: ref<SettingId | null>(null),
	};
}

type RootState = ReturnType<typeof createRootState>;

function createFilter(query: string): HubFilter
{
	const filter = new HubFilter();
	filter.setQuery(query);

	return filter;
}

function createRootDerived(state: RootState, settingsStateContext: SettingsStateController)
{
	const capabilitiesSection = sectionRegistry.find((section) => (
		section.type === 'capabilities-catalog'
	)) ?? null;
	const activeMatrix = computed(() => {
		const id = state.activeMatrixSettingId.value;

		return id === null ? null : settingsStateContext.get(id).matrix ?? null;
	});
	const activeCapability = computed<Capability | null>(() => (
		state.activeCapabilityId.value === null ? null : findCapability(state.activeCapabilityId.value)
	));
	const visibleSections = computed<readonly HubSectionRegistration[]>(() => {
		if (activeCapability.value !== null)
		{
			return state.activeCapabilitySectionIds.value.flatMap((id) => {
				const section = sectionRegistry.find((item) => item.id === id);

				return section?.type === 'settings-group' ? [section] : [];
			});
		}

		const filter = createFilter(state.query.value);

		return sectionRegistry.filter((section) => {
			if (section.type === 'capabilities-catalog')
			{
				return section.catalog.groups.some((group) => (
					group.capabilities.some((capability) => filter.matchesCapability(capability))
				));
			}

			return section.type === 'settings-group'
				&& collectVisibleSettingIds(section, filter, settingsStateContext).size > 0;
		});
	});
	const currentSection = computed<HubSectionRegistration | null>(() => (
		sectionRegistry.find((section) => section.id === state.selectedSectionId.value) ?? null
	));
	const visibleSettingIds = computed<ReadonlySet<SettingId>>(() => {
		if (currentSection.value?.type !== 'settings-group')
		{
			return new Set();
		}

		return collectVisibleSettingIds(
			currentSection.value,
			createFilter(state.query.value),
			settingsStateContext,
		);
	});
	const isNarrowed = computed(() => state.query.value !== '' || activeCapability.value !== null);
	const panelTitle = computed<string>(() => (
		currentSection.value?.type === 'settings-group'
			? currentSection.value.title
			: activeCapability.value?.title ?? ''
	));
	const titleId = computed<string | null>(() => {
		if (activeCapability.value !== null)
		{
			return currentSection.value?.type === 'settings-group'
				? `crm-settings-hub-settings-section-${currentSection.value.id}-title`
				: 'crm-settings-hub-application-active-capability-title'
			;
		}

		if (currentSection.value?.type === 'capabilities-catalog')
		{
			return 'crm-settings-hub-application-capabilities-title';
		}

		return currentSection.value?.type === 'settings-group'
			? `crm-settings-hub-settings-section-${currentSection.value.id}-title`
			: null;
	});

	return {
		activeMatrix,
		activeCapability,
		capabilitiesSection,
		currentSection,
		isNarrowed,
		panelTitle,
		titleId,
		visibleSections,
		visibleSettingIds,
	};
}

type RootDerived = ReturnType<typeof createRootDerived>;

function resetContentScroll(element: HTMLElement | null): void
{
	const scrollContainer = element;
	if (scrollContainer !== null)
	{
		scrollContainer.scrollTop = 0;
	}
}

function focusWithin(root: HTMLElement | null, selector: string): void
{
	root?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}

function createQueryCommands(state: RootState, derived: RootDerived)
{
	const { contentElement, query, selectedSectionId } = state;
	let queryTimer: number | null = null;

	function cancelPendingQuery(): void
	{
		if (queryTimer !== null)
		{
			window.clearTimeout(queryTimer);
			queryTimer = null;
		}
	}

	function applyQuery(value: string): void
	{
		query.value = createFilter(value).query;
		queryTimer = null;
		if (derived.visibleSections.value.some((section) => section.id === selectedSectionId.value))
		{
			return;
		}

		const [firstVisibleSection] = derived.visibleSections.value;
		if (firstVisibleSection !== undefined)
		{
			selectedSectionId.value = firstVisibleSection.id;
			nextTick(() => resetContentScroll(contentElement.value));
		}
	}

	function updateQuery(value: string): void
	{
		cancelPendingQuery();
		queryTimer = window.setTimeout(() => applyQuery(value), 150);
	}

	function resetQuery(): void
	{
		cancelPendingQuery();
		query.value = '';
	}

	return { cancelPendingQuery, resetQuery, updateQuery };
}

type CancelPendingQuery = () => void;

function createNavigationCommands(
	state: RootState,
	derived: RootDerived,
	cancelPendingQuery: CancelPendingQuery,
)
{
	const {
		activeCapabilityId,
		activeCapabilitySectionIds,
		contentElement,
		query,
		rootElement,
		selectedSectionId,
	} = state;

	function selectSection(id: string): void
	{
		if (!derived.visibleSections.value.some((section) => section.id === id))
		{
			return;
		}

		selectedSectionId.value = id;
		nextTick(() => {
			resetContentScroll(contentElement.value);
			focusWithin(
				rootElement.value,
				'.crm-settings-hub-application__menu-item[aria-current="page"]',
			);
		});
	}

	function selectCapability(capability: Capability): void
	{
		const registeredCapability = findCapability(capability.id);
		if (registeredCapability === null || registeredCapability.id.trim() === '')
		{
			return;
		}

		cancelPendingQuery();
		query.value = '';
		activeCapabilitySectionIds.value = [];
		activeCapabilityId.value = registeredCapability.id;
		selectedSectionId.value = null;

		nextTick(() => {
			resetContentScroll(contentElement.value);
			focusWithin(rootElement.value, '.crm-settings-hub-application__active-clear');
		});
	}

	function updateContentSections(payload: CapabilityPackSectionsChange): void
	{
		if (payload.capabilityId !== activeCapabilityId.value)
		{
			return;
		}

		const sectionIds: string[] = [];
		for (const { id } of payload.sections)
		{
			const section = sectionRegistry.find((item) => item.id === id);
			if (section?.type === 'settings-group')
			{
				sectionIds.push(section.id);
			}
		}

		activeCapabilitySectionIds.value = sectionIds;
		if (
			selectedSectionId.value !== null
			&& sectionIds.includes(selectedSectionId.value)
		)
		{
			return;
		}

		selectedSectionId.value = sectionIds[0] ?? null;
		nextTick(() => resetContentScroll(contentElement.value));
	}

	function clearCapability(): void
	{
		activeCapabilitySectionIds.value = [];
		activeCapabilityId.value = null;
		if (query.value === '')
		{
			selectedSectionId.value = 'capabilities';
		}

		nextTick(() => {
			resetContentScroll(contentElement.value);
			focusWithin(
				rootElement.value,
				'.crm-settings-hub-application__menu-item[aria-current="page"]',
			);
		});
	}

	return { clearCapability, selectCapability, selectSection, updateContentSections };
}

function createSettingCommands(state: RootState, settingsStateContext: SettingsStateController)
{
	const { activeMatrixSettingId } = state;

	function activate(action: SettingAction): void
	{
		if (action.type === 'matrix')
		{
			const matrix = settingRegistry.has(action.settingId)
				? settingsStateContext.get(action.settingId).matrix ?? null
				: null;
			activeMatrixSettingId.value = matrix === null ? null : action.settingId;

			return;
		}

		activateConfigTarget(action);
	}

	function closeMatrix(): void
	{
		activeMatrixSettingId.value = null;
	}

	return { activate, closeMatrix };
}

const ignoreUpdateError = (): void => {};

export const CrmSettingsHubRoot = defineComponent({
	name: 'CrmSettingsHubRoot',
	components: {
		CrmSettingsHubActiveCapabilityChip,
		CrmSettingsHubCapabilitiesPanel,
		CrmSettingsHubEmptyState,
		CrmSettingsHubHubSidebar,
		CrmSettingsHubMatrixDialog,
		CrmSettingsHubSettingsGroupPanel,
	},
	props: {
		settingsState: {
			type: Object as PropType<SettingsStateInput>,
			required: true,
		},
		settingsService: {
			type: Object as PropType<SettingsUpdateService | null>,
			default: null,
		},
		onUpdateError: {
			type: Function as PropType<() => void>,
			default: ignoreUpdateError,
		},
		readOnly: {
			type: Boolean,
			default: true,
		},
	},
	setup(props): Object
	{
		const { onUpdateError, settingsService, settingsState } = toRefs(props);
		const settingsStateContext = provideSettingsState(settingsState.value);
		if (settingsService.value !== null)
		{
			settingsStateContext.setUpdateHandler(createUpdateSetting(
				settingsStateContext,
				settingsService.value,
				onUpdateError.value,
			));
		}

		const state = createRootState();
		const derived = createRootDerived(state, settingsStateContext);
		const queryCommands = createQueryCommands(state, derived);
		const navigationCommands = createNavigationCommands(
			state,
			derived,
			queryCommands.cancelPendingQuery,
		);
		const settingCommands = createSettingCommands(state, settingsStateContext);

		onBeforeUnmount(() => {
			queryCommands.cancelPendingQuery();
			state.activeMatrixSettingId.value = null;
		});

		return {
			...state,
			...derived,
			activate: settingCommands.activate,
			clearCapability: navigationCommands.clearCapability,
			closeMatrix: settingCommands.closeMatrix,
			resetQuery: queryCommands.resetQuery,
			selectCapability: navigationCommands.selectCapability,
			selectSection: navigationCommands.selectSection,
			updateContentSections: navigationCommands.updateContentSections,
			updateQuery: queryCommands.updateQuery,
		};
	},
	template: `
		<div
			ref="rootElement"
			class="crm-settings-hub-application"
			data-testid="crm-settings-hub-application-root"
		>
			<div
				class="crm-settings-hub-application__layout"
				data-testid="crm-settings-hub-application-layout"
			>
				<CrmSettingsHubHubSidebar
					:sections="visibleSections"
					:selected-id="selectedSectionId"
					:query="query"
					@select-section="selectSection"
					@update-query="updateQuery"
					@clear-query="resetQuery"
				/>
				<div
					ref="contentElement"
					class="crm-settings-hub-application__content"
					data-testid="crm-settings-hub-application-content"
				>
					<CrmSettingsHubActiveCapabilityChip
						v-if="activeCapability"
						:title="activeCapability.title"
						@clear="clearCapability"
					/>
					<section
						class="crm-settings-hub-application__panel"
						data-testid="crm-settings-hub-application-panel"
						:class="{ '--catalog': currentSection?.type === 'capabilities-catalog' }"
						role="region"
						tabindex="-1"
						:aria-labelledby="titleId"
					>
						<h1
							v-if="activeCapability"
							:id="titleId"
							class="crm-settings-hub-application__title crm-settings-hub-application__sr-only"
						>
							{{ panelTitle }}
						</h1>
						<CrmSettingsHubCapabilitiesPanel
							v-if="capabilitiesSection && (activeCapability || currentSection?.type === 'capabilities-catalog')"
							:section="capabilitiesSection"
							:query="query"
							:active-capability-id="activeCapabilityId"
							:selected-section-id="selectedSectionId"
							@select-capability="selectCapability"
							@content-sections-change="updateContentSections"
							@activate="activate"
							@reset-search="resetQuery"
						/>
						<CrmSettingsHubEmptyState
							v-if="activeCapability && query !== '' && visibleSections.length === 0"
							:narrowed="true"
							@reset="resetQuery"
						/>
						<CrmSettingsHubSettingsGroupPanel
							v-else-if="activeCapability === null && currentSection?.type === 'settings-group'"
							:section="currentSection"
							:visible-setting-ids="visibleSettingIds"
							:is-narrowed="isNarrowed"
							@reset-search="resetQuery"
							@activate="activate"
						/>
					</section>
				</div>
			</div>
			<CrmSettingsHubMatrixDialog
				:setting-id="activeMatrixSettingId"
				:matrix="activeMatrix"
				:open="activeMatrix !== null"
				@close="closeMatrix"
			/>
		</div>
	`,
});
