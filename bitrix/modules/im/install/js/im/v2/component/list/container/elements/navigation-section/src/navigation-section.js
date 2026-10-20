import { ChipDesign, ChipSize, Chip } from 'ui.system.chip.vue';

import { CounterManager } from 'im.v2.lib.counter';

import './css/navigation-section.css';

type ChipDesignItem = $Values<typeof ChipDesign>;

// @vue/component
export const NavigationSection = {
	name: 'NavigationSection',
	components: { Chip },
	props: {
		text: {
			type: String,
			required: true,
		},
		isSelected: {
			type: Boolean,
			required: true,
		},
		counter: {
			type: Number,
			default: 0,
		},
	},
	computed: {
		ChipSize: () => ChipSize,
		chipDesign(): ChipDesignItem
		{
			if (this.isSelected)
			{
				return ChipDesign.OutlineAccent2;
			}

			return ChipDesign.OutlineNoAccent;
		},
		formattedCounter(): string
		{
			return CounterManager.formatCounter(this.counter);
		},
	},
	methods: {
		handleActivationKeydown(event: KeyboardEvent): void
		{
			// The focusable node is the inner Chip; its keydown bubbles here. Synthesize the native
			// click the mouse path uses (the parent binds @click, which falls through to this root),
			// so keyboard and mouse share one selection handler.
			if (event.key === 'Enter' || event.key === ' ')
			{
				event.preventDefault();
				this.$el.click();
			}
		},
	},
	template: `
		<div
			class="bx-im-list-container-navigation-section__container"
			:class="{ '--selected': isSelected }"
			@keydown="handleActivationKeydown"
		>
			<Chip
				:text="text"
				:rounded="true"
				:size="ChipSize.Md"
				:design="chipDesign"
				role="button"
				:aria-current="isSelected"
			/>
			<div v-if="counter > 0" class="bx-im-list-container-navigation-section__counter">{{ formattedCounter }}</div>
		</div>
	`,
};
