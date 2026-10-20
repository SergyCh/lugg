import type { BitrixVueComponentProps } from 'ui.vue3';
import { Dom } from 'main.core';
import { BaseEvent } from 'main.core.events';
import { Dialog, Item } from 'ui.entity-selector';
import { Scope } from '../type';

export const ScopeSelector: BitrixVueComponentProps = {
	props: {
		dashboardId: {
			type: Number,
			required: true,
		},
	},
	beforeUnmount()
	{
		this.dialog = null;
	},
	computed: {
		scopes(): Array
		{
			return this.$store.getters.getDashboardScopes(this.dashboardId);
		},
		scopeNames(): string
		{
			return this.scopes.map((scope) => scope.name).join(', ');
		},
	},
	methods: {
		openSelector()
		{
			if (!this.dialog)
			{
				this.initDialog();
			}
			this.dialog.show();
		},
		initDialog()
		{
			const preselectedItems = [];
			for (const scope: Scope of this.scopes)
			{
				preselectedItems.push(['biconnector-superset-scope', scope.code]);
			}
			this.dialog = new Dialog({
				targetNode: this.$refs.dashboardScopes,
				width: 350,
				height: 300,
				dropdownMode: true,
				compactView: true,
				showAvatars: false,
				enableSearch: true,
				preload: true,
				preselectedItems,
				entities: [
					{
						id: 'biconnector-superset-scope',
						dynamicLoad: true,
						dynamicSearch: true,
					},
				],
				events: {
					'Item:onSelect': this.handleScopeChange,
					'Item:onDeselect': this.handleScopeChange,
				},
			});
			this.dialog.getPopup().setOffset({ offsetLeft: -320 });
			this.dialog.adjustPosition();
			Dom.addClass(this.dialog.getContainer(), 'biconnector-scope-selector');
		},
		handleScopeChange(event: BaseEvent)
		{
			const dialog: Dialog = event.getTarget();
			const selectedItems: Item[] = dialog.getSelectedItems();
			const scopes = [];
			for (const selectedItem: Item of selectedItems)
			{
				scopes.push({
					code: selectedItem.getId(),
					name: selectedItem.getTitle(),
				});
			}
			this.$store.commit('setDashboardScopes', {
				dashboardId: this.dashboardId,
				scopes,
			});
		},
	},
	template: `
		<span @click="openSelector">{{scopeNames}}</span>
		<span ref="dashboardScopes"></span>
	`,
};
