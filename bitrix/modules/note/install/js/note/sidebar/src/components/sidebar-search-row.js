import { BIcon } from 'ui.icon-set.api.vue';
import 'ui.icon-set.outline';

import { SidebarSearchInput } from './sidebar-search-input';
import { SidebarCreateButton } from './sidebar-create-button';

export const SidebarSearchRow = {
	name: 'SidebarSearchRow',
	components: {
		SidebarSearchInput,
		SidebarCreateButton,
		BIcon,
	},
	props: {
		state: { type: Object, required: true },
		actions: { type: Object, required: true },
	},
	emits: ['navigate-document', 'navigate-search'],
	// Hidden in the public circuit. A visitor has no search: it would answer for the whole portal, not for the
	// collection the link opens, and no right of the permissions dictionary describes it. The create
	// button next to it is shut by the dictionary, so with both gone the row itself is not drawn.
	inject: {
		isPublicMode: { default: false },
	},
	methods: {
		focusInput(): void
		{
			this.$refs.searchInput?.focusInput();
		},
	},
	computed: {
		showSearchInput(): boolean
		{
			return !this.isPublicMode;
		},
		showCreateButton(): boolean
		{
			return Boolean(
				this.state?.permissions?.canEditCollections
				|| this.state?.permissions?.hasManageableCollection,
			);
		},
	},
	template: `
		<div
			v-if="showSearchInput || showCreateButton"
			class="sidebar-search-row"
			:class="{ 'sidebar-search-row--no-create': !showCreateButton }"
		>
			<SidebarSearchInput
				v-if="showSearchInput"
				ref="searchInput"
				@navigate-document="$emit('navigate-document', $event)"
				@navigate-search="$emit('navigate-search', $event)"
			/>
			<SidebarCreateButton :state="state" :actions="actions" variant="row" />
		</div>
	`,
};
