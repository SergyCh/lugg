import type { BitrixVueComponentProps } from 'ui.vue3';
import type { Dashboard } from '../type';
import { BaseEvent } from 'main.core.events';
import { Dialog } from 'ui.entity-selector';

export const DashboardSelector: BitrixVueComponentProps = {
	props: {
		dashboards: {
			/** @type Dashboard[] */
			type: Array,
			required: true,
		},
	},
	mounted()
	{
		this.initDialog();
	},
	methods: {
		onAddDashboardClick()
		{
			this.dialog.show();
		},
		initDialog()
		{
			const preselectedItems = [];
			for (const dashboard: Dashboard of this.dashboards)
			{
				preselectedItems.push(['biconnector-superset-dashboard', dashboard.id]);
			}
			this.dialog = new Dialog({
				targetNode: this.$refs.addDashboardButton,
				width: 400,
				height: 300,
				dropdownMode: true,
				enableSearch: true,
				preload: true,
				preselectedItems,
				entities: [
					{
						id: 'biconnector-superset-dashboard',
						dynamicLoad: true,
						dynamicSearch: true,
					},
				],
				events: {
					'Item:onSelect': (event: BaseEvent) => {
						const item = event.data.item;
						this.$store.commit('addDashboard', {
							id: item.id,
							name: item.title,
							icon: item.avatar,
						});
						this.$emit('onDashboardsChange');
					},
					'Item:onDeselect': (event: BaseEvent) => {
						const item = event.data.item;
						this.$store.commit('removeDashboard', item.id);
						this.$emit('onDashboardsChange');
					},
				},
			});
		},
	},
	emits: [
		'onDashboardsChange',
	],
	watch: {
		dashboards(newValue, oldValue)
		{
			const dialog: Dialog = this.dialog;
			for (const oldItem of oldValue)
			{
				if (!newValue.includes(oldItem))
				{
					// TODO Set preselected items instead
					dialog.getItem(['biconnector-superset-dashboard', oldItem.id])?.deselect();
				}
			}
		},
	},
	template: `
		<div class="ui-btn ui-btn-primary ui-btn-sm ui-btn-round ui-btn-icon-add ui-btn-no-caps group-add-dashboards-button"
			@click="onAddDashboardClick"
			ref="addDashboardButton"
		>
			{{ $Bitrix.Loc.getMessage('BI_GROUP_ADD_DASHBOARD') }}
		</div>
	`,
};
