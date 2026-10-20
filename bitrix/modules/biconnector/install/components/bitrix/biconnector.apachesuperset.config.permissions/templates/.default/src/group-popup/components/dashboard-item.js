import type { BitrixVueComponentProps } from 'ui.vue3';
// eslint-disable-next-line no-unused-vars
import type { Dashboard } from '../type';
import { ScopeSelector } from './scope-selector';
import { BIcon, Set } from 'ui.icon-set.api.vue';

export const DashboardItem: BitrixVueComponentProps = {
	props: {
		dashboard: {
			/** @type Dashboard */
			type: Object,
			required: true,
		},
	},
	computed: {
		set(): Set
		{
			return Set;
		},
	},
	methods: {
		onRemoveClick()
		{
			this.$store.commit('removeDashboard', this.dashboard.id);
			this.$emit('onDashboardRemove');
		},
	},
	emits: [
		'onDashboardRemove',
	],
	components: {
		BIcon,
		ScopeSelector,
	},
	template: `
		<div class="group-dashboard">
			<img class="group-dashboard-icon" :src="dashboard.icon" width="32" height="32" alt="Dashboard icon">
			<div class="group-dashboard-name">{{dashboard.name}}</div>
			<div class="group-dashboard-scopes">
				<ScopeSelector :dashboardId="dashboard.id"/>
			</div>
			<BIcon
				:name="set.CROSS_20"
				:size="20"
				color="#BDC1C6"
				:class="'group-dashboard-remove-icon'"
				@click="onRemoveClick"
			></BIcon>
		</div>
	`,
};
