import { Loc, Text, Type } from 'main.core';
import { BitrixVue, defineComponent } from 'ui.vue3';
import { Outline } from 'ui.icon-set.api.core';
import { BIcon } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import {
	LIGHT_MAP_PALETTE,
	mixHexColors,
	railShares,
	type DayColors,
	type TimelineRow,
	type TimelineSummary,
} from 'stafftrack.route-view';

import { TimelineHeader, type TimelineEmployee } from '../component/timeline-header/timeline-header';
import { TimelineMini } from '../component/timeline-mini/timeline-mini';
import { TimelineRow as TimelineRowComponent } from '../component/timeline-row/timeline-row';
import { TimelineState } from '../component/timeline-state/timeline-state';
import { RouteTimelineState } from '../const/state';

import './route-timeline.css';

export type RouteTimelineDayOptions = {
	colors?: DayColors | null,
	isDayClosed?: boolean,
};

export type RouteTimelineOptions = {
	onRowSelect?: (checkInId: number | null, row: TimelineRow) => void,
	onRetry?: () => void,
	onCollapsedChange?: (isCollapsed: boolean) => void,
};

type PanelData = {
	state: string,
	rows: TimelineRow[],
	summary: TimelineSummary | null,
	employee: TimelineEmployee | null,
	selectedRowId: string | null,
	colors: DayColors,
	isDayClosedOverride: boolean | null,
	isCollapsed: boolean,
	panelId: string,
};

const TOGGLE_ICON_SIZE = 20;

const LIGHT_DAY_COLORS: Readonly<DayColors> = Object.freeze({
	from: LIGHT_MAP_PALETTE.success,
	to: LIGHT_MAP_PALETTE.primary,
	closed: LIGHT_MAP_PALETTE.success,
});

const Panel = defineComponent({
	name: 'StafftrackRouteTimelinePanel',
	components: { BIcon, TimelineHeader, TimelineMini, TimelineRowComponent, TimelineState },
	props: {
		onRowSelect: {
			type: Function,
			default: null,
		},
		onRetry: {
			type: Function,
			default: null,
		},
		onCollapsedChange: {
			type: Function,
			default: null,
		},
	},
	setup(): Object
	{
		return { Outline, TOGGLE_ICON_SIZE };
	},
	data(): PanelData
	{
		return {
			state: RouteTimelineState.LOADING,
			rows: [],
			summary: null,
			employee: null,
			selectedRowId: null,
			colors: { ...LIGHT_DAY_COLORS },
			isDayClosedOverride: null,
			isCollapsed: false,
			panelId: `stafftrack-route-timeline-${Text.getRandom()}`,
		};
	},
	computed: {
		hasHeader(): boolean
		{
			return this.employee !== null && this.state !== RouteTimelineState.LOADING;
		},
		isReady(): boolean
		{
			return this.state === RouteTimelineState.READY;
		},
		isDayClosed(): boolean
		{
			return this.isDayClosedOverride ?? this.rows[0]?.isDayClosed === true;
		},
		collapseLabel(): string
		{
			return Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_COLLAPSE') ?? '';
		},
		railColors(): string[]
		{
			return railShares(this.rows).map((share: number | null) => this.colorOfShare(share));
		},
	},
	methods: {
		setDay(
			rows: TimelineRow[],
			summary: TimelineSummary | null,
			employee: TimelineEmployee | null,
			options: RouteTimelineDayOptions = {},
		): void
		{
			this.rows = Type.isArray(rows) ? rows : [];
			this.summary = summary ?? null;
			this.employee = employee ?? null;
			this.colors = options.colors ? { ...options.colors } : { ...LIGHT_DAY_COLORS };
			this.isDayClosedOverride = Type.isBoolean(options.isDayClosed) ? options.isDayClosed : null;
		},
		setState(state: string): void
		{
			this.state = state;
		},
		selectRow(checkInId: number | null): void
		{
			this.selectedRowId = checkInId === null
				? null
				: this.rows.find((row) => row.checkInId === checkInId)?.id ?? null;
			void this.$nextTick(() => this.scrollToSelectedRow());
		},
		colorOfShare(share: number | null): string
		{
			if (this.isDayClosed)
			{
				return this.colors.closed;
			}

			const { from, to } = this.colors;

			return share === null ? to : (mixHexColors(from, to, share) ?? to);
		},
		isRailDashedAfter(index: number): boolean
		{
			return this.rows[index + 1]?.dashedRailBefore === true;
		},
		scrollToSelectedRow(): void
		{
			const list = this.$refs.list as HTMLElement | undefined;
			const row = this.rows.find((item) => item.id === this.selectedRowId);

			list?.querySelector(`[data-block-id="${row?.blockId ?? ''}"]`)?.scrollIntoView({
				block: 'center',
				behavior: 'smooth',
			});
		},
		handleRowSelect(row: TimelineRow): void
		{
			this.selectedRowId = row.id;
			this.onRowSelect?.(row.checkInId, row);
		},
		handleRetry(): void
		{
			this.onRetry?.();
		},
		handleCollapse(): void
		{
			this.setCollapsed(true);
			void this.$nextTick(() => (this.$refs.mini as { $el: HTMLElement } | undefined)?.$el.focus());
		},
		handleExpand(): void
		{
			this.setCollapsed(false);
			void this.$nextTick(() => {
				(this.$refs.collapse as HTMLElement | undefined)?.focus();
				this.scrollToSelectedRow();
			});
		},
		setCollapsed(isCollapsed: boolean): void
		{
			this.isCollapsed = isCollapsed;
			this.onCollapsedChange?.(isCollapsed);
		},
	},
	template: `
		<div
			:id="panelId"
			class="stafftrack-route-timeline --ui-context-content-light"
			:class="{ '--collapsed': isCollapsed }"
			data-testid="route-timeline"
		>
			<TimelineMini
				v-if="isCollapsed"
				ref="mini"
				:state="state"
				:employee="employee"
				:summary="summary"
				:controls="panelId"
				@expand="handleExpand"
			/>
			<template v-else>
				<button
					ref="collapse"
					type="button"
					class="stafftrack-route-timeline__collapse"
					data-testid="route-timeline-collapse"
					:aria-label="collapseLabel"
					:title="collapseLabel"
					aria-expanded="true"
					:aria-controls="panelId"
					@click="handleCollapse"
				>
					<BIcon :name="Outline.COLLAPSE_M" :size="TOGGLE_ICON_SIZE"/>
				</button>
				<TimelineHeader v-if="hasHeader" :employee="employee" :summary="summary"/>
				<div v-if="isReady" ref="list" class="stafftrack-route-timeline__list" data-testid="route-timeline-list">
					<TimelineRowComponent
						v-for="(row, index) in rows"
						:key="row.id"
						:row="row"
						:selected="row.id === selectedRowId"
						:dashed-rail-after="isRailDashedAfter(index)"
						:path-color="colorOfShare(row.pathShare)"
						:end-color="colors.from"
						:rail-color-before="railColors[index - 1] ?? null"
						:rail-color-after="railColors[index] ?? null"
						@select="handleRowSelect"
					/>
				</div>
				<TimelineState v-else :state="state" @retry="handleRetry"/>
			</template>
		</div>
	`,
});

type PanelApi = {
	setDay: (
		rows: TimelineRow[],
		summary: TimelineSummary | null,
		employee: TimelineEmployee | null,
		options?: RouteTimelineDayOptions,
	) => void,
	setState: (state: string) => void,
	selectRow: (checkInId: number | null) => void,
};

export class RouteTimeline
{
	#app: ReturnType<typeof BitrixVue.createApp> | null = null;
	#panel: PanelApi | null = null;

	constructor(container: HTMLElement, options: RouteTimelineOptions = {})
	{
		this.#app = BitrixVue.createApp(Panel, {
			onRowSelect: options.onRowSelect ?? null,
			onRetry: options.onRetry ?? null,
			onCollapsedChange: options.onCollapsedChange ?? null,
		});
		this.#panel = this.#app.mount(container) as unknown as PanelApi;
	}

	setDay(
		rows: TimelineRow[],
		summary: TimelineSummary | null,
		employee: TimelineEmployee | null,
		options: RouteTimelineDayOptions = {},
	): void
	{
		this.#panel?.setDay(rows, summary, employee, options);
	}

	setState(state: string): void
	{
		this.#panel?.setState(state);
	}

	selectRow(checkInId: number | null): void
	{
		this.#panel?.selectRow(checkInId);
	}

	destroy(): void
	{
		this.#app?.unmount();
		this.#app = null;
		this.#panel = null;
	}
}
