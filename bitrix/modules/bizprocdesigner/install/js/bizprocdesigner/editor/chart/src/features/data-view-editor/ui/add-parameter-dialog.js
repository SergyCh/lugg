import { Loc, Type } from 'main.core';
import { ZIndexManager } from 'main.core.z-index-manager';
import { FocusTrap } from 'ui.a11y';
import { OPERATION, SOURCE_ALIAS, SOURCE_ALIASES, splitSource } from 'bizproc.dataview';

import { useDataViewDefinitionStore } from '../stores/definition-store';
import { useDataViewMetaStore } from '../stores/meta-store';
import { resolveSourceDescriptor, sourceDescriptorTitle, SourceSelector } from './source-selector';

let dialogUidSeq = 0;

/**
 * Parameter kinds. Beyond saying what is being added, the kind is what the user says the whole table
 * does with its data: a merge joins the two sources by a key, a grouping totals the one source up.
 * A plain field fits either, so it is the only kind that leaves the operation as it is.
 */
export const PARAMETER_TYPE = Object.freeze({
	SIMPLE: 'simple',
	MERGE: 'merge',
	AGGREGATE: 'aggregate',
});

/** The operation a parameter kind commits the definition to; a plain field commits to none. */
const TYPE_OPERATION = Object.freeze({
	[PARAMETER_TYPE.MERGE]: OPERATION.JOIN,
	[PARAMETER_TYPE.AGGREGATE]: OPERATION.AGGREGATE,
});

function mapFields(schema: ?Object): Array<Object>
{
	return (schema?.fields ?? []).map((field) => ({
		code: String(field.code ?? ''),
		name: String(field.title ?? field.code ?? ''),
		type: String(field.type ?? ''),
		joinable: field.joinable !== false,
		indexed: field.indexed !== false,
	}));
}

/**
 * The "Add parameter" dialog: everything a column is picked from lives here. The sources it reads and
 * the operation it commits to are properties of the whole definition, so they are read from and written
 * to {@see useDataViewDefinitionStore} — the dialog is only where they are picked. The operation has no
 * field of its own: the parameter kind is what expresses it, because a merge and a grouping are the two
 * operations under the names the user knows them by.
 *
 * The two operations exclude each other, and each owns state the other has nowhere to keep — the second
 * source and its columns; the grouping and its totals. So a kind that would silently discard the other's
 * state is offered disabled, saying what to clear and where, rather than taking it upon itself.
 *
 * There is one source picker: the field lists address the sources the picker holds, by alias.
 * Teleported to `body` so the overlay dims the whole editor. Emits `add` with the columns to project;
 * the form assigns deduplicated column codes.
 */
// @vue/component
export const AddParameterDialog = {
	name: 'BizprocDataViewAddParameterDialog',
	components: {
		SourceSelector,
	},
	emits: ['add', 'close'],
	setup(): Object
	{
		return {
			definitionStore: useDataViewDefinitionStore(),
			metaStore: useDataViewMetaStore(),
		};
	},
	data(): Object
	{
		dialogUidSeq += 1;

		return {
			uid: `bizproc-dataview-add-${dialogUidSeq}`,
			mode: this.definitionStore.operation === OPERATION.AGGREGATE
				? PARAMETER_TYPE.AGGREGATE
				: PARAMETER_TYPE.SIMPLE,
			fieldsByAlias: {},
			isLoadingFields: false,
			// simple field
			fieldRef: '',
			title: '',
			description: '',
			titleTouched: false,
			// merge builder
			checked: {},
		};
	},
	computed: {
		operation(): string
		{
			return this.definitionStore.operation;
		},
		isAggregate(): boolean
		{
			return this.operation === OPERATION.AGGREGATE;
		},
		/** A plain one-source table: the default kind a new view starts on. */
		isProject(): boolean
		{
			return this.operation === OPERATION.PROJECT;
		},
		/** A grouping parameter is projected the same way a plain one is — only the operation differs. */
		isMergeBuilder(): boolean
		{
			return this.mode === PARAMETER_TYPE.MERGE;
		},
		/**
		 * A merge is refused only while it would throw away a grouping the user has actually set up:
		 * on a table that groups nothing yet, picking it is how the operation is switched back.
		 */
		canMerge(): boolean
		{
			if (!this.isAggregate)
			{
				return true;
			}

			const { groupBy, functions } = this.definitionStore.aggregate;

			return groupBy.length === 0 && functions.length === 0;
		},
		/** A grouping reads one source, so it is refused while the second one is still picked. */
		canAggregate(): boolean
		{
			return this.isAggregate || this.sourceByAlias(SOURCE_ALIAS.SECOND) === null;
		},
		leadingAlias(): string
		{
			return SOURCE_ALIAS.LEADING;
		},
		secondAlias(): string
		{
			return SOURCE_ALIAS.SECOND;
		},
		/**
		 * Aliases the current operation asks for: a join combines two sources; a projection and an
		 * aggregate each read one.
		 */
		aliases(): Array<string>
		{
			return this.isProject || this.isAggregate ? [SOURCE_ALIAS.LEADING] : [...SOURCE_ALIASES];
		},
		/** The picked sources, in alias order — the field lists follow it. */
		pickedSources(): Array<Object>
		{
			return this.aliases
				.map((alias) => this.sourceByAlias(alias))
				.filter((source) => source !== null)
			;
		},
		/** Changes whenever a source is picked, replaced or removed — the field lists then catch up. */
		sourcesKey(): string
		{
			return JSON.stringify(this.pickedSources);
		},
		hasSources(): boolean
		{
			return this.pickedSources.length > 0;
		},
		/** One group of options per picked source: the single source pick is the one above. */
		fieldGroups(): Array<Object>
		{
			return this.pickedSources.map((source) => ({
				alias: source.alias,
				title: this.sourceTitle(source.alias),
				fields: this.fieldsByAlias[source.alias] ?? [],
			}));
		},
		selectedField(): ?Object
		{
			const { alias, field } = splitSource(this.fieldRef);

			return (this.fieldsByAlias[alias] ?? []).find((item) => item.code === field) ?? null;
		},
		fieldPlaceholder(): string
		{
			return Loc.getMessage(
				this.hasSources
					? 'BIZPROC_JS_DATAVIEW_ADD_FIELD_PLACEHOLDER'
					: 'BIZPROC_JS_DATAVIEW_ADD_FIELD_PLACEHOLDER_EMPTY',
			);
		},
		leftFields(): Array<Object>
		{
			return this.fieldsByAlias[SOURCE_ALIAS.LEADING] ?? [];
		},
		rightFields(): Array<Object>
		{
			return this.fieldsByAlias[SOURCE_ALIAS.SECOND] ?? [];
		},
		/**
		 * Only fields the backend accepts as a join key are offered in the key selects: a non-joinable,
		 * multiple or non-indexed field would be rejected by KeyNotJoinableException/KeyNotIndexedException.
		 * The column checkbox lists stay full — the restriction is on keys, not on projected columns.
		 */
		leftKeyFields(): Array<Object>
		{
			return this.leftFields.filter((field) => field.joinable && field.indexed);
		},
		rightKeyFields(): Array<Object>
		{
			return this.rightFields.filter((field) => field.joinable && field.indexed);
		},
		/**
		 * The join key of each side. It is a field of the definition, not of this dialog: the source
		 * picker above suggests it as soon as a linked pair is picked, and the selects below show and
		 * replace that very key.
		 */
		leftKey: {
			get(): string
			{
				return this.definitionStore.join.leftField;
			},
			set(leftField: string): void
			{
				this.definitionStore.setJoin({ ...this.definitionStore.join, leftField });
			},
		},
		rightKey: {
			get(): string
			{
				return this.definitionStore.join.rightField;
			},
			set(rightField: string): void
			{
				this.definitionStore.setJoin({ ...this.definitionStore.join, rightField });
			},
		},
		bothChosen(): boolean
		{
			return this.sourceByAlias(SOURCE_ALIAS.LEADING) !== null
				&& this.sourceByAlias(SOURCE_ALIAS.SECOND) !== null;
		},
		selectedCount(): number
		{
			return Object.values(this.checked).filter(Boolean).length;
		},
		canSubmitSimple(): boolean
		{
			return this.selectedField !== null && Type.isStringFilled(this.title.trim());
		},
		canSubmitMerge(): boolean
		{
			return this.bothChosen
				&& Type.isStringFilled(this.leftKey)
				&& Type.isStringFilled(this.rightKey)
				&& this.selectedCount > 0;
		},
		canSubmit(): boolean
		{
			return this.isMergeBuilder ? this.canSubmitMerge : this.canSubmitSimple;
		},
		submitLabel(): string
		{
			if (this.isMergeBuilder && this.selectedCount > 0)
			{
				return Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_SUBMIT_COUNT', {
					'#COUNT#': String(this.selectedCount),
				});
			}

			return Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_SUBMIT');
		},
		sourcesError(): string
		{
			return this.definitionStore.validationErrors.sources?.message ?? '';
		},
		joinError(): string
		{
			return this.definitionStore.validationErrors.joinKeys?.message ?? '';
		},
		/** Ids of the locked-type notes currently rendered — links the kind select to its explanation. */
		typeDescribedBy(): string
		{
			const ids = [];
			if (!this.canMerge)
			{
				ids.push(`${this.uid}-type-merge-locked`);
			}
			if (!this.canAggregate)
			{
				ids.push(`${this.uid}-type-aggregate-locked`);
			}

			return ids.join(' ');
		},
	},
	watch: {
		operation(operation: string): void
		{
			if (operation !== OPERATION.JOIN && this.mode === PARAMETER_TYPE.MERGE)
			{
				this.mode = operation === OPERATION.AGGREGATE
					? PARAMETER_TYPE.AGGREGATE
					: PARAMETER_TYPE.SIMPLE;
			}
		},
		sourcesKey(): void
		{
			this.fieldRef = '';
			this.title = '';
			this.titleTouched = false;
			this.checked = {};
			this.reloadFields();
		},
		fieldRef(): void
		{
			if (!this.titleTouched)
			{
				this.title = this.selectedField?.name ?? '';
			}
		},
		leftKey(code: string): void
		{
			this.dropCheckedColumn(SOURCE_ALIAS.LEADING, code);
		},
		rightKey(code: string): void
		{
			this.dropCheckedColumn(SOURCE_ALIAS.SECOND, code);
		},
	},
	created(): void
	{
		this.fieldsFetchId = 0;

		this.reloadFields();
	},
	mounted(): void
	{
		document.addEventListener('keydown', this.onKeydown);

		this.zIndexComponent = ZIndexManager.register(this.$refs.overlay);

		this.focusTrap = new FocusTrap(this.$refs.window, {
			initialFocus: 'first-tabbable',
			restoreFocus: true,
		});
		this.focusTrap.activate();
	},
	beforeUnmount(): void
	{
		document.removeEventListener('keydown', this.onKeydown);

		if (this.zIndexComponent)
		{
			ZIndexManager.unregister(this.$refs.overlay);
			this.zIndexComponent = null;
		}

		if (this.focusTrap)
		{
			this.focusTrap.deactivate();
			this.focusTrap.destroy();
			this.focusTrap = null;
		}
	},
	methods: {
		onKeydown(event: KeyboardEvent): void
		{
			if (event.key === 'Escape')
			{
				this.$emit('close');
			}
		},
		sourceByAlias(alias: string): ?Object
		{
			return this.definitionStore.sources.find((source) => source.alias === alias) ?? null;
		},
		sourceTitle(alias: string): string
		{
			return sourceDescriptorTitle(resolveSourceDescriptor(this.metaStore, this.sourceByAlias(alias)));
		},
		/**
		 * Picking a kind is what commits the table to an operation. A locked kind is refused outright:
		 * `<option disabled>` already keeps it out of reach, and the guard is what makes that a rule of
		 * the dialog rather than a property of the markup.
		 */
		setType(type: string): void
		{
			if (type === PARAMETER_TYPE.MERGE && !this.canMerge)
			{
				return;
			}

			if (type === PARAMETER_TYPE.AGGREGATE && !this.canAggregate)
			{
				return;
			}

			this.mode = type;

			const operation = TYPE_OPERATION[type];
			if (Type.isStringFilled(operation))
			{
				this.setOperation(operation);
			}
		},
		/**
		 * An aggregate reads one source, so nothing of the second one survives the switch. {@see canAggregate}
		 * refuses the switch while that source is still picked, which leaves this to hold the invariant for
		 * the references a picked source no longer accounts for — the columns and keys of a stored
		 * definition that names an alias its sources never had.
		 */
		setOperation(operation: string): void
		{
			if (operation === this.operation)
			{
				return;
			}

			if (operation === OPERATION.AGGREGATE)
			{
				this.definitionStore.setSources(
					this.definitionStore.sources.filter((source) => source.alias === SOURCE_ALIAS.LEADING),
				);
				this.definitionStore.setColumns(
					this.definitionStore.columns.filter(
						(column) => splitSource(column.source).alias === SOURCE_ALIAS.LEADING,
					),
				);
				this.definitionStore.setJoin({ leftField: '', rightField: '' });
			}

			this.definitionStore.setOperation(operation);
		},
		/** Fields of every picked source, in the shape the lists render. */
		async reloadFields(): Promise<void>
		{
			const fetchId = ++this.fieldsFetchId;
			const sources = this.pickedSources;
			if (sources.length === 0)
			{
				this.fieldsByAlias = {};
				this.isLoadingFields = false;

				return;
			}

			this.isLoadingFields = true;
			const schemas = await Promise.all(sources.map((source) => this.metaStore.loadSchema(source)));
			if (this.fieldsFetchId !== fetchId)
			{
				return;
			}

			this.fieldsByAlias = Object.fromEntries(
				sources.map((source, index) => [source.alias, mapFields(schemas[index])]),
			);
			this.isLoadingFields = false;
		},
		fieldRefOf(alias: string, code: string): string
		{
			return `${alias}.${code}`;
		},
		isChecked(alias: string, code: string): boolean
		{
			return Boolean(this.checked[this.fieldRefOf(alias, code)]);
		},
		toggleField(alias: string, code: string): void
		{
			const key = this.fieldRefOf(alias, code);
			this.checked = { ...this.checked, [key]: !this.checked[key] };
		},
		dropCheckedColumn(alias: string, code: string): void
		{
			if (!Type.isStringFilled(code))
			{
				return;
			}

			const key = this.fieldRefOf(alias, code);
			if (this.checked[key] === undefined)
			{
				return;
			}

			const next = { ...this.checked };
			delete next[key];
			this.checked = next;
		},
		onTitleInput(): void
		{
			this.titleTouched = true;
		},
		collectColumns(): Array<Object>
		{
			const columns = [];
			this.aliases.forEach((alias) => {
				(this.fieldsByAlias[alias] ?? []).forEach((field) => {
					if (this.isChecked(alias, field.code))
					{
						columns.push({ alias, field, title: field.name });
					}
				});
			});

			return columns;
		},
		onSubmit(): void
		{
			if (!this.canSubmit)
			{
				return;
			}

			if (this.isMergeBuilder)
			{
				this.$emit('add', { columns: this.collectColumns() });

				return;
			}

			this.$emit('add', {
				columns: [{
					alias: splitSource(this.fieldRef).alias,
					field: this.selectedField,
					title: this.title.trim(),
					description: this.description.trim(),
				}],
			});
		},
	},
	template: `
		<Teleport to="body">
			<div ref="overlay" class="bizproc-dataview-modal" @click.self="$emit('close')">
				<div
					ref="window"
					class="bizproc-dataview-modal__window"
					:class="{ '--wide': isMergeBuilder }"
					role="dialog"
					aria-modal="true"
					:aria-labelledby="uid + '-title'"
					data-test-id="bizproc-dataview__add-dialog"
				>
					<div class="bizproc-dataview-modal__header">
						<div class="bizproc-dataview-modal__title" :id="uid + '-title'">
							{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_DIALOG_TITLE') }}
						</div>
						<button
							type="button"
							class="bizproc-dataview-modal__close"
							:aria-label="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_CANCEL')"
							data-test-id="bizproc-dataview__add-dialog-close"
							@click="$emit('close')"
						><span aria-hidden="true">&times;</span></button>
					</div>
					<div class="bizproc-dataview-modal__body">
						<div class="bizproc-dataview__field">
							<label class="bizproc-dataview__field-label" :for="uid + '-type'">
								{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_TYPE_LABEL') }}
							</label>
							<select
								:id="uid + '-type'"
								class="bizproc-dataview__select"
								:value="mode"
								:aria-describedby="typeDescribedBy || null"
								data-test-id="bizproc-dataview__add-type"
								@change="setType($event.target.value)"
							>
								<option value="simple">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_TYPE_SIMPLE') }}
								</option>
								<option value="merge" :disabled="!canMerge">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_TYPE_MERGE') }}
								</option>
								<option value="aggregate" :disabled="!canAggregate">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_TYPE_AGGREGATE') }}
								</option>
							</select>
							<p
								v-if="!canMerge"
								:id="uid + '-type-merge-locked'"
								class="bizproc-dataview__intro --tight"
								data-test-id="bizproc-dataview__add-type-merge-locked"
							>{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_TYPE_MERGE_LOCKED') }}</p>
							<p
								v-if="!canAggregate"
								:id="uid + '-type-aggregate-locked'"
								class="bizproc-dataview__intro --tight"
								data-test-id="bizproc-dataview__add-type-aggregate-locked"
							>{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_TYPE_AGGREGATE_LOCKED') }}</p>
						</div>

						<SourceSelector :sources-error="sourcesError" :join-error="joinError" />

						<template v-if="!isMergeBuilder">
							<div class="bizproc-dataview__field">
								<label class="bizproc-dataview__field-label" :for="uid + '-field'">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_FIELD_LABEL') }}
								</label>
								<select
									:id="uid + '-field'"
									class="bizproc-dataview__select"
									v-model="fieldRef"
									:disabled="!hasSources || isLoadingFields"
									data-test-id="bizproc-dataview__add-field"
								>
									<option value="" disabled>{{ fieldPlaceholder }}</option>
									<optgroup
										v-for="group in fieldGroups"
										:key="group.alias"
										:label="group.title"
									>
										<option
											v-for="field in group.fields"
											:key="field.code"
											:value="fieldRefOf(group.alias, field.code)"
										>{{ field.name }} · {{ field.type }}</option>
									</optgroup>
								</select>
							</div>
							<div class="bizproc-dataview__field">
								<label class="bizproc-dataview__field-label" :for="uid + '-name'">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_NAME_LABEL') }}
								</label>
								<input
									:id="uid + '-name'"
									type="text"
									class="bizproc-dataview__input"
									v-model="title"
									:placeholder="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_NAME_PLACEHOLDER')"
									data-test-id="bizproc-dataview__add-name"
									@input="onTitleInput"
								>
							</div>
							<div class="bizproc-dataview__field">
								<label class="bizproc-dataview__field-label" :for="uid + '-description'">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_DESCRIPTION_LABEL') }}
									<span class="bizproc-dataview__field-label-opt">
										{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_DESCRIPTION_OPTIONAL') }}
									</span>
								</label>
								<textarea
									:id="uid + '-description'"
									class="bizproc-dataview__textarea"
									v-model="description"
									:placeholder="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_DESCRIPTION_PLACEHOLDER')"
									data-test-id="bizproc-dataview__add-description"
								></textarea>
							</div>
						</template>

						<template v-else>
							<p class="bizproc-dataview__intro --tight">
								{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_HINT') }}
							</p>
							<div class="bizproc-dataview-builder">
								<div
									class="bizproc-dataview-builder__col"
									role="group"
									:aria-labelledby="uid + '-merge-left-title'"
								>
									<div class="bizproc-dataview-builder__colhead">
										<span
											:id="uid + '-merge-left-title'"
											class="bizproc-dataview-builder__colname"
											data-test-id="bizproc-dataview__merge-left-title"
										>{{ sourceTitle(leadingAlias) }}</span>
									</div>
									<div class="bizproc-dataview-builder__list" data-test-id="bizproc-dataview__merge-left-list">
										<div
											v-for="field in leftFields"
											:key="field.code"
											class="bizproc-dataview-builder__row"
											:class="{
												'--key': field.code === leftKey,
												'--checked': isChecked(leadingAlias, field.code),
											}"
										>
											<template v-if="field.code === leftKey">
												<span class="bizproc-dataview-builder__key-tag">
													{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_TAG') }}
												</span>
												<span class="bizproc-dataview-builder__row-name">{{ field.name }}</span>
											</template>
											<label v-else class="bizproc-dataview-builder__row-control">
												<input
													type="checkbox"
													:checked="isChecked(leadingAlias, field.code)"
													@change="toggleField(leadingAlias, field.code)"
												>
												<span class="bizproc-dataview-builder__row-name">{{ field.name }}</span>
												<span class="bizproc-dataview-builder__row-type">{{ field.type }}</span>
											</label>
										</div>
									</div>
								</div>
								<div class="bizproc-dataview-builder__mid"></div>
								<div
									class="bizproc-dataview-builder__col"
									role="group"
									:aria-labelledby="uid + '-merge-right-title'"
								>
									<div class="bizproc-dataview-builder__colhead">
										<span
											:id="uid + '-merge-right-title'"
											class="bizproc-dataview-builder__colname"
											data-test-id="bizproc-dataview__merge-right-title"
										>{{ sourceTitle(secondAlias) }}</span>
									</div>
									<div class="bizproc-dataview-builder__list" data-test-id="bizproc-dataview__merge-right-list">
										<div
											v-for="field in rightFields"
											:key="field.code"
											class="bizproc-dataview-builder__row"
											:class="{
												'--key': field.code === rightKey,
												'--checked': isChecked(secondAlias, field.code),
											}"
										>
											<template v-if="field.code === rightKey">
												<span class="bizproc-dataview-builder__key-tag">
													{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_TAG') }}
												</span>
												<span class="bizproc-dataview-builder__row-name">{{ field.name }}</span>
											</template>
											<label v-else class="bizproc-dataview-builder__row-control">
												<input
													type="checkbox"
													:checked="isChecked(secondAlias, field.code)"
													@change="toggleField(secondAlias, field.code)"
												>
												<span class="bizproc-dataview-builder__row-name">{{ field.name }}</span>
												<span class="bizproc-dataview-builder__row-type">{{ field.type }}</span>
											</label>
										</div>
									</div>
								</div>
							</div>
							<div v-if="bothChosen" class="bizproc-dataview-builder__keysel">
								<span class="bizproc-dataview-builder__keysel-label">
									{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_LABEL') }}
								</span>
								<select
									class="bizproc-dataview__select"
									v-model="leftKey"
									:aria-label="sourceTitle(leadingAlias) || $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_LABEL')"
									data-test-id="bizproc-dataview__merge-key-left"
								>
									<option value="" disabled>
										{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_PLACEHOLDER') }}
									</option>
									<option v-for="field in leftKeyFields" :key="field.code" :value="field.code">
										{{ field.name }}
									</option>
								</select>
								<span class="bizproc-dataview-builder__keysel-eq" aria-hidden="true">=</span>
								<select
									class="bizproc-dataview__select"
									v-model="rightKey"
									:aria-label="sourceTitle(secondAlias) || $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_LABEL')"
									data-test-id="bizproc-dataview__merge-key-right"
								>
									<option value="" disabled>
										{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_KEY_PLACEHOLDER') }}
									</option>
									<option v-for="field in rightKeyFields" :key="field.code" :value="field.code">
										{{ field.name }}
									</option>
								</select>
							</div>
							<div class="bizproc-dataview-builder__selected">
								{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_MERGE_SELECTED_COUNT') }}
								<span class="bizproc-dataview-builder__selected-count" data-test-id="bizproc-dataview__merge-selected-count">
									{{ selectedCount }}
								</span>
							</div>
						</template>
					</div>
					<div class="bizproc-dataview-modal__footer">
						<button
							type="button"
							class="bizproc-dataview-btn --ghost"
							data-test-id="bizproc-dataview__add-cancel"
							@click="$emit('close')"
						>
							{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_CANCEL') }}
						</button>
						<button
							type="button"
							class="bizproc-dataview-btn --primary"
							:disabled="!canSubmit"
							data-test-id="bizproc-dataview__add-submit"
							@click="onSubmit"
						>{{ submitLabel }}</button>
					</div>
				</div>
			</div>
		</Teleport>
	`,
};
