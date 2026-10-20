/* eslint-disable */
this.BX = this.BX || {};
this.BX.Messenger = this.BX.Messenger || {};
this.BX.Messenger.v2 = this.BX.Messenger.v2 || {};
this.BX.Messenger.v2.Component = this.BX.Messenger.v2.Component || {};
(function (exports, ui_system_chip_vue, im_v2_lib_counter) {
	'use strict';

	// @vue/component
	const NavigationSection = {
		name: 'NavigationSection',
		components: {
			Chip: ui_system_chip_vue.Chip
		},
		props: {
			text: {
				type: String,
				required: true
			},
			isSelected: {
				type: Boolean,
				required: true
			},
			counter: {
				type: Number,
				default: 0
			}
		},
		computed: {
			ChipSize: () => ui_system_chip_vue.ChipSize,
			chipDesign() {
				if (this.isSelected) {
					return ui_system_chip_vue.ChipDesign.OutlineAccent2;
				}
				return ui_system_chip_vue.ChipDesign.OutlineNoAccent;
			},
			formattedCounter() {
				return im_v2_lib_counter.CounterManager.formatCounter(this.counter);
			}
		},
		methods: {
			handleActivationKeydown(event) {
				// The focusable node is the inner Chip; its keydown bubbles here. Synthesize the native
				// click the mouse path uses (the parent binds @click, which falls through to this root),
				// so keyboard and mouse share one selection handler.
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();
					this.$el.click();
				}
			}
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
	`
	};

	exports.NavigationSection = NavigationSection;

})(this.BX.Messenger.v2.Component.List = this.BX.Messenger.v2.Component.List || {}, BX.UI.System.Chip.Vue, BX.Messenger.v2.Lib);
//# sourceMappingURL=navigation-section.bundle.js.map
