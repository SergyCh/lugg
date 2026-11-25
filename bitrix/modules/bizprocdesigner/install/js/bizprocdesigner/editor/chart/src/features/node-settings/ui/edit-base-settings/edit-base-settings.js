import { mapActions, mapState } from 'ui.vue3.pinia';
import { Type, ajax, Event } from 'main.core';
import { EventEmitter } from 'main.core.events';

import { diagramStore } from '../../../../entities/blocks';
import {
	useNodeSettingsStore,
	EVENT_NAMES,
} from '../../../../entities/node-settings';
import { editorAPI } from '../../../../shared/api';
import { useLoc, usePropertyDialog } from '../../../../shared/composables';
import { Loader } from '../../../../shared/ui';
import { createUniqueId, deepEqual } from '../../../../shared/utils';
import { BxControl } from '../../directives/bx-control';
import { FormInputTracker } from '../../directives/form-input-tracker';
import { handleBpSelectorButtonClick } from '../../utils/bp-selector-button';
import { closeExpressionBuilder, mountExpressionBuilders } from '../../utils/expression-builder-mount';

import './style.css';

/**
 * EditBaseSettings — generic scaffold for the BASE_SETTINGS block (UX 935-82879).
 *
 * Renders: chip label + hint + a slot/container for node-specific fields.
 * Concrete fields (e.g. notification MVP) are provided by the owning node scenario
 * via the property-dialog controls mechanism (same as EditExtendedAction).
 *
 * Variant A invariant: base-settings is host-merged, so this component reuses
 * the same getNodeSettingsControls / renderPropertyDialog pipeline as action blocks.
 * The activityData.Properties are written back via changeRuleExpression.
 */

const Status = Object.freeze({
	Loading: 'loading',
	Loaded: 'loaded',
	Error: 'error',
	Empty: 'empty',
});

let baseSettingsIdCounter = 0;

// @vue/component
export const EditBaseSettings = {
	name: 'EditBaseSettings',
	components: { Loader },
	directives: { FormInputTracker, BxControl },
	props: {
		/** @type Construction with type === 'base-settings' */
		construction: {
			type: Object,
			required: true,
		},
		documentType: {
			type: Array,
			required: true,
		},
		/** @type DiagramTemplate | null */
		template: {
			type: [Object, null],
			required: true,
		},
	},
	setup(): { store: Object; getMessage: () => string; fieldIdPrefix: string; }
	{
		const store = diagramStore();
		const { getMessage } = useLoc();
		baseSettingsIdCounter++;

		return {
			store,
			getMessage,
			fieldIdPrefix: `editor-chart-edit-base-settings-${baseSettingsIdCounter}`,
		};
	},
	data(): { status: string; settingsForm: HTMLFormElement | null; nodeControls: Array | null; renderedControlsMap: Object | null; rendererInstance: Object | null; lastRenderRequestId: number; }
	{
		return {
			status: Status.Empty,
			settingsForm: null,
			nodeControls: null,
			renderedControlsMap: null,
			rendererInstance: null,
			lastRenderRequestId: 0,
		};
	},
	computed: {
		...mapState(useNodeSettingsStore, ['block', 'currentRule', 'nodeSettings']),
		Status: () => Status,
		/** Resolved document type for property-dialog rendering (uses fixed or diagram type). */
		propertiesDialogDocumentType(): Array<string>
		{
			const fixed = this.nodeSettings?.fixedDocumentType;
			if (Array.isArray(fixed) && fixed.length === 3)
			{
				return fixed;
			}

			return this.documentType;
		},
		isDocumentTypeReady(): boolean
		{
			return this.propertiesDialogDocumentType.length === 3;
		},
		activityData(): Object | null
		{
			return this.construction.expression?.activityData ?? null;
		},
	},
	watch: {
		propertiesDialogDocumentType(newVal: Array, oldVal: Array): void
		{
			if (!deepEqual(newVal, oldVal))
			{
				void this.init();
			}
		},
	},
	mounted(): void
	{
		void this.init();
	},
	unmounted(): void
	{
		this.lastRenderRequestId++;
		this.unsubscribe();
		this.cleanupFormResources();
		this.cancelDebouncedOnChange();
	},
	methods: {
		...mapActions(useNodeSettingsStore, ['changeRuleExpression']),

		isRenderCancelled(requestId: number): boolean
		{
			return this.lastRenderRequestId !== requestId;
		},

		/**
		 * Resolves the backing activity type whose property-dialog the base-settings form renders.
		 * Priority: the construction's node-action binding (actionId) → the persisted
		 * activityData.Type → the owning node's own type. actionId wins so a node-action-backed
		 * base-settings renders that action's fields deterministically instead of the node's.
		 */
		resolveBackingActivityType(): string | null
		{
			return this.construction.expression?.actionId
				?? this.activityData?.Type
				?? this.block?.activity?.Type
				?? null
			;
		},

		async init(): Promise<void>
		{
			if (!this.isDocumentTypeReady)
			{
				this.status = Status.Empty;
				this.clearForm();
				// Immediate commit: document type not ready means no form data to persist.
				this.commitOnChange();

				return;
			}

			// Determine the backing activity type for the form.
			const backingActivityType = this.resolveBackingActivityType();

			if (!backingActivityType)
			{
				// No backing activity type yet: show empty scaffold without controls.
				this.status = Status.Empty;

				return;
			}

			try
			{
				await this.loadForm(backingActivityType);
				this.subscribeOnBeforeSubmit();
			}
			catch (error)
			{
				this.status = Status.Error;
				console.error(error);
			}
		},

		subscribeOnBeforeSubmit(): void
		{
			this.unsubscribe();
			// Flush any pending debounced update immediately, then commit synchronously.
			this.onChangeCallback = () => {
				this.cancelDebouncedOnChange();
				this.commitOnChange();
			};
			EventEmitter.subscribe(EVENT_NAMES.BEFORE_SUBMIT_EVENT, this.onChangeCallback);
		},

		unsubscribe(): void
		{
			if (this.onChangeCallback)
			{
				EventEmitter.unsubscribe(EVENT_NAMES.BEFORE_SUBMIT_EVENT, this.onChangeCallback);
			}
		},

		/**
		 * Cancels any pending debounced onChange invocation.
		 * Called on unmount and before immediate flush.
		 */
		cancelDebouncedOnChange(): void
		{
			if (this._debounceTimer !== undefined)
			{
				clearTimeout(this._debounceTimer);
				this._debounceTimer = undefined;
			}
		},

		/**
		 * Synchronously commits form data to the store.
		 * Used both as the direct flush path (BEFORE_SUBMIT) and the debounce target.
		 */
		commitOnChange(): void
		{
			this.changeRuleExpression(this.construction, {
				rawActivityData: this.getFormData(),
			});
		},

		async loadForm(backingActivityType: string): Promise<void>
		{
			const requestId = ++this.lastRenderRequestId;
			this.clearForm();
			this.status = Status.Loading;

			let activity = this.activityData;
			if (!activity)
			{
				activity = {
					Name: createUniqueId(),
					Type: backingActivityType,
					Activated: 'Y',
					Properties: {},
				};
			}

			const compatibleTemplate = [{ Type: 'NodeWorkflowActivity', Children: [activity], Name: 'Template' }];

			try
			{
				const settingControls = await editorAPI.getNodeSettingsControls({
					documentType: this.propertiesDialogDocumentType,
					activity,
					workflow: {
						workflowParameters: JSON.stringify(this.template?.PARAMETERS ?? {}),
						workflowVariables: JSON.stringify(this.template?.VARIABLES ?? {}),
						workflowTemplate: JSON.stringify(compatibleTemplate),
						workflowConstants: JSON.stringify(this.template?.CONSTANTS ?? {}),
					},
					options: { hideEditorComment: true },
				});

				if (this.isRenderCancelled(requestId))
				{
					return;
				}

				if (Type.isArray(settingControls?.controls))
				{
					await this.renderNodeControls(settingControls.controls, requestId, activity);
				}
				else
				{
					const { createFormData } = usePropertyDialog();
					const formData = createFormData({
						id: activity.Name,
						documentType: this.propertiesDialogDocumentType,
						activity: backingActivityType,
						workflow: {
							parameters: this.template?.PARAMETERS ?? [],
							variables: this.template?.VARIABLES ?? [],
							template: compatibleTemplate,
							constants: this.template?.CONSTANTS ?? [],
						},
					});
					formData.append('options[hideEditorComment]', 'Y');
					await this.renderPropertyDialog(formData);
				}

				this.status = Status.Loaded;
			}
			catch (e)
			{
				if (!this.isRenderCancelled(requestId))
				{
					this.status = Status.Error;
					throw e;
				}
			}
		},

		async renderNodeControls(controls: Array, requestId: number, activity: Object): Promise<void>
		{
			this.nodeControls = this.prepareNodeControls(controls);
			const renderedControls = this.getRenderedControlsCollection();

			if (this.isRenderCancelled(requestId))
			{
				return;
			}

			const customRenderers = this.initRendererInstance();
			this.renderedControlsMap = this.buildRenderedControlsMap(renderedControls, customRenderers);

			await this.waitForRenderFinished(requestId, renderedControls);
		},

		prepareNodeControls(controls: Array): Array
		{
			const isNewActivity = !this.activityData;

			// Filter out default controls not relevant to base-settings:
			// - 'title' is the node title field shown on the main tab, not here.
			// - Hidden controls are kept (they carry values like MessageType=4 for round-trip)
			//   but are excluded from visible rendering via :class="{ hidden: field.property.Hidden }".
			const BASE_SETTINGS_EXCLUDED_FIELD_NAMES = new Set(['title']);

			return controls
				.filter((control) => !BASE_SETTINGS_EXCLUDED_FIELD_NAMES.has(control.property?.FieldName))
				.map((control) => {
					const property = control.property || {};
					let currentValue = control.value;

					if (isNewActivity && property.Default !== undefined)
					{
						const isEmpty = (
							currentValue === undefined
							|| currentValue === null
							|| currentValue === ''
							|| (Type.isArray(currentValue) && currentValue.length === 0)
						);

						if (isEmpty)
						{
							currentValue = property.Default;
						}
					}

					return {
						...control,
						value: currentValue,
						fieldName: property.FieldName || null,
						controlId: property.FieldName || null,
					};
				});
		},

		getRenderedControlsCollection(): Object
		{
			// Skip both 'custom' type (handled by initRendererInstance) and hidden fields
			// (hidden fields are submitted via native <input type="hidden"> elements,
			// so they do not need an async designer control rendered for them).
			return BX.Bizproc.FieldType.renderControlCollection(
				this.propertiesDialogDocumentType,
				this.nodeControls.filter((f) => f.property.Type !== 'custom' && !f.property.Hidden),
				'designer',
			);
		},

		initRendererInstance(): Object | null
		{
			const backingType = this.resolveBackingActivityType();
			if (!backingType)
			{
				return null;
			}

			const rendererName = `${backingType}Renderer`;
			const RendererClass = Type.isFunction(window[rendererName]) ? window[rendererName] : null;
			if (!RendererClass)
			{
				return null;
			}

			this.rendererInstance = new RendererClass();

			return Type.isFunction(this.rendererInstance.getControlRenderers)
				? this.rendererInstance.getControlRenderers()
				: null
			;
		},

		buildRenderedControlsMap(renderedControls: Object, customRenderers: Object | null): Object
		{
			const map = {};
			this.nodeControls.forEach((field) => {
				let control = renderedControls[field.controlId];

				if (field.property.Type === 'custom' && this.rendererInstance && customRenderers)
				{
					const renderer = customRenderers[field.property.CustomType];
					if (Type.isFunction(renderer))
					{
						control = renderer(field);
					}
				}

				if (control)
				{
					map[field.controlId] = control;
				}
			});

			return map;
		},

		async waitForRenderFinished(requestId: number, renderedControls: Object): Promise<void>
		{
			this.cleanupRenderFinishedHandler();

			// If, after excluding hidden/service fields, there are no controls left to render,
			// BX.Bizproc.FieldType.renderControlCollection() returns {} synchronously and never
			// emits onCollectionRenderControlFinished. Waiting for that event in this case would
			// hang loadForm() in Status.Loading forever, so finish immediately via the same
			// completion path used by the event handler below.
			if (Object.keys(renderedControls).length === 0)
			{
				await this.$nextTick();

				if (!this.isRenderCancelled(requestId))
				{
					if (this.rendererInstance?.afterFormRender)
					{
						this.rendererInstance.afterFormRender(this.$refs.settingsForm);
					}

					this.settingsForm = this.$refs.settingsForm;
					this.mountFormExpressionBuilders();
				}

				return;
			}

			await new Promise((resolve) => {
				const eventName = 'BX.Bizproc.FieldType.onCollectionRenderControlFinished';
				const handler = async () => {
					if (!this.isCollectionRendered(renderedControls))
					{
						return;
					}

					this.cleanupRenderFinishedHandler();
					await this.$nextTick();

					if (!this.isRenderCancelled(requestId))
					{
						if (this.rendererInstance?.afterFormRender)
						{
							this.rendererInstance.afterFormRender(this.$refs.settingsForm);
						}

						this.settingsForm = this.$refs.settingsForm;
						this.mountFormExpressionBuilders();
					}

					resolve();
				};

				this.pendingRenderFinishedHandler = { eventName, handler };
				Event.EventEmitter.subscribe(eventName, handler);
			});
		},

		isCollectionRendered(renderedControls: Object): boolean
		{
			return Object.values(renderedControls).every(
				(node: HTMLElement) => node.childElementCount > 0 || node.textContent !== '...',
			);
		},

		cleanupRenderFinishedHandler(): void
		{
			if (this.pendingRenderFinishedHandler)
			{
				const { eventName, handler } = this.pendingRenderFinishedHandler;
				Event.EventEmitter.unsubscribe(eventName, handler);
				this.pendingRenderFinishedHandler = null;
			}
		},

		async renderPropertyDialog(formData: FormData): Promise<void>
		{
			const { renderPropertyDialog } = usePropertyDialog();
			const form = await renderPropertyDialog(this.$refs.contentContainer, formData);
			if (form)
			{
				this.settingsForm = form;
				this.mountFormExpressionBuilders();
			}
		},

		/**
		 * Called from every branch that puts a form into settingsForm: the triggers are DOM
		 * post-processing over the rendered controls, so there is nothing to mount them onto
		 * earlier. The node context is the one onFormClick passes to the selector button, so
		 * the builder offers the same sources as that button.
		 */
		mountFormExpressionBuilders(): void
		{
			mountExpressionBuilders(this.settingsForm, {
				block: this.block,
				portId: this.currentRule?.id,
			});
		},

		clearForm(): void
		{
			this.cleanupFormResources();
			this.renderedControlsMap = null;
			this.nodeControls = null;

			if (this.$refs.contentContainer)
			{
				this.$refs.contentContainer.innerHTML = '';
			}
		},

		cleanupFormResources(): void
		{
			closeExpressionBuilder();
			this.cleanupRenderFinishedHandler();
			if (this.rendererInstance && Type.isFunction(this.rendererInstance.destroy))
			{
				this.rendererInstance.destroy();
			}

			this.rendererInstance = null;
			this.settingsForm = null;
		},

		getFormData(): Object | null
		{
			return this.extractFormData(this.settingsForm);
		},

		/**
		 * Debounced handler for form input/change events (300 ms).
		 * Prevents a full form scan + Pinia write on every keystroke.
		 * Before submit, BEFORE_SUBMIT_EVENT flushes via commitOnChange() synchronously.
		 */
		onChange(): void
		{
			this.cancelDebouncedOnChange();
			this._debounceTimer = setTimeout(() => {
				this._debounceTimer = undefined;
				this.commitOnChange();
			}, 300);
		},

		extractFormData(form: HTMLFormElement | null): Object | null
		{
			if (!form)
			{
				return null;
			}

			const formData = ajax.prepareForm(form).data;

			return {
				...formData,
				activityType: this.resolveBackingActivityType() ?? '',
				documentType: this.propertiesDialogDocumentType,
				id: Type.isStringFilled(formData.activity_id) ? formData.activity_id : createUniqueId(),
			};
		},

		onFormClick(event: MouseEvent): void
		{
			handleBpSelectorButtonClick(event, {
				form: this.settingsForm,
				store: this.store,
				block: this.block,
				portId: this.currentRule?.id,
				onChange: () => this.onChange(),
			});
		},
	},
	template: `
		<div
			class="editor-chart-node-settings-edit-base-settings"
			:data-test-id="$testId('complexNodeRuleSettingsBaseSettings')"
		>
			<div class="editor-chart-node-settings-edit-base-settings__content node-settings-panel">
				<!-- Live region: announces loading/error status changes to screen readers -->
				<div class="editor-chart-node-settings-edit-base-settings__status" aria-live="polite">
					<Loader v-if="status === Status.Loading" />
					<div
						v-if="status === Status.Error"
						class="editor-chart-node-settings-edit-base-settings__error"
					>
						{{ getMessage('BIZPROCDESIGNER_EDITOR_NODE_SETTINGS_BASE_SETTINGS_LOAD_ERROR') }}
					</div>
				</div>
				<form
					v-if="renderedControlsMap"
					id="form-settings-base-settings"
					ref="settingsForm"
					@click.capture="onFormClick"
					v-form-input-tracker="onChange"
				>
					<template v-for="field in nodeControls" :key="field.fieldName">
						<!-- Hidden fields: submit their default/current value but render no visible control -->
						<input
							v-if="field.property.Hidden"
							type="hidden"
							:name="field.fieldName"
							:value="field.value ?? ''"
						/>
						<!-- Visible fields: label + async BP control + optional caption below (mockup 935:29673).
							The legacy control renders asynchronously, so the row is exposed as a named
							group instead of a direct label/control link. -->
						<div
							v-else
							class="node-settings-edit-box"
							:id="'row_' + field.fieldName"
							role="group"
							:aria-labelledby="fieldIdPrefix + '-label-' + field.fieldName"
							:aria-describedby="field.property.Description ? fieldIdPrefix + '-description-' + field.fieldName : null"
						>
							<div
								class="edit-action-expression-form__label"
								:id="fieldIdPrefix + '-label-' + field.fieldName"
							>{{ field.property.Name }}</div>
							<div class="field-row" v-bx-control="renderedControlsMap[field.controlId]"></div>
							<div
								v-if="field.property.Description"
								class="editor-chart-node-settings-edit-base-settings__field-description"
								:id="fieldIdPrefix + '-description-' + field.fieldName"
							>
								{{ field.property.Description }}
							</div>
						</div>
					</template>
				</form>
				<!-- Rendered together with the Loader (as in edit-extended-action): the legacy
					fallback of loadForm() writes into contentContainer while status is Loading,
					so the ref must exist during the whole load. -->
				<div
					v-else
					@click.capture="onFormClick"
					v-form-input-tracker="onChange"
					ref="contentContainer"
				></div>
			</div>
		</div>
	`,
};
