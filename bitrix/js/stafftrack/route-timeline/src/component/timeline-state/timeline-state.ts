import { Loc } from 'main.core';
import { defineComponent } from 'ui.vue3';
import { BCircle, BLine } from 'ui.system.skeleton.vue';
import { TextSm } from 'ui.system.typography.vue';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';

import { SKELETON_NOTE_HEIGHT, SKELETON_NOTE_WIDTH, SKELETON_TITLE_HEIGHT } from '../../const/skeleton';
import { RouteTimelineState } from '../../const/state';

import './timeline-state.css';

const SKELETON_ROWS = [1, 2, 3, 4];
const SKELETON_END_DOT_SIZE = 28;
const SKELETON_DOT_SIZE = 14;
const SKELETON_TITLE_WIDTH = 180;

export const TimelineState = defineComponent({
	name: 'StafftrackRouteTimelineState',
	components: { BCircle, BLine, TextSm, UiButton },
	props: {
		state: {
			type: String,
			required: true,
		},
	},
	emits: ['retry'],
	setup(): Object
	{
		return {
			RouteTimelineState,
			SKELETON_ROWS,
			SKELETON_TITLE_WIDTH,
			SKELETON_TITLE_HEIGHT,
			SKELETON_NOTE_WIDTH,
			SKELETON_NOTE_HEIGHT,
			SKELETON_END_DOT_SIZE,
			SKELETON_DOT_SIZE,
			AirButtonStyle,
			ButtonSize,
		};
	},
	computed: {
		emptyText(): string
		{
			return Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_EMPTY_DAY') ?? '';
		},
		errorText(): string
		{
			return Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_LOAD_ERROR') ?? '';
		},
		retryText(): string
		{
			return Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_RETRY') ?? '';
		},
	},
	methods: {
		handleRetry(): void
		{
			this.$emit('retry');
		},
	},
	template: `
		<div class="stafftrack-route-timeline-state">
			<div v-if="state === RouteTimelineState.LOADING" class="stafftrack-route-timeline-state__skeleton">
				<div
					v-for="row in SKELETON_ROWS"
					:key="row"
					class="stafftrack-route-timeline-state__skeleton-row"
					data-testid="route-timeline-skeleton-row"
				>
					<div class="stafftrack-route-timeline-state__skeleton-rail">
						<div class="stafftrack-route-timeline-state__skeleton-dot" data-testid="route-timeline-skeleton-dot">
							<BCircle :size="row === 1 ? SKELETON_END_DOT_SIZE : SKELETON_DOT_SIZE"/>
						</div>
					</div>
					<div class="stafftrack-route-timeline-state__skeleton-card">
						<BLine :width="SKELETON_TITLE_WIDTH" :height="SKELETON_TITLE_HEIGHT"/>
						<BLine :width="SKELETON_NOTE_WIDTH" :height="SKELETON_NOTE_HEIGHT"/>
					</div>
				</div>
			</div>
			<TextSm
				v-else-if="state === RouteTimelineState.EMPTY"
				class="stafftrack-route-timeline-state__text"
				data-testid="route-timeline-empty"
			>{{ emptyText }}</TextSm>
			<div v-else-if="state === RouteTimelineState.ERROR" class="stafftrack-route-timeline-state__error">
				<TextSm class="stafftrack-route-timeline-state__text" data-testid="route-timeline-error">
					{{ errorText }}
				</TextSm>
				<div data-testid="route-timeline-retry">
					<UiButton
						:text="retryText"
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						@click="handleRetry"
					/>
				</div>
			</div>
		</div>
	`,
});
