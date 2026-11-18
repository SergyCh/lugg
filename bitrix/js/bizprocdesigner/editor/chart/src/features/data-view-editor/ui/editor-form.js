import { Loc, Text, Type } from 'main.core';
import { MessageBox } from 'ui.dialogs.messagebox';
import { Center as Notifier } from 'ui.notification';
import {
	ERROR_CATEGORY,
	OPERATION,
	PERIOD_MODE,
	PREVIEW_PAGE_SIZE_DEFAULT,
	generateColumnCode,
	mapError,
} from 'bizproc.dataview';

import { dataViewEditorApi } from '../api';
import { useDataViewDefinitionStore, GENERAL_VALIDATION_FIELD } from '../stores/definition-store';
import { useDataViewMetaStore } from '../stores/meta-store';
import { AddParameterDialog } from './add-parameter-dialog';
import { AggregatePanel } from './aggregate-panel';
import { ColumnEditor } from './column-editor';
import { MonthField } from './month-field';
import { PreviewGrid } from './preview-grid';
import { PreviewPager } from './preview-pager';
import { resolveSourceDescriptor, sourceDescriptorTitle } from './source-selector';

const PREVIEW_DEBOUNCE_MS = 350;

let formInstanceCounter = 0;

/**
 * The editor body: title/description, the period select, the aggregate panel, the interactive table
 * with a live preview, the pager line and the footer actions. What the view reads and how it combines
 * it — the operation and the sources — is picked in {@see AddParameterDialog}, together with the
 * columns themselves; whatever the backend rejects there is reported back here, next to the table.
 * Every field of the definition is read from and written to {@see useDataViewDefinitionStore} — the
 * form keeps no copy of its own; only the preview (rows, paging, its own error) is local, because it
 * is a view of the definition rather than part of it. The card chrome lives in
 * {@see DataViewEditorWindow}.
 */
// @vue/component
export const DataViewEditorForm = {
	name: 'BizprocDataViewEditorForm',
	components: {
		AddParameterDialog,
		AggregatePanel,
		ColumnEditor,
		MonthField,
		PreviewGrid,
		PreviewPager,
	},
	props: {
		apiClient: {
			type: Object,
			default: (): Object => dataViewEditorApi,
		},
	},
	setup(): Object
	{
		return {
			definitionStore: useDataViewDefinitionStore(),
			metaStore: useDataViewMetaStore(),
		};
	},
	data(): Object
	{
		return {
			fieldUid: `bizproc-dataview-form-${++formInstanceCounter}`,
			previewRows: [],
			// Columns the preview answered with. For an aggregate these are the result columns (grouping
			// fields + totals) the rows are keyed by, which differ from the projected source columns.
			previewColumns: [],
			totalRows: 0,
			page: 1,
			pageSize: PREVIEW_PAGE_SIZE_DEFAULT,
			previewError: '',
			previewErrorCategory: '',
			isLoadingPreview: false,
			isAddDialogOpen: false,
		};
	},
	computed: {
		title: {
			get(): string
			{
				return this.definitionStore.title;
			},
			set(value: string): void
			{
				this.definitionStore.setTitle(value);
			},
		},
		description: {
			get(): string
			{
				return this.definitionStore.description;
			},
			set(value: string): void
			{
				this.definitionStore.setDescription(value);
			},
		},
		periodMode: {
			get(): string
			{
				return this.definitionStore.period.mode;
			},
			set(mode: string): void
			{
				this.definitionStore.setPeriod({ ...this.definitionStore.period, mode });
			},
		},
		periodMonth: {
			get(): string
			{
				return this.definitionStore.period.month;
			},
			set(month: string): void
			{
				this.definitionStore.setPeriod({ ...this.definitionStore.period, month });
			},
		},
		columns(): Array<Object>
		{
			return this.definitionStore.columns;
		},
		/**
		 * Columns the interactive table renders — headers and cells alike. An aggregate's rows come keyed
		 * by the backend's result columns (grouping fields + totals), which differ from the projected
		 * source columns; once a preview has answered, the table follows those so the totals show values.
		 * A join or a project returns the projected columns unchanged, and before the first answer there
		 * is nothing else to show, so both fall back to the definition's own columns.
		 */
		tableColumns(): Array<Object>
		{
			if (this.definitionStore.operation === OPERATION.AGGREGATE && this.previewColumns.length > 0)
			{
				return this.previewColumns;
			}

			return this.columns;
		},
		/**
		 * Whether a column may be dropped straight from its chip. An aggregate's result columns are
		 * governed by the grouping checkboxes and the totals panel, not by the chip, so it offers no
		 * removal there; the add button stays, since it still projects a source field to group or total.
		 */
		areColumnsRemovable(): boolean
		{
			return this.definitionStore.operation !== OPERATION.AGGREGATE;
		},
		periodModes(): Array<string>
		{
			return [PERIOD_MODE.CURRENT, PERIOD_MODE.PREVIOUS, PERIOD_MODE.CALENDAR];
		},
		isCalendarPeriod(): boolean
		{
			return this.periodMode === PERIOD_MODE.CALENDAR;
		},
		isHydrating(): boolean
		{
			return this.definitionStore.isHydrating;
		},
		isReady(): boolean
		{
			return this.definitionStore.isComplete;
		},
		/**
		 * What the table still needs before it previews, phrased for the current operation: a join
		 * wants its second source and key, an aggregate its grouping and totals. A projection has no
		 * such in-between — one source with columns is already complete — so it reuses the empty-table
		 * wording, which the grid shows on its own while the projection has no columns yet.
		 */
		incompleteHint(): string
		{
			if (this.definitionStore.operation === OPERATION.JOIN)
			{
				return Loc.getMessage('BIZPROC_JS_DATAVIEW_PREVIEW_NEEDS_JOIN');
			}

			if (this.definitionStore.operation === OPERATION.AGGREGATE)
			{
				return Loc.getMessage('BIZPROC_JS_DATAVIEW_PREVIEW_NEEDS_AGGREGATE');
			}

			return Loc.getMessage('BIZPROC_JS_DATAVIEW_EMPTY_TABLE');
		},
		canSave(): boolean
		{
			return this.definitionStore.canSave;
		},
		isTitleMissing(): boolean
		{
			return !this.isHydrating && !Type.isStringFilled(this.title.trim());
		},
		definitionKey(): string
		{
			const definition = this.definitionStore.definition;

			return definition === null ? '' : JSON.stringify(definition);
		},
		/**
		 * The preview is a picture of the definition: while the edited view is still loading there is
		 * no definition to picture yet, and the rows of the previous one would be a stale frame.
		 */
		isPreviewLoading(): boolean
		{
			return this.isLoadingPreview || this.isHydrating;
		},
		isRetryablePreviewError(): boolean
		{
			return this.previewErrorCategory === ERROR_CATEGORY.RETRYABLE;
		},
		validationErrors(): Object
		{
			return this.definitionStore.validationErrors;
		},
		generalError(): string
		{
			return this.validationErrors[GENERAL_VALIDATION_FIELD]?.message ?? '';
		},
		columnsError(): string
		{
			return this.validationErrors.columns?.message ?? '';
		},
		periodError(): string
		{
			return this.validationErrors.period?.message ?? '';
		},
		sourcesError(): string
		{
			return this.validationErrors.sources?.message ?? '';
		},
		joinError(): string
		{
			return this.validationErrors.joinKeys?.message ?? '';
		},
		aggregateError(): string
		{
			return this.validationErrors.aggregate?.message ?? '';
		},
		/** Human labels of the source aliases, for the column chips. */
		sourceTitles(): Object
		{
			return Object.fromEntries(this.definitionStore.sources.map((source) => [
				source.alias,
				sourceDescriptorTitle(resolveSourceDescriptor(this.metaStore, source)),
			]));
		},
	},
	watch: {
		definitionKey(key: string): void
		{
			if (this.isHydrating)
			{
				return;
			}

			this.page = 1;
			if (key === '')
			{
				this.clearPreview();

				return;
			}

			this.schedulePreview();
		},
	},
	created(): void
	{
		this.previewTimer = null;
		this.lastPreviewFetchId = 0;
	},
	async mounted(): Promise<void>
	{
		await Promise.all([
			this.metaStore.loadSources(),
			this.definitionStore.load(),
		]);

		if (this.definitionStore.isComplete)
		{
			this.runPreview();
		}
	},
	beforeUnmount(): void
	{
		if (this.previewTimer)
		{
			clearTimeout(this.previewTimer);
			this.previewTimer = null;
		}
	},
	methods: {
		periodModeLabel(mode: string): string
		{
			const codes = {
				[PERIOD_MODE.CURRENT]: 'BIZPROC_JS_DATAVIEW_PERIOD_MODE_CURRENT',
				[PERIOD_MODE.PREVIOUS]: 'BIZPROC_JS_DATAVIEW_PERIOD_MODE_PREVIOUS',
				[PERIOD_MODE.CALENDAR]: 'BIZPROC_JS_DATAVIEW_PERIOD_MODE_CALENDAR',
			};

			return Loc.getMessage(codes[mode]);
		},
		openAddDialog(): void
		{
			this.isAddDialogOpen = true;
		},
		closeAddDialog(): void
		{
			this.isAddDialogOpen = false;
		},
		/**
		 * Projects one picked field, unless the column list already reads it.
		 *
		 * @return {boolean} false when the very same field is already projected
		 */
		appendColumn(payload: Object): boolean
		{
			if (!Type.isStringFilled(payload.alias))
			{
				return false;
			}

			const source = `${payload.alias}.${payload.field.code}`;
			if (this.columns.some((column) => column.source === source))
			{
				return false;
			}

			const code = generateColumnCode(payload.field.code, this.columns.map((column) => column.code));
			const column: Object = { code, title: payload.title, source };
			if (Type.isStringFilled(payload.description))
			{
				column.description = payload.description;
			}

			this.definitionStore.setColumns([...this.columns, column]);

			return true;
		},
		/**
		 * The columns the dialog built — one for a simple parameter, the checked ones for a merge. The
		 * join key and the sources they refer to are already in the store: the dialog writes them as the
		 * user picks them.
		 */
		onAddColumns(payload: Object): void
		{
			const added = payload.columns.filter((column) => this.appendColumn(column));
			if (added.length < payload.columns.length)
			{
				this.notifyMessage('BIZPROC_JS_DATAVIEW_ADD_DUPLICATE');
			}

			this.closeAddDialog();
		},
		onRemoveColumn(code: string): void
		{
			this.definitionStore.setColumns(this.columns.filter((item) => item.code !== code));
		},
		schedulePreview(): void
		{
			if (this.previewTimer)
			{
				clearTimeout(this.previewTimer);
			}

			this.previewTimer = setTimeout(() => {
				this.previewTimer = null;
				this.runPreview();
			}, PREVIEW_DEBOUNCE_MS);
		},
		async runPreview(): Promise<void>
		{
			const definition = this.definitionStore.definition;
			if (definition === null)
			{
				this.clearPreview();

				return;
			}

			const fetchId = ++this.lastPreviewFetchId;
			this.isLoadingPreview = true;
			this.previewError = '';
			this.previewErrorCategory = '';
			try
			{
				const result = await this.apiClient.preview(definition, { page: this.page, pageSize: this.pageSize });
				if (this.lastPreviewFetchId !== fetchId)
				{
					return;
				}

				this.previewRows = Type.isArray(result?.rows) ? result.rows : [];
				this.previewColumns = Type.isArray(result?.columns) ? result.columns : [];
				this.totalRows = Type.isNumber(result?.totalRows) ? result.totalRows : this.previewRows.length;
				// A definition that previews validates as a whole, so any earlier field verdict is stale.
				this.definitionStore.clearValidationErrors();
			}
			catch (error)
			{
				if (this.lastPreviewFetchId !== fetchId)
				{
					return;
				}

				this.previewRows = [];
				this.previewColumns = [];
				this.totalRows = 0;

				// A rejected validation is shown under its own controls, not as a banner over the table.
				if (this.definitionStore.applyServerValidation(error))
				{
					this.previewError = '';
					this.previewErrorCategory = '';

					return;
				}

				const mapped = mapError(error);
				this.previewError = Loc.getMessage(mapped.messageCode);
				this.previewErrorCategory = mapped.category;
			}
			finally
			{
				if (this.lastPreviewFetchId === fetchId)
				{
					this.isLoadingPreview = false;
				}
			}
		},
		clearPreview(): void
		{
			this.previewRows = [];
			this.previewColumns = [];
			this.totalRows = 0;
			this.previewError = '';
			this.previewErrorCategory = '';
		},
		onPageChange(page: number): void
		{
			this.page = page;
			this.runPreview();
		},
		onPageSizeChange(pageSize: number): void
		{
			this.pageSize = pageSize;
			this.page = 1;
			this.runPreview();
		},
		async onSave(): Promise<void>
		{
			if (!this.canSave)
			{
				return;
			}

			try
			{
				const item = await this.definitionStore.save();
				if (item === null)
				{
					return;
				}

				this.notifySuccess(item);
				this.definitionStore.handleSaved(item);
			}
			catch (error)
			{
				this.presentError(error);
			}
		},
		onCancel(): void
		{
			this.definitionStore.close();
		},
		/**
		 * Presents a failure of an action the user asked for. A request that may still succeed is worth
		 * another try, so it only gets a notification; anything else has no way forward from here and
		 * blocks until acknowledged.
		 */
		presentError(error: ?Object): void
		{
			const mapped = mapError(error);
			const message = Loc.getMessage(mapped.messageCode);
			if (mapped.category === ERROR_CATEGORY.RETRYABLE)
			{
				Notifier.notify({ content: Text.encode(message) });

				return;
			}

			MessageBox.alert(message);
		},
		notifySuccess(result: ?Object): void
		{
			Notifier.notify({
				content: Loc.getMessage('BIZPROC_JS_DATAVIEW_SAVE_SUCCESS', {
					'#ID#': Text.encode(String(result?.id ?? '')),
				}),
			});
		},
		notifyMessage(messageCode: string): void
		{
			Notifier.notify({ content: Loc.getMessage(messageCode) });
		},
	},
	template: `
		<div class="bizproc-dataview-window" data-test-id="bizproc-dataview__app">
			<div class="bizproc-dataview-window__body">
				<p class="bizproc-dataview__intro" data-test-id="bizproc-dataview__inbound-hint">
					{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_INBOUND_HINT') }}
				</p>
				<div class="bizproc-dataview__field">
					<label class="bizproc-dataview__field-label" :for="fieldUid + '-title'">
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_TITLE_LABEL') }}
					</label>
					<input
						type="text"
						:id="fieldUid + '-title'"
						class="bizproc-dataview__input"
						v-model="title"
						aria-required="true"
						:aria-invalid="isTitleMissing ? 'true' : null"
						:placeholder="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_TITLE_PLACEHOLDER')"
						data-test-id="bizproc-dataview__title"
					>
				</div>
				<div class="bizproc-dataview__field">
					<label class="bizproc-dataview__field-label" :for="fieldUid + '-description'">
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_DESCRIPTION_LABEL') }}
					</label>
					<textarea
						:id="fieldUid + '-description'"
						class="bizproc-dataview__textarea"
						v-model="description"
						:placeholder="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_DESCRIPTION_PLACEHOLDER')"
						data-test-id="bizproc-dataview__description"
					></textarea>
				</div>
				<AggregatePanel :aggregate-error="aggregateError" />
				<div class="bizproc-dataview__field" data-test-id="bizproc-dataview__period">
					<label class="bizproc-dataview__field-label" :for="fieldUid + '-period'">
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_PERIOD_TITLE') }}
					</label>
					<select
						:id="fieldUid + '-period'"
						class="bizproc-dataview__select"
						v-model="periodMode"
						data-test-id="bizproc-dataview__period-mode"
					>
						<option v-for="mode in periodModes" :key="mode" :value="mode">
							{{ periodModeLabel(mode) }}
						</option>
					</select>
					<p
						v-if="periodError !== ''"
						class="bizproc-dataview__error"
						role="alert"
						data-test-id="bizproc-dataview__period-error"
					>{{ periodError }}</p>
				</div>
				<div v-if="isCalendarPeriod" class="bizproc-dataview__field">
					<label class="bizproc-dataview__field-label" :for="fieldUid + '-month'">
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_PERIOD_MONTH_LABEL') }}
					</label>
					<MonthField
						v-model="periodMonth"
						:id="fieldUid + '-month'"
						data-test-id="bizproc-dataview__period-month"
					/>
				</div>
				<p class="bizproc-dataview__intro" data-test-id="bizproc-dataview__table-hint">
					{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_TABLE_HINT') }}
				</p>
				<div class="bizproc-dataview-grid">
					<div class="bizproc-dataview-grid__scroll">
						<table class="bizproc-dataview-grid__table">
							<ColumnEditor
								:columns="tableColumns"
								:source-labels="sourceTitles"
								:removable="areColumnsRemovable"
								@add="openAddDialog"
								@remove="onRemoveColumn"
							/>
							<PreviewGrid
								:columns="tableColumns"
								:rows="previewRows"
								:page="page"
								:page-size="pageSize"
								:is-loading="isPreviewLoading"
								:error-message="previewError"
								:is-ready="isReady"
								:incomplete-hint="incompleteHint"
							/>
						</table>
					</div>
					<PreviewPager
						:page="page"
						:page-size="pageSize"
						:total-rows="totalRows"
						:is-loading="isPreviewLoading"
						@update:page="onPageChange"
						@update:page-size="onPageSizeChange"
					/>
				</div>
				<div v-if="isRetryablePreviewError" class="bizproc-dataview__retry">
					<button
						type="button"
						class="bizproc-dataview-btn --ghost"
						data-test-id="bizproc-dataview__preview-retry"
						@click="runPreview"
					>{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_PREVIEW_RETRY') }}</button>
				</div>
				<p
					v-if="columnsError !== ''"
					class="bizproc-dataview__error"
					role="alert"
					data-test-id="bizproc-dataview__columns-error"
				>{{ columnsError }}</p>
				<p
					v-if="sourcesError !== ''"
					class="bizproc-dataview__error"
					role="alert"
					data-test-id="bizproc-dataview__definition-sources-error"
				>{{ sourcesError }}</p>
				<p
					v-if="joinError !== ''"
					class="bizproc-dataview__error"
					role="alert"
					data-test-id="bizproc-dataview__definition-join-error"
				>{{ joinError }}</p>
			</div>
			<div class="bizproc-dataview-window__footer">
				<button
					type="button"
					class="bizproc-dataview-btn --primary"
					:disabled="!canSave"
					:aria-describedby="canSave ? null : (fieldUid + '-save-hint')"
					data-test-id="bizproc-dataview__save-button"
					@click="onSave"
				>
					{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_SAVE_BUTTON') }}
				</button>
				<span
					v-if="!canSave"
					:id="fieldUid + '-save-hint'"
					data-test-id="bizproc-dataview__save-hint"
					style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;"
				>{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_SAVE_DISABLED_HINT') }}</span>
				<button
					type="button"
					class="bizproc-dataview-btn --ghost"
					data-test-id="bizproc-dataview__cancel-button"
					@click="onCancel"
				>
					{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_CANCEL') }}
				</button>
				<span
					v-if="generalError !== ''"
					class="bizproc-dataview__error"
					role="alert"
					data-test-id="bizproc-dataview__general-error"
				>{{ generalError }}</span>
			</div>
			<AddParameterDialog
				v-if="isAddDialogOpen"
				@add="onAddColumns"
				@close="closeAddDialog"
			/>
		</div>
	`,
};
