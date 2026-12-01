import { Loc, Type } from 'main.core';
import { defineComponent, type PropType } from 'ui.vue3';
import { Outline } from 'ui.icon-set.api.core';
import { BIcon } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';
import { Avatar } from 'ui.vue3.components.avatar';
import { BCircle, BLine } from 'ui.system.skeleton.vue';
import { HeadlineXs, TextXs } from 'ui.system.typography.vue';
import { type TimelineSummary } from 'stafftrack.route-view';

import { SKELETON_NOTE_HEIGHT, SKELETON_NOTE_WIDTH, SKELETON_TITLE_HEIGHT } from '../../const/skeleton';
import { RouteTimelineState } from '../../const/state';
import { type TimelineEmployee } from '../timeline-header/timeline-header';

import './timeline-mini.css';

const AVATAR_SIZE = 32;
const ICON_SIZE = 20;
const SUMMARY_SEPARATOR = ' · ';
const ACCESSIBLE_NAME_SEPARATOR = ', ';
const SKELETON_NAME_WIDTH = 120;

export const TimelineMini = defineComponent({
	name: 'StafftrackRouteTimelineMini',
	components: { Avatar, BCircle, BIcon, BLine, HeadlineXs, TextXs },
	props: {
		state: {
			type: String,
			default: RouteTimelineState.READY,
		},
		employee: {
			type: Object as PropType<TimelineEmployee | null>,
			default: null,
		},
		summary: {
			type: Object as PropType<TimelineSummary | null>,
			default: null,
		},
		controls: {
			type: String,
			default: '',
		},
	},
	emits: ['expand'],
	setup(): Object
	{
		return {
			Outline,
			ICON_SIZE,
			AVATAR_SIZE,
			SKELETON_NAME_WIDTH,
			SKELETON_TITLE_HEIGHT,
			SKELETON_NOTE_WIDTH,
			SKELETON_NOTE_HEIGHT,
		};
	},
	computed: {
		isLoading(): boolean
		{
			return this.state === RouteTimelineState.LOADING;
		},
		isError(): boolean
		{
			return this.state === RouteTimelineState.ERROR;
		},
		avatarOptions(): Record<string, unknown>
		{
			return {
				size: AVATAR_SIZE,
				userName: this.employee?.name ?? '',
				userpicPath: this.employee?.avatar ?? '',
			};
		},
		summaryLine(): string
		{
			return [this.summary?.checkInsLabel, this.summary?.distanceLabel]
				.filter((part) => Type.isStringFilled(part))
				.join(SUMMARY_SEPARATOR)
			;
		},
		errorText(): string
		{
			return Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_LOAD_ERROR') ?? '';
		},
		statusLine(): string
		{
			return this.isError ? this.errorText : this.summaryLine;
		},
		expandLabel(): string
		{
			return Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_EXPAND') ?? '';
		},
		accessibleName(): string
		{
			if (this.isLoading)
			{
				return this.expandLabel;
			}

			return [this.expandLabel, this.employee?.name, this.statusLine]
				.filter((part) => Type.isStringFilled(part))
				.join(ACCESSIBLE_NAME_SEPARATOR)
			;
		},
	},
	template: `
		<button
			type="button"
			class="stafftrack-route-timeline-mini"
			data-testid="route-timeline-mini"
			:aria-label="accessibleName"
			:title="expandLabel"
			aria-expanded="false"
			:aria-controls="controls || null"
			:aria-busy="isLoading ? 'true' : null"
			@click="$emit('expand')"
		>
			<template v-if="isLoading">
				<span class="stafftrack-route-timeline-mini__avatar" data-testid="route-timeline-mini-skeleton">
					<BCircle :size="AVATAR_SIZE"/>
				</span>
				<span class="stafftrack-route-timeline-mini__text">
					<BLine :width="SKELETON_NAME_WIDTH" :height="SKELETON_TITLE_HEIGHT"/>
					<BLine :width="SKELETON_NOTE_WIDTH" :height="SKELETON_NOTE_HEIGHT"/>
				</span>
			</template>
			<template v-else>
				<Avatar v-if="employee" class="stafftrack-route-timeline-mini__avatar" :options="avatarOptions"/>
				<span class="stafftrack-route-timeline-mini__text">
					<HeadlineXs v-if="employee" tag="span" wrap="truncate" data-testid="route-timeline-mini-name">
						{{ employee.name }}
					</HeadlineXs>
					<TextXs
						v-if="isError"
						class="stafftrack-route-timeline-mini__summary"
						wrap="truncate"
						data-testid="route-timeline-mini-error"
					>{{ errorText }}</TextXs>
					<TextXs
						v-else-if="summaryLine"
						class="stafftrack-route-timeline-mini__summary"
						wrap="truncate"
						data-testid="route-timeline-mini-summary"
					>{{ summaryLine }}</TextXs>
				</span>
			</template>
			<BIcon class="stafftrack-route-timeline-mini__icon" :name="Outline.EXPAND_M" :size="ICON_SIZE"/>
		</button>
	`,
});
