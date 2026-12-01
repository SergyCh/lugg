import { Runtime } from 'main.core';
import { type Component } from 'ui.vue3';

type CheckboxExports = {
	Checkbox: Component,
};

// The checkbox is needed only once a window opens, so the form does not carry it
export function loadCheckbox(): Promise<Component>
{
	return Promise.all([
		// The Vue component ships in the parent bundle, and ui.system.checkbox.vue does not load it by itself
		Runtime.loadExtension('ui.system.checkbox'),
		Runtime.loadExtension('ui.system.checkbox.vue'),
	]).then(([, exports]: unknown[]): Component => (exports as CheckboxExports).Checkbox);
}
