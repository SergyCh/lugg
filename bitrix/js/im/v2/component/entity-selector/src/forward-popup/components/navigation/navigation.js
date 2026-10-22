import { ScrollWithGradient, ScrollDirection } from 'im.v2.component.elements.scroll-with-gradient';
import { NavigationSection } from 'im.v2.component.list.container.elements.navigation-section';

import { type ForwardSectionId } from 'im.v2.component.search';

import { type ForwardSectionItem } from '../../const/section-config';

import './navigation.css';

// @vue/component
export const ForwardNavigation = {
	name: 'ForwardNavigation',
	components: { ScrollWithGradient, NavigationSection },
	props: {
		sections: {
			type: Array,
			required: true,
		},
		currentSection: {
			type: String,
			default: null,
		},
	},
	emits: ['selectSection'],
	computed: {
		ScrollDirection: () => ScrollDirection,
		items(): ForwardSectionItem[]
		{
			return this.sections;
		},
	},
	methods: {
		onSelectSection(type: ForwardSectionId)
		{
			this.$emit('selectSection', type);
		},
	},
	template: `
		<ScrollWithGradient :direction="ScrollDirection.horizontal">
			<div class="bx-im-entity-selector-forward-navigation__section_container" role="tablist">
				<NavigationSection
					v-for="{ type, getTitle } in items"
					:key="type"
					role="tab"
					:aria-selected="currentSection === type"
					:text="getTitle()"
					:isSelected="currentSection === type"
					@click="onSelectSection(type)"
				/>
			</div>
		</ScrollWithGradient>
	`,
};
