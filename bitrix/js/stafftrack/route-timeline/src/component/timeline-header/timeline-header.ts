import { Type } from 'main.core';
import { defineComponent, type PropType } from 'ui.vue3';
import { Avatar } from 'ui.vue3.components.avatar';
import { HeadlineXs, TextXs } from 'ui.system.typography.vue';
import { type TimelineSummary } from 'stafftrack.route-view';

import './timeline-header.css';

export type TimelineEmployee = {
	id: number,
	name: string,
	workPosition: string,
	avatar: string,
};

const AVATAR_SIZE = 42;
const SUMMARY_SEPARATOR = ' · ';

export const TimelineHeader = defineComponent({
	name: 'StafftrackRouteTimelineHeader',
	components: { Avatar, HeadlineXs, TextXs },
	props: {
		employee: {
			type: Object as PropType<TimelineEmployee | null>,
			default: null,
		},
		summary: {
			type: Object as PropType<TimelineSummary | null>,
			default: null,
		},
	},
	computed: {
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
			return [this.summary?.dateLabel, this.summary?.checkInsLabel, this.summary?.distanceLabel]
				.filter((part) => Type.isStringFilled(part))
				.join(SUMMARY_SEPARATOR)
			;
		},
	},
	template: `
		<div class="stafftrack-route-timeline-header" data-testid="route-timeline-header">
			<Avatar class="stafftrack-route-timeline-header__avatar" :options="avatarOptions"/>
			<div class="stafftrack-route-timeline-header__text">
				<HeadlineXs wrap="truncate" data-testid="route-timeline-employee-name">
					{{ employee?.name }}
				</HeadlineXs>
				<TextXs
					v-if="employee?.workPosition"
					class="stafftrack-route-timeline-header__position"
					wrap="truncate"
					data-testid="route-timeline-employee-position"
				>{{ employee.workPosition }}</TextXs>
				<TextXs
					v-if="summaryLine"
					class="stafftrack-route-timeline-header__summary"
					data-testid="route-timeline-summary"
				>{{ summaryLine }}</TextXs>
			</div>
		</div>
	`,
});
