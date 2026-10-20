import type { BitrixVueComponentProps } from 'ui.vue3';
import { DashboardSelector } from './components/dashboard-selector';
import { DashboardItem } from './components/dashboard-item';
import { TitleEditor } from './components/title-editor';
import type { Dashboard } from './type';
import { Loc } from 'main.core';
import { EventEmitter } from 'main.core.events';

export const App: BitrixVueComponentProps = {
	mounted()
	{},
	computed: {
		isNoDashboards(): boolean
		{
			return this.$store.state.dashboards.length === 0;
		},
		dashboards(): Dashboard[]
		{
			return this.$store.state.dashboards;
		},
		isSystemGroup(): boolean
		{
			return this.$store.getters.isSystemGroup;
		},
	},
	methods: {
		updateRight()
		{
			const right = this.$store.state.right;
			if (right)
			{
				right.title = this.$store.state.groupName;
				right.subtitle = Loc.getMessagePlural('BI_GROUP_SUBTITLE', this.$store.state.dashboards.length, {
					'#COUNT#': this.$store.state.dashboards.length,
				});
				right.onClickEventData = null;
				right.onClickEventData = {
					groupName: this.$store.state.groupName,
					dashboards: this.$store.state.dashboards,
				};
				right.isShown = true;
				EventEmitter.emit('ui:accessrights:v2:updateRight', { sectionCode: 'SECTION_RIGHTS_GROUP', right });
			}
		},
	},
	components: {
		DashboardItem,
		DashboardSelector,
		TitleEditor,
	},
	template: `
		<div class="group-header">
			<TitleEditor @on-name-update="updateRight" :can-edit="!isSystemGroup"/>
		</div>
		<div class="group-button-panel">
			<div class="group-button-wrapper">
				<DashboardSelector :dashboards="dashboards" @on-dashboards-change="updateRight"/>
			</div>
		</div>
		<div class="group-dashboard-empty" v-if="isNoDashboards">
			<img class="group-dashboard-empty-image" src="/bitrix/images/biconnector/dashboard-groups/empty-state.svg" alt="No dashboards">
			<div class="group-dashboard-empty-title">{{ $Bitrix.Loc.getMessage('BI_GROUP_EMPTY_TITLE') }}</div>
			<div class="group-dashboard-empty-subtitle">{{ $Bitrix.Loc.getMessage('BI_GROUP_EMPTY_SUBTITLE') }}</div>
		</div>
		<div class="group-dashboard-list" v-else>
			<DashboardItem v-for="dashboard of dashboards" :dashboard="dashboard"/>
		</div>
	`,
};
