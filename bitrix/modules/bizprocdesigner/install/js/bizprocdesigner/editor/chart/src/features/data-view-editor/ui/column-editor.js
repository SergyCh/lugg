import { Loc, Type } from 'main.core';
import { hint } from 'ui.vue3.directives.hint';
import { splitSource } from 'bizproc.dataview';

/** Storage names longer than this are shortened with an ellipsis inside chips (mockup rule). */
const SOURCE_LABEL_MAX_LENGTH = 16;

// @vue/component
export const ColumnEditor = {
	name: 'BizprocDataViewColumnEditor',
	directives: {
		hint,
	},
	props: {
		/** @type Array<{ code: string, title: string, source: string, description?: string }> */
		columns: {
			type: Array,
			default: (): Array<Object> => [],
		},
		/** @type { [alias: string]: string } human labels for source aliases. */
		sourceLabels: {
			type: Object,
			default: (): Object => ({}),
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		// Whether a column can be dropped from its chip. Off for an aggregate, whose columns are results
		// (grouping fields + totals) governed by the panel, not removable one by one from the header.
		removable: {
			type: Boolean,
			default: true,
		},
	},
	emits: ['add', 'remove'],
	created(): void
	{

		this.removeButtons = {};
	},
	methods: {
		setRemoveButtonRef(code: string, el: ?HTMLElement): void
		{
			if (el)
			{
				this.removeButtons[code] = el;
			}
			else
			{
				delete this.removeButtons[code];
			}
		},
		removeColumnLabel(column: Object): string
		{
			return Loc.getMessage('BIZPROC_JS_DATAVIEW_CHIP_REMOVE', { '#NAME#': column.title });
		},
		onRemoveColumn(column: Object, index: number): void
		{

			const neighbour = this.columns[index + 1] || this.columns[index - 1] || null;
			this.$emit('remove', column.code);
			this.$nextTick(() => {
				const target = neighbour ? this.removeButtons[neighbour.code] : this.$refs.addButton;
				target?.focus();
			});
		},
		sourceLabel(column: Object): string
		{
			const { alias } = splitSource(column.source);

			return Type.isStringFilled(this.sourceLabels[alias]) ? this.sourceLabels[alias] : alias;
		},
		sourceLabelShort(column: Object): string
		{
			const label = this.sourceLabel(column);

			return label.length > SOURCE_LABEL_MAX_LENGTH
				? `${label.slice(0, SOURCE_LABEL_MAX_LENGTH - 1)}…`
				: label;
		},
		// Same tooltip as on the data views list info icon (editor-chart-data-views-section__info).
		// targetContainer pins the popup to the page: the directive would otherwise position it
		// relative to the scrollable panel body, ignoring the grid's horizontal scroll offset.
		hintOptions(description: string): Object
		{
			return {

				text: description,
				popupOptions: {
					maxWidth: 320,
					offsetTop: 4,
					targetContainer: document.body,
				},
			};
		},
		onHintEscape(event: KeyboardEvent): void
		{

			event.target?.blur();
		},
	},
	template: `
		<thead class="bizproc-dataview-grid__head">
			<tr>
				<th class="bizproc-dataview-grid__id-cell" scope="col">ID</th>
				<th
					v-for="(column, index) in columns"
					:key="column.code"
					scope="col"
				>
					<span class="bizproc-dataview-chip">
						<span class="bizproc-dataview-chip__title" :title="column.title">{{ column.title }}</span>
						<button
							v-if="column.description"
							type="button"
							v-hint="hintOptions(column.description)"
							class="bizproc-dataview-chip__info ui-icon-set --o-info-circle"
							:aria-label="column.description"
							:data-test-id="'bizproc-dataview__chip-info-' + column.code"
							@keydown.esc="onHintEscape"
						></button>
						<span
							v-if="column.source"
							class="bizproc-dataview-chip__source"
							:title="sourceLabel(column)"
						>
							· {{ sourceLabelShort(column) }}
						</span>
						<button
							v-if="removable"
							type="button"
							class="bizproc-dataview-chip__remove"
							:disabled="disabled"
							:aria-label="removeColumnLabel(column)"
							:ref="(el) => setRemoveButtonRef(column.code, el)"
							:data-test-id="'bizproc-dataview__chip-remove-' + column.code"
							@click="onRemoveColumn(column, index)"
						><span aria-hidden="true">&times;</span></button>
					</span>
				</th>
				<th class="bizproc-dataview-grid__add-cell" scope="col">
					<button
						ref="addButton"
						type="button"
						class="bizproc-dataview-grid__add"
						:disabled="disabled"
						aria-haspopup="dialog"
						data-test-id="bizproc-dataview__add-parameter"
						@click="$emit('add')"
					>
						<span aria-hidden="true">＋</span>
						{{ $Bitrix.Loc.getMessage('BIZPROC_JS_DATAVIEW_ADD_PARAMETER') }}
					</button>
				</th>
			</tr>
		</thead>
	`,
};
