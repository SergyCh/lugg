import { Dom, Loc } from 'main.core';
import { Outline } from 'ui.icon-set.api.core';
import 'ui.icon-set.outline';
import { defineComponent, markRaw } from 'ui.vue3';
import { AirButtonStyle, Button as UiButton, ButtonSize } from 'ui.vue3.components.button';
import { mapState } from 'ui.vue3.pinia';

import { HeaderElement, type HeaderElementValue } from '../../const/element';
import { HeaderTestId } from '../../const/testid';
import { copyLink } from '../../feature/copy-link/copy-link';
import { openAccess } from '../../feature/open-access-popup/open-access-popup';
import { ButtonSpinner } from '../../lib/button-spinner/button-spinner';
import { useCompositionStore } from '../../model/composition/composition';
import { type CompositionModel } from '../../model/composition/types';

import './action-bar.css';

type ActionDescriptor = {
	element: HeaderElementValue,
	icon: string,
	phraseCode: string,
	testId: string,
	/** Only the access action carries a visible caption; the rest are icons on every width. */
	hasCaption: boolean,
	/** An action which gives its promise back keeps its own button waiting until the work is over. */
	run: (composition: CompositionModel) => void | Promise<void>,
};

type HeaderAction = {
	element: HeaderElementValue,
	icon: string,
	caption: string,
	text: string,
	dataset: { headerAction: HeaderElementValue, testid: string },
	run: () => void | Promise<void>,
};

type ActionBarState = {
	/** The bar carries out one action at a time, so a single element names the button which waits. */
	waitingElement: HeaderElementValue | null,
	spinner: ButtonSpinner | null,
};

/** Declaration order is the render order; it repeats the order of the elements in the composition. */
const ActionDescriptors: ActionDescriptor[] = [
	{
		element: HeaderElement.Access,
		icon: Outline.THREE_PERSONS,
		phraseCode: 'DISK_DOCUMENT_HEADER_ACCESS_ACTION',
		testId: HeaderTestId.Access,
		hasCaption: true,
		// the popup arrives with the extension of its own, so the button waits until it is on the screen
		run: (composition: CompositionModel) => {
			return openAccess(composition);
		},
	},
	{
		element: HeaderElement.CopyLink,
		icon: Outline.LINK,
		phraseCode: 'DISK_DOCUMENT_HEADER_COPY_LINK_ACTION',
		testId: HeaderTestId.CopyLink,
		hasCaption: false,
		// the address of the object as the composition gives it: copying turns no access on
		run: (composition: CompositionModel) => {
			void copyLink(composition.urls.unifiedLink);
		},
	},
];

/**
 * Actions of the header: access and copying of the link. An action belongs to the bar only while its
 * element belongs to the composition; the bar keeps no rules of its own and asks the features of the
 * extension to do the work.
 */
export const ActionBar = defineComponent({
	name: 'DiskDocumentHeaderActionBar',
	components: {
		UiButton,
	},
	props: {
		showCaptions: {
			type: Boolean,
			default: true,
		},
	},
	setup(): Object
	{
		return {
			AirButtonStyle,
			ButtonSize,
		};
	},
	data(): ActionBarState
	{
		return {
			waitingElement: null,
			spinner: null,
		};
	},
	computed: {
		...mapState(useCompositionStore, ['composition', 'hasElement']),
		actions(): HeaderAction[]
		{
			const composition: CompositionModel | null = this.composition;
			if (composition === null)
			{
				return [];
			}

			return ActionDescriptors
				.filter((descriptor: ActionDescriptor) => this.hasElement(descriptor.element))
				.map((descriptor: ActionDescriptor) => this.createAction(descriptor, composition))
			;
		},
	},
	watch: {
		// nothing in the render depends on the wait any more, so the update of the bar is no news about it
		waitingElement(): void
		{
			this.syncButtonAttributes();
			this.syncSpinner();
		},
	},
	mounted(): void
	{
		this.syncButtonAttributes();
		this.syncSpinner();
	},
	updated(): void
	{
		this.syncButtonAttributes();
		this.syncSpinner();
	},
	beforeUnmount(): void
	{
		this.destroySpinner();
	},
	methods: {
		createAction(descriptor: ActionDescriptor, composition: CompositionModel): HeaderAction
		{
			const caption = Loc.getMessage(descriptor.phraseCode) ?? '';
			const { run } = descriptor;

			return {
				element: descriptor.element,
				icon: descriptor.icon,
				caption,
				text: descriptor.hasCaption && this.showCaptions ? caption : '',
				dataset: { headerAction: descriptor.element, testid: descriptor.testId },
				run: () => run(composition),
			};
		},
		async handleAction(action: HeaderAction): Promise<void>
		{
			// the button which waits stays operable so it keeps the focus, and answers no press meanwhile
			if (this.waitingElement !== null)
			{
				return;
			}

			const work = action.run();
			if (!(work instanceof Promise))
			{
				return;
			}

			this.waitingElement = action.element;

			try
			{
				await work;
			}
			finally
			{
				this.waitingElement = null;
			}
		},
		/**
		 * The button of the design system takes no accessible name through its props, and a button which
		 * shows only an icon has no name of its own: the name is put onto the rendered node instead.
		 *
		 * The wait is told the same way. A waiting button is never `disabled`: that would take it out of
		 * the tab order and drop the focus of the person who has just pressed it.
		 */
		syncButtonAttributes(): void
		{
			const bar = this.$el;
			if (!(bar instanceof HTMLElement))
			{
				return;
			}

			this.actions.forEach((action: HeaderAction) => {
				const node = bar.querySelector(`[data-header-action="${action.element}"]`);
				if (!(node instanceof HTMLElement))
				{
					return;
				}

				const isWaiting = action.element === this.waitingElement;

				Dom.attr(node, 'aria-label', action.caption);
				Dom.attr(node, 'aria-busy', String(isWaiting));
				Dom.attr(node, 'aria-disabled', isWaiting ? 'true' : null);
			});
		},
		syncSpinner(): void
		{
			if (this.waitingElement === null)
			{
				this.destroySpinner();

				return;
			}

			const bar = this.$el;
			if (!(bar instanceof HTMLElement))
			{
				return;
			}

			const target = bar.querySelector(`[data-header-action="${this.waitingElement}"]`);
			if (!(target instanceof HTMLElement))
			{
				return;
			}

			this.spinner ??= markRaw(new ButtonSpinner());
			this.spinner.showOver(target);
		},
		destroySpinner(): void
		{
			this.spinner?.destroy();
			this.spinner = null;
		},
	},
	template: `
		<div v-if="actions.length > 0" class="disk-document-header-action-bar">
			<UiButton
				v-for="action in actions"
				:key="action.element"
				:text="action.text"
				:leftIcon="action.icon"
				:dataset="action.dataset"
				:size="ButtonSize.MEDIUM"
				:style="AirButtonStyle.OUTLINE"
				@click="handleAction(action)"
			/>
		</div>
	`,
});
