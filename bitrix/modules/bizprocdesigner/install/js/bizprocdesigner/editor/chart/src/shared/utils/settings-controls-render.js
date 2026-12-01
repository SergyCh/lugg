import { Dom, Event, Runtime, Type } from 'main.core';
import { markRaw } from 'ui.vue3';
import { FeatureCode } from 'bizprocdesigner.feature';

import { useFeature } from '../composables/feature';
import { ensureFieldsFramework, getLoadedFieldsFramework } from './fields-framework-loader.ts';

/**
 * The shared slice of rendering the settings controls of a node.
 *
 * Four forms - the ordinary panel, the base settings of a composite node, the form of a nested action
 * and the form of a test run - hand their fields over to the field engine of `bizproc` and then wait
 * for one global event without a payload. The order of that handover is what this module owns, and the
 * differences of the forms are parameters of the call rather than decisions made here.
 *
 * Which engine draws the fields is decided here and nowhere else: with the feature on and the
 * framework of `bizproc.fields` at hand the fields go to it, and the legacy collection of the core
 * draws them otherwise. Both branches answer with the same map, so no form knows the difference.
 *
 * Whether the fields of the framework accept an inserted value is decided here too, and for the same
 * reason: the adapters of the two points of insertion are handed to the manager once, at its
 * construction. What they offer is not decided here - the `...` button opens the old value selector
 * of the editor and the `sigma` one the value constructor, both built in the layer of the forms over
 * the context of their node, and the ready providers come down as parameters of the call.
 *
 * The one invariant worth naming: the subscription on the finish event stands before anything foreign
 * runs - before the constructor of an activity renderer (modules `bizproc`, `crm`) and before any
 * callback of the form. The event of the engine arrives in a microtask at the earliest, so a single
 * yield of control between the call of the collection and the subscription would lose it forever, and
 * the form would stay under its loading indicator. That is what keeps the wait for the lazy load of
 * the framework at the entry of the asynchronous call and out of the handover itself.
 */

const RENDER_FINISHED_EVENT = 'BX.Bizproc.FieldType.onCollectionRenderControlFinished';

/**
 * The content of a node the engine hands back before it fills it in
 * (`Dom.create('div', { text: '...' })`, `bizproc/install/js/bizproc/fieldtype.js`). The guard
 * against an event of a foreign sender is written against this literal of a foreign module: change
 * it there and the guard silently degrades into "accept the first event".
 */
const ENGINE_PLACEHOLDER_TEXT = '...';

/**
 * The marker of a field the framework handed to the server instead of drawing it
 * (`BackendRenderer.renderPlaceholder()`, module `bizproc`). The answer is read off the result of
 * the collection and never off `FieldRegistry`: a registered type whose factory answered `null`
 * goes to the server too, and asking the registry would say "nothing is pending" for it.
 */
const BACKEND_PLACEHOLDER_CLASS = 'bizproc-fields-backend-placeholder';

/** A field with a renderer of its own: the engine is not asked to draw it. */
const CUSTOM_CONTROL_TYPE = 'custom';

/**
 * The adapter of value insertion for the fields of the framework. Named by a string and
 * never imported, for the same reason the framework itself is not: an import would put the extension
 * into the `rel` of the built config of the editor, and it would arrive on every page load while the
 * feature is off.
 */
const SELECTION_EXTENSION = 'bizprocdesigner.fields-selection';

const noop = () => {};

type FieldsFramework = {
	FieldManager: Function,
	RenderMode: { [key: string]: string },
	EventName: { [key: string]: string },
};

/**
 * A render of the framework branch as the slice keeps it: the map the forms read, the manager whose
 * life belongs to the slice, and the nodes of the fields that went to the server - the only fields
 * the finish event of the framework is about, and the only ones still wearing the legacy hint button.
 */
type FrameworkRender = {
	manager: Object,
	controls: Object,
	backendNodes: Array<HTMLElement>,
	writeFieldValue: (fieldName: string, value: string) => boolean,
};

type FinishSubscription = {
	whenEventDone: Promise<void>,
	unsubscribe: () => void,
};

type FormControls = {
	instance: ?Object,
	controls: Object,
};

type PreparedField = {
	property: Object,
	value: mixed,
	fieldName: ?string,
	controlId: ?string,
};

type PrepareOptions = {
	shouldSeedDefaults?: () => boolean,
};

type RenderParams = {
	documentType: Array<string>,
	fields: Array<PreparedField>,
	/**
	 * What the value constructor over a field of this form offers, handed down by the form itself.
	 * The collection of sources belongs to the layer of the forms, and this module is below it, so the
	 * ready provider comes in as a parameter instead of being reached up for. A form that names none
	 * gets no insertion at all.
	 */
	sourcesProvider?: () => mixed,
	/**
	 * What the `...` button of a field of this form opens - the old value selector, built by the layer
	 * of the forms over the context of its node. Comes in ready, and for the same reason the sources
	 * do; a form that names none leaves that button of the framework without a handler, which is the
	 * field a form had before this point of insertion existed.
	 */
	selectionProvider?: ?Object,
	skipHiddenControls?: boolean,
	isRenderCancelled: () => boolean,
	resolveRendererType: () => ?string,
	renderCustomControl?: ?(field: PreparedField, customRenderers: Object) => ?HTMLElement,
	onRendererCreated?: ?(instance: Object) => void,
	guardForeignEvent?: boolean,
	awaitRendererControls?: boolean,
	awaitNextTick?: ?() => Promise<void>,
	onRenderFinished: () => void | Promise<void>,
	resolveOnRelease?: boolean,
};

type RenderHandle = {
	controls: ?Object,
	whenFinished: Promise<void>,
	release: () => void,
	/**
	 * Writes a value into a field of the framework through the field itself, so the control on screen,
	 * the mode of the field and its widget settle together. `null` on the legacy branch and on a
	 * cancelled render - a caller holding one writes into the DOM as it always has.
	 */
	writeFieldValue: ?(fieldName: string, value: string) => boolean,
};

const isValueEmpty = (value: mixed): boolean => {
	return (
		value === undefined
		|| value === null
		|| value === ''
		|| (Type.isArray(value) && value.length === 0)
	);
};

/**
 * Whether the engine has drawn everything it was handed. The only way to tell the own finish event
 * from the event of a foreign sender: the event carries no payload, and an activity renderer the
 * panel itself creates calls the same collection.
 */
function isCollectionRendered(rendered: Object): boolean
{
	return Object.values(rendered).every(
		(node: HTMLElement) => node.childElementCount > 0 || node.textContent !== ENGINE_PLACEHOLDER_TEXT,
	);
}

/**
 * Field descriptions of the server turned into the set a form works on: an empty value of a new form
 * is seeded from `property.Default`, and `fieldName`/`controlId` are set to `property.FieldName`
 * literally.
 *
 * The prepared set stays the property of the form: it walks it while building the rows, collects the
 * field map for `afterFormRender()` out of it and keeps its own derived state on it.
 */
export function prepareSettingsControls(
	rawControls: Array<Object>,
	options: PrepareOptions = {},
): Array<PreparedField>
{
	// Read once for the whole set, before the walk.
	const shouldSeedDefaults = Type.isFunction(options.shouldSeedDefaults)
		? options.shouldSeedDefaults()
		: false
	;

	return (rawControls ?? [])
		.map((control: Object) => {
			const property = control.property || {};
			let value = control.value;

			if (shouldSeedDefaults && property.Default !== undefined && isValueEmpty(value))
			{
				value = property.Default;
			}

			return {
				...control,
				value,
				fieldName: property.FieldName || null,
				controlId: property.FieldName || null,
			};
		})
	;
}

/**
 * The one adaptation of a field description the framework branch makes, and it is made on a copy: the
 * original belongs to the diagram store, and `edit-base-settings` reads `Description` out of it for a
 * line of its own.
 */
function withDescriptionAsPlaceholder(property: Object): Object
{
	if (Type.isStringFilled(property.Placeholder) || !Type.isStringFilled(property.Description))
	{
		return property;
	}

	return { ...property, Placeholder: property.Description };
}

/**
 * The framework branch of the handover. Its map answers in the shape the engine answers in: the walk
 * over the fields below reads it by `controlId` and stays blind to which branch drew a field. The
 * manager and the nodes that went to the server travel beside the map - see `FrameworkRender`.
 */
function renderCollectionWithFramework(
	framework: FieldsFramework,
	selectionProvider: ?Object,
	builderProvider: ?Object,
	documentType: Array<string>,
	fields: Array<PreparedField>,
): FrameworkRender
{
	const options: Object = {
		documentType,
		renderMode: framework.RenderMode.NewDesigner,
		showLabels: false,
	};
	// One option per point of insertion, each named only when there is an adapter to name: `null`
	// turns its point off, and an absent one leaves the framework its own choice - which is what a
	// form without a provider gets. The `...` button opens the old value selector, the `sigma` one
	// the value constructor, and a field the server drew is decorated by the constructor.
	if (selectionProvider)
	{
		options.selectionProvider = selectionProvider;
	}

	if (builderProvider)
	{
		options.builderProvider = builderProvider;
	}

	const manager = new framework.FieldManager(options);

	const rendered = manager.renderCollection(fields.map((field: PreparedField) => ({
		property: withDescriptionAsPlaceholder(field.property),
		fieldName: field.fieldName,
		value: field.value,
	})));

	// Paired by input order: an entry of the manager carries an id of its own making, and
	// `renderCollection()` answers one entry per item in the order it was handed them.
	const controls = {};
	const fieldIds = {};
	rendered.forEach((entry: Object, index: number) => {
		controls[fields[index].controlId] = entry.node;
		// A field that went to the server keeps no instance in the framework to write into, and its
		// markup is the legacy control: such a field is left out of the ids, so a write over it falls
		// back to the DOM instead of being reported as done and lost.
		if (!Dom.hasClass(entry.node, BACKEND_PLACEHOLDER_CLASS))
		{
			fieldIds[fields[index].fieldName] = entry.fieldId;
		}
	});

	// Read right here, before the first asynchronous fill: a placeholder is still the very node the
	// manager handed back, and nothing has been replaced yet.
	const backendNodes = rendered
		.map((entry: Object) => entry.node)
		.filter((node: HTMLElement) => Dom.hasClass(node, BACKEND_PLACEHOLDER_CLASS))
	;

	// The id the manager issued is the only address a field of the framework answers to, and it lives
	// as long as this render does - so what leaves the slice is the write itself and not the manager.
	// Answers whether the framework took the write: a field it does not keep is written by the caller
	// the way it always has been.
	const writeFieldValue = (fieldName: string, value: string): boolean => {
		const fieldId = fieldIds[fieldName];
		if (Type.isUndefined(fieldId))
		{
			return false;
		}

		manager.setFieldValue(fieldId, value);

		return true;
	};

	return { manager, controls, backendNodes, writeFieldValue };
}

/**
 * Hands the fields over to the engine and returns the render in flight.
 *
 * Synchronous by contract: the control map and the subscription on the finish event both exist by
 * the time the call returns, so a form may put the map into its template in the same render pass.
 * The framework is taken as it is found on the page (`getLoadedFieldsFramework()`) and never waited
 * for, so with the feature on the fields go to it only once some asynchronous caller has brought it
 * in, and to the legacy collection until then. No form of the editor enters here today - every one
 * of them can wait for the load and uses the asynchronous entry below.
 *
 * @returns `controls` - the map `controlId -> HTMLElement`, `null` when the render was cancelled and
 *          `{}` when the collection was empty (the two are told apart on purpose: a form standing
 *          behind a guard on the map must not open it for a cancelled render, while an empty
 *          collection is a form with nothing to fill in); `whenFinished` - the attempt is over,
 *          success not guaranteed;
 *          `release` - takes the subscription off, releases the manager of the framework branch and,
 *          with `resolveOnRelease`, settles the promise;
 *          `writeFieldValue` - the write through the field of the framework, `null` where there is no
 *          framework to write through.
 */
export function startSettingsControlsRender(params: RenderParams): RenderHandle
{
	return renderSettingsControls(params, getLoadedFieldsFramework(), null);
}

/**
 * The same handover behind the lazy load of the framework. The wait stands before the call of the
 * collection and not between it and the subscription, so the one invariant of the module survives:
 * whichever branch draws the fields, nothing foreign runs before the subscription is in place.
 */
export async function startSettingsControlsRenderAsync(params: RenderParams): Promise<RenderHandle>
{
	const frameworkLoad = ensureFieldsFramework();
	// The adapter is asked for beside the framework, and only where the framework is to be loaded at all:
	// with the feature off it stays off the page. A form on the legacy path hands its fields over in the
	// same microtask it did before insertion existed, and the forms whose collection turns out empty
	// answer their callers in that same tick.
	if (!Type.isFunction(params.sourcesProvider) || !useFeature().isFeatureAvailable(FeatureCode.fieldsFramework))
	{
		return renderSettingsControls(params, await frameworkLoad, null);
	}

	const [framework, BuilderProvider] = await Promise.all([frameworkLoad, ensureBuilderProvider()]);
	// The adapter is built per render and not per page: it answers with the sources around the node of
	// this very form, and one adapter shared between forms would answer for whichever of them built it
	// last. The manager releases it with itself (`FieldManager.destroy()`), so its life is this render.
	// The provider travels through untouched - when it is asked and what it reads is the form's business.
	const builderProvider = framework && BuilderProvider
		? new BuilderProvider({ sourcesProvider: params.sourcesProvider })
		: null
	;

	return renderSettingsControls(params, framework, builderProvider);
}

let pendingSelectionLoad = null;

/**
 * The class of the adapter, or `null` when the load broke. Asked for on the way to the framework
 * branch, beside the framework itself, and remembered by the promise: `Runtime.loadExtension` keeps
 * what it has answered for the whole page, so the request goes out once however many forms open.
 *
 * A refusal leaves the fields drawn and insertion off rather than the form under its loader: the
 * button of the value constructor is not what a form of settings exists for.
 */
function ensureBuilderProvider(): Promise<?Function>
{
	pendingSelectionLoad ??= Runtime.loadExtension(SELECTION_EXTENSION)
		.then((exports) => exports.DesignerSelectionProvider)
		.catch((error) => {
			console.error(`fieldsFramework: failed to load the ${SELECTION_EXTENSION} extension`, error);

			return null;
		})
	;

	return pendingSelectionLoad;
}

/**
 * The subscription on the finish event of the engine that drew the fields, and the wait it opens.
 *
 * Synchronous from the first line to the last: the caller hands the fields over and comes here with
 * nothing in between, which is what keeps the one invariant of the module.
 *
 * Each branch waits for the finish signal of its own engine and never for the other one: the event
 * of the framework does not reach the legacy collection, the event of the engine does not reach the
 * framework, and waiting for one that never comes would hang the form.
 */
function subscribeToRenderFinish(
	params: RenderParams,
	framework: ?FieldsFramework,
	frameworkRender: ?FrameworkRender,
	rendered: Object,
	options: Object = {},
): FinishSubscription
{
	const backendNodes = frameworkRender?.backendNodes ?? [];
	const renderedRef = options.renderedRef ?? { value: rendered };
	const shouldWaitForLegacyRender = options.shouldWaitForLegacyRender === true;

	let unsubscribe = noop;
	let whenEventDone = Promise.resolve();
	if (backendNodes.length > 0)
	{
		whenEventDone = new Promise((resolve) => {
			const eventName = framework.EventName.BackendRenderFinished;
			const handler = () => {
				// The event is global and carries no payload, so a foreign collection fires the same one:
				// the finish is judged by our own nodes. A placeholder holds `aria-busy` until it is
				// filled and drops it on success and on a chunk error alike, so the wait ends in both
				// cases, and a foreign event over nodes still busy leaves the subscription standing.
				if (backendNodes.some((node: HTMLElement) => node.hasAttribute('aria-busy')))
				{
					return;
				}

				unsubscribe();
				resolve();
			};

			unsubscribe = () => Event.EventEmitter.unsubscribe(eventName, handler);
			Event.EventEmitter.subscribe(eventName, handler);
		});
	}
	else if (!frameworkRender && (shouldWaitForLegacyRender || Object.keys(rendered).length > 0))
	{
		whenEventDone = new Promise((resolve) => {
			const handler = () => {
				if (params.guardForeignEvent && !isCollectionRendered(renderedRef.value))
				{
					return;
				}

				unsubscribe();
				resolve();
			};

			unsubscribe = () => Event.EventEmitter.unsubscribe(RENDER_FINISHED_EVENT, handler);
			Event.EventEmitter.subscribe(RENDER_FINISHED_EVENT, handler);
		});
	}
	// An empty collection gets no subscription at all: the engine keeps its whole render behind
	// `isArrayFilled(controlsData)` and emits nothing, so waiting for the event would hang the form
	// forever. A render of the framework that left no field to the server is over the moment it
	// returns, and it emits nothing either (`BackendRenderer.#flush()` returns on an empty queue).
	// The fast path is unconditional and means "do not wait for the event", not "skip the tail".

	return { whenEventDone, unsubscribe };
}

/**
 * The foreign code of the render: the constructor of an activity renderer, its own callbacks and the
 * walk over the fields. It is called below the subscription and never above it, and it is synchronous
 * throughout - the map it answers with goes into the template of a form in the same render pass.
 */
function buildFormControls(params: RenderParams, rendered: Object): FormControls
{
	const rendererType = params.resolveRendererType();
	// The name is asked for only when there is a type to build it from: `${null}Renderer` addresses
	// nothing and reads as if it did.
	const RendererClass = Type.isStringFilled(rendererType) && Type.isFunction(window[`${rendererType}Renderer`])
		? window[`${rendererType}Renderer`]
		: null
	;
	// markRaw over the result of the constructor and not over the class: a renderer may hand back an
	// instance of a foreign class, and a reactive proxy over it breaks the private fields its own
	// methods read.
	const instance = RendererClass ? markRaw(new RendererClass()) : null;
	if (instance)
	{
		params.onRendererCreated?.(instance);
	}

	const customRenderers = Type.isFunction(instance?.getControlRenderers)
		? instance.getControlRenderers()
		: null
	;

	const controls = {};
	params.fields.forEach((field: PreparedField) => {
		let node = rendered[field.controlId];

		if (field.property.Type === CUSTOM_CONTROL_TYPE && instance && customRenderers)
		{
			node = params.renderCustomControl?.(field, customRenderers) ?? node;
		}

		if (node)
		{
			controls[field.controlId] = node;
		}
	});

	return { instance, controls };
}

function renderSettingsControls(
	params: RenderParams,
	framework: ?FieldsFramework,
	builderProvider: ?Object,
): RenderHandle
{
	// A feature flag on field types belongs here and nowhere else: the forms must not know about it.
	let toRender = params.fields.filter((field: PreparedField) => {
		return field.property.Type !== CUSTOM_CONTROL_TYPE;
	});
	if (params.skipHiddenControls)
	{
		toRender = toRender.filter((field: PreparedField) => !field.property.Hidden);
	}

	const frameworkRender = framework
		? renderCollectionWithFramework(
			framework,
			params.selectionProvider ?? null,
			builderProvider,
			params.documentType,
			toRender,
		)
		: null
	;
	let rendered = {};
	let earlyLegacySubscription = null;
	let legacyRenderedRef = null;
	if (frameworkRender)
	{
		rendered = frameworkRender.controls;
	}
	else
	{
		if (toRender.length > 0)
		{
			legacyRenderedRef = { value: rendered };
			earlyLegacySubscription = subscribeToRenderFinish(
				params,
				null,
				null,
				rendered,
				{
					shouldWaitForLegacyRender: true,
					renderedRef: legacyRenderedRef,
				},
			);
		}

		try
		{
			rendered = BX.Bizproc.FieldType.renderControlCollection(params.documentType, toRender, 'designer');
		}
		catch (error)
		{
			earlyLegacySubscription?.unsubscribe();
			throw error;
		}
		if (legacyRenderedRef)
		{
			legacyRenderedRef.value = rendered;
		}
	}

	// The predicate of the form is the only call allowed between the collection above and the
	// subscription below, and the form is required to keep it synchronous.
	if (params.isRenderCancelled())
	{
		earlyLegacySubscription?.unsubscribe();

		// A cancelled render hands no `release` to the form, so the manager goes here: its queue of
		// backend fields is flushed on a microtask and would otherwise reach dead nodes.
		frameworkRender?.manager.destroy();

		return { controls: null, whenFinished: Promise.resolve(), release: noop, writeFieldValue: null };
	}

	const backendNodes = frameworkRender?.backendNodes ?? [];
	const hasBackendFields = backendNodes.length > 0;

	let finishedResolve = noop;
	let finishedReject = noop;
	const whenFinished = new Promise((resolve, reject) => {
		finishedResolve = resolve;
		finishedReject = reject;
	});

	const { whenEventDone, unsubscribe } = earlyLegacySubscription
		?? subscribeToRenderFinish(params, framework, frameworkRender, rendered);

	// From here on nothing can lose the event, so the foreign code goes below the subscription: the
	// constructor of the renderer, its own callbacks and the walk over the fields.
	let instance = null;
	let controls = {};
	try
	{
		({ instance, controls } = buildFormControls(params, rendered));
	}
	catch (error)
	{
		// A call that throws hands no `release` to the form, so the subscription and the manager are
		// both given up here.
		unsubscribe();
		frameworkRender?.manager.destroy();
		throw error;
	}

	void (async () => {
		try
		{
			await whenEventDone;
			// The hint on `=` over the fields that came back from the server: the framework knows
			// nothing of the legacy hinter (`BackendRenderer.#initSelectors()` decorates by `data-role`
			// and never mentions it), and those fields still wear its button. Once per render and only
			// over those nodes - the initializer binds `keydown` anew on every call.
			if (hasBackendFields && !Type.isNil(BX.Bizproc?.Selector))
			{
				backendNodes.forEach((node: HTMLElement) => BX.Bizproc.Selector.initSelectors(node));
			}

			if (params.awaitRendererControls)
			{
				// A custom renderer may hand its own fields to the engine, which fills them asynchronously.
				await instance?.whenControlsRendered?.();
			}

			if (params.awaitNextTick)
			{
				await params.awaitNextTick();
			}

			if (!params.isRenderCancelled())
			{
				await params.onRenderFinished();
			}

			finishedResolve();
		}
		catch (error)
		{
			// Every link of the wait after the subscription is covered, not the tail alone: the form
			// gets a rejection instead of staying under the loading indicator forever.
			finishedReject(error);
		}
	})();

	const release = () => {
		unsubscribe();
		frameworkRender?.manager.destroy();
		// A point that asked for `resolveOnRelease` awaits the render, and the release of a displaced
		// render is what settles its promise - without this the awaiting form waits forever.
		if (params.resolveOnRelease)
		{
			finishedResolve();
		}
	};

	return { controls, whenFinished, release, writeFieldValue: frameworkRender?.writeFieldValue ?? null };
}
