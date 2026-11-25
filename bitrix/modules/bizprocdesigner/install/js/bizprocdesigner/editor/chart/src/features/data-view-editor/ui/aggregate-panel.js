import { Loc } from 'main.core';
import { AGGREGATE_FUNCTION, OPERATION, generateColumnCode } from 'bizproc.dataview';

import { useDataViewDefinitionStore } from '../stores/definition-store';

const AGGREGATE_FUNCTIONS = Object.freeze(Object.values(AGGREGATE_FUNCTION));

/**
 * The aggregate side of the editor: the columns a row is grouped by and the functions computed over
 * the rest. It only shows while the definition aggregates — the switch that says so is picked in
 * {@see AddParameterDialog}, next to the sources the operation decides the count of.
 */
// @vue/component
export const AggregatePanel = {
	name: 'BizprocDataViewAggregatePanel',
	props: {
		/** Localized validation message the backend addressed to `aggregate`, or '' when there is none. */
		aggregateError: {
			type: String,
			default: '',
		},
	},
	setup(): Object
	{
		return {
			definitionStore: useDataViewDefinitionStore(),
		};
	},
	data(): Object
	{
		return {
			functions: AGGREGATE_FUNCTIONS,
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
		columns(): Array<Object>
		{
			return this.definitionStore.columns;
		},
		/** Codes of the columns still in the projection — the only ones an aggregate may refer to. */
		columnCodes(): Array<string>
		{
			return this.columns.map((column) => column.code);
		},
		groupBy(): Array<string>
		{
			return this.definitionStore.aggregate.groupBy;
		},
		aggregateFunctions(): Array<Object>
		{
			return this.definitionStore.aggregate.functions;
		},
	},
	watch: {
		columnCodes: {
			immediate: true,
			handler(): void
			{
				this.pruneAggregate();
			},
		},
	},
	methods: {
		columnTitle(code: string): string
		{
			return this.columns.find((column) => column.code === code)?.title ?? code;
		},
		functionLabel(fn: string): string
		{
			return Loc.getMessage(`BIZPROC_JS_DATAVIEW_AGGREGATE_FN_${fn}`);
		},
		isGrouped(code: string): boolean
		{
			return this.groupBy.includes(code);
		},
		toggleGroupBy(code: string): void
		{
			const groupBy = this.isGrouped(code)
				? this.groupBy.filter((item) => item !== code)
				: [...this.groupBy, code];

			this.definitionStore.setAggregate({ groupBy, functions: this.aggregateFunctions });
		},
		/** Result codes share one namespace with the projected columns — {@see ColumnResolver}. */
		usedCodes(): Array<string>
		{
			return [...this.columnCodes, ...this.aggregateFunctions.map((fn) => fn.code)];
		},
		addFunction(): void
		{
			const column = this.columnCodes.find((code) => !this.isGrouped(code)) ?? this.columnCodes[0] ?? '';
			const fn = AGGREGATE_FUNCTION.SUM;
			const code = generateColumnCode(`${fn}_${column}`, this.usedCodes());

			this.setFunctions([
				...this.aggregateFunctions,
				{ column, fn, code, title: this.defaultFunctionTitle(fn, column) },
			]);
		},
		removeFunction(index: number): void
		{
			this.setFunctions(this.aggregateFunctions.filter((item, itemIndex) => itemIndex !== index));
		},
		defaultFunctionTitle(fn: string, column: string): string
		{
			return `${fn}(${this.columnTitle(column)})`;
		},
		updateFunction(index: number, patch: Object): void
		{
			this.setFunctions(this.aggregateFunctions.map((item, itemIndex) => (
				itemIndex === index ? { ...item, ...patch } : item
			)));
		},
		onFunctionColumnChange(index: number, column: string): void
		{
			const item = this.aggregateFunctions[index];
			const patch: Object = { column };
			if (item.title === this.defaultFunctionTitle(item.fn, item.column))
			{
				patch.title = this.defaultFunctionTitle(item.fn, column);
			}

			this.updateFunction(index, patch);
		},
		onFunctionKindChange(index: number, fn: string): void
		{
			const item = this.aggregateFunctions[index];
			const patch: Object = { fn };
			if (item.title === this.defaultFunctionTitle(item.fn, item.column))
			{
				patch.title = this.defaultFunctionTitle(fn, item.column);
			}

			this.updateFunction(index, patch);
		},
		onFunctionTitleChange(index: number, title: string): void
		{
			this.updateFunction(index, { title });
		},
		setFunctions(functions: Array<Object>): void
		{
			this.definitionStore.setAggregate({ groupBy: this.groupBy, functions });
		},
		pruneAggregate(): void
		{
			const known = new Set(this.columnCodes);
			const groupBy = this.groupBy.filter((code) => known.has(code));
			const functions = this.aggregateFunctions.filter((fn) => known.has(fn.column));
			if (groupBy.length === this.groupBy.length && functions.length === this.aggregateFunctions.length)
			{
				return;
			}

			this.definitionStore.setAggregate({ groupBy, functions });
		},
	},
	template: `
		<div class="bizproc-dataview-aggregate" data-test-id="bizproc-dataview__aggregate">
			<template v-if="isAggregate">
				<div class="bizproc-dataview__field">
					<label class="bizproc-dataview__field-label">
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_GROUP_BY_LABEL') }}
					</label>
					<p
						v-if="columns.length === 0"
						class="bizproc-dataview__intro --tight"
						data-test-id="bizproc-dataview__aggregate-empty"
					>{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_NEEDS_COLUMNS') }}</p>
					<div
						v-else
						class="bizproc-dataview-aggregate__group"
						role="group"
						:aria-label="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_GROUP_BY_LABEL')"
					>
						<label
							v-for="column in columns"
							:key="column.code"
							class="bizproc-dataview-aggregate__group-item"
							:class="{ '--checked': isGrouped(column.code) }"
						>
							<input
								type="checkbox"
								:checked="isGrouped(column.code)"
								:data-test-id="'bizproc-dataview__aggregate-group-' + column.code"
								@change="toggleGroupBy(column.code)"
							>
							<span>{{ column.title }}</span>
						</label>
					</div>
				</div>

				<div class="bizproc-dataview__field">
					<label class="bizproc-dataview__field-label">
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_FUNCTIONS_LABEL') }}
					</label>
					<div
						v-for="(item, index) in aggregateFunctions"
						:key="item.code"
						class="bizproc-dataview-aggregate__fn"
						:data-test-id="'bizproc-dataview__aggregate-fn-' + item.code"
					>
						<select
							class="bizproc-dataview__select"
							:value="item.fn"
							:aria-label="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_FUNCTIONS_LABEL')"
							:data-test-id="'bizproc-dataview__aggregate-fn-kind-' + item.code"
							@change="onFunctionKindChange(index, $event.target.value)"
						>
							<option v-for="fn in functions" :key="fn" :value="fn">{{ functionLabel(fn) }}</option>
						</select>
						<select
							class="bizproc-dataview__select"
							:value="item.column"
							:aria-label="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_COLUMN_LABEL')"
							:data-test-id="'bizproc-dataview__aggregate-fn-column-' + item.code"
							@change="onFunctionColumnChange(index, $event.target.value)"
						>
							<option v-for="column in columns" :key="column.code" :value="column.code">
								{{ column.title }}
							</option>
						</select>
						<input
							type="text"
							class="bizproc-dataview__input"
							:value="item.title"
							:aria-label="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_TITLE_LABEL')"
							:placeholder="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_TITLE_LABEL')"
							:data-test-id="'bizproc-dataview__aggregate-fn-title-' + item.code"
							@input="onFunctionTitleChange(index, $event.target.value)"
						>
						<button
							type="button"
							class="bizproc-dataview-aggregate__fn-remove"
							:aria-label="$Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_FN_REMOVE')"
							:data-test-id="'bizproc-dataview__aggregate-fn-remove-' + item.code"
							@click="removeFunction(index)"
						><span aria-hidden="true">&times;</span></button>
					</div>
					<button
						type="button"
						class="bizproc-dataview-btn --ghost"
						:disabled="columns.length === 0"
						data-test-id="bizproc-dataview__aggregate-fn-add"
						@click="addFunction"
					>
						<span aria-hidden="true">＋</span>
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_AGGREGATE_FN_ADD') }}
					</button>
				</div>

				<p
					v-if="aggregateError !== ''"
					class="bizproc-dataview__error"
					role="alert"
					data-test-id="bizproc-dataview__aggregate-error"
				>{{ aggregateError }}</p>
			</template>
		</div>
	`,
};
