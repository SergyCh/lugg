import { Loc, Runtime, Text } from 'main.core';
import { defineComponent, markRaw } from 'ui.vue3';
import { mapState } from 'ui.vue3.pinia';
import { type ItemId, type TagItem, type TagSelector, type TagSelectorOptions } from 'ui.entity-selector';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';
import { TextMd, TextSm } from 'ui.system.typography.vue';

import {
	changeStaffSelection,
	isStaffFailureRetryable,
	refreshStaffPreview,
} from '../../feature/preview-staff/preview-staff';
import { describeFieldControl } from '../../lib/field-control/field-control';
import { guardStructureRoot } from '../../lib/structure-root-guard/structure-root-guard';
import { useOfficeStaffStore, type OfficeStaffStore } from '../../model/office-staff/office-staff';
import { type StaffItem } from '../../model/office-staff/types';

import './staff-field.css';

type StaffFieldSetup = {
	AirButtonStyle: typeof AirButtonStyle,
	ButtonSize: typeof ButtonSize,
	labelId: string,
	errorId: string,
};

type SelectorStatus = 'loading' | 'ready' | 'failed';

type StaffFieldData = {
	selector: TagSelector | null,
	selectorStatus: SelectorStatus,
};

type EntitySelectorExports = {
	TagSelector: typeof TagSelector,
};

const SELECTOR_CONTEXT = 'stafftrack-office-form-staff';
const DEFAULT_LABEL_KEY = 'STAFFTRACK_OFFICE_FORM_STAFF_LABEL';

// The selector is heavy, so it comes with the field: in an edit only once the window of the staff opens
function loadTagSelector(): Promise<typeof TagSelector>
{
	return Runtime.loadExtension('ui.entity-selector')
		.then((exports: unknown): typeof TagSelector => (exports as EntitySelectorExports).TagSelector);
}

// The selector is created anew with every window of an edit, so its tags come back from the store
function toTagOptions(items: StaffItem[]): NonNullable<TagSelectorOptions['items']>
{
	return items.map(({ type, id, title, avatar }: StaffItem) => ({
		id,
		entityId: type,
		title,
		...(avatar === null ? {} : { avatar }),
	}));
}

function createSelectorOptions(container: HTMLElement, readonly: boolean, selection: StaffItem[]): TagSelectorOptions
{
	return {
		multiple: true,
		readonly,
		items: toTagOptions(selection),
		addButtonCaption: Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_ADD') ?? '',
		dialogOptions: {
			targetNode: container,
			context: SELECTOR_CONTEXT,
			preselectedItems: selection.map(({ type, id }: StaffItem): ItemId => [type, id]),
			entities: [
				{
					id: 'user',
					options: { intranetUsersOnly: true, emailUsers: false, inviteEmployeeLink: false },
				},
				{
					id: 'structure-node',
					options: {
						selectMode: 'usersAndDepartments',
						allowFlatDepartments: true,
						allowSelectRootDepartment: false,
						includedNodeEntityTypes: ['department'],
					},
				},
			],
		},
	};
}

function toStaffItems(tags: TagItem[]): StaffItem[]
{
	return tags.map((tag: TagItem) => ({
		type: tag.getEntityId(),
		id: tag.getId(),
		title: tag.getTitle(),
		avatar: tag.getAvatar(),
	}));
}

export const StaffField = defineComponent({
	name: 'StafftrackOfficeFormStaffField',
	components: {
		TextMd,
		TextSm,
		UiButton,
	},
	props: {
		error: {
			type: String,
			default: '',
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		labelKey: {
			type: String,
			default: DEFAULT_LABEL_KEY,
		},
		showSummary: {
			type: Boolean,
			default: true,
		},
	},
	setup(): StaffFieldSetup
	{
		const id = `stafftrack-office-form-staff-${Text.getRandom(8).toLowerCase()}`;

		return {
			AirButtonStyle,
			ButtonSize,
			labelId: `${id}-label`,
			errorId: `${id}-error`,
		};
	},
	data(): StaffFieldData
	{
		return {
			selector: null,
			selectorStatus: 'loading',
		};
	},
	computed: {
		...mapState(
			useOfficeStaffStore,
			['selection', 'hasSelection', 'count', 'moversCount', 'status', 'failure', 'isLocked'],
		),
		// A locked difference may already be written: the selector only shows it
		isReadonly(): boolean
		{
			return this.disabled || this.isLocked;
		},
		countText(): string
		{
			if (this.count === null)
			{
				const selected = { '#COUNT#': String(this.selection.length) };

				return Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_SELECTED', selected) ?? '';
			}

			const counted = { '#COUNT#': String(this.count) };

			return Loc.getMessagePlural('STAFFTRACK_OFFICE_FORM_STAFF_COUNT', this.count, counted) ?? '';
		},
		moversText(): string
		{
			return Loc.getMessage('STAFFTRACK_OFFICE_FORM_STAFF_MOVERS', { '#COUNT#': String(this.moversCount) }) ?? '';
		},
		isRetryable(): boolean
		{
			return this.failure !== null && isStaffFailureRetryable(this.failure);
		},
	},
	watch: {
		error(): void
		{
			this.describeControl();
		},
		isReadonly(isReadonly: boolean): void
		{
			this.selector?.setReadonly(isReadonly);
		},
	},
	mounted(): void
	{
		void this.loadSelector();
	},
	beforeUnmount(): void
	{
		this.selector?.getDialog()?.destroy();
		this.selector = null;
	},
	methods: {
		async loadSelector(): Promise<void>
		{
			this.selectorStatus = 'loading';

			const TagSelectorClass = await loadTagSelector().catch((): null => null);
			if (TagSelectorClass === null)
			{
				this.selectorStatus = 'failed';

				return;
			}

			// The field may be gone while the selector loads
			const container = this.$refs.selector as HTMLElement | null;
			if (container)
			{
				const options = createSelectorOptions(container, this.isReadonly, this.selection);
				this.renderSelector(new TagSelectorClass(options), container);
			}
		},
		renderSelector(selector: TagSelector, container: HTMLElement): void
		{
			const dialog = selector.getDialog();
			if (dialog)
			{
				guardStructureRoot(dialog);
				dialog.subscribe('onHide', this.flushSelection);
			}

			selector.subscribe('onAfterTagRemove', this.handleTagRemove);
			selector.renderTo(container);

			// Vue proxies would break the private fields of the selector
			this.selector = markRaw(selector);
			this.selectorStatus = 'ready';
			this.describeControl();
		},
		async handleSelectorRetry(): Promise<void>
		{
			await this.loadSelector();

			// The retry button goes away with the error, and the focus it had would be lost
			if (document.activeElement === document.body)
			{
				this.focus();
			}
		},
		getStaffStore(): OfficeStaffStore
		{
			return useOfficeStaffStore(this.$pinia);
		},
		focus(): void
		{
			this.selector?.getAddButtonLink().focus();
		},
		// The selector reports its tags on hide only after the closing animation, which a save must not wait for
		flushSelection(): void
		{
			if (this.selector)
			{
				void changeStaffSelection(this.getStaffStore(), toStaffItems(this.selector.getTags()));
			}
		},
		whenSelectorClosed(): Promise<void>
		{
			const dialog = this.selector?.getDialog();
			if (!dialog?.isOpen())
			{
				return Promise.resolve();
			}

			return new Promise((resolve) => {
				dialog.subscribeOnce('onHide', () => resolve());
			});
		},
		// A tag removed in the open dialog is taken together with the rest of the choice once it hides
		handleTagRemove(): void
		{
			if (!this.selector?.getDialog()?.isOpen())
			{
				this.flushSelection();
			}
		},
		handleRetry(): void
		{
			void refreshStaffPreview(this.getStaffStore());
		},
		describeControl(): void
		{
			if (this.selector)
			{
				const hasError = this.error !== '';
				describeFieldControl(this.selector.getAddButtonLink(), hasError, hasError ? [this.errorId] : []);
			}
		},
	},
	template: `
		<div
			class="stafftrack-office-form-staff-field"
			role="group"
			:aria-labelledby="labelId"
			data-testid="stafftrack-office-form-staff"
		>
			<TextMd :id="labelId" tag="div">{{ loc(labelKey) }}</TextMd>
			<div v-show="selectorStatus === 'ready'" ref="selector"/>
			<div v-if="selectorStatus === 'loading'">
				<UiButton
					:size="ButtonSize.SMALL"
					:style="AirButtonStyle.OUTLINE"
					:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_ADD')"
					loading
					disabled
					:dataset="{ testid: 'stafftrack-office-form-staff-selector-loading' }"
				/>
			</div>
			<div v-else-if="selectorStatus === 'failed'" class="stafftrack-office-form-staff-field__error" role="alert">
				<TextSm
					class="stafftrack-office-form-staff-field__error-text"
					tag="div"
					data-testid="stafftrack-office-form-staff-selector-error"
				>{{ loc('STAFFTRACK_OFFICE_FORM_ERROR_NETWORK') }}</TextSm>
				<div>
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-selector-retry' }"
						@click="handleSelectorRetry"
					/>
				</div>
			</div>
			<div v-if="showSummary && hasSelection" class="stafftrack-office-form-staff-field__summary" role="status">
				<TextSm data-testid="stafftrack-office-form-staff-count">{{ countText }}</TextSm>
				<TextSm v-if="status === 'loading'">{{ loc('STAFFTRACK_OFFICE_FORM_STAFF_LOADING') }}</TextSm>
				<TextSm
					v-else-if="moversCount > 0"
					data-testid="stafftrack-office-form-staff-movers"
				>{{ moversText }}</TextSm>
			</div>
			<div v-if="error" class="stafftrack-office-form-staff-field__error">
				<TextSm
					:id="errorId"
					class="stafftrack-office-form-staff-field__error-text"
					tag="div"
					data-testid="stafftrack-office-form-staff-error"
				>{{ error }}</TextSm>
				<div v-if="isRetryable">
					<UiButton
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						:text="loc('STAFFTRACK_OFFICE_FORM_STAFF_RETRY')"
						:dataset="{ testid: 'stafftrack-office-form-staff-retry' }"
						@click="handleRetry"
					/>
				</div>
			</div>
		</div>
	`,
});
