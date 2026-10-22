/* eslint-disable */
this.BX = this.BX || {};
this.BX.Crm = this.BX.Crm || {};
this.BX.Crm.SettingsHub = this.BX.Crm.SettingsHub || {};
(function (exports, main_core, ui_notification, ui_vue3, ui_vue3_mixins_locMixin, ui_iconSet_api_vue, ui_iconSet_outline, ui_buttons, ui_system_input_vue, ui_vue3_components_popup, ui_system_label, ui_system_label_vue, ui_vue3_components_switcher, ui_switcher) {
	'use strict';

	const CrmSettingsHubActiveCapabilityChip = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActiveCapabilityChip',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			title: {
				type: String,
				required: true
			}
		},
		emits: ['clear'],
		setup() {
			return {
				Outline: ui_iconSet_api_vue.Outline
			};
		},
		computed: {
			prefixText() {
				return this.loc('CRM_SETTINGS_HUB_ACTIVE_PREFIX');
			},
			clearText() {
				return this.loc('CRM_SETTINGS_HUB_ACTIVE_CLEAR');
			}
		},
		template: `
		<div
			class="crm-settings-hub-application__active"
			data-testid="crm-settings-hub-application-active-capability"
		>
			<span class="crm-settings-hub-application__active-label">{{ prefixText }}</span>
			<span class="crm-settings-hub-application__active-title">{{ title }}</span>
			<button
				type="button"
				class="crm-settings-hub-application__active-clear"
				data-testid="crm-settings-hub-application-active-capability-clear"
				:aria-label="clearText"
				:title="clearText"
				@click="$emit('clear')"
			>
				<BIcon :name="Outline.CROSS_M" class="crm-settings-hub-application__active-clear-icon"/>
			</button>
		</div>
	`
	});

	const CrmSettingsHubCapabilityGroup = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCapabilityGroup',
		props: {
			group: {
				type: Object,
				required: true
			},
			activeCapabilityId: {
				type: String,
				default: null
			},
			selectedSectionId: {
				type: String,
				default: null
			},
			query: {
				type: String,
				required: true
			}
		},
		emits: ['select-capability', 'content-sections-change', 'activate'],
		computed: {
			captionId() {
				return `crm-settings-hub-cap-group-${this.group.id}`;
			}
		},
		template: `
		<section
			v-if="group.capabilities.length > 0"
			class="crm-settings-hub-application__cap-group"
			:data-testid="'crm-settings-hub-application-capability-group-' + group.id"
			:aria-labelledby="captionId"
		>
			<h2 :id="captionId" class="crm-settings-hub-application__cap-caption">{{ group.title }}</h2>
			<div
				class="crm-settings-hub-application__cap-grid"
				:data-testid="'crm-settings-hub-application-capability-grid-' + group.id"
			>
				<component
					v-for="capability in group.capabilities"
					:key="capability.id"
					:is="capability.component"
					:capability="capability"
					:active-capability-id="activeCapabilityId"
					:selected-section-id="selectedSectionId"
					:query="query"
					@select-capability="$emit('select-capability', $event)"
					@content-sections-change="$emit('content-sections-change', $event)"
					@activate="$emit('activate', $event)"
				/>
			</div>
		</section>
	`
	});

	const CrmSettingsHubEmptyState = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEmptyState',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			narrowed: {
				type: Boolean,
				required: true
			}
		},
		emits: ['reset'],
		setup() {
			return {
				searchIcon: ui_iconSet_api_vue.Outline.SEARCH
			};
		},
		computed: {
			title() {
				return this.loc(this.narrowed ? 'CRM_SETTINGS_HUB_EMPTY_SEARCH_TITLE' : 'CRM_SETTINGS_HUB_EMPTY_SECTION_TITLE');
			},
			text() {
				return this.loc(this.narrowed ? 'CRM_SETTINGS_HUB_EMPTY_SEARCH_TEXT' : 'CRM_SETTINGS_HUB_EMPTY_SECTION_TEXT');
			},
			resetText() {
				return this.loc('CRM_SETTINGS_HUB_SEARCH_RESET');
			}
		},
		template: `
		<div
			class="crm-settings-hub-application__empty"
			data-testid="crm-settings-hub-application-empty-state"
			role="status"
		>
			<BIcon :name="searchIcon" class="crm-settings-hub-application__empty-icon"/>
			<span class="crm-settings-hub-application__empty-title">{{ title }}</span>
			<span class="crm-settings-hub-application__empty-text">{{ text }}</span>
			<button
				v-if="narrowed"
				type="button"
				class="ui-btn ui-btn-light-border ui-btn-sm crm-settings-hub-application__empty-reset"
				data-testid="crm-settings-hub-application-empty-state-reset"
				@click="$emit('reset')"
			>
				{{ resetText }}
			</button>
		</div>
	`
	});

	const CrmSettingsHubGptPrompt = ui_vue3.defineComponent({
		name: 'CrmSettingsHubGptPrompt',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		setup() {
			return {
				Outline: ui_iconSet_api_vue.Outline
			};
		},
		computed: {
			label() {
				return this.loc('CRM_SETTINGS_HUB_GPT_LABEL');
			},
			placeholder() {
				return this.loc('CRM_SETTINGS_HUB_GPT_PLACEHOLDER');
			},
			actionText() {
				return this.loc('CRM_SETTINGS_HUB_GPT_ASK');
			},
			hint() {
				return this.loc('CRM_SETTINGS_HUB_GPT_HINT');
			}
		},
		template: `
		<div class="crm-settings-hub-application__gpt">
			<span class="crm-settings-hub-application__gpt-label">{{ label }}</span>
			<div class="crm-settings-hub-application__gpt-field">
				<BIcon :name="Outline.AI_STARS_QUESTION" class="crm-settings-hub-application__gpt-icon"/>
				<span class="crm-settings-hub-application__gpt-placeholder">{{ placeholder }}</span>
				<span class="crm-settings-hub-application__gpt-ask" aria-disabled="true">
					<BIcon :name="Outline.MAGIC_WAND" class="crm-settings-hub-application__gpt-ask-icon"/>
					<span>{{ actionText }}</span>
				</span>
			</div>
			<span class="crm-settings-hub-application__gpt-hint">{{ hint }}</span>
		</div>
	`
	});

	const emptyChangeHandler = () => {};
	class HubFilter {
		#query = '';
		#capability = null;
		#onChange;
		constructor(onChange = emptyChangeHandler) {
			this.#onChange = onChange;
		}
		get query() {
			return this.#query;
		}
		get capability() {
			return this.#capability;
		}
		setQuery(value) {
			const query = value.trim();
			if (query === this.#query) {
				return;
			}
			this.#query = query;
			this.#notify();
		}
		setCapability(capability) {
			if (capability.id.trim() === '') {
				return;
			}
			if (this.#capability === capability && this.#query === '') {
				return;
			}
			this.#capability = capability;
			this.#query = '';
			this.#notify();
		}
		reset() {
			if (this.#query === '') {
				return;
			}
			this.#query = '';
			this.#notify();
		}
		clearCapability() {
			if (this.#capability === null) {
				return;
			}
			this.#capability = null;
			this.#notify();
		}
		matchesCapability(capability) {
			return this.#matchesText([capability.title, capability.task]);
		}
		matchesSetting(setting) {
			return this.#matchesText(setting.searchText);
		}
		filterBlock(title, settings) {
			const blockMatchesQuery = this.#query !== '' && this.#matchesText([title]);
			const matchingIds = new Set();
			settings.forEach(setting => {
				const matches = blockMatchesQuery || this.matchesSetting(setting);
				if (!matches) {
					return;
				}
				matchingIds.add(setting.id);
				if (setting.parentId !== undefined) {
					matchingIds.add(setting.parentId);
				}
			});
			return settings.filter(setting => matchingIds.has(setting.id));
		}
		#matchesText(values) {
			const query = this.#query.toLowerCase();
			return values.some(value => value.toLowerCase().includes(query));
		}
		#notify() {
			this.#onChange({
				query: this.#query,
				capability: this.#capability
			});
		}
	}

	const CrmSettingsHubCapabilitiesPanel = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCapabilitiesPanel',
		components: {
			CrmSettingsHubCapabilityGroup,
			CrmSettingsHubEmptyState,
			CrmSettingsHubGptPrompt
		},
		props: {
			section: {
				type: Object,
				required: true
			},
			query: {
				type: String,
				required: true
			},
			activeCapabilityId: {
				type: String,
				default: null
			},
			selectedSectionId: {
				type: String,
				default: null
			}
		},
		emits: ['select-capability', 'content-sections-change', 'activate', 'reset-search'],
		computed: {
			activeCapability() {
				if (this.activeCapabilityId === null) {
					return null;
				}
				for (const group of this.section.catalog.groups) {
					const capability = group.capabilities.find(({
						id
					}) => id === this.activeCapabilityId);
					if (capability !== undefined) {
						return capability;
					}
				}
				return null;
			},
			titleId() {
				return 'crm-settings-hub-application-capabilities-title';
			},
			visibleGroups() {
				const filter = new HubFilter();
				filter.setQuery(this.query);
				return this.section.catalog.groups.map(group => ({
					...group,
					capabilities: group.capabilities.filter(capability => filter.matchesCapability(capability))
				})).filter(group => group.capabilities.length > 0);
			}
		},
		template: `
		<component
			v-if="activeCapability"
			:is="activeCapability.component"
			:capability="activeCapability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		/>
		<div
			v-else-if="activeCapabilityId === null"
			class="crm-settings-hub-application__catalog"
			data-testid="crm-settings-hub-application-capabilities-catalog"
		>
			<h1
				:id="titleId"
				class="crm-settings-hub-application__title crm-settings-hub-application__sr-only"
			>
				{{ section.title }}
			</h1>
			<CrmSettingsHubGptPrompt/>
			<CrmSettingsHubCapabilityGroup
				v-for="group in visibleGroups"
				:key="group.id"
				:group="group"
				:active-capability-id="activeCapabilityId"
				:selected-section-id="selectedSectionId"
				:query="query"
				@select-capability="$emit('select-capability', $event)"
				@content-sections-change="$emit('content-sections-change', $event)"
				@activate="$emit('activate', $event)"
			/>
			<CrmSettingsHubEmptyState
				v-if="visibleGroups.length === 0"
				:narrowed="query !== ''"
				@reset="$emit('reset-search')"
			/>
		</div>
	`
	});

	const CrmSettingsHubHubSearch = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHubSearch',
		components: {
			BInput: ui_system_input_vue.BInput
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			modelValue: {
				type: String,
				required: true
			}
		},
		emits: ['update:modelValue', 'clear', 'focus'],
		setup() {
			return {
				InputDesign: ui_system_input_vue.InputDesign,
				InputSize: ui_system_input_vue.InputSize
			};
		},
		computed: {
			placeholderText() {
				return this.loc('CRM_SETTINGS_HUB_SEARCH_PLACEHOLDER');
			}
		},
		template: `
		<div
			class="crm-settings-hub-application__search"
			data-testid="crm-settings-hub-application-search-input"
			role="search"
		>
			<BInput
				:model-value="modelValue"
				:placeholder="placeholderText"
				:aria-label="placeholderText"
				type="search"
				:size="InputSize.Lg"
				:design="InputDesign.Grey"
				:with-search="true"
				:with-clear="true"
				:stretched="true"
				@update:model-value="$emit('update:modelValue', $event)"
				@clear="$emit('clear')"
				@focus="$emit('focus')"
			/>
		</div>
	`
	});

	const CrmSettingsHubHubSidebar = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHubSidebar',
		components: {
			CrmSettingsHubHubSearch
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			sections: {
				type: Array,
				required: true
			},
			selectedId: {
				type: String,
				default: null
			},
			query: {
				type: String,
				required: true
			}
		},
		emits: ['select-section', 'update-query', 'clear-query'],
		computed: {
			menuTitle() {
				return this.loc('CRM_SETTINGS_HUB_TITLE');
			},
			emptyMenuText() {
				return this.loc('CRM_SETTINGS_HUB_MENU_EMPTY');
			}
		},
		template: `
		<aside
			class="crm-settings-hub-application__menu"
			data-testid="crm-settings-hub-application-sidebar"
			:aria-label="menuTitle"
		>
			<div class="crm-settings-hub-application__menu-title">{{ menuTitle }}</div>
			<CrmSettingsHubHubSearch
				:model-value="query"
				@update:model-value="$emit('update-query', $event)"
				@clear="$emit('clear-query')"
			/>
			<nav
				class="crm-settings-hub-application__menu-list"
				data-testid="crm-settings-hub-application-sidebar-menu-list"
			>
				<button
					v-for="section in sections"
					:key="section.id"
					type="button"
					class="crm-settings-hub-application__menu-item"
					:class="{ '--active': section.id === selectedId }"
					:data-testid="'crm-settings-hub-application-menu-' + section.id"
					:aria-current="section.id === selectedId ? 'page' : null"
					@click="section.id !== selectedId && $emit('select-section', section.id)"
				>
					<span class="crm-settings-hub-application__menu-text">{{ section.title }}</span>
				</button>
				<div v-if="sections.length === 0" class="crm-settings-hub-application__menu-empty">
					{{ emptyMenuText }}
				</div>
			</nav>
		</aside>
	`
	});

	const navigation = {
		kind: 'navigation'
	};
	const unsupported = {
		kind: 'unsupported'
	};
	function v2(code, valuePath) {
		return {
			kind: 'v2',
			code,
			valuePath
		};
	}
	const settingBindingRegistry = new Map([['enable_slider', v2('crm.layout.slider.enabled')], ['enable_user_name_sorting', v2('crm.layout.user_name_sorting.enabled')], ['lead_opened_flag', v2('crm.lead.opened')], ['lead_default_list_view', v2('crm.lead.default_list_view')], ['enable_auto_gen_rc', v2('crm.lead.return_customer_auto_generation.enabled')], ['enable_auto_using_finished_lead', v2('crm.lead.finished_for_return_customer.enabled')], ['contact_opened_flag', v2('crm.contact.opened')], ['contact_default_list_view', v2('crm.contact.default_list_view')], ['company_opened_flag', v2('crm.company.opened')], ['company_default_list_view', v2('crm.company.default_list_view')], ['deal_opened_flag', v2('crm.deal.opened')], ['deal_default_list_view', v2('crm.deal.default_list_view')], ['enable_close_date_sync', v2('crm.deal.close_date_sync.enabled')], ['invoice_default_list_view', v2('crm.invoice.default_list_view')], ['quote_opened_flag', v2('crm.quote.opened')], ['conversion_enable_autocreate', v2('crm.conversion.autocreation.enabled')], ['crm_sender', v2('crm.notifications.sender')], ['rest_enable_req_uf_check', v2('crm.rest.required_user_field_check.enabled')], ['is_create_calendar_event_for_call', v2('crm.activity.call_creates_calendar_event.enabled')], ['act_cal_show_compl_call', v2('crm.activity.calendar.completed_calls.displayed')], ['act_cal_show_compl_meeting', v2('crm.activity.calendar.completed_meetings.displayed')], ['act_cal_keep_reassign_call', v2('crm.activity.calendar.reassigned_calls.kept')], ['act_cal_keep_reassign_meeting', v2('crm.activity.calendar.reassigned_meetings.kept')], ['act_task_keep_unbound', v2('crm.activity.unbound_tasks.kept')], ['is_counters_use_activity_responsible', v2('crm.counter.activity_responsible.used')], ['lead_act_completion_cfg', v2('crm.lead.conversion.completed_activity_provider_codes')], ['activity_remove_entity_badges_interval_days', v2('crm.activity.entity_badge_removal_days')], ['act_mark_fwd_emai_outgoing', v2('crm.activity.forwarded_email_as_outgoing.enabled')], ['activity_enable_unconnected_recipients', v2('crm.activity.unconnected_recipients.enabled')], ['activity_outgoing_email_owner_type', v2('crm.activity.outgoing_email_owner_type')], ['email_service_code_allocation', v2('crm.email.service_code_allocation')], ['enable_b24_email_sign', v2('crm.email.bitrix24_signature.enabled')], ['history_enable_export_event', v2('crm.history.export_event.enabled')], ['history_enable_view_event', v2('crm.history.view_event.enabled')], ['history_view_event_group_interval', v2('crm.history.view_event_grouping_interval')], ['history_enable_lead_rm_event', v2('crm.history.lead_deletion_event.enabled')], ['history_enable_contact_rm_event', v2('crm.history.contact_deletion_event.enabled')], ['history_enable_company_rm_event', v2('crm.history.company_deletion_event.enabled')], ['history_enable_deal_rm_event', v2('crm.history.deal_deletion_event.enabled')], ['history_enable_quote_rm_event', v2('crm.history.quote_deletion_event.enabled')], ['prsn_nm_frmt_id', v2('crm.format.person_name')], ['callto_frmt', v2('crm.format.callto', 'format')], ['callto_url_template', v2('crm.format.callto', 'urlTemplate')], ['callto_click_handler', v2('crm.format.callto', 'clickHandler')], ['callto_normalize_number', v2('crm.format.callto', 'normalizeNumber')], ['enable_simple_time_format', v2('crm.format.simple_time.enabled')], ['ent_addr_frmt_id', v2('crm.format.entity_address')], ['dup_ctrl_lead', v2('crm.duplicate_control.lead.enabled')], ['dup_ctrl_contact', v2('crm.duplicate_control.contact.enabled')], ['dup_ctrl_company', v2('crm.duplicate_control.company.enabled')], ['enable_depricated_statuses', v2('crm.status.deprecated.enabled')], ['enable_lead_recycle_bin', v2('crm.recycle_bin.lead.enabled')], ['enable_contact_recycle_bin', v2('crm.recycle_bin.contact.enabled')], ['enable_company_recycle_bin', v2('crm.recycle_bin.company.enabled')], ['enable_deal_recycle_bin', v2('crm.recycle_bin.deal.enabled')], ['recyclebin_ttl', v2('crm.recycle_bin.ttl_days')], ['permissions', navigation], ['bizproc', navigation], ['deal_automation', navigation], ['lead_automation', navigation], ['order_automation', navigation], ['currencies', navigation], ['measures', navigation], ['product_props', navigation], ['taxes', navigation], ['integrations', navigation], ['mail_sendsave', navigation], ['mail_templates', navigation], ['mail_tracker', navigation], ['sms_limits', navigation], ['sms_marketplace', navigation], ['doc_numerators', navigation], ['my_companies_requisites', navigation], ['numerator_invoices_old', navigation], ['numerator_invoices', navigation], ['numerator_quotes', navigation], ['payment_marketplace', navigation], ['payment_systems', navigation], ['requisites_templates', navigation], ['volume', navigation], ['crm_migration', navigation], ['external_sale', navigation], ['integrations_1c', navigation], ['integrations_sms', navigation], ['app_configuration', navigation], ['marketplace', navigation], ['analytics_reports', navigation], ['directories', navigation], ['locations', navigation], ['pipelines', navigation], ['stop_list', navigation], ['user_fields', navigation], ['ai_call_processing_auto', unsupported], ['copilot_analyze_communication', unsupported], ['copilot_call_assessment', unsupported], ['copilot_fill_crm_text', unsupported], ['copilot_fill_item_from_call', unsupported], ['copilot_message_sender_editor', unsupported], ['copilot_repeat_sale', unsupported], ['copilot_summarize', unsupported]]);

	function fail(path, message) {
		throw new TypeError(`Invalid settings presentation at ${path}: ${message}`);
	}
	function isPlainRecord(value) {
		return main_core.Type.isPlainObject(value);
	}
	function readRecord(value, path) {
		return isPlainRecord(value) ? value : fail(path, 'plain object expected');
	}
	function assertExactKeys(record, keys, path) {
		const actualKeys = Object.keys(record);
		if (actualKeys.length !== keys.length || actualKeys.some(key => !keys.includes(key))) {
			fail(path, `expected fields ${keys.join(', ')}`);
		}
	}
	function readString(value, path) {
		return main_core.Type.isString(value) ? value : fail(path, 'string expected');
	}
	function readNonEmptyString(value, path) {
		const result = readString(value, path);
		return result === '' ? fail(path, 'non-empty string expected') : result;
	}
	function readNullableString(value, path) {
		return value === null ? null : readString(value, path);
	}
	function readBoolean(value, path) {
		return main_core.Type.isBoolean(value) ? value : fail(path, 'boolean expected');
	}
	function readInteger(value, path) {
		return Number.isInteger(value) ? value : fail(path, 'integer expected');
	}
	function readNullableInteger(value, path) {
		return value === null ? null : readInteger(value, path);
	}
	function parseScalarValue(value, path) {
		if (main_core.Type.isBoolean(value) || main_core.Type.isString(value)) {
			return value;
		}
		return readInteger(value, path);
	}
	function parseOption(value, path) {
		const option = readRecord(value, path);
		assertExactKeys(option, ['value', 'title', 'hint'], path);
		return {
			value: parseScalarValue(option.value, `${path}.value`),
			title: readString(option.title, `${path}.title`),
			hint: readNullableString(option.hint, `${path}.hint`)
		};
	}
	function parseOptions(value, path) {
		if (!Array.isArray(value) || value.length === 0) {
			fail(path, 'non-empty options list expected');
		}
		const options = value.map((option, index) => parseOption(option, `${path}[${index}]`));
		for (const [index, option] of options.entries()) {
			if (options.slice(0, index).some(existing => existing.value === option.value)) {
				fail(`${path}[${index}].value`, 'duplicate option value');
			}
		}
		return options;
	}
	function parseObjectField(value, path) {
		const field = readRecord(value, path);
		assertExactKeys(field, ['code', 'title', 'hint', 'required', 'schema'], path);
		return {
			code: readNonEmptyString(field.code, `${path}.code`),
			title: readString(field.title, `${path}.title`),
			hint: readNullableString(field.hint, `${path}.hint`),
			required: readBoolean(field.required, `${path}.required`),
			schema: parseSettingSchema(field.schema, `${path}.schema`)
		};
	}
	function parseIntegerSchema(schema, path) {
		assertExactKeys(schema, ['type', 'min', 'max', 'step'], path);
		const min = readNullableInteger(schema.min, `${path}.min`);
		const max = readNullableInteger(schema.max, `${path}.max`);
		const step = readInteger(schema.step, `${path}.step`);
		if (step < 1 || min !== null && max !== null && min > max) {
			fail(path, 'invalid integer constraints');
		}
		return {
			type: 'integer',
			min,
			max,
			step
		};
	}
	function parseStringSchema(schema, path) {
		assertExactKeys(schema, ['type', 'minLength', 'maxLength'], path);
		const minLength = readNullableInteger(schema.minLength, `${path}.minLength`);
		const maxLength = readNullableInteger(schema.maxLength, `${path}.maxLength`);
		if (minLength !== null && minLength < 0 || maxLength !== null && maxLength < 0 || minLength !== null && maxLength !== null && minLength > maxLength) {
			fail(path, 'invalid string constraints');
		}
		return {
			type: 'string',
			minLength,
			maxLength
		};
	}
	function parseObjectSchema(schema, path) {
		assertExactKeys(schema, ['type', 'fields'], path);
		if (!Array.isArray(schema.fields) || schema.fields.length === 0) {
			fail(`${path}.fields`, 'non-empty fields list expected');
		}
		const fields = schema.fields.map((field, index) => parseObjectField(field, `${path}.fields[${index}]`));
		for (const [index, field] of fields.entries()) {
			if (fields.slice(0, index).some(existing => existing.code === field.code)) {
				fail(`${path}.fields[${index}].code`, 'duplicate object field');
			}
		}
		return {
			type: 'object',
			fields
		};
	}
	function parseSettingSchema(value, path) {
		const schema = readRecord(value, path);
		const type = readString(schema.type, `${path}.type`);
		switch (type) {
			case 'boolean':
				assertExactKeys(schema, ['type'], path);
				return {
					type
				};
			case 'integer':
				return parseIntegerSchema(schema, path);
			case 'string':
				return parseStringSchema(schema, path);
			case 'select':
			case 'multiSelect':
				assertExactKeys(schema, ['type', 'options'], path);
				return {
					type,
					options: parseOptions(schema.options, `${path}.options`)
				};
			case 'object':
				return parseObjectSchema(schema, path);
			default:
				return fail(`${path}.type`, `unknown schema type "${type}"`);
		}
	}
	function parseIntegerValue(value, schema, path) {
		const integer = readInteger(value, path);
		const stepBase = schema.min ?? 0;
		if (schema.min !== null && integer < schema.min || schema.max !== null && integer > schema.max || (integer - stepBase) % schema.step !== 0) {
			fail(path, 'integer violates schema constraints');
		}
		return integer;
	}
	function parseStringValue(value, schema, path) {
		const string = readString(value, path);
		const length = [...string].length;
		if (schema.minLength !== null && length < schema.minLength || schema.maxLength !== null && length > schema.maxLength) {
			fail(path, 'string violates schema constraints');
		}
		return string;
	}
	function parseSelectValue(value, schema, path) {
		const scalar = parseScalarValue(value, path);
		if (!schema.options.some(option => option.value === scalar)) {
			fail(path, 'value is not an allowed option');
		}
		return scalar;
	}
	function parseMultiSelectValue(value, schema, path) {
		if (!Array.isArray(value)) {
			fail(path, 'list expected');
		}
		const result = value.map((item, index) => parseScalarValue(item, `${path}[${index}]`));
		for (const [index, item] of result.entries()) {
			if (!schema.options.some(option => option.value === item)) {
				fail(`${path}[${index}]`, 'value is not an allowed option');
			}
			if (result.slice(0, index).includes(item)) {
				fail(`${path}[${index}]`, 'duplicate value');
			}
		}
		return result;
	}
	function parseObjectValue(value, schema, path) {
		const object = readRecord(value, path);
		const fieldsByCode = new Map(schema.fields.map(field => [field.code, field]));
		for (const code of Object.keys(object)) {
			if (!fieldsByCode.has(code)) {
				fail(`${path}.${code}`, 'unknown object field');
			}
		}
		const result = {};
		for (const field of schema.fields) {
			if (!Object.hasOwn(object, field.code)) {
				if (field.required) {
					fail(`${path}.${field.code}`, 'required object field is missing');
				}
				continue;
			}
			result[field.code] = parseValue(object[field.code], field.schema, `${path}.${field.code}`);
		}
		return result;
	}
	function parseValue(value, schema, path) {
		switch (schema.type) {
			case 'boolean':
				return readBoolean(value, path);
			case 'integer':
				return parseIntegerValue(value, schema, path);
			case 'string':
				return parseStringValue(value, schema, path);
			case 'select':
				return parseSelectValue(value, schema, path);
			case 'multiSelect':
				return parseMultiSelectValue(value, schema, path);
			case 'object':
				return parseObjectValue(value, schema, path);
			default:
				return fail(path, 'unknown schema type');
		}
	}
	function parseSettingPresentation(value, path) {
		const setting = readRecord(value, path);
		assertExactKeys(setting, ['code', 'value', 'visible', 'canEdit', 'meta'], path);
		if (setting.visible !== true) {
			fail(`${path}.visible`, 'literal true expected');
		}
		const meta = readRecord(setting.meta, `${path}.meta`);
		assertExactKeys(meta, ['title', 'hint', 'schema'], `${path}.meta`);
		const schema = parseSettingSchema(meta.schema, `${path}.meta.schema`);
		return {
			code: readNonEmptyString(setting.code, `${path}.code`),
			value: parseValue(setting.value, schema, `${path}.value`),
			visible: true,
			canEdit: readBoolean(setting.canEdit, `${path}.canEdit`),
			meta: {
				title: readString(meta.title, `${path}.meta.title`),
				hint: readNullableString(meta.hint, `${path}.meta.hint`),
				schema
			}
		};
	}
	function parseSettingsPresentation(value) {
		const presentation = readRecord(value, 'root');
		assertExactKeys(presentation, ['settings'], 'root');
		if (!Array.isArray(presentation.settings)) {
			fail('root.settings', 'list expected');
		}
		const settings = presentation.settings.map((setting, index) => parseSettingPresentation(setting, `root.settings[${index}]`));
		const codes = new Set();
		for (const setting of settings) {
			if (codes.has(setting.code)) {
				fail('root.settings', `duplicate setting code "${setting.code}"`);
			}
			codes.add(setting.code);
		}
		return {
			settings
		};
	}
	function getProjectedSetting(setting, valuePath) {
		if (valuePath === undefined) {
			return {
				value: setting.value,
				title: setting.meta.title,
				hint: setting.meta.hint,
				schema: setting.meta.schema
			};
		}
		if (setting.meta.schema.type !== 'object' || !isPlainRecord(setting.value)) {
			return fail(setting.code, `object schema expected for value path "${valuePath}"`);
		}
		const field = setting.meta.schema.fields.find(item => item.code === valuePath);
		if (field === undefined || !Object.hasOwn(setting.value, valuePath)) {
			return fail(setting.code, `value path "${valuePath}" is missing`);
		}
		return {
			value: setting.value[valuePath],
			title: field.title,
			hint: field.hint,
			schema: field.schema
		};
	}
	function createHydratedState(setting, binding) {
		const projected = getProjectedSetting(setting, binding.valuePath);
		const commonState = {
			state: 'explicit',
			raw: projected.value,
			code: setting.code,
			valuePath: binding.valuePath,
			canEdit: setting.canEdit,
			title: projected.title,
			hint: projected.hint,
			schema: projected.schema,
			setting
		};
		if (projected.schema.type === 'select') {
			return {
				...commonState,
				label: projected.schema.options.find(option => option.value === projected.value)?.title
			};
		}
		if (projected.schema.type === 'string' || projected.schema.type === 'integer') {
			return {
				...commonState,
				label: String(projected.value)
			};
		}
		if (projected.schema.type === 'multiSelect' && Array.isArray(projected.value)) {
			const selectedValues = projected.value;
			return {
				...commonState,
				matrix: {
					types: projected.schema.options.map(option => ({
						id: String(option.value),
						name: option.title,
						checked: selectedValues.includes(option.value)
					}))
				}
			};
		}
		return commonState;
	}
	function hydrateSettingsPresentation(value) {
		const presentation = parseSettingsPresentation(value);
		const settingsByCode = new Map(presentation.settings.map(setting => [setting.code, setting]));
		const settingsState = {};
		const visibleSettingIds = new Set();
		for (const [id, binding] of settingBindingRegistry) {
			if (binding.kind === 'navigation') {
				visibleSettingIds.add(id);
				continue;
			}
			if (binding.kind === 'unsupported') {
				continue;
			}
			const setting = settingsByCode.get(binding.code);
			if (setting === undefined) {
				continue;
			}
			settingsState[id] = createHydratedState(setting, binding);
			visibleSettingIds.add(id);
		}
		return {
			presentation,
			settingsByCode,
			settingsState,
			visibleSettingIds
		};
	}

	const settingsStateKey = Symbol('crm-settings-hub-settings-state');
	const unknownSettingState = {
		state: 'undefined'
	};
	const ignoreUpdate = async () => {};
	function isHydratedPresentation(value) {
		return 'settingsByCode' in value && value.settingsByCode instanceof Map;
	}
	function isPresentation(value) {
		return 'settings' in value && Array.isArray(value.settings);
	}
	function isRuntimeContext(value) {
		if (!('get' in value) || !('update' in value) || !('isPending' in value)) {
			return false;
		}
		return main_core.Type.isFunction(value.get) && main_core.Type.isFunction(value.update) && main_core.Type.isFunction(value.isPending);
	}
	function collectSchemaSearchText(schema) {
		if (schema.type === 'select' || schema.type === 'multiSelect') {
			return schema.options.flatMap(option => [option.title, option.hint ?? '']);
		}
		if (schema.type === 'object') {
			return schema.fields.flatMap(field => [field.title, field.hint ?? '', ...collectSchemaSearchText(field.schema)]);
		}
		return [];
	}
	function resolveHydratedPresentation(input) {
		if (isHydratedPresentation(input)) {
			return input;
		}
		return isPresentation(input) ? hydrateSettingsPresentation(input) : null;
	}
	function replacePresentationSetting(presentation, snapshot) {
		const hasSetting = presentation.settings.some(setting => setting.code === snapshot.code);
		const settings = presentation.settings.map(setting => setting.code === snapshot.code ? snapshot : setting);
		return {
			settings: hasSetting ? settings : [...settings, snapshot]
		};
	}
	function updatePendingCodes(pendingCodes, code, pending) {
		const nextPendingCodes = new Set(pendingCodes);
		if (pending) {
			nextPendingCodes.add(code);
		} else {
			nextPendingCodes.delete(code);
		}
		return nextPendingCodes;
	}
	function createSettingsStateContext(input) {
		const initialHydrated = resolveHydratedPresentation(input);
		const hydrated = ui_vue3.shallowRef(initialHydrated);
		const legacyState = ui_vue3.shallowRef(initialHydrated === null ? input : {});
		const pendingCodes = ui_vue3.shallowRef(new Set());
		let updateHandler = ignoreUpdate;
		function replacePresentation(presentation) {
			hydrated.value = hydrateSettingsPresentation(presentation);
			legacyState.value = {};
		}
		function replaceSetting(snapshot) {
			const current = hydrated.value;
			if (current === null) {
				return;
			}
			replacePresentation(replacePresentationSetting(current.presentation, snapshot));
		}
		const controller = {
			get(id) {
				return hydrated.value?.settingsState[id] ?? legacyState.value[id] ?? unknownSettingState;
			},
			async update(id, value) {
				await updateHandler(id, value);
			},
			isPending(id) {
				const code = hydrated.value?.settingsState[id]?.code;
				return code !== undefined && pendingCodes.value.has(code);
			},
			applyOptimisticValue(code, value) {
				const setting = hydrated.value?.settingsByCode.get(code);
				if (setting === undefined) {
					throw new TypeError(`Unknown setting code: "${code}"`);
				}
				replaceSetting({
					...setting,
					value
				});
			},
			getHydrated(id) {
				return hydrated.value?.settingsState[id] ?? null;
			},
			getPresentation() {
				return hydrated.value?.presentation ?? null;
			},
			getSearchText(id) {
				const state = hydrated.value?.settingsState[id];
				if (state === undefined) {
					return [];
				}
				return [state.title, state.hint ?? '', ...collectSchemaSearchText(state.schema)];
			},
			isCodePending(code) {
				return pendingCodes.value.has(code);
			},
			isVisible(id) {
				return hydrated.value?.visibleSettingIds.has(id) ?? Object.hasOwn(legacyState.value, id);
			},
			replacePresentation,
			restoreSnapshot(snapshot) {
				replaceSetting(snapshot);
			},
			setPending(code, pending) {
				pendingCodes.value = updatePendingCodes(pendingCodes.value, code, pending);
			},
			setUpdateHandler(handler) {
				updateHandler = handler;
			}
		};
		return controller;
	}
	function provideSettingsState(input) {
		const context = isRuntimeContext(input) ? input : createSettingsStateContext(input);
		ui_vue3.provide(settingsStateKey, context);
		return context;
	}
	function useSettingsStateContext() {
		const context = ui_vue3.inject(settingsStateKey, null);
		if (context === null) {
			throw new Error('CRM Settings Hub settings state provider is missing');
		}
		return context;
	}
	function useSettingState(id) {
		return useSettingsStateContext().get(id);
	}

	const CrmSettingsHubMatrixDialog = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMatrixDialog',
		components: {
			Popup: ui_vue3_components_popup.Popup
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			settingId: {
				type: String,
				default: null
			},
			matrix: {
				type: Object,
				default: null
			},
			open: {
				type: Boolean,
				required: true
			}
		},
		emits: ['close'],
		setup() {
			return {
				settingsStateContext: useSettingsStateContext()
			};
		},
		data() {
			return {
				selectedIds: []
			};
		},
		computed: {
			controlsDisabled() {
				return this.settingId === null || this.settingsStateContext.get(this.settingId).canEdit !== true || this.settingsStateContext.isPending(this.settingId);
			},
			popupId() {
				return 'crm-settings-hub-application-matrix-dialog';
			},
			titleId() {
				return `${this.popupId}-title`;
			},
			popupOptions() {
				return {
					id: this.popupId,
					className: 'crm-settings-hub-application-matrix-dialog',
					ariaLabelledBy: this.titleId,
					bindElement: window,
					width: 480,
					overlay: true,
					closeByEsc: true,
					autoHide: true,
					closeIcon: true,
					cacheable: false,
					padding: 0,
					animation: 'fading-slide'
				};
			},
			title() {
				return this.loc('CRM_SETTINGS_HUB_MATRIX_TITLE');
			},
			subtitle() {
				return this.loc('CRM_SETTINGS_HUB_MATRIX_SUBTITLE');
			},
			emptyText() {
				return this.loc('CRM_SETTINGS_HUB_MATRIX_EMPTY');
			}
		},
		watch: {
			open: {
				immediate: true,
				handler(isOpen) {
					if (isOpen) {
						this.syncSelection();
					}
				}
			},
			matrix: {
				deep: true,
				handler() {
					if (this.open) {
						this.syncSelection();
					}
				}
			}
		},
		mounted() {
			this.markPopupTestIds();
		},
		updated() {
			this.markPopupTestIds();
		},
		methods: {
			syncSelection() {
				this.selectedIds = this.matrix?.types.filter(type => type.checked === true).map(type => type.id) ?? [];
			},
			isSelected(id) {
				return this.selectedIds.includes(id);
			},
			async handleSelectionChange(id, event) {
				if (this.settingId === null || this.settingsStateContext.get(this.settingId).canEdit !== true || this.settingsStateContext.isPending(this.settingId)) {
					return;
				}
				const checked = event.target.checked;
				const selectedIds = checked ? [...new Set([...this.selectedIds, id])] : this.selectedIds.filter(selectedId => selectedId !== id);
				this.selectedIds = selectedIds;
				await this.settingsStateContext.update(this.settingId, selectedIds);
			},
			markPopupTestIds() {
				const popup = this.$refs.popup;
				const container = popup?.container;
				if (container instanceof HTMLElement) {
					container.dataset.testid = this.popupId;
					const closeButton = container.querySelector('.popup-window-close-icon');
					if (closeButton !== null) {
						closeButton.dataset.testid = `${this.popupId}-close`;
					}
				}
				const overlay = document.getElementById(`popup-window-overlay-${this.popupId}`);
				if (overlay !== null) {
					overlay.dataset.testid = `${this.popupId}-overlay`;
				}
			}
		},
		template: `
		<Popup
			v-if="open && matrix"
			ref="popup"
			:id="popupId"
			:options="popupOptions"
			@close="$emit('close')"
		>
			<div
				class="crm-settings-hub-application__matrix"
				data-testid="crm-settings-hub-application-matrix-dialog-content"
			>
				<div class="crm-settings-hub-application__matrix-header">
					<span :id="titleId" class="crm-settings-hub-application__matrix-title">{{ title }}</span>
					<span class="crm-settings-hub-application__matrix-subtitle">{{ subtitle }}</span>
				</div>
				<div
					v-if="matrix.types.length"
					class="crm-settings-hub-application__matrix-list"
					data-testid="crm-settings-hub-application-matrix-list"
				>
					<label
						v-for="type in matrix.types"
						:key="type.id"
						class="crm-settings-hub-application__matrix-row"
						:data-testid="'crm-settings-hub-application-matrix-row-' + type.id"
					>
						<input
							type="checkbox"
							class="crm-settings-hub-application__matrix-check"
							:data-testid="'crm-settings-hub-application-matrix-checkbox-' + type.id"
							:aria-label="type.name"
							:checked="isSelected(type.id)"
							:disabled="controlsDisabled"
							@change="handleSelectionChange(type.id, $event)"
						>
						<span class="crm-settings-hub-application__matrix-name">{{ type.name }}</span>
					</label>
				</div>
				<div
					v-else
					class="crm-settings-hub-application__matrix-empty"
					data-testid="crm-settings-hub-application-matrix-empty"
				>
					{{ emptyText }}
				</div>
			</div>
		</Popup>
	`
	});

	const DEFAULT_SECTION_ICON = 'o-settings';
	const UNSAFE_SECTION_ICON_PATTERN = /[^\da-z-]/g;
	function resolveSectionIcon(icon) {
		const normalizedIcon = icon?.replaceAll(UNSAFE_SECTION_ICON_PATTERN, '') ?? '';
		return normalizedIcon === '' ? DEFAULT_SECTION_ICON : normalizedIcon;
	}

	const CrmSettingsHubSettingsBlock = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSettingsBlock',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			id: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			icon: {
				type: String,
				default: ''
			},
			visible: {
				type: Boolean,
				required: true
			}
		},
		computed: {
			blockTitleId() {
				return `crm-settings-hub-settings-block-${this.id}-title`;
			},
			safeIcon() {
				return resolveSectionIcon(this.icon);
			}
		},
		template: `
		<section
			v-if="visible"
			class="crm-settings-hub-application__settings-block"
			:class="{ '--has-visible-settings': visible }"
			:data-testid="'crm-settings-hub-application-settings-block-' + id"
			role="region"
			:aria-labelledby="blockTitleId"
		>
			<header class="crm-settings-hub-application__settings-block-header">
				<BIcon
					v-if="icon"
					:name="safeIcon"
					class="crm-settings-hub-application__settings-block-icon"
				/>
				<h2
					:id="blockTitleId"
					class="crm-settings-hub-application__settings-block-title"
				>
					{{ title }}
				</h2>
			</header>
			<div
				class="crm-settings-hub-application__settings-block-content"
				:data-testid="'crm-settings-hub-application-settings-block-' + id + '-content'"
			>
				<slot />
			</div>
		</section>
	`
	});

	const CrmSettingsHubSettingsGroupPanel = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSettingsGroupPanel',
		components: {
			CrmSettingsHubEmptyState,
			CrmSettingsHubSettingsBlock
		},
		props: {
			section: {
				type: Object,
				required: true
			},
			visibleSettingIds: {
				type: Set,
				required: true
			},
			isNarrowed: {
				type: Boolean,
				required: true
			}
		},
		emits: ['reset-search', 'activate'],
		computed: {
			titleId() {
				return `crm-settings-hub-settings-section-${this.section.id}-title`;
			},
			visibleBlocks() {
				return this.section.blocks.filter(block => this.hasVisibleSettings(block));
			}
		},
		methods: {
			visibleRootSettings(block) {
				return block.settings.filter(setting => setting.parentId === undefined && this.visibleSettingIds.has(setting.id));
			},
			hasVisibleSettings(block) {
				return this.visibleRootSettings(block).length > 0;
			},
			activate(action) {
				this.$emit('activate', action);
			},
			resetSearch() {
				this.$emit('reset-search');
			}
		},
		template: `
		<div
			class="crm-settings-hub-application__settings-panel"
			data-testid="crm-settings-hub-application-settings-panel"
		>
			<h1 :id="titleId" class="crm-settings-hub-application__title">{{ section.title }}</h1>
			<CrmSettingsHubSettingsBlock
				v-for="block in visibleBlocks"
				:key="block.id"
				:id="block.id"
				:title="block.title"
				:icon="block.icon"
				:visible="true"
			>
				<component
					:is="setting.component"
					v-for="setting in visibleRootSettings(block)"
					:key="setting.id"
					:data-testid="'crm-settings-hub-application-setting-' + setting.id"
					@activate="activate"
				/>
			</CrmSettingsHubSettingsBlock>
			<CrmSettingsHubEmptyState
				v-if="visibleSettingIds.size === 0"
				:narrowed="isNarrowed"
				@reset="resetSearch"
			/>
		</div>
	`
	});

	const CrmSettingsHubCapabilityCard = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCapabilityCard',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			UiLabel: ui_system_label_vue.UiLabel
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			capability: {
				type: Object,
				required: true
			},
			interactive: {
				type: Boolean,
				required: true
			}
		},
		emits: ['select'],
		setup() {
			return {
				LabelSize: ui_system_label.LabelSize
			};
		},
		computed: {
			safeIcon() {
				return resolveSectionIcon(this.capability.icon);
			},
			badge() {
				const badges = {
					on: {
						text: this.loc('CRM_SETTINGS_HUB_CAP_STATE_ON'),
						style: ui_system_label.LabelStyle.FILLED_SUCCESS
					},
					partial: {
						text: this.loc('CRM_SETTINGS_HUB_CAP_STATE_PARTIAL'),
						style: ui_system_label.LabelStyle.FILLED_WARNING
					},
					off: {
						text: this.loc('CRM_SETTINGS_HUB_CAP_STATE_OFF'),
						style: ui_system_label.LabelStyle.OUTLINE_NO_ACCENT
					}
				};
				return badges[this.capability.state] ?? null;
			},
			interactiveAttributes() {
				return this.interactive ? {
					role: 'button',
					tabindex: 0
				} : {};
			},
			interactiveListeners() {
				return this.interactive ? {
					click: this.handleSelect,
					keydown: this.handleKeydown
				} : {};
			}
		},
		methods: {
			handleSelect() {
				this.$emit('select', this.capability);
			},
			handleKeydown(event) {
				if (!['Enter', ' '].includes(event.key)) {
					return;
				}
				event.preventDefault();
				this.handleSelect();
			}
		},
		template: `
		<div
			class="crm-settings-hub-application__cap-card"
			:class="{ '--clickable': interactive }"
			:data-testid="'crm-settings-hub-application-capability-' + capability.id"
			v-bind="interactiveAttributes"
			v-on="interactiveListeners"
		>
			<div class="crm-settings-hub-application__cap-card-head">
				<span class="crm-settings-hub-application__cap-icon"><BIcon :name="safeIcon"/></span>
				<UiLabel v-if="badge" :size="LabelSize.SM" :style="badge.style" :value="badge.text"/>
			</div>
			<span class="crm-settings-hub-application__cap-title">{{ capability.title }}</span>
			<span class="crm-settings-hub-application__cap-task">{{ capability.task }}</span>
		</div>
	`
	});

	const CrmSettingsHubSettingField = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSettingField',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon
		},
		props: {
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			titleId: {
				type: String,
				default: ''
			},
			showChevron: {
				type: Boolean,
				default: false
			}
		},
		setup() {
			return {
				Outline: ui_iconSet_api_vue.Outline
			};
		},
		computed: {
			hasControl() {
				return Boolean(this.$slots.control);
			}
		},
		template: `
		<div class="crm-settings-hub-application__setting-field" :class="{ '--no-toggle': !hasControl }">
			<div class="crm-settings-hub-application__setting-field-header">
				<slot name="control"/>
				<div :id="titleId || null" class="crm-settings-hub-application__setting-field-title">{{ title }}</div>
				<BIcon
					v-if="showChevron"
					:name="Outline.CHEVRON_RIGHT_M"
					class="crm-settings-hub-application__setting-field-chevron"
				/>
			</div>
			<div class="crm-settings-hub-application__setting-field-body">
				<div class="crm-settings-hub-application__setting-field-main">
					<div class="crm-settings-hub-application__setting-field-desc">{{ description }}</div>
					<slot name="value"/><slot name="meta"/><slot name="dependents"/>
				</div>
			</div>
		</div>
	`
	});

	const BADGE_STYLES = {
		filled: ui_system_label.LabelStyle.FILLED,
		'outline-na': ui_system_label.LabelStyle.OUTLINE_NO_ACCENT,
		'filled-warning': ui_system_label.LabelStyle.FILLED_WARNING,
		'filled-success': ui_system_label.LabelStyle.FILLED_SUCCESS,
		'filled-alert': ui_system_label.LabelStyle.FILLED_ALERT
	};
	const CrmSettingsHubSettingMeta = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSettingMeta',
		components: {
			UiLabel: ui_system_label_vue.UiLabel
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			text: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			},
			unknownValue: {
				type: Boolean,
				default: false
			}
		},
		setup() {
			return {
				LabelSize: ui_system_label.LabelSize
			};
		},
		computed: {
			displayText() {
				const parts = [];
				if (this.unknownValue) {
					parts.push(this.loc('CRM_SETTINGS_HUB_VALUE_UNKNOWN'));
				}
				if (this.text !== '') {
					parts.push(this.text);
				}
				return parts.join(' - ');
			},
			mappedStyle() {
				return BADGE_STYLES[this.badge?.design ?? ''] ?? ui_system_label.LabelStyle.OUTLINE_NO_ACCENT;
			}
		},
		template: `
		<div v-if="displayText || badge" class="crm-settings-hub-application__meta">
			<span v-if="displayText" class="crm-settings-hub-application__meta-text">{{ displayText }}</span>
			<UiLabel v-if="badge" :size="LabelSize.SM" :style="mappedStyle" :value="badge.text"/>
		</div>
	`
	});

	function isConfigTargetFollowable(target) {
		if (target.type === 'helper') {
			return target.id.trim() !== '';
		}
		return target.type === 'url' && normalizeSafeUrl(target.href) !== null;
	}
	function activateConfigTarget(target) {
		if (target.type === 'url') {
			const href = normalizeSafeUrl(target.href);
			if (href === null) {
				return false;
			}
			window.location.href = href;
			return true;
		}
		if (target.type === 'helper' && target.id.trim() !== '') {
			const infoHelper = window.top?.BX?.UI?.InfoHelper;
			if (infoHelper?.show) {
				infoHelper.show(target.id);
				return true;
			}
		}
		return false;
	}
	function normalizeSafeUrl(value) {
		const href = value.trim();
		if (href === '' || href.startsWith('//') || href.startsWith('\\') || /\p{Cc}/u.test(href)) {
			return null;
		}
		if (/^https?:\/\//i.test(href)) {
			return href;
		}
		if (/^[a-z][\d+.a-z-]*:/i.test(href)) {
			return null;
		}
		return href;
	}

	const CrmSettingsHubSettingRow = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSettingRow',
		inheritAttrs: false,
		props: {
			action: {
				type: Object,
				default: null
			},
			disabled: {
				type: Boolean,
				default: false
			}
		},
		emits: ['activate'],
		computed: {
			actionTestId() {
				const rootTestId = this.$attrs['data-testid'];
				return main_core.Type.isString(rootTestId) ? `${rootTestId}-action` : null;
			},
			isFollowable() {
				if (this.disabled || this.action === null) {
					return false;
				}
				return this.action.type === 'matrix' || isConfigTargetFollowable(this.action);
			},
			actionAttributes() {
				if (this.isFollowable) {
					return {
						role: 'button',
						tabindex: 0
					};
				}
				return this.action !== null || this.disabled ? {
					'aria-disabled': 'true'
				} : {};
			},
			actionListeners() {
				return this.isFollowable ? {
					click: this.handleClick,
					keydown: this.handleKeydown
				} : {};
			}
		},
		methods: {
			handleClick(event) {
				if (this.isNestedControl(event)) {
					return;
				}
				event.preventDefault();
				this.emitAction();
			},
			handleKeydown(event) {
				if (this.isNestedControl(event) || !['Enter', ' '].includes(event.key)) {
					return;
				}
				event.preventDefault();
				this.emitAction();
			},
			isNestedControl(event) {
				const target = event.target;
				const currentTarget = event.currentTarget;
				if (!(target instanceof Element) || !(currentTarget instanceof Element) || target === currentTarget) {
					return false;
				}
				const control = target.closest('input, button, select, textarea, [role="switch"], .ui-system-input, .ui-switcher');
				return control !== null && currentTarget.contains(control);
			},
			emitAction() {
				if (this.action !== null) {
					this.$emit('activate', this.action);
				}
			}
		},
		template: `
		<div class="crm-settings-hub-application__settings-row" v-bind="$attrs">
			<div
				class="crm-settings-hub-application__settings-row-action"
				:class="{ '--followable': isFollowable }"
				:data-testid="actionTestId"
				v-bind="actionAttributes"
				v-on="actionListeners"
			>
				<slot/>
			</div>
		</div>
	`
	});

	const CrmSettingsHubConfigSettingView = ui_vue3.defineComponent({
		name: 'CrmSettingsHubConfigSettingView',
		components: {
			CrmSettingsHubSettingField,
			CrmSettingsHubSettingMeta,
			CrmSettingsHubSettingRow
		},
		props: {
			settingId: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			metaText: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			},
			target: {
				type: Object,
				default: null
			}
		},
		emits: ['activate'],
		setup(props) {
			const settingsStateContext = useSettingsStateContext();
			ui_vue3.onBeforeMount(() => {
				settingsStateContext.get(props.settingId);
			});
			return {};
		},
		template: `
		<CrmSettingsHubSettingRow :action="target" @activate="$emit('activate', $event)">
			<CrmSettingsHubSettingField
				:title="title"
				:description="description"
				:show-chevron="target !== null"
			>
				<template #meta>
					<CrmSettingsHubSettingMeta :text="metaText" :badge="badge"/>
				</template>
			</CrmSettingsHubSettingField>
		</CrmSettingsHubSettingRow>
	`
	});

	function getMessage$1O(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1z = 'permissions';
	const title$1z = getMessage$1O('CRM_SETTINGS_HUB_SETTING_PERMISSIONS_TITLE');
	const why$1z = getMessage$1O('CRM_SETTINGS_HUB_SETTING_PERMISSIONS_WHY');
	const note$1z = getMessage$1O('CRM_SETTINGS_HUB_SETTING_PERMISSIONS_NOTE');
	const optionKey$1z = '';
	const description$1z = why$1z || note$1z || optionKey$1z;
	const metaText$1z = [why$1z !== '' && note$1z !== '' ? note$1z : '', optionKey$1z === description$1z ? '' : optionKey$1z].filter(text => text !== '').join(' - ');
	const badge$1z = null;
	const target$f = {
		type: 'unavailable'
	};
	const CrmSettingsHubPermissionsSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPermissionsSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$1z);
			return {
				badge: badge$1z,
				description: description$1z,
				metaText: metaText$1z,
				target: target$f,
				title: title$1z
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="permissions"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$1z = {
		id: settingId$1z,
		component: CrmSettingsHubPermissionsSetting,
		searchText: [title$1z, why$1z, note$1z]
	};

	const CrmSettingsHubToggleSettingView = ui_vue3.defineComponent({
		name: 'CrmSettingsHubToggleSettingView',
		components: {
			CrmSettingsHubSettingField,
			CrmSettingsHubSettingMeta,
			CrmSettingsHubSettingRow,
			Switcher: ui_vue3_components_switcher.Switcher
		},
		props: {
			settingId: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			metaText: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			}
		},
		setup() {
			return {
				AirSwitcherStyle: ui_switcher.AirSwitcherStyle,
				SwitcherSize: ui_switcher.SwitcherSize,
				settingsStateContext: useSettingsStateContext()
			};
		},
		computed: {
			state() {
				return this.settingsStateContext.get(this.settingId);
			},
			displayTitle() {
				return this.state.title ?? this.title;
			},
			displayDescription() {
				return this.state.hint === undefined ? this.description : this.state.hint ?? '';
			},
			isDisabled() {
				return this.state.canEdit !== true || this.settingsStateContext.isPending(this.settingId);
			},
			isUnknown() {
				return this.state.state === 'undefined';
			},
			titleId() {
				return `crm-settings-hub-application-setting-${this.settingId}-title`;
			}
		},
		methods: {
			updateValue(value) {
				if (this.isDisabled) {
					return;
				}
				void this.settingsStateContext.update(this.settingId, value);
			}
		},
		template: `
		<CrmSettingsHubSettingRow :action="null">
			<CrmSettingsHubSettingField
				:title="displayTitle"
				:title-id="titleId"
				:description="displayDescription"
			>
				<template #control>
					<Switcher
						class="crm-settings-hub-application__setting-field-switch"
						:data-testid="'crm-settings-hub-application-setting-' + settingId + '-switcher'"
						:is-checked="state.raw === true"
						:is-disabled="isDisabled"
						:options="{
							accessible: true,
							ariaLabelledBy: titleId,
							size: SwitcherSize.medium,
							useAirDesign: true,
							style: AirSwitcherStyle.SOLID,
						}"
						@click.stop
						@keydown.stop
						@check="updateValue(true)"
						@uncheck="updateValue(false)"
					/>
				</template>
				<template #meta>
					<CrmSettingsHubSettingMeta :text="metaText" :badge="badge" :unknown-value="isUnknown"/>
				</template>
				<template #dependents><slot name="dependents"/></template>
			</CrmSettingsHubSettingField>
		</CrmSettingsHubSettingRow>
	`
	});

	function getMessage$1N(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1y = 'lead_opened_flag';
	const title$1y = getMessage$1N('CRM_SETTINGS_HUB_SETTING_LEAD_OPENED_FLAG_TITLE');
	const why$1y = getMessage$1N('CRM_SETTINGS_HUB_SETTING_LEAD_OPENED_FLAG_WHY');
	const note$1y = '';
	const optionKey$1y = 'lead_opened_flag';
	const description$1y = why$1y || note$1y || optionKey$1y;
	const metaText$1y = ['', optionKey$1y === description$1y ? '' : optionKey$1y].filter(text => text !== '').join(' - ');
	const badge$1y = null;
	const CrmSettingsHubLeadOpenedFlagSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubLeadOpenedFlagSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1y);
			return {
				badge: badge$1y,
				description: description$1y,
				metaText: metaText$1y,
				title: title$1y
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="lead_opened_flag"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1y = {
		id: settingId$1y,
		component: CrmSettingsHubLeadOpenedFlagSetting,
		searchText: [title$1y, why$1y, optionKey$1y]
	};

	function getMessage$1M(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1x = 'contact_opened_flag';
	const title$1x = getMessage$1M('CRM_SETTINGS_HUB_SETTING_CONTACT_OPENED_FLAG_TITLE');
	const why$1x = getMessage$1M('CRM_SETTINGS_HUB_SETTING_CONTACT_OPENED_FLAG_WHY');
	const note$1x = '';
	const optionKey$1x = 'contact_opened_flag';
	const description$1x = why$1x || note$1x || optionKey$1x;
	const metaText$1x = ['', optionKey$1x === description$1x ? '' : optionKey$1x].filter(text => text !== '').join(' - ');
	const badge$1x = null;
	const CrmSettingsHubContactOpenedFlagSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubContactOpenedFlagSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1x);
			return {
				badge: badge$1x,
				description: description$1x,
				metaText: metaText$1x,
				title: title$1x
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="contact_opened_flag"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1x = {
		id: settingId$1x,
		component: CrmSettingsHubContactOpenedFlagSetting,
		searchText: [title$1x, why$1x, optionKey$1x]
	};

	function getMessage$1L(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1w = 'company_opened_flag';
	const title$1w = getMessage$1L('CRM_SETTINGS_HUB_SETTING_COMPANY_OPENED_FLAG_TITLE');
	const why$1w = getMessage$1L('CRM_SETTINGS_HUB_SETTING_COMPANY_OPENED_FLAG_WHY');
	const note$1w = '';
	const optionKey$1w = 'company_opened_flag';
	const description$1w = why$1w || note$1w || optionKey$1w;
	const metaText$1w = ['', optionKey$1w === description$1w ? '' : optionKey$1w].filter(text => text !== '').join(' - ');
	const badge$1w = null;
	const CrmSettingsHubCompanyOpenedFlagSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCompanyOpenedFlagSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1w);
			return {
				badge: badge$1w,
				description: description$1w,
				metaText: metaText$1w,
				title: title$1w
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="company_opened_flag"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1w = {
		id: settingId$1w,
		component: CrmSettingsHubCompanyOpenedFlagSetting,
		searchText: [title$1w, why$1w, optionKey$1w]
	};

	function getMessage$1K(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1v = 'deal_opened_flag';
	const title$1v = getMessage$1K('CRM_SETTINGS_HUB_SETTING_DEAL_OPENED_FLAG_TITLE');
	const why$1v = getMessage$1K('CRM_SETTINGS_HUB_SETTING_DEAL_OPENED_FLAG_WHY');
	const note$1v = '';
	const optionKey$1v = 'deal_opened_flag';
	const description$1v = why$1v || note$1v || optionKey$1v;
	const metaText$1v = ['', optionKey$1v === description$1v ? '' : optionKey$1v].filter(text => text !== '').join(' - ');
	const badge$1v = null;
	const CrmSettingsHubDealOpenedFlagSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDealOpenedFlagSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1v);
			return {
				badge: badge$1v,
				description: description$1v,
				metaText: metaText$1v,
				title: title$1v
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="deal_opened_flag"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1v = {
		id: settingId$1v,
		component: CrmSettingsHubDealOpenedFlagSetting,
		searchText: [title$1v, why$1v, optionKey$1v]
	};

	function getMessage$1J(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1u = 'quote_opened_flag';
	const title$1u = getMessage$1J('CRM_SETTINGS_HUB_SETTING_QUOTE_OPENED_FLAG_TITLE');
	const why$1u = getMessage$1J('CRM_SETTINGS_HUB_SETTING_QUOTE_OPENED_FLAG_WHY');
	const note$1u = '';
	const optionKey$1u = 'quote_opened_flag';
	const description$1u = why$1u || note$1u || optionKey$1u;
	const metaText$1u = ['', optionKey$1u === description$1u ? '' : optionKey$1u].filter(text => text !== '').join(' - ');
	const badge$1u = null;
	const CrmSettingsHubQuoteOpenedFlagSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubQuoteOpenedFlagSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1u);
			return {
				badge: badge$1u,
				description: description$1u,
				metaText: metaText$1u,
				title: title$1u
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="quote_opened_flag"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1u = {
		id: settingId$1u,
		component: CrmSettingsHubQuoteOpenedFlagSetting,
		searchText: [title$1u, why$1u, optionKey$1u]
	};

	function getMessage$1I(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const accessSection = {
		id: 'access',
		title: getMessage$1I('CRM_SETTINGS_HUB_SECTION_ACCESS_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'rights',
			title: getMessage$1I('CRM_SETTINGS_HUB_BLOCK_RIGHTS_TITLE'),
			icon: 'o-key',
			settings: [registration$1z]
		}, {
			id: 'default_openness',
			title: getMessage$1I('CRM_SETTINGS_HUB_BLOCK_DEFAULT_OPENNESS_TITLE'),
			icon: 'o-three-persons',
			settings: [registration$1y, registration$1x, registration$1w, registration$1v, registration$1u]
		}]
	};

	const CrmSettingsHubSelectSettingView = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSelectSettingView',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			CrmSettingsHubSettingField,
			CrmSettingsHubSettingMeta,
			CrmSettingsHubSettingRow,
			Popup: ui_vue3_components_popup.Popup
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			settingId: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			metaText: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			}
		},
		setup() {
			return {
				Outline: ui_iconSet_api_vue.Outline,
				settingsStateContext: useSettingsStateContext()
			};
		},
		data() {
			return {
				open: false,
				activeOptionIndex: 0
			};
		},
		computed: {
			state() {
				return this.settingsStateContext.get(this.settingId);
			},
			displayTitle() {
				return this.state.title ?? this.title;
			},
			displayDescription() {
				return this.state.hint === undefined ? this.description : this.state.hint ?? '';
			},
			displayValue() {
				return this.state.label ?? '';
			},
			placeholder() {
				return this.loc('CRM_SETTINGS_HUB_VALUE_EMPTY');
			},
			titleId() {
				return `crm-settings-hub-application-setting-${this.settingId}-title`;
			},
			popupId() {
				return `crm-settings-hub-application-setting-${this.settingId}-select-popup`;
			},
			options() {
				return this.state.schema?.type === 'select' ? this.state.schema.options : [];
			},
			isDisabled() {
				return this.state.canEdit !== true || this.settingsStateContext.isPending(this.settingId);
			},
			selectedOptionIndex() {
				const selectedIndex = this.options.findIndex(option => option.value === this.state.raw);
				return selectedIndex === -1 ? 0 : selectedIndex;
			},
			popupOptions() {
				return {
					id: this.popupId,
					ariaLabelledBy: this.titleId,
					bindElement: this.$refs.selectAnchor ?? window,
					closeByEsc: true,
					autoHide: true,
					cacheable: false,
					padding: 0
				};
			}
		},
		watch: {
			isDisabled(disabled) {
				if (disabled) {
					this.closePopup(false);
				}
			}
		},
		methods: {
			openPopup() {
				if (this.isDisabled || this.open) {
					return;
				}
				this.activeOptionIndex = this.selectedOptionIndex;
				this.open = true;
				this.$nextTick(() => this.focusOption(this.activeOptionIndex));
			},
			closePopup(restoreFocus = true) {
				if (!this.open) {
					return;
				}
				this.open = false;
				if (restoreFocus) {
					this.$nextTick(() => this.$refs.selectTrigger?.focus());
				}
			},
			focusOption(index) {
				const optionButtons = this.$refs.optionButtons;
				optionButtons?.[index]?.focus();
			},
			handleOptionKeydown(event, index) {
				const lastIndex = this.options.length - 1;
				let nextIndex = index;
				switch (event.key) {
					case 'ArrowDown':
						nextIndex = index === lastIndex ? 0 : index + 1;
						break;
					case 'ArrowUp':
						nextIndex = index === 0 ? lastIndex : index - 1;
						break;
					case 'Home':
						nextIndex = 0;
						break;
					case 'End':
						nextIndex = lastIndex;
						break;
					default:
						return;
				}
				event.preventDefault();
				this.activeOptionIndex = nextIndex;
				this.$nextTick(() => this.focusOption(nextIndex));
			},
			selectOption(option) {
				if (this.isDisabled) {
					return;
				}
				this.closePopup();
				void this.settingsStateContext.update(this.settingId, option.value);
			}
		},
		template: `
		<CrmSettingsHubSettingRow :action="null">
			<CrmSettingsHubSettingField
				:title="displayTitle"
				:title-id="titleId"
				:description="displayDescription"
			>
				<template #value>
					<div
						ref="selectAnchor"
						class="crm-settings-hub-application__setting-field-value"
					>
						<div
							class="ui-system-input --l --stretched --dropdown crm-settings-hub-application__select"
							:class="{ '--disabled': isDisabled, '--active': open }"
						>
							<button
								ref="selectTrigger"
								type="button"
								class="ui-system-input-container crm-settings-hub-application__select-trigger"
								:data-testid="'crm-settings-hub-application-setting-' + settingId + '-select'"
								:aria-expanded="open"
								:aria-labelledby="titleId"
								:aria-controls="popupId"
								aria-haspopup="listbox"
								:disabled="isDisabled"
								@click.stop="openPopup"
								@keydown.enter.stop.prevent="openPopup"
								@keydown.space.stop.prevent="openPopup"
							>
								<span
									class="ui-system-input-value crm-settings-hub-application__select-value"
									:class="{ '--placeholder': !displayValue }"
								>
									{{ displayValue || placeholder }}
								</span>
								<BIcon class="ui-system-input-dropdown" :name="Outline.CHEVRON_DOWN_L"/>
							</button>
						</div>
						<Popup
							v-if="open"
							:id="popupId"
							:options="popupOptions"
							@close="closePopup"
						>
							<div
								class="crm-settings-hub-application__select-options"
								role="listbox"
								:aria-labelledby="titleId"
							>
								<button
									v-for="(option, index) in options"
									:key="index"
									ref="optionButtons"
									type="button"
									class="crm-settings-hub-application__select-option"
									role="option"
									:aria-selected="option.value === state.raw"
									:tabindex="activeOptionIndex === index ? 0 : -1"
									:data-testid="popupId + '-option-' + index"
									@click="selectOption(option)"
									@keydown="handleOptionKeydown($event, index)"
								>
									<span class="crm-settings-hub-application__select-option-title">{{ option.title }}</span>
									<span v-if="option.hint" class="crm-settings-hub-application__select-option-hint">{{ option.hint }}</span>
								</button>
							</div>
						</Popup>
					</div>
				</template>
				<template #meta>
					<CrmSettingsHubSettingMeta :text="metaText" :badge="badge"/>
				</template>
			</CrmSettingsHubSettingField>
		</CrmSettingsHubSettingRow>
	`
	});

	function getMessage$1H(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1t = 'is_counters_use_activity_responsible';
	const title$1t = getMessage$1H('CRM_SETTINGS_HUB_SETTING_IS_COUNTERS_USE_ACTIVITY_RESPONSIBLE_TITLE');
	const why$1t = getMessage$1H('CRM_SETTINGS_HUB_SETTING_IS_COUNTERS_USE_ACTIVITY_RESPONSIBLE_WHY');
	const note$1t = '';
	const optionKey$1t = 'is_counters_use_activity_responsible';
	const description$1t = why$1t || note$1t || optionKey$1t;
	const metaText$1t = ['', optionKey$1t === description$1t ? '' : optionKey$1t].filter(text => text !== '').join(' - ');
	const options$x = [{
		value: 'act',
		label: getMessage$1H('CRM_SETTINGS_HUB_SETTING_IS_COUNTERS_USE_ACTIVITY_RESPONSIBLE_OPTION_ACT')
	}, {
		value: 'entity',
		label: getMessage$1H('CRM_SETTINGS_HUB_SETTING_IS_COUNTERS_USE_ACTIVITY_RESPONSIBLE_OPTION_ENTITY')
	}];
	const badge$1t = null;
	const CrmSettingsHubIsCountersUseActivityResponsibleSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubIsCountersUseActivityResponsibleSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$1t);
			return {
				badge: badge$1t,
				description: description$1t,
				metaText: metaText$1t,
				options: options$x,
				title: title$1t
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="is_counters_use_activity_responsible"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1t = {
		id: settingId$1t,
		component: CrmSettingsHubIsCountersUseActivityResponsibleSetting,
		searchText: [title$1t, why$1t, optionKey$1t, ...options$x.map(({
			label
		}) => label)]
	};

	function getMessage$1G(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1s = 'activity_remove_entity_badges_interval_days';
	const title$1s = getMessage$1G('CRM_SETTINGS_HUB_SETTING_ACTIVITY_REMOVE_ENTITY_BADGES_INTERVAL_DAYS_TITLE');
	const why$1s = getMessage$1G('CRM_SETTINGS_HUB_SETTING_ACTIVITY_REMOVE_ENTITY_BADGES_INTERVAL_DAYS_WHY');
	const note$1s = '';
	const optionKey$1s = 'activity_remove_entity_badges_interval_days';
	const description$1s = why$1s || note$1s || optionKey$1s;
	const metaText$1s = ['', optionKey$1s === description$1s ? '' : optionKey$1s].filter(text => text !== '').join(' - ');
	const options$w = [{
		value: '30',
		label: getMessage$1G('CRM_SETTINGS_HUB_SETTING_ACTIVITY_REMOVE_ENTITY_BADGES_INTERVAL_DAYS_OPTION_30')
	}, {
		value: '60',
		label: getMessage$1G('CRM_SETTINGS_HUB_SETTING_ACTIVITY_REMOVE_ENTITY_BADGES_INTERVAL_DAYS_OPTION_60')
	}, {
		value: '90',
		label: getMessage$1G('CRM_SETTINGS_HUB_SETTING_ACTIVITY_REMOVE_ENTITY_BADGES_INTERVAL_DAYS_OPTION_90')
	}];
	const badge$1s = null;
	const CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$1s);
			return {
				badge: badge$1s,
				description: description$1s,
				metaText: metaText$1s,
				options: options$w,
				title: title$1s
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="activity_remove_entity_badges_interval_days"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1s = {
		id: settingId$1s,
		component: CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting,
		searchText: [title$1s, why$1s, optionKey$1s, ...options$w.map(({
			label
		}) => label)]
	};

	const CrmSettingsHubMatrixSettingView = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMatrixSettingView',
		components: {
			CrmSettingsHubSettingField,
			CrmSettingsHubSettingMeta,
			CrmSettingsHubSettingRow
		},
		props: {
			settingId: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			metaText: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			}
		},
		emits: ['activate'],
		setup() {
			return {
				settingsStateContext: useSettingsStateContext()
			};
		},
		computed: {
			state() {
				return this.settingsStateContext.get(this.settingId);
			},
			displayTitle() {
				return this.state.title ?? this.title;
			},
			displayDescription() {
				return this.state.hint === undefined ? this.description : this.state.hint ?? '';
			},
			matrixAction() {
				const {
					matrix
				} = this.state;
				if (matrix === undefined || matrix === null) {
					return null;
				}
				return {
					type: 'matrix',
					settingId: this.settingId
				};
			},
			isDisabled() {
				return this.matrixAction === null || this.state.canEdit !== true || this.settingsStateContext.isPending(this.settingId);
			}
		},
		methods: {
			handleActivate(action) {
				if (!this.isDisabled) {
					this.$emit('activate', action);
				}
			}
		},
		template: `
		<CrmSettingsHubSettingRow
			:action="matrixAction"
			:disabled="isDisabled"
			@activate="handleActivate"
		>
			<CrmSettingsHubSettingField
				:title="displayTitle"
				:description="displayDescription"
				:show-chevron="true"
			>
				<template #meta>
					<CrmSettingsHubSettingMeta :text="metaText" :badge="badge"/>
				</template>
			</CrmSettingsHubSettingField>
		</CrmSettingsHubSettingRow>
	`
	});

	function getMessage$1F(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1r = 'lead_act_completion_cfg';
	const title$1r = getMessage$1F('CRM_SETTINGS_HUB_SETTING_LEAD_ACT_COMPLETION_CFG_TITLE');
	const why$1r = getMessage$1F('CRM_SETTINGS_HUB_SETTING_LEAD_ACT_COMPLETION_CFG_WHY');
	const note$1r = getMessage$1F('CRM_SETTINGS_HUB_SETTING_LEAD_ACT_COMPLETION_CFG_NOTE');
	const optionKey$1r = 'lead_act_completion_cfg';
	const description$1r = why$1r || note$1r || optionKey$1r;
	const metaText$1r = [why$1r !== '' && note$1r !== '' ? note$1r : '', optionKey$1r === description$1r ? '' : optionKey$1r].filter(text => text !== '').join(' - ');
	const badge$1r = null;
	const CrmSettingsHubLeadActCompletionCfgSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubLeadActCompletionCfgSetting',
		components: {
			CrmSettingsHubMatrixSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$1r);
			return {
				badge: badge$1r,
				description: description$1r,
				metaText: metaText$1r,
				title: title$1r
			};
		},
		template: `
		<CrmSettingsHubMatrixSettingView
			setting-id="lead_act_completion_cfg"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$1r = {
		id: settingId$1r,
		component: CrmSettingsHubLeadActCompletionCfgSetting,
		searchText: [title$1r, why$1r, note$1r, optionKey$1r]
	};

	function getMessage$1E(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1q = 'is_create_calendar_event_for_call';
	const title$1q = getMessage$1E('CRM_SETTINGS_HUB_SETTING_IS_CREATE_CALENDAR_EVENT_FOR_CALL_TITLE');
	const why$1q = getMessage$1E('CRM_SETTINGS_HUB_SETTING_IS_CREATE_CALENDAR_EVENT_FOR_CALL_WHY');
	const note$1q = '';
	const optionKey$1q = 'is_create_calendar_event_for_call';
	const description$1q = why$1q || note$1q || optionKey$1q;
	const metaText$1q = ['', optionKey$1q === description$1q ? '' : optionKey$1q].filter(text => text !== '').join(' - ');
	const badge$1q = {
		text: getMessage$1E('CRM_SETTINGS_HUB_SETTING_IS_CREATE_CALENDAR_EVENT_FOR_CALL_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubIsCreateCalendarEventForCallSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubIsCreateCalendarEventForCallSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1q);
			return {
				badge: badge$1q,
				description: description$1q,
				metaText: metaText$1q,
				title: title$1q
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="is_create_calendar_event_for_call"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1q = {
		id: settingId$1q,
		component: CrmSettingsHubIsCreateCalendarEventForCallSetting,
		searchText: [title$1q, why$1q, optionKey$1q]
	};

	function getMessage$1D(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1p = 'act_cal_show_compl_call';
	const title$1p = getMessage$1D('CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_CALL_TITLE');
	const why$1p = getMessage$1D('CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_CALL_WHY');
	const note$1p = '';
	const optionKey$1p = 'act_cal_show_compl_call';
	const description$1p = why$1p || note$1p || optionKey$1p;
	const metaText$1p = ['', optionKey$1p === description$1p ? '' : optionKey$1p].filter(text => text !== '').join(' - ');
	const badge$1p = {
		text: getMessage$1D('CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_CALL_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubActCalShowComplCallSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActCalShowComplCallSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1p);
			return {
				badge: badge$1p,
				description: description$1p,
				metaText: metaText$1p,
				title: title$1p
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="act_cal_show_compl_call"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1p = {
		id: settingId$1p,
		component: CrmSettingsHubActCalShowComplCallSetting,
		searchText: [title$1p, why$1p, optionKey$1p]
	};

	function getMessage$1C(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1o = 'act_cal_show_compl_meeting';
	const title$1o = getMessage$1C('CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_MEETING_TITLE');
	const why$1o = getMessage$1C('CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_MEETING_WHY');
	const note$1o = '';
	const optionKey$1o = 'act_cal_show_compl_meeting';
	const description$1o = why$1o || note$1o || optionKey$1o;
	const metaText$1o = ['', optionKey$1o === description$1o ? '' : optionKey$1o].filter(text => text !== '').join(' - ');
	const badge$1o = {
		text: getMessage$1C('CRM_SETTINGS_HUB_SETTING_ACT_CAL_SHOW_COMPL_MEETING_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubActCalShowComplMeetingSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActCalShowComplMeetingSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1o);
			return {
				badge: badge$1o,
				description: description$1o,
				metaText: metaText$1o,
				title: title$1o
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="act_cal_show_compl_meeting"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1o = {
		id: settingId$1o,
		component: CrmSettingsHubActCalShowComplMeetingSetting,
		searchText: [title$1o, why$1o, optionKey$1o]
	};

	function getMessage$1B(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1n = 'act_cal_keep_reassign_call';
	const title$1n = getMessage$1B('CRM_SETTINGS_HUB_SETTING_ACT_CAL_KEEP_REASSIGN_CALL_TITLE');
	const why$1n = getMessage$1B('CRM_SETTINGS_HUB_SETTING_ACT_CAL_KEEP_REASSIGN_CALL_WHY');
	const note$1n = '';
	const optionKey$1n = 'act_cal_keep_reassign_call';
	const description$1n = why$1n || note$1n || optionKey$1n;
	const metaText$1n = ['', optionKey$1n === description$1n ? '' : optionKey$1n].filter(text => text !== '').join(' - ');
	const badge$1n = null;
	const CrmSettingsHubActCalKeepReassignCallSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActCalKeepReassignCallSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1n);
			return {
				badge: badge$1n,
				description: description$1n,
				metaText: metaText$1n,
				title: title$1n
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="act_cal_keep_reassign_call"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1n = {
		id: settingId$1n,
		component: CrmSettingsHubActCalKeepReassignCallSetting,
		searchText: [title$1n, why$1n, optionKey$1n]
	};

	function getMessage$1A(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1m = 'act_cal_keep_reassign_meeting';
	const title$1m = getMessage$1A('CRM_SETTINGS_HUB_SETTING_ACT_CAL_KEEP_REASSIGN_MEETING_TITLE');
	const why$1m = getMessage$1A('CRM_SETTINGS_HUB_SETTING_ACT_CAL_KEEP_REASSIGN_MEETING_WHY');
	const note$1m = '';
	const optionKey$1m = 'act_cal_keep_reassign_meeting';
	const description$1m = why$1m || note$1m || optionKey$1m;
	const metaText$1m = ['', optionKey$1m === description$1m ? '' : optionKey$1m].filter(text => text !== '').join(' - ');
	const badge$1m = null;
	const CrmSettingsHubActCalKeepReassignMeetingSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActCalKeepReassignMeetingSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1m);
			return {
				badge: badge$1m,
				description: description$1m,
				metaText: metaText$1m,
				title: title$1m
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="act_cal_keep_reassign_meeting"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1m = {
		id: settingId$1m,
		component: CrmSettingsHubActCalKeepReassignMeetingSetting,
		searchText: [title$1m, why$1m, optionKey$1m]
	};

	function getMessage$1z(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const activitiesSection = {
		id: 'activities',
		title: getMessage$1z('CRM_SETTINGS_HUB_SECTION_ACTIVITIES_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'activity',
			title: getMessage$1z('CRM_SETTINGS_HUB_BLOCK_ACTIVITY_TITLE'),
			icon: 'o-activity',
			settings: [registration$1t, registration$1s, registration$1r]
		}, {
			id: 'calendar',
			title: getMessage$1z('CRM_SETTINGS_HUB_BLOCK_CALENDAR_TITLE'),
			icon: 'o-calendar',
			settings: [registration$1q, registration$1p, registration$1o, registration$1n, registration$1m]
		}]
	};

	function sanitizeOptions(options) {
		const sanitizedOptions = {};
		if (main_core.Type.isBoolean(options.cacheable)) {
			sanitizedOptions.cacheable = options.cacheable;
		}
		if (main_core.Type.isBoolean(options.allowChangeHistory)) {
			sanitizedOptions.allowChangeHistory = options.allowChangeHistory;
		}
		if (main_core.Type.isNumber(options.width)) {
			sanitizedOptions.width = options.width;
		}
		if (main_core.Type.isNumber(options.customLeftBoundary)) {
			sanitizedOptions.customLeftBoundary = options.customLeftBoundary;
		}
		return sanitizedOptions;
	}
	const CrmSettingsHubSidePanelLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSidePanelLink',
		components: {
			CrmSettingsHubConfigSettingView
		},
		props: {
			settingId: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			metaText: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			},
			url: {
				type: String,
				required: true
			},
			options: {
				type: Object,
				default: () => ({})
			}
		},
		emits: ['activate'],
		setup(props) {
			const normalizedUrl = ui_vue3.computed(() => normalizeSafeUrl(props.url));
			const target = ui_vue3.computed(() => {
				return normalizedUrl.value === null ? {
					type: 'unavailable'
				} : {
					type: 'url',
					href: normalizedUrl.value
				};
			});
			const activate = async () => {
				const url = normalizedUrl.value;
				if (url !== null) {
					const exports = await main_core.Runtime.loadExtension('main.sidepanel').catch(() => null);
					if (!main_core.Type.isFunction(exports?.SidePanel?.Instance?.open)) {
						return;
					}
					exports.SidePanel.Instance.open(url, sanitizeOptions(props.options));
				}
			};
			return {
				activate,
				target
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			:setting-id="settingId"
			:title="title"
			:description="description"
			:meta-text="metaText"
			:badge="badge"
			:target="target"
			@activate="activate"
		/>
	`
	});

	function buildPortalUrl(path, siteDir = main_core.Loc.getMessage('SITE_DIR') ?? '/') {
		const normalizedSiteDir = siteDir.trim().replaceAll(/^\/+|\/+$/g, '');
		const normalizedPath = path.trim().replace(/^\/+/, '');
		const siteDirPrefix = normalizedSiteDir === '' ? '' : `${normalizedSiteDir}/`;
		return `/${siteDirPrefix}${normalizedPath}`;
	}

	function getMessage$1y(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1l = 'lead_automation';
	const title$1l = getMessage$1y('CRM_SETTINGS_HUB_SETTING_LEAD_AUTOMATION_TITLE');
	const why$1l = getMessage$1y('CRM_SETTINGS_HUB_SETTING_LEAD_AUTOMATION_WHY');
	const note$1l = getMessage$1y('CRM_SETTINGS_HUB_SETTING_LEAD_AUTOMATION_NOTE');
	const optionKey$1l = '';
	const description$1l = why$1l || note$1l || optionKey$1l;
	const metaText$1l = [why$1l !== '' && note$1l !== '' ? note$1l : '', optionKey$1l === description$1l ? '' : optionKey$1l].filter(text => text !== '').join(' - ');
	const badge$1l = null;
	const url$j = buildPortalUrl('crm/lead/automation/0/');
	const options$v = {};
	const CrmSettingsHubLeadAutomationLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubLeadAutomationSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1l,
				description: description$1l,
				metaText: metaText$1l,
				options: options$v,
				settingId: settingId$1l,
				title: title$1l,
				url: url$j
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1l = {
		id: settingId$1l,
		component: CrmSettingsHubLeadAutomationLink,
		searchText: [title$1l, why$1l, note$1l]
	};

	function getMessage$1x(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1k = 'deal_automation';
	const title$1k = getMessage$1x('CRM_SETTINGS_HUB_SETTING_DEAL_AUTOMATION_TITLE');
	const why$1k = getMessage$1x('CRM_SETTINGS_HUB_SETTING_DEAL_AUTOMATION_WHY');
	const note$1k = getMessage$1x('CRM_SETTINGS_HUB_SETTING_DEAL_AUTOMATION_NOTE');
	const optionKey$1k = '';
	const description$1k = why$1k || note$1k || optionKey$1k;
	const metaText$1k = [why$1k !== '' && note$1k !== '' ? note$1k : '', optionKey$1k === description$1k ? '' : optionKey$1k].filter(text => text !== '').join(' - ');
	const badge$1k = null;
	const url$i = buildPortalUrl('crm/deal/automation/0/');
	const options$u = {};
	const CrmSettingsHubDealAutomationLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDealAutomationSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1k,
				description: description$1k,
				metaText: metaText$1k,
				options: options$u,
				settingId: settingId$1k,
				title: title$1k,
				url: url$i
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1k = {
		id: settingId$1k,
		component: CrmSettingsHubDealAutomationLink,
		searchText: [title$1k, why$1k, note$1k]
	};

	function getMessage$1w(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1j = 'order_automation';
	const title$1j = getMessage$1w('CRM_SETTINGS_HUB_SETTING_ORDER_AUTOMATION_TITLE');
	const why$1j = getMessage$1w('CRM_SETTINGS_HUB_SETTING_ORDER_AUTOMATION_WHY');
	const note$1j = getMessage$1w('CRM_SETTINGS_HUB_SETTING_ORDER_AUTOMATION_NOTE');
	const optionKey$1j = '';
	const description$1j = why$1j || note$1j || optionKey$1j;
	const metaText$1j = [why$1j !== '' && note$1j !== '' ? note$1j : '', optionKey$1j === description$1j ? '' : optionKey$1j].filter(text => text !== '').join(' - ');
	const badge$1j = {
		text: getMessage$1w('CRM_SETTINGS_HUB_SETTING_ORDER_AUTOMATION_BADGE'),
		design: 'outline-na'
	};
	const url$h = buildPortalUrl('shop/orders/automation/0/');
	const options$t = {};
	const CrmSettingsHubOrderAutomationLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubOrderAutomationSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1j,
				description: description$1j,
				metaText: metaText$1j,
				options: options$t,
				settingId: settingId$1j,
				title: title$1j,
				url: url$h
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1j = {
		id: settingId$1j,
		component: CrmSettingsHubOrderAutomationLink,
		searchText: [title$1j, why$1j, note$1j]
	};

	function getMessage$1v(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1i = 'bizproc';
	const title$1i = getMessage$1v('CRM_SETTINGS_HUB_SETTING_BIZPROC_TITLE');
	const why$1i = getMessage$1v('CRM_SETTINGS_HUB_SETTING_BIZPROC_WHY');
	const note$1i = getMessage$1v('CRM_SETTINGS_HUB_SETTING_BIZPROC_NOTE');
	const optionKey$1i = '';
	const description$1i = why$1i || note$1i || optionKey$1i;
	const metaText$1i = [why$1i !== '' && note$1i !== '' ? note$1i : '', optionKey$1i === description$1i ? '' : optionKey$1i].filter(text => text !== '').join(' - ');
	const badge$1i = null;
	const url$g = buildPortalUrl('crm/configs/bp/');
	const options$s = {};
	const CrmSettingsHubBusinessProcessesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubBizprocSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1i,
				description: description$1i,
				metaText: metaText$1i,
				options: options$s,
				settingId: settingId$1i,
				title: title$1i,
				url: url$g
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1i = {
		id: settingId$1i,
		component: CrmSettingsHubBusinessProcessesLink,
		searchText: [title$1i, why$1i, note$1i]
	};

	function getMessage$1u(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const automationSection = {
		id: 'automation',
		title: getMessage$1u('CRM_SETTINGS_HUB_SECTION_AUTOMATION_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'robots',
			title: getMessage$1u('CRM_SETTINGS_HUB_BLOCK_ROBOTS_TITLE'),
			icon: 'o-robot',
			settings: [registration$1l, registration$1k, registration$1j]
		}, {
			id: 'business_processes',
			title: getMessage$1u('CRM_SETTINGS_HUB_BLOCK_BUSINESS_PROCESSES_TITLE'),
			icon: 'o-business-process',
			settings: [registration$1i]
		}]
	};

	function getMessage$1t(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1h = 'currencies';
	const title$1h = getMessage$1t('CRM_SETTINGS_HUB_SETTING_CURRENCIES_TITLE');
	const why$1h = getMessage$1t('CRM_SETTINGS_HUB_SETTING_CURRENCIES_WHY');
	const note$1h = getMessage$1t('CRM_SETTINGS_HUB_SETTING_CURRENCIES_NOTE');
	const optionKey$1h = '';
	const description$1h = why$1h || note$1h || optionKey$1h;
	const metaText$1h = [why$1h !== '' && note$1h !== '' ? note$1h : '', optionKey$1h === description$1h ? '' : optionKey$1h].filter(text => text !== '').join(' - ');
	const badge$1h = null;
	const url$f = buildPortalUrl('crm/configs/currency/');
	const options$r = {
		cacheable: false
	};
	const CrmSettingsHubCurrenciesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCurrenciesSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1h,
				description: description$1h,
				metaText: metaText$1h,
				options: options$r,
				settingId: settingId$1h,
				title: title$1h,
				url: url$f
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1h = {
		id: settingId$1h,
		component: CrmSettingsHubCurrenciesLink,
		searchText: [title$1h, why$1h, note$1h]
	};

	function getMessage$1s(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1g = 'taxes';
	const title$1g = getMessage$1s('CRM_SETTINGS_HUB_SETTING_TAXES_TITLE');
	const why$1g = getMessage$1s('CRM_SETTINGS_HUB_SETTING_TAXES_WHY');
	const note$1g = getMessage$1s('CRM_SETTINGS_HUB_SETTING_TAXES_NOTE');
	const optionKey$1g = '';
	const description$1g = why$1g || note$1g || optionKey$1g;
	const metaText$1g = [why$1g !== '' && note$1g !== '' ? note$1g : '', optionKey$1g === description$1g ? '' : optionKey$1g].filter(text => text !== '').join(' - ');
	const badge$1g = {
		text: getMessage$1s('CRM_SETTINGS_HUB_SETTING_TAXES_BADGE'),
		design: 'outline-na'
	};
	const url$e = buildPortalUrl('crm/configs/tax/');
	const options$q = {};
	const CrmSettingsHubTaxesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubTaxesSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1g,
				description: description$1g,
				metaText: metaText$1g,
				options: options$q,
				settingId: settingId$1g,
				title: title$1g,
				url: url$e
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1g = {
		id: settingId$1g,
		component: CrmSettingsHubTaxesLink,
		searchText: [title$1g, why$1g, note$1g]
	};

	function getMessage$1r(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1f = 'measures';
	const title$1f = getMessage$1r('CRM_SETTINGS_HUB_SETTING_MEASURES_TITLE');
	const why$1f = getMessage$1r('CRM_SETTINGS_HUB_SETTING_MEASURES_WHY');
	const note$1f = getMessage$1r('CRM_SETTINGS_HUB_SETTING_MEASURES_NOTE');
	const optionKey$1f = '';
	const description$1f = why$1f || note$1f || optionKey$1f;
	const metaText$1f = [why$1f !== '' && note$1f !== '' ? note$1f : '', optionKey$1f === description$1f ? '' : optionKey$1f].filter(text => text !== '').join(' - ');
	const badge$1f = {
		text: getMessage$1r('CRM_SETTINGS_HUB_SETTING_MEASURES_BADGE'),
		design: 'outline-na'
	};
	const url$d = buildPortalUrl('crm/configs/measure/');
	const options$p = {};
	const CrmSettingsHubMeasuresLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMeasuresSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1f,
				description: description$1f,
				metaText: metaText$1f,
				options: options$p,
				settingId: settingId$1f,
				title: title$1f,
				url: url$d
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1f = {
		id: settingId$1f,
		component: CrmSettingsHubMeasuresLink,
		searchText: [title$1f, why$1f, note$1f]
	};

	function getMessage$1q(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1e = 'product_props';
	const title$1e = getMessage$1q('CRM_SETTINGS_HUB_SETTING_PRODUCT_PROPS_TITLE');
	const why$1e = getMessage$1q('CRM_SETTINGS_HUB_SETTING_PRODUCT_PROPS_WHY');
	const note$1e = getMessage$1q('CRM_SETTINGS_HUB_SETTING_PRODUCT_PROPS_NOTE');
	const optionKey$1e = '';
	const description$1e = why$1e || note$1e || optionKey$1e;
	const metaText$1e = [why$1e !== '' && note$1e !== '' ? note$1e : '', optionKey$1e === description$1e ? '' : optionKey$1e].filter(text => text !== '').join(' - ');
	const badge$1e = {
		text: getMessage$1q('CRM_SETTINGS_HUB_SETTING_PRODUCT_PROPS_BADGE'),
		design: 'outline-na'
	};
	const url$c = buildPortalUrl('crm/configs/productprops/');
	const options$o = {};
	const CrmSettingsHubProductPropsLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubProductPropsSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$1e,
				description: description$1e,
				metaText: metaText$1e,
				options: options$o,
				settingId: settingId$1e,
				title: title$1e,
				url: url$c
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$1e = {
		id: settingId$1e,
		component: CrmSettingsHubProductPropsLink,
		searchText: [title$1e, why$1e, note$1e]
	};

	function getMessage$1p(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const catalogSection = {
		id: 'catalog',
		title: getMessage$1p('CRM_SETTINGS_HUB_SECTION_CATALOG_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'products_and_directories',
			title: getMessage$1p('CRM_SETTINGS_HUB_BLOCK_PRODUCTS_AND_DIRECTORIES_TITLE'),
			icon: 'o-product',
			settings: [registration$1h, registration$1g, registration$1f, registration$1e]
		}]
	};

	function getMessage$1o(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1d = 'dup_ctrl_lead';
	const title$1d = getMessage$1o('CRM_SETTINGS_HUB_SETTING_DUP_CTRL_LEAD_TITLE');
	const why$1d = getMessage$1o('CRM_SETTINGS_HUB_SETTING_DUP_CTRL_LEAD_WHY');
	const note$1d = '';
	const optionKey$1d = 'dup_ctrl';
	const description$1d = why$1d || note$1d || optionKey$1d;
	const metaText$1d = ['', optionKey$1d === description$1d ? '' : optionKey$1d].filter(text => text !== '').join(' - ');
	const badge$1d = null;
	const CrmSettingsHubDupCtrlLeadSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDupCtrlLeadSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1d);
			return {
				badge: badge$1d,
				description: description$1d,
				metaText: metaText$1d,
				title: title$1d
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="dup_ctrl_lead"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1d = {
		id: settingId$1d,
		component: CrmSettingsHubDupCtrlLeadSetting,
		searchText: [title$1d, why$1d, optionKey$1d]
	};

	function getMessage$1n(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1c = 'dup_ctrl_contact';
	const title$1c = getMessage$1n('CRM_SETTINGS_HUB_SETTING_DUP_CTRL_CONTACT_TITLE');
	const why$1c = getMessage$1n('CRM_SETTINGS_HUB_SETTING_DUP_CTRL_CONTACT_WHY');
	const note$1c = '';
	const optionKey$1c = 'dup_ctrl';
	const description$1c = why$1c || note$1c || optionKey$1c;
	const metaText$1c = ['', optionKey$1c === description$1c ? '' : optionKey$1c].filter(text => text !== '').join(' - ');
	const badge$1c = null;
	const CrmSettingsHubDupCtrlContactSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDupCtrlContactSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1c);
			return {
				badge: badge$1c,
				description: description$1c,
				metaText: metaText$1c,
				title: title$1c
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="dup_ctrl_contact"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1c = {
		id: settingId$1c,
		component: CrmSettingsHubDupCtrlContactSetting,
		searchText: [title$1c, why$1c, optionKey$1c]
	};

	function getMessage$1m(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1b = 'dup_ctrl_company';
	const title$1b = getMessage$1m('CRM_SETTINGS_HUB_SETTING_DUP_CTRL_COMPANY_TITLE');
	const why$1b = getMessage$1m('CRM_SETTINGS_HUB_SETTING_DUP_CTRL_COMPANY_WHY');
	const note$1b = '';
	const optionKey$1b = 'dup_ctrl';
	const description$1b = why$1b || note$1b || optionKey$1b;
	const metaText$1b = ['', optionKey$1b === description$1b ? '' : optionKey$1b].filter(text => text !== '').join(' - ');
	const badge$1b = null;
	const CrmSettingsHubDupCtrlCompanySetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDupCtrlCompanySetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1b);
			return {
				badge: badge$1b,
				description: description$1b,
				metaText: metaText$1b,
				title: title$1b
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="dup_ctrl_company"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1b = {
		id: settingId$1b,
		component: CrmSettingsHubDupCtrlCompanySetting,
		searchText: [title$1b, why$1b, optionKey$1b]
	};

	function getMessage$1l(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1a = 'prsn_nm_frmt_id';
	const title$1a = getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_TITLE');
	const why$1a = getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_WHY');
	const note$1a = '';
	const optionKey$1a = 'prsn_nm_frmt_id';
	const description$1a = why$1a || note$1a || optionKey$1a;
	const metaText$1a = ['', optionKey$1a === description$1a ? '' : optionKey$1a].filter(text => text !== '').join(' - ');
	const options$n = [{
		value: '1',
		label: getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_1')
	}, {
		value: '6',
		label: getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_6')
	}, {
		value: '2',
		label: getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_2')
	}, {
		value: '3',
		label: getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_3')
	}, {
		value: '4',
		label: getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_4')
	}, {
		value: '5',
		label: getMessage$1l('CRM_SETTINGS_HUB_SETTING_PRSN_NM_FRMT_ID_OPTION_5')
	}];
	const badge$1a = null;
	const CrmSettingsHubPrsnNmFrmtIdSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPrsnNmFrmtIdSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$1a);
			return {
				badge: badge$1a,
				description: description$1a,
				metaText: metaText$1a,
				options: options$n,
				title: title$1a
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="prsn_nm_frmt_id"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1a = {
		id: settingId$1a,
		component: CrmSettingsHubPrsnNmFrmtIdSetting,
		searchText: [title$1a, why$1a, optionKey$1a, ...options$n.map(({
			label
		}) => label)]
	};

	function getMessage$1k(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$19 = 'ent_addr_frmt_id';
	const title$19 = getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_TITLE');
	const why$19 = getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_WHY');
	const note$19 = getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_NOTE');
	const optionKey$19 = 'ent_addr_frmt_id';
	const description$19 = why$19 || note$19 || optionKey$19;
	const metaText$19 = [why$19 !== '' && note$19 !== '' ? note$19 : '', optionKey$19 === description$19 ? '' : optionKey$19].filter(text => text !== '').join(' - ');
	const options$m = [{
		value: '1',
		label: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_OPTION_1')
	}, {
		value: '2',
		label: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_OPTION_2')
	}, {
		value: '3',
		label: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_OPTION_3')
	}, {
		value: '4',
		label: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_OPTION_4')
	}, {
		value: '5',
		label: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_OPTION_5')
	}, {
		value: '6',
		label: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_OPTION_6')
	}];
	const badge$19 = {
		text: getMessage$1k('CRM_SETTINGS_HUB_SETTING_ENT_ADDR_FRMT_ID_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubEntAddrFrmtIdSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEntAddrFrmtIdSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$19);
			return {
				badge: badge$19,
				description: description$19,
				metaText: metaText$19,
				options: options$m,
				title: title$19
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="ent_addr_frmt_id"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$19 = {
		id: settingId$19,
		component: CrmSettingsHubEntAddrFrmtIdSetting,
		searchText: [title$19, why$19, note$19, optionKey$19, ...options$m.map(({
			label
		}) => label)]
	};

	function getMessage$1j(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const clientsSection = {
		id: 'clients',
		title: getMessage$1j('CRM_SETTINGS_HUB_SECTION_CLIENTS_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'duplicates',
			title: getMessage$1j('CRM_SETTINGS_HUB_BLOCK_DUPLICATES_TITLE'),
			icon: 'o-duplicate',
			settings: [registration$1d, registration$1c, registration$1b]
		}, {
			id: 'data_formats',
			title: getMessage$1j('CRM_SETTINGS_HUB_BLOCK_DATA_FORMATS_TITLE'),
			icon: 'o-text',
			settings: [registration$1a, registration$19]
		}]
	};

	function getMessage$1i(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$18 = 'integrations';
	const title$18 = getMessage$1i('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_TITLE');
	const why$18 = getMessage$1i('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_WHY');
	const note$18 = getMessage$1i('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_NOTE');
	const optionKey$18 = '';
	const description$18 = why$18 || note$18 || optionKey$18;
	const metaText$18 = [why$18 !== '' && note$18 !== '' ? note$18 : '', optionKey$18 === description$18 ? '' : optionKey$18].filter(text => text !== '').join(' - ');
	const badge$18 = null;
	const target$e = {
		type: 'unavailable'
	};
	const CrmSettingsHubIntegrationsSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubIntegrationsSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$18);
			return {
				badge: badge$18,
				description: description$18,
				metaText: metaText$18,
				target: target$e,
				title: title$18
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="integrations"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$18 = {
		id: settingId$18,
		component: CrmSettingsHubIntegrationsSetting,
		searchText: [title$18, why$18, note$18]
	};

	function getMessage$1h(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$17 = 'sms_marketplace';
	const title$17 = getMessage$1h('CRM_SETTINGS_HUB_SETTING_SMS_MARKETPLACE_TITLE');
	const why$17 = getMessage$1h('CRM_SETTINGS_HUB_SETTING_SMS_MARKETPLACE_WHY');
	const note$17 = getMessage$1h('CRM_SETTINGS_HUB_SETTING_SMS_MARKETPLACE_NOTE');
	const optionKey$17 = '';
	const description$17 = why$17 || note$17 || optionKey$17;
	const metaText$17 = [why$17 !== '' && note$17 !== '' ? note$17 : '', optionKey$17 === description$17 ? '' : optionKey$17].filter(text => text !== '').join(' - ');
	const badge$17 = {
		text: getMessage$1h('CRM_SETTINGS_HUB_SETTING_SMS_MARKETPLACE_BADGE'),
		design: 'outline-na'
	};
	const target$d = {
		type: 'unavailable'
	};
	const CrmSettingsHubSmsMarketplaceSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSmsMarketplaceSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$17);
			return {
				badge: badge$17,
				description: description$17,
				metaText: metaText$17,
				target: target$d,
				title: title$17
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="sms_marketplace"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$17 = {
		id: settingId$17,
		component: CrmSettingsHubSmsMarketplaceSetting,
		searchText: [title$17, why$17, note$17]
	};

	function getMessage$1g(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$16 = 'mail_sendsave';
	const title$16 = getMessage$1g('CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_TITLE');
	const why$16 = getMessage$1g('CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_WHY');
	const note$16 = getMessage$1g('CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_NOTE');
	const optionKey$16 = '';
	const description$16 = why$16 || note$16 || optionKey$16;
	const metaText$16 = [why$16 !== '' && note$16 !== '' ? note$16 : '', optionKey$16 === description$16 ? '' : optionKey$16].filter(text => text !== '').join(' - ');
	const badge$16 = {
		text: getMessage$1g('CRM_SETTINGS_HUB_SETTING_MAIL_SENDSAVE_BADGE'),
		design: 'outline-na'
	};
	const url$b = buildPortalUrl('crm/configs/sendsave/');
	const options$l = {};
	const CrmSettingsHubMailSendsaveLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMailSendsaveSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$16,
				description: description$16,
				metaText: metaText$16,
				options: options$l,
				settingId: settingId$16,
				title: title$16,
				url: url$b
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$16 = {
		id: settingId$16,
		component: CrmSettingsHubMailSendsaveLink,
		searchText: [title$16, why$16, note$16]
	};

	function getMessage$1f(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$15 = 'act_mark_fwd_emai_outgoing';
	const title$15 = getMessage$1f('CRM_SETTINGS_HUB_SETTING_ACT_MARK_FWD_EMAI_OUTGOING_TITLE');
	const why$15 = getMessage$1f('CRM_SETTINGS_HUB_SETTING_ACT_MARK_FWD_EMAI_OUTGOING_WHY');
	const note$15 = '';
	const optionKey$15 = 'act_mark_fwd_emai_outgoing';
	const description$15 = why$15 || note$15 || optionKey$15;
	const metaText$15 = ['', optionKey$15 === description$15 ? '' : optionKey$15].filter(text => text !== '').join(' - ');
	const badge$15 = null;
	const CrmSettingsHubActMarkFwdEmaiOutgoingSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActMarkFwdEmaiOutgoingSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$15);
			return {
				badge: badge$15,
				description: description$15,
				metaText: metaText$15,
				title: title$15
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="act_mark_fwd_emai_outgoing"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$15 = {
		id: settingId$15,
		component: CrmSettingsHubActMarkFwdEmaiOutgoingSetting,
		searchText: [title$15, why$15, optionKey$15]
	};

	const CrmSettingsHubDependentSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDependentSetting',
		props: {
			visible: {
				type: Boolean,
				required: true
			}
		},
		template: `
		<div class="crm-settings-hub-application__setting-field-divider" :hidden="!visible"></div>
		<div class="crm-settings-hub-application__setting-field-value" :hidden="!visible">
			<div class="crm-settings-hub-application__dependent">
				<slot/>
			</div>
		</div>
	`
	});

	function getMessage$1e(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$14 = 'activity_outgoing_email_owner_type';
	const title$14 = getMessage$1e('CRM_SETTINGS_HUB_SETTING_ACTIVITY_OUTGOING_EMAIL_OWNER_TYPE_TITLE');
	const why$14 = getMessage$1e('CRM_SETTINGS_HUB_SETTING_ACTIVITY_OUTGOING_EMAIL_OWNER_TYPE_WHY');
	const note$14 = getMessage$1e('CRM_SETTINGS_HUB_SETTING_ACTIVITY_OUTGOING_EMAIL_OWNER_TYPE_NOTE');
	const optionKey$14 = 'activity_outgoing_email_owner_type';
	const description$14 = why$14 || note$14 || optionKey$14;
	const metaText$14 = [why$14 !== '' && note$14 !== '' ? note$14 : '', optionKey$14 === description$14 ? '' : optionKey$14].filter(text => text !== '').join(' - ');
	const options$k = [{
		value: '1',
		label: getMessage$1e('CRM_SETTINGS_HUB_SETTING_ACTIVITY_OUTGOING_EMAIL_OWNER_TYPE_OPTION_1')
	}, {
		value: '3',
		label: getMessage$1e('CRM_SETTINGS_HUB_SETTING_ACTIVITY_OUTGOING_EMAIL_OWNER_TYPE_OPTION_3')
	}];
	const badge$14 = null;
	const CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$14);
			return {
				badge: badge$14,
				description: description$14,
				metaText: metaText$14,
				options: options$k,
				title: title$14
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="activity_outgoing_email_owner_type"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$14 = {
		id: settingId$14,
		component: CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting,
		searchText: [title$14, why$14, note$14, optionKey$14, ...options$k.map(({
			label
		}) => label)],
		parentId: 'activity_enable_unconnected_recipients'
	};

	function getMessage$1d(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$13 = 'activity_enable_unconnected_recipients';
	const title$13 = getMessage$1d('CRM_SETTINGS_HUB_SETTING_ACTIVITY_ENABLE_UNCONNECTED_RECIPIENTS_TITLE');
	const why$13 = getMessage$1d('CRM_SETTINGS_HUB_SETTING_ACTIVITY_ENABLE_UNCONNECTED_RECIPIENTS_WHY');
	const note$13 = getMessage$1d('CRM_SETTINGS_HUB_SETTING_ACTIVITY_ENABLE_UNCONNECTED_RECIPIENTS_NOTE');
	const optionKey$13 = 'activity_enable_unconnected_recipients';
	const description$13 = why$13 || note$13 || optionKey$13;
	const metaText$13 = [why$13 !== '' && note$13 !== '' ? note$13 : '', optionKey$13 === description$13 ? '' : optionKey$13].filter(text => text !== '').join(' - ');
	const badge$13 = null;
	const CrmSettingsHubActivityEnableUnconnectedRecipientsSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActivityEnableUnconnectedRecipientsSetting',
		components: {
			CrmSettingsHubToggleSettingView,
			CrmSettingsHubDependentSetting,
			CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting
		},
		setup() {
			const settingsStateContext = useSettingsStateContext();
			return {
				badge: badge$13,
				dependentVisible: ui_vue3.computed(() => settingsStateContext.get(settingId$13).raw === true),
				description: description$13,
				metaText: metaText$13,
				title: title$13
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="activity_enable_unconnected_recipients"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		>
			<template #dependents>
				<CrmSettingsHubDependentSetting :visible="dependentVisible">
					<CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting
						data-testid="crm-settings-hub-application-setting-activity_outgoing_email_owner_type"
					/>
				</CrmSettingsHubDependentSetting>
			</template>
		</CrmSettingsHubToggleSettingView>
	`
	});
	const registration$13 = {
		id: settingId$13,
		component: CrmSettingsHubActivityEnableUnconnectedRecipientsSetting,
		searchText: [title$13, why$13, note$13, optionKey$13]
	};

	function getMessage$1c(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$12 = 'email_service_code_allocation';
	const title$12 = getMessage$1c('CRM_SETTINGS_HUB_SETTING_EMAIL_SERVICE_CODE_ALLOCATION_TITLE');
	const why$12 = getMessage$1c('CRM_SETTINGS_HUB_SETTING_EMAIL_SERVICE_CODE_ALLOCATION_WHY');
	const note$12 = '';
	const optionKey$12 = 'email_service_code_allocation';
	const description$12 = why$12 || note$12 || optionKey$12;
	const metaText$12 = ['', optionKey$12 === description$12 ? '' : optionKey$12].filter(text => text !== '').join(' - ');
	const options$j = [{
		value: '2',
		label: getMessage$1c('CRM_SETTINGS_HUB_SETTING_EMAIL_SERVICE_CODE_ALLOCATION_OPTION_2')
	}, {
		value: '1',
		label: getMessage$1c('CRM_SETTINGS_HUB_SETTING_EMAIL_SERVICE_CODE_ALLOCATION_OPTION_1')
	}, {
		value: '0',
		label: getMessage$1c('CRM_SETTINGS_HUB_SETTING_EMAIL_SERVICE_CODE_ALLOCATION_OPTION_0')
	}];
	const badge$12 = null;
	const CrmSettingsHubEmailServiceCodeAllocationSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEmailServiceCodeAllocationSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$12);
			return {
				badge: badge$12,
				description: description$12,
				metaText: metaText$12,
				options: options$j,
				title: title$12
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="email_service_code_allocation"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$12 = {
		id: settingId$12,
		component: CrmSettingsHubEmailServiceCodeAllocationSetting,
		searchText: [title$12, why$12, optionKey$12, ...options$j.map(({
			label
		}) => label)]
	};

	function getMessage$1b(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$11 = 'enable_b24_email_sign';
	const title$11 = getMessage$1b('CRM_SETTINGS_HUB_SETTING_ENABLE_B24_EMAIL_SIGN_TITLE');
	const why$11 = getMessage$1b('CRM_SETTINGS_HUB_SETTING_ENABLE_B24_EMAIL_SIGN_WHY');
	const note$11 = '';
	const optionKey$11 = 'enable_b24_email_sign';
	const description$11 = why$11 || note$11 || optionKey$11;
	const metaText$11 = ['', optionKey$11 === description$11 ? '' : optionKey$11].filter(text => text !== '').join(' - ');
	const badge$11 = {
		text: getMessage$1b('CRM_SETTINGS_HUB_SETTING_ENABLE_B24_EMAIL_SIGN_BADGE'),
		design: 'filled-warning'
	};
	const CrmSettingsHubEnableB24EmailSignSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableB24EmailSignSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$11);
			return {
				badge: badge$11,
				description: description$11,
				metaText: metaText$11,
				title: title$11
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_b24_email_sign"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$11 = {
		id: settingId$11,
		component: CrmSettingsHubEnableB24EmailSignSetting,
		searchText: [title$11, why$11, optionKey$11]
	};

	function getMessage$1a(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$10 = 'mail_tracker';
	const title$10 = getMessage$1a('CRM_SETTINGS_HUB_SETTING_MAIL_TRACKER_TITLE');
	const why$10 = getMessage$1a('CRM_SETTINGS_HUB_SETTING_MAIL_TRACKER_WHY');
	const note$10 = getMessage$1a('CRM_SETTINGS_HUB_SETTING_MAIL_TRACKER_NOTE');
	const optionKey$10 = '';
	const description$10 = why$10 || note$10 || optionKey$10;
	const metaText$10 = [why$10 !== '' && note$10 !== '' ? note$10 : '', optionKey$10 === description$10 ? '' : optionKey$10].filter(text => text !== '').join(' - ');
	const badge$10 = {
		text: getMessage$1a('CRM_SETTINGS_HUB_SETTING_MAIL_TRACKER_BADGE'),
		design: 'outline-na'
	};
	const target$c = {
		type: 'unavailable'
	};
	const CrmSettingsHubMailTrackerSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMailTrackerSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$10);
			return {
				badge: badge$10,
				description: description$10,
				metaText: metaText$10,
				target: target$c,
				title: title$10
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="mail_tracker"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$10 = {
		id: settingId$10,
		component: CrmSettingsHubMailTrackerSetting,
		searchText: [title$10, why$10, note$10]
	};

	function getMessage$19(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$$ = 'mail_templates';
	const title$$ = getMessage$19('CRM_SETTINGS_HUB_SETTING_MAIL_TEMPLATES_TITLE');
	const why$$ = getMessage$19('CRM_SETTINGS_HUB_SETTING_MAIL_TEMPLATES_WHY');
	const note$$ = getMessage$19('CRM_SETTINGS_HUB_SETTING_MAIL_TEMPLATES_NOTE');
	const optionKey$$ = '';
	const description$$ = why$$ || note$$ || optionKey$$;
	const metaText$$ = [why$$ !== '' && note$$ !== '' ? note$$ : '', optionKey$$ === description$$ ? '' : optionKey$$].filter(text => text !== '').join(' - ');
	const badge$$ = {
		text: getMessage$19('CRM_SETTINGS_HUB_SETTING_MAIL_TEMPLATES_BADGE'),
		design: 'outline-na'
	};
	const url$a = buildPortalUrl('crm/configs/mailtemplate/');
	const options$i = {};
	const CrmSettingsHubMailTemplatesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMailTemplatesSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$$,
				description: description$$,
				metaText: metaText$$,
				options: options$i,
				settingId: settingId$$,
				title: title$$,
				url: url$a
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$$ = {
		id: settingId$$,
		component: CrmSettingsHubMailTemplatesLink,
		searchText: [title$$, why$$, note$$]
	};

	function getMessage$18(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$_ = 'callto_frmt';
	const title$_ = getMessage$18('CRM_SETTINGS_HUB_SETTING_CALLTO_FRMT_TITLE');
	const why$_ = getMessage$18('CRM_SETTINGS_HUB_SETTING_CALLTO_FRMT_WHY');
	const note$_ = '';
	const optionKey$_ = 'callto_frmt';
	const description$_ = why$_ || note$_ || optionKey$_;
	const metaText$_ = ['', optionKey$_ === description$_ ? '' : optionKey$_].filter(text => text !== '').join(' - ');
	const options$h = [{
		value: '1',
		label: getMessage$18('CRM_SETTINGS_HUB_SETTING_CALLTO_FRMT_OPTION_1')
	}, {
		value: '2',
		label: getMessage$18('CRM_SETTINGS_HUB_SETTING_CALLTO_FRMT_OPTION_2')
	}, {
		value: '4',
		label: getMessage$18('CRM_SETTINGS_HUB_SETTING_CALLTO_FRMT_OPTION_4')
	}, {
		value: '3',
		label: getMessage$18('CRM_SETTINGS_HUB_SETTING_CALLTO_FRMT_OPTION_3')
	}];
	const badge$_ = null;
	const CrmSettingsHubCalltoFrmtSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCalltoFrmtSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$_);
			return {
				badge: badge$_,
				description: description$_,
				metaText: metaText$_,
				options: options$h,
				title: title$_
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="callto_frmt"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$_ = {
		id: settingId$_,
		component: CrmSettingsHubCalltoFrmtSetting,
		searchText: [title$_, why$_, optionKey$_, ...options$h.map(({
			label
		}) => label)]
	};

	const CrmSettingsHubTextSettingView = ui_vue3.defineComponent({
		name: 'CrmSettingsHubTextSettingView',
		components: {
			CrmSettingsHubSettingField,
			CrmSettingsHubSettingMeta,
			CrmSettingsHubSettingRow
		},
		mixins: [ui_vue3_mixins_locMixin.locMixin],
		props: {
			settingId: {
				type: String,
				required: true
			},
			title: {
				type: String,
				required: true
			},
			description: {
				type: String,
				default: ''
			},
			metaText: {
				type: String,
				default: ''
			},
			badge: {
				type: Object,
				default: null
			}
		},
		setup() {
			return {
				settingsStateContext: useSettingsStateContext()
			};
		},
		data() {
			return {
				draft: '',
				draftActive: false,
				validationError: false
			};
		},
		computed: {
			state() {
				return this.settingsStateContext.get(this.settingId);
			},
			displayTitle() {
				return this.state.title ?? this.title;
			},
			displayDescription() {
				return this.state.hint === undefined ? this.description : this.state.hint ?? '';
			},
			displayValue() {
				return this.draftActive ? this.draft : this.state.label ?? '';
			},
			placeholder() {
				return this.loc('CRM_SETTINGS_HUB_VALUE_EMPTY');
			},
			titleId() {
				return `crm-settings-hub-application-setting-${this.settingId}-title`;
			},
			errorId() {
				return `crm-settings-hub-application-setting-${this.settingId}-error`;
			},
			isDisabled() {
				return this.state.canEdit !== true || this.settingsStateContext.isPending(this.settingId);
			},
			inputType() {
				return this.state.schema?.type === 'integer' ? 'number' : 'text';
			},
			integerMin() {
				return this.state.schema?.type === 'integer' ? this.state.schema.min ?? undefined : undefined;
			},
			integerMax() {
				return this.state.schema?.type === 'integer' ? this.state.schema.max ?? undefined : undefined;
			},
			integerStep() {
				return this.state.schema?.type === 'integer' ? this.state.schema.step : undefined;
			}
		},
		methods: {
			updateDraft(value) {
				if (this.isDisabled) {
					return;
				}
				this.draft = value;
				this.draftActive = true;
				this.validationError = false;
			},
			commitDraft() {
				if (this.isDisabled || !this.draftActive) {
					return;
				}
				const {
					schema
				} = this.state;
				if (schema?.type === 'string') {
					this.saveValue(this.draft);
					return;
				}
				if (schema?.type !== 'integer') {
					return;
				}
				const normalizedDraft = this.draft.trim();
				if (!/^-?\d+$/.test(normalizedDraft)) {
					this.validationError = true;
					return;
				}
				const value = Number(normalizedDraft);
				const min = schema.min ?? Number.MIN_SAFE_INTEGER;
				const max = schema.max ?? Number.MAX_SAFE_INTEGER;
				const stepBase = schema.min ?? 0;
				if (Number.isSafeInteger(value) && value >= min && value <= max && (value - stepBase) % schema.step === 0) {
					this.saveValue(value);
					return;
				}
				this.validationError = true;
			},
			saveValue(value) {
				this.draftActive = false;
				this.validationError = false;
				void this.settingsStateContext.update(this.settingId, value);
			}
		},
		template: `
		<CrmSettingsHubSettingRow :action="null">
			<CrmSettingsHubSettingField
				:title="displayTitle"
				:title-id="titleId"
				:description="displayDescription"
			>
				<template #value>
					<div
						class="crm-settings-hub-application__setting-field-value"
						:data-testid="'crm-settings-hub-application-setting-' + settingId + '-input'"
					>
						<div
							class="ui-system-input --l --stretched"
							:class="{ '--disabled': isDisabled, '--error': validationError }"
						>
							<div class="ui-system-input-container">
								<input
									class="ui-system-input-value"
									:value="displayValue"
									:placeholder="placeholder"
									:aria-label="displayTitle"
									:aria-invalid="validationError ? 'true' : null"
									:aria-describedby="validationError ? errorId : null"
									:disabled="isDisabled"
									:type="inputType"
									:min="integerMin"
									:max="integerMax"
									:step="integerStep"
									@click.stop
									@keydown.enter.stop.prevent="commitDraft"
									@input="updateDraft($event.target.value)"
									@blur="commitDraft"
								>
							</div>
							<div
								v-if="validationError"
								:id="errorId"
								class="ui-system-input-label --error"
								role="alert"
							>
								{{ loc('CRM_SETTINGS_HUB_INVALID_INTEGER') }}
							</div>
						</div>
					</div>
				</template>
				<template #meta>
					<CrmSettingsHubSettingMeta :text="metaText" :badge="badge"/>
				</template>
			</CrmSettingsHubSettingField>
		</CrmSettingsHubSettingRow>
	`
	});

	function getMessage$17(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$Z = 'callto_url_template';
	const title$Z = getMessage$17('CRM_SETTINGS_HUB_SETTING_CALLTO_URL_TEMPLATE_TITLE');
	const why$Z = getMessage$17('CRM_SETTINGS_HUB_SETTING_CALLTO_URL_TEMPLATE_WHY');
	const note$Z = getMessage$17('CRM_SETTINGS_HUB_SETTING_CALLTO_URL_TEMPLATE_NOTE');
	const optionKey$Z = 'callto_custom_settings';
	const description$Z = why$Z || note$Z || optionKey$Z;
	const metaText$Z = [why$Z !== '' && note$Z !== '' ? note$Z : '', optionKey$Z === description$Z ? '' : optionKey$Z].filter(text => text !== '').join(' - ');
	const badge$Z = null;
	const CrmSettingsHubCalltoUrlTemplateSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCalltoUrlTemplateSetting',
		components: {
			CrmSettingsHubTextSettingView
		},
		setup() {
			useSettingState(settingId$Z);
			return {
				badge: badge$Z,
				description: description$Z,
				metaText: metaText$Z,
				title: title$Z
			};
		},
		template: `
		<CrmSettingsHubTextSettingView
			setting-id="callto_url_template"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$Z = {
		id: settingId$Z,
		component: CrmSettingsHubCalltoUrlTemplateSetting,
		searchText: [title$Z, why$Z, note$Z, optionKey$Z]
	};

	function getMessage$16(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$Y = 'callto_click_handler';
	const title$Y = getMessage$16('CRM_SETTINGS_HUB_SETTING_CALLTO_CLICK_HANDLER_TITLE');
	const why$Y = getMessage$16('CRM_SETTINGS_HUB_SETTING_CALLTO_CLICK_HANDLER_WHY');
	const note$Y = getMessage$16('CRM_SETTINGS_HUB_SETTING_CALLTO_CLICK_HANDLER_NOTE');
	const optionKey$Y = 'callto_custom_settings';
	const description$Y = why$Y || note$Y || optionKey$Y;
	const metaText$Y = [why$Y !== '' && note$Y !== '' ? note$Y : '', optionKey$Y === description$Y ? '' : optionKey$Y].filter(text => text !== '').join(' - ');
	const badge$Y = null;
	const CrmSettingsHubCalltoClickHandlerSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCalltoClickHandlerSetting',
		components: {
			CrmSettingsHubTextSettingView
		},
		setup() {
			useSettingState(settingId$Y);
			return {
				badge: badge$Y,
				description: description$Y,
				metaText: metaText$Y,
				title: title$Y
			};
		},
		template: `
		<CrmSettingsHubTextSettingView
			setting-id="callto_click_handler"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$Y = {
		id: settingId$Y,
		component: CrmSettingsHubCalltoClickHandlerSetting,
		searchText: [title$Y, why$Y, note$Y, optionKey$Y]
	};

	function getMessage$15(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$X = 'callto_normalize_number';
	const title$X = getMessage$15('CRM_SETTINGS_HUB_SETTING_CALLTO_NORMALIZE_NUMBER_TITLE');
	const why$X = getMessage$15('CRM_SETTINGS_HUB_SETTING_CALLTO_NORMALIZE_NUMBER_WHY');
	const note$X = getMessage$15('CRM_SETTINGS_HUB_SETTING_CALLTO_NORMALIZE_NUMBER_NOTE');
	const optionKey$X = 'callto_custom_settings';
	const description$X = why$X || note$X || optionKey$X;
	const metaText$X = [why$X !== '' && note$X !== '' ? note$X : '', optionKey$X === description$X ? '' : optionKey$X].filter(text => text !== '').join(' - ');
	const badge$X = null;
	const CrmSettingsHubCalltoNormalizeNumberSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCalltoNormalizeNumberSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$X);
			return {
				badge: badge$X,
				description: description$X,
				metaText: metaText$X,
				title: title$X
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="callto_normalize_number"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$X = {
		id: settingId$X,
		component: CrmSettingsHubCalltoNormalizeNumberSetting,
		searchText: [title$X, why$X, note$X, optionKey$X]
	};

	function getMessage$14(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$W = 'sms_limits';
	const title$W = getMessage$14('CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_TITLE');
	const why$W = getMessage$14('CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_WHY');
	const note$W = getMessage$14('CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_NOTE');
	const optionKey$W = '';
	const description$W = why$W || note$W || optionKey$W;
	const metaText$W = [why$W !== '' && note$W !== '' ? note$W : '', optionKey$W === description$W ? '' : optionKey$W].filter(text => text !== '').join(' - ');
	const badge$W = {
		text: getMessage$14('CRM_SETTINGS_HUB_SETTING_SMS_LIMITS_BADGE'),
		design: 'outline-na'
	};
	const target$b = {
		type: 'unavailable'
	};
	const CrmSettingsHubSmsLimitsSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubSmsLimitsSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$W);
			return {
				badge: badge$W,
				description: description$W,
				metaText: metaText$W,
				target: target$b,
				title: title$W
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="sms_limits"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$W = {
		id: settingId$W,
		component: CrmSettingsHubSmsLimitsSetting,
		searchText: [title$W, why$W, note$W]
	};

	function getMessage$13(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$V = 'crm_sender';
	const title$V = getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_TITLE');
	const why$V = getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_WHY');
	const note$V = getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_NOTE');
	const optionKey$V = '~CRM_SENDER';
	const description$V = why$V || note$V || optionKey$V;
	const metaText$V = [why$V !== '' && note$V !== '' ? note$V : '', optionKey$V === description$V ? '' : optionKey$V].filter(text => text !== '').join(' - ');
	const options$g = [{
		value: 'auto',
		label: getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_OPTION_AUTO')
	}, {
		value: 'bitrix24',
		label: getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_OPTION_BITRIX24')
	}, {
		value: 'sms_provider',
		label: getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_OPTION_SMS_PROVIDER')
	}, {
		value: 'mail',
		label: getMessage$13('CRM_SETTINGS_HUB_SETTING_CRM_SENDER_OPTION_MAIL')
	}];
	const badge$V = null;
	const CrmSettingsHubCrmSenderSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCrmSenderSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$V);
			return {
				badge: badge$V,
				description: description$V,
				metaText: metaText$V,
				options: options$g,
				title: title$V
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="crm_sender"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$V = {
		id: settingId$V,
		component: CrmSettingsHubCrmSenderSetting,
		searchText: [title$V, why$V, note$V, optionKey$V, ...options$g.map(({
			label
		}) => label)]
	};

	function getMessage$12(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const commsSection = {
		id: 'comms',
		title: getMessage$12('CRM_SETTINGS_HUB_SECTION_COMMS_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'mail_and_channels',
			title: getMessage$12('CRM_SETTINGS_HUB_BLOCK_MAIL_AND_CHANNELS_TITLE'),
			icon: 'o-open-channels',
			settings: [registration$18, registration$17, registration$16]
		}, {
			id: 'emails',
			title: getMessage$12('CRM_SETTINGS_HUB_BLOCK_EMAILS_TITLE'),
			icon: 'o-mail',
			settings: [registration$15, registration$13, registration$14, registration$12, registration$11, registration$10, registration$$]
		}, {
			id: 'telephony',
			title: getMessage$12('CRM_SETTINGS_HUB_BLOCK_TELEPHONY_TITLE'),
			icon: 'o-telephony',
			settings: [registration$_, registration$Z, registration$Y, registration$X]
		}, {
			id: 'sms',
			title: getMessage$12('CRM_SETTINGS_HUB_BLOCK_SMS_TITLE'),
			icon: 'o-sms',
			settings: [registration$W]
		}, {
			id: 'notifications',
			title: getMessage$12('CRM_SETTINGS_HUB_BLOCK_NOTIFICATIONS_TITLE'),
			icon: 'o-notification',
			settings: [registration$V]
		}]
	};

	function getMessage$11(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$U = 'ai_call_processing_auto';
	const title$U = getMessage$11('CRM_SETTINGS_HUB_SETTING_AI_CALL_PROCESSING_AUTO_TITLE');
	const why$U = getMessage$11('CRM_SETTINGS_HUB_SETTING_AI_CALL_PROCESSING_AUTO_WHY');
	const note$U = getMessage$11('CRM_SETTINGS_HUB_SETTING_AI_CALL_PROCESSING_AUTO_NOTE');
	const optionKey$U = 'AI_CALL_PROCESSING_ALLOWED_AUTO_V2';
	const description$U = why$U || note$U || optionKey$U;
	const metaText$U = [why$U !== '' && note$U !== '' ? note$U : '', optionKey$U === description$U ? '' : optionKey$U].filter(text => text !== '').join(' - ');
	const badge$U = {
		text: getMessage$11('CRM_SETTINGS_HUB_SETTING_AI_CALL_PROCESSING_AUTO_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubAiCallProcessingAutoSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubAiCallProcessingAutoSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$U);
			return {
				badge: badge$U,
				description: description$U,
				metaText: metaText$U,
				title: title$U
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="ai_call_processing_auto"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$U = {
		id: settingId$U,
		component: CrmSettingsHubAiCallProcessingAutoSetting,
		searchText: [title$U, why$U, note$U, optionKey$U]
	};

	function getMessage$10(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$T = 'copilot_fill_item_from_call';
	const title$T = getMessage$10('CRM_SETTINGS_HUB_SETTING_COPILOT_FILL_ITEM_FROM_CALL_TITLE');
	const why$T = getMessage$10('CRM_SETTINGS_HUB_SETTING_COPILOT_FILL_ITEM_FROM_CALL_WHY');
	const note$T = '';
	const optionKey$T = 'crm_copilot_fill_item_from_call_enabled';
	const description$T = why$T || note$T || optionKey$T;
	const metaText$T = ['', optionKey$T === description$T ? '' : optionKey$T].filter(text => text !== '').join(' - ');
	const badge$T = {
		text: getMessage$10('CRM_SETTINGS_HUB_SETTING_COPILOT_FILL_ITEM_FROM_CALL_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotFillItemFromCallSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotFillItemFromCallSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$T);
			return {
				badge: badge$T,
				description: description$T,
				metaText: metaText$T,
				title: title$T
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_fill_item_from_call"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$T = {
		id: settingId$T,
		component: CrmSettingsHubCopilotFillItemFromCallSetting,
		searchText: [title$T, why$T, optionKey$T]
	};

	function getMessage$$(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$S = 'copilot_call_assessment';
	const title$S = getMessage$$('CRM_SETTINGS_HUB_SETTING_COPILOT_CALL_ASSESSMENT_TITLE');
	const why$S = getMessage$$('CRM_SETTINGS_HUB_SETTING_COPILOT_CALL_ASSESSMENT_WHY');
	const note$S = '';
	const optionKey$S = 'crm_copilot_call_assessment_enabled';
	const description$S = why$S || note$S || optionKey$S;
	const metaText$S = ['', optionKey$S === description$S ? '' : optionKey$S].filter(text => text !== '').join(' - ');
	const badge$S = {
		text: getMessage$$('CRM_SETTINGS_HUB_SETTING_COPILOT_CALL_ASSESSMENT_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotCallAssessmentSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotCallAssessmentSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$S);
			return {
				badge: badge$S,
				description: description$S,
				metaText: metaText$S,
				title: title$S
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_call_assessment"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$S = {
		id: settingId$S,
		component: CrmSettingsHubCopilotCallAssessmentSetting,
		searchText: [title$S, why$S, optionKey$S]
	};

	function getMessage$_(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$R = 'copilot_analyze_communication';
	const title$R = getMessage$_('CRM_SETTINGS_HUB_SETTING_COPILOT_ANALYZE_COMMUNICATION_TITLE');
	const why$R = getMessage$_('CRM_SETTINGS_HUB_SETTING_COPILOT_ANALYZE_COMMUNICATION_WHY');
	const note$R = '';
	const optionKey$R = 'crm_copilot_analyze_communication_enabled';
	const description$R = why$R || note$R || optionKey$R;
	const metaText$R = ['', optionKey$R === description$R ? '' : optionKey$R].filter(text => text !== '').join(' - ');
	const badge$R = {
		text: getMessage$_('CRM_SETTINGS_HUB_SETTING_COPILOT_ANALYZE_COMMUNICATION_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotAnalyzeCommunicationSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotAnalyzeCommunicationSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$R);
			return {
				badge: badge$R,
				description: description$R,
				metaText: metaText$R,
				title: title$R
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_analyze_communication"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$R = {
		id: settingId$R,
		component: CrmSettingsHubCopilotAnalyzeCommunicationSetting,
		searchText: [title$R, why$R, optionKey$R]
	};

	function getMessage$Z(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$Q = 'copilot_summarize';
	const title$Q = getMessage$Z('CRM_SETTINGS_HUB_SETTING_COPILOT_SUMMARIZE_TITLE');
	const why$Q = getMessage$Z('CRM_SETTINGS_HUB_SETTING_COPILOT_SUMMARIZE_WHY');
	const note$Q = '';
	const optionKey$Q = 'crm_copilot_summarize_enabled';
	const description$Q = why$Q || note$Q || optionKey$Q;
	const metaText$Q = ['', optionKey$Q === description$Q ? '' : optionKey$Q].filter(text => text !== '').join(' - ');
	const badge$Q = {
		text: getMessage$Z('CRM_SETTINGS_HUB_SETTING_COPILOT_SUMMARIZE_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotSummarizeSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotSummarizeSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$Q);
			return {
				badge: badge$Q,
				description: description$Q,
				metaText: metaText$Q,
				title: title$Q
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_summarize"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$Q = {
		id: settingId$Q,
		component: CrmSettingsHubCopilotSummarizeSetting,
		searchText: [title$Q, why$Q, optionKey$Q]
	};

	function getMessage$Y(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$P = 'copilot_repeat_sale';
	const title$P = getMessage$Y('CRM_SETTINGS_HUB_SETTING_COPILOT_REPEAT_SALE_TITLE');
	const why$P = getMessage$Y('CRM_SETTINGS_HUB_SETTING_COPILOT_REPEAT_SALE_WHY');
	const note$P = '';
	const optionKey$P = 'crm_copilot_repeat_sale_enabled';
	const description$P = why$P || note$P || optionKey$P;
	const metaText$P = ['', optionKey$P === description$P ? '' : optionKey$P].filter(text => text !== '').join(' - ');
	const badge$P = {
		text: getMessage$Y('CRM_SETTINGS_HUB_SETTING_COPILOT_REPEAT_SALE_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotRepeatSaleSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotRepeatSaleSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$P);
			return {
				badge: badge$P,
				description: description$P,
				metaText: metaText$P,
				title: title$P
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_repeat_sale"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$P = {
		id: settingId$P,
		component: CrmSettingsHubCopilotRepeatSaleSetting,
		searchText: [title$P, why$P, optionKey$P]
	};

	function getMessage$X(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$O = 'copilot_fill_crm_text';
	const title$O = getMessage$X('CRM_SETTINGS_HUB_SETTING_COPILOT_FILL_CRM_TEXT_TITLE');
	const why$O = getMessage$X('CRM_SETTINGS_HUB_SETTING_COPILOT_FILL_CRM_TEXT_WHY');
	const note$O = '';
	const optionKey$O = 'crm_copilot_fill_crm_text_enabled';
	const description$O = why$O || note$O || optionKey$O;
	const metaText$O = ['', optionKey$O === description$O ? '' : optionKey$O].filter(text => text !== '').join(' - ');
	const badge$O = {
		text: getMessage$X('CRM_SETTINGS_HUB_SETTING_COPILOT_FILL_CRM_TEXT_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotFillCrmTextSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotFillCrmTextSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$O);
			return {
				badge: badge$O,
				description: description$O,
				metaText: metaText$O,
				title: title$O
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_fill_crm_text"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$O = {
		id: settingId$O,
		component: CrmSettingsHubCopilotFillCrmTextSetting,
		searchText: [title$O, why$O, optionKey$O]
	};

	function getMessage$W(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$N = 'copilot_message_sender_editor';
	const title$N = getMessage$W('CRM_SETTINGS_HUB_SETTING_COPILOT_MESSAGE_SENDER_EDITOR_TITLE');
	const why$N = getMessage$W('CRM_SETTINGS_HUB_SETTING_COPILOT_MESSAGE_SENDER_EDITOR_WHY');
	const note$N = '';
	const optionKey$N = 'crm_copilot_message_sender_editor_enabled';
	const description$N = why$N || note$N || optionKey$N;
	const metaText$N = ['', optionKey$N === description$N ? '' : optionKey$N].filter(text => text !== '').join(' - ');
	const badge$N = {
		text: getMessage$W('CRM_SETTINGS_HUB_SETTING_COPILOT_MESSAGE_SENDER_EDITOR_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubCopilotMessageSenderEditorSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCopilotMessageSenderEditorSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$N);
			return {
				badge: badge$N,
				description: description$N,
				metaText: metaText$N,
				title: title$N
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="copilot_message_sender_editor"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$N = {
		id: settingId$N,
		component: CrmSettingsHubCopilotMessageSenderEditorSetting,
		searchText: [title$N, why$N, optionKey$N]
	};

	function getMessage$V(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const copilotSection = {
		id: 'copilot',
		title: getMessage$V('CRM_SETTINGS_HUB_SECTION_COPILOT_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'copilot_calls',
			title: getMessage$V('CRM_SETTINGS_HUB_BLOCK_COPILOT_CALLS_TITLE'),
			icon: 'o-telephony',
			settings: [registration$U, registration$T, registration$S, registration$R, registration$Q]
		}, {
			id: 'copilot_assist',
			title: getMessage$V('CRM_SETTINGS_HUB_BLOCK_COPILOT_ASSIST_TITLE'),
			icon: 'o-ai-stars',
			settings: [registration$P, registration$O, registration$N]
		}]
	};

	function getMessage$U(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$M = 'payment_systems';
	const title$M = getMessage$U('CRM_SETTINGS_HUB_SETTING_PAYMENT_SYSTEMS_TITLE');
	const why$M = getMessage$U('CRM_SETTINGS_HUB_SETTING_PAYMENT_SYSTEMS_WHY');
	const note$M = '';
	const optionKey$M = '';
	const description$M = why$M || note$M || optionKey$M;
	const metaText$M = ['', optionKey$M === description$M ? '' : optionKey$M].filter(text => text !== '').join(' - ');
	const badge$M = null;
	const url$9 = buildPortalUrl('crm/configs/ps/');
	const options$f = {};
	const CrmSettingsHubPaymentSystemsLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPaymentSystemsSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$M,
				description: description$M,
				metaText: metaText$M,
				options: options$f,
				settingId: settingId$M,
				title: title$M,
				url: url$9
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$M = {
		id: settingId$M,
		component: CrmSettingsHubPaymentSystemsLink,
		searchText: [title$M, why$M]
	};

	function getMessage$T(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$L = 'payment_marketplace';
	const title$L = getMessage$T('CRM_SETTINGS_HUB_SETTING_PAYMENT_MARKETPLACE_TITLE');
	const why$L = getMessage$T('CRM_SETTINGS_HUB_SETTING_PAYMENT_MARKETPLACE_WHY');
	const note$L = getMessage$T('CRM_SETTINGS_HUB_SETTING_PAYMENT_MARKETPLACE_NOTE');
	const optionKey$L = '';
	const description$L = why$L || note$L || optionKey$L;
	const metaText$L = [why$L !== '' && note$L !== '' ? note$L : '', optionKey$L === description$L ? '' : optionKey$L].filter(text => text !== '').join(' - ');
	const badge$L = null;
	const target$a = {
		type: 'unavailable'
	};
	const CrmSettingsHubPaymentMarketplaceSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPaymentMarketplaceSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$L);
			return {
				badge: badge$L,
				description: description$L,
				metaText: metaText$L,
				target: target$a,
				title: title$L
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="payment_marketplace"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$L = {
		id: settingId$L,
		component: CrmSettingsHubPaymentMarketplaceSetting,
		searchText: [title$L, why$L, note$L]
	};

	function getMessage$S(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$K = 'requisites_templates';
	const title$K = getMessage$S('CRM_SETTINGS_HUB_SETTING_REQUISITES_TEMPLATES_TITLE');
	const why$K = getMessage$S('CRM_SETTINGS_HUB_SETTING_REQUISITES_TEMPLATES_WHY');
	const note$K = getMessage$S('CRM_SETTINGS_HUB_SETTING_REQUISITES_TEMPLATES_NOTE');
	const optionKey$K = '';
	const description$K = why$K || note$K || optionKey$K;
	const metaText$K = [why$K !== '' && note$K !== '' ? note$K : '', optionKey$K === description$K ? '' : optionKey$K].filter(text => text !== '').join(' - ');
	const badge$K = null;
	const url$8 = buildPortalUrl('crm/configs/preset/');
	const options$e = {};
	const CrmSettingsHubRequisitesTemplatesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRequisitesTemplatesSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$K,
				description: description$K,
				metaText: metaText$K,
				options: options$e,
				settingId: settingId$K,
				title: title$K,
				url: url$8
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$K = {
		id: settingId$K,
		component: CrmSettingsHubRequisitesTemplatesLink,
		searchText: [title$K, why$K, note$K]
	};

	function getMessage$R(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$J = 'my_companies_requisites';
	const title$J = getMessage$R('CRM_SETTINGS_HUB_SETTING_MY_COMPANIES_REQUISITES_TITLE');
	const why$J = getMessage$R('CRM_SETTINGS_HUB_SETTING_MY_COMPANIES_REQUISITES_WHY');
	const note$J = getMessage$R('CRM_SETTINGS_HUB_SETTING_MY_COMPANIES_REQUISITES_NOTE');
	const optionKey$J = '';
	const description$J = why$J || note$J || optionKey$J;
	const metaText$J = [why$J !== '' && note$J !== '' ? note$J : '', optionKey$J === description$J ? '' : optionKey$J].filter(text => text !== '').join(' - ');
	const badge$J = null;
	const url$7 = buildPortalUrl('crm/configs/mycompany/');
	const options$d = {};
	const CrmSettingsHubMyCompaniesRequisitesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMyCompaniesRequisitesSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$J,
				description: description$J,
				metaText: metaText$J,
				options: options$d,
				settingId: settingId$J,
				title: title$J,
				url: url$7
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$J = {
		id: settingId$J,
		component: CrmSettingsHubMyCompaniesRequisitesLink,
		searchText: [title$J, why$J, note$J]
	};

	function getMessage$Q(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$I = 'doc_numerators';
	const title$I = getMessage$Q('CRM_SETTINGS_HUB_SETTING_DOC_NUMERATORS_TITLE');
	const why$I = getMessage$Q('CRM_SETTINGS_HUB_SETTING_DOC_NUMERATORS_WHY');
	const note$I = '';
	const optionKey$I = '';
	const description$I = why$I || note$I || optionKey$I;
	const metaText$I = ['', optionKey$I === description$I ? '' : optionKey$I].filter(text => text !== '').join(' - ');
	const badge$I = null;
	const url$6 = buildPortalUrl('crm/configs/document_numerators/');
	const options$c = {};
	const CrmSettingsHubDocNumeratorsLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDocNumeratorsSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$I,
				description: description$I,
				metaText: metaText$I,
				options: options$c,
				settingId: settingId$I,
				title: title$I,
				url: url$6
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$I = {
		id: settingId$I,
		component: CrmSettingsHubDocNumeratorsLink,
		searchText: [title$I, why$I]
	};

	function getMessage$P(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$H = 'numerator_invoices';
	const title$H = getMessage$P('CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_TITLE');
	const why$H = getMessage$P('CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_WHY');
	const note$H = '';
	const optionKey$H = '';
	const description$H = why$H || note$H || optionKey$H;
	const metaText$H = ['', optionKey$H === description$H ? '' : optionKey$H].filter(text => text !== '').join(' - ');
	const badge$H = null;
	const target$9 = {
		type: 'unavailable'
	};
	const CrmSettingsHubNumeratorInvoicesSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubNumeratorInvoicesSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$H);
			return {
				badge: badge$H,
				description: description$H,
				metaText: metaText$H,
				target: target$9,
				title: title$H
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="numerator_invoices"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$H = {
		id: settingId$H,
		component: CrmSettingsHubNumeratorInvoicesSetting,
		searchText: [title$H, why$H]
	};

	function getMessage$O(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$G = 'numerator_invoices_old';
	const title$G = getMessage$O('CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_TITLE');
	const why$G = getMessage$O('CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_WHY');
	const note$G = getMessage$O('CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_NOTE');
	const optionKey$G = '';
	const description$G = why$G || note$G || optionKey$G;
	const metaText$G = [why$G !== '' && note$G !== '' ? note$G : '', optionKey$G === description$G ? '' : optionKey$G].filter(text => text !== '').join(' - ');
	const badge$G = {
		text: getMessage$O('CRM_SETTINGS_HUB_SETTING_NUMERATOR_INVOICES_OLD_BADGE'),
		design: 'filled-warning'
	};
	const target$8 = {
		type: 'unavailable'
	};
	const CrmSettingsHubNumeratorInvoicesOldSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubNumeratorInvoicesOldSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$G);
			return {
				badge: badge$G,
				description: description$G,
				metaText: metaText$G,
				target: target$8,
				title: title$G
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="numerator_invoices_old"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$G = {
		id: settingId$G,
		component: CrmSettingsHubNumeratorInvoicesOldSetting,
		searchText: [title$G, why$G, note$G]
	};

	function getMessage$N(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$F = 'numerator_quotes';
	const title$F = getMessage$N('CRM_SETTINGS_HUB_SETTING_NUMERATOR_QUOTES_TITLE');
	const why$F = getMessage$N('CRM_SETTINGS_HUB_SETTING_NUMERATOR_QUOTES_WHY');
	const note$F = '';
	const optionKey$F = '';
	const description$F = why$F || note$F || optionKey$F;
	const metaText$F = ['', optionKey$F === description$F ? '' : optionKey$F].filter(text => text !== '').join(' - ');
	const badge$F = null;
	const target$7 = {
		type: 'unavailable'
	};
	const CrmSettingsHubNumeratorQuotesSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubNumeratorQuotesSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$F);
			return {
				badge: badge$F,
				description: description$F,
				metaText: metaText$F,
				target: target$7,
				title: title$F
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="numerator_quotes"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$F = {
		id: settingId$F,
		component: CrmSettingsHubNumeratorQuotesSetting,
		searchText: [title$F, why$F]
	};

	function getMessage$M(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const docsSection = {
		id: 'docs',
		title: getMessage$M('CRM_SETTINGS_HUB_SECTION_DOCS_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'payment',
			title: getMessage$M('CRM_SETTINGS_HUB_BLOCK_PAYMENT_TITLE'),
			icon: 'o-payment',
			settings: [registration$M, registration$L]
		}, {
			id: 'requisites',
			title: getMessage$M('CRM_SETTINGS_HUB_BLOCK_REQUISITES_TITLE'),
			icon: 'o-company',
			settings: [registration$K, registration$J]
		}, {
			id: 'numerators',
			title: getMessage$M('CRM_SETTINGS_HUB_BLOCK_NUMERATORS_TITLE'),
			icon: 'o-numbered-list',
			settings: [registration$I, registration$H, registration$G, registration$F]
		}]
	};

	function getMessage$L(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$E = 'history_enable_export_event';
	const title$E = getMessage$L('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_EXPORT_EVENT_TITLE');
	const why$E = getMessage$L('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_EXPORT_EVENT_WHY');
	const note$E = '';
	const optionKey$E = 'history_enable_export_event';
	const description$E = why$E || note$E || optionKey$E;
	const metaText$E = ['', optionKey$E === description$E ? '' : optionKey$E].filter(text => text !== '').join(' - ');
	const badge$E = null;
	const CrmSettingsHubHistoryEnableExportEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableExportEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$E);
			return {
				badge: badge$E,
				description: description$E,
				metaText: metaText$E,
				title: title$E
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_export_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$E = {
		id: settingId$E,
		component: CrmSettingsHubHistoryEnableExportEventSetting,
		searchText: [title$E, why$E, optionKey$E]
	};

	function getMessage$K(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$D = 'history_enable_view_event';
	const title$D = getMessage$K('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_VIEW_EVENT_TITLE');
	const why$D = getMessage$K('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_VIEW_EVENT_WHY');
	const note$D = '';
	const optionKey$D = 'history_enable_view_event';
	const description$D = why$D || note$D || optionKey$D;
	const metaText$D = ['', optionKey$D === description$D ? '' : optionKey$D].filter(text => text !== '').join(' - ');
	const badge$D = null;
	const CrmSettingsHubHistoryEnableViewEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableViewEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$D);
			return {
				badge: badge$D,
				description: description$D,
				metaText: metaText$D,
				title: title$D
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_view_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$D = {
		id: settingId$D,
		component: CrmSettingsHubHistoryEnableViewEventSetting,
		searchText: [title$D, why$D, optionKey$D]
	};

	function getMessage$J(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$C = 'history_view_event_group_interval';
	const title$C = getMessage$J('CRM_SETTINGS_HUB_SETTING_HISTORY_VIEW_EVENT_GROUP_INTERVAL_TITLE');
	const why$C = getMessage$J('CRM_SETTINGS_HUB_SETTING_HISTORY_VIEW_EVENT_GROUP_INTERVAL_WHY');
	const note$C = '';
	const optionKey$C = 'history_view_event_group_interval';
	const description$C = why$C || note$C || optionKey$C;
	const metaText$C = ['', optionKey$C === description$C ? '' : optionKey$C].filter(text => text !== '').join(' - ');
	const badge$C = null;
	const CrmSettingsHubHistoryViewEventGroupIntervalSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryViewEventGroupIntervalSetting',
		components: {
			CrmSettingsHubTextSettingView
		},
		setup() {
			useSettingState(settingId$C);
			return {
				badge: badge$C,
				description: description$C,
				metaText: metaText$C,
				title: title$C
			};
		},
		template: `
		<CrmSettingsHubTextSettingView
			setting-id="history_view_event_group_interval"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$C = {
		id: settingId$C,
		component: CrmSettingsHubHistoryViewEventGroupIntervalSetting,
		searchText: [title$C, why$C, optionKey$C]
	};

	function getMessage$I(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$B = 'history_enable_lead_rm_event';
	const title$B = getMessage$I('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_LEAD_RM_EVENT_TITLE');
	const why$B = getMessage$I('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_LEAD_RM_EVENT_WHY');
	const note$B = '';
	const optionKey$B = 'history_enable_lead_rm_event';
	const description$B = why$B || note$B || optionKey$B;
	const metaText$B = ['', optionKey$B === description$B ? '' : optionKey$B].filter(text => text !== '').join(' - ');
	const badge$B = null;
	const CrmSettingsHubHistoryEnableLeadRmEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableLeadRmEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$B);
			return {
				badge: badge$B,
				description: description$B,
				metaText: metaText$B,
				title: title$B
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_lead_rm_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$B = {
		id: settingId$B,
		component: CrmSettingsHubHistoryEnableLeadRmEventSetting,
		searchText: [title$B, why$B, optionKey$B]
	};

	function getMessage$H(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$A = 'history_enable_contact_rm_event';
	const title$A = getMessage$H('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_CONTACT_RM_EVENT_TITLE');
	const why$A = getMessage$H('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_CONTACT_RM_EVENT_WHY');
	const note$A = '';
	const optionKey$A = 'history_enable_contact_rm_event';
	const description$A = why$A || note$A || optionKey$A;
	const metaText$A = ['', optionKey$A === description$A ? '' : optionKey$A].filter(text => text !== '').join(' - ');
	const badge$A = null;
	const CrmSettingsHubHistoryEnableContactRmEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableContactRmEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$A);
			return {
				badge: badge$A,
				description: description$A,
				metaText: metaText$A,
				title: title$A
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_contact_rm_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$A = {
		id: settingId$A,
		component: CrmSettingsHubHistoryEnableContactRmEventSetting,
		searchText: [title$A, why$A, optionKey$A]
	};

	function getMessage$G(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$z = 'history_enable_company_rm_event';
	const title$z = getMessage$G('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_COMPANY_RM_EVENT_TITLE');
	const why$z = getMessage$G('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_COMPANY_RM_EVENT_WHY');
	const note$z = '';
	const optionKey$z = 'history_enable_company_rm_event';
	const description$z = why$z || note$z || optionKey$z;
	const metaText$z = ['', optionKey$z === description$z ? '' : optionKey$z].filter(text => text !== '').join(' - ');
	const badge$z = null;
	const CrmSettingsHubHistoryEnableCompanyRmEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableCompanyRmEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$z);
			return {
				badge: badge$z,
				description: description$z,
				metaText: metaText$z,
				title: title$z
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_company_rm_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$z = {
		id: settingId$z,
		component: CrmSettingsHubHistoryEnableCompanyRmEventSetting,
		searchText: [title$z, why$z, optionKey$z]
	};

	function getMessage$F(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$y = 'history_enable_deal_rm_event';
	const title$y = getMessage$F('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_DEAL_RM_EVENT_TITLE');
	const why$y = getMessage$F('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_DEAL_RM_EVENT_WHY');
	const note$y = '';
	const optionKey$y = 'history_enable_deal_rm_event';
	const description$y = why$y || note$y || optionKey$y;
	const metaText$y = ['', optionKey$y === description$y ? '' : optionKey$y].filter(text => text !== '').join(' - ');
	const badge$y = null;
	const CrmSettingsHubHistoryEnableDealRmEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableDealRmEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$y);
			return {
				badge: badge$y,
				description: description$y,
				metaText: metaText$y,
				title: title$y
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_deal_rm_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$y = {
		id: settingId$y,
		component: CrmSettingsHubHistoryEnableDealRmEventSetting,
		searchText: [title$y, why$y, optionKey$y]
	};

	function getMessage$E(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$x = 'history_enable_quote_rm_event';
	const title$x = getMessage$E('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_QUOTE_RM_EVENT_TITLE');
	const why$x = getMessage$E('CRM_SETTINGS_HUB_SETTING_HISTORY_ENABLE_QUOTE_RM_EVENT_WHY');
	const note$x = '';
	const optionKey$x = 'history_enable_quote_rm_event';
	const description$x = why$x || note$x || optionKey$x;
	const metaText$x = ['', optionKey$x === description$x ? '' : optionKey$x].filter(text => text !== '').join(' - ');
	const badge$x = null;
	const CrmSettingsHubHistoryEnableQuoteRmEventSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubHistoryEnableQuoteRmEventSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$x);
			return {
				badge: badge$x,
				description: description$x,
				metaText: metaText$x,
				title: title$x
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="history_enable_quote_rm_event"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$x = {
		id: settingId$x,
		component: CrmSettingsHubHistoryEnableQuoteRmEventSetting,
		searchText: [title$x, why$x, optionKey$x]
	};

	function getMessage$D(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$w = 'enable_deal_recycle_bin';
	const title$w = getMessage$D('CRM_SETTINGS_HUB_SETTING_ENABLE_DEAL_RECYCLE_BIN_TITLE');
	const why$w = getMessage$D('CRM_SETTINGS_HUB_SETTING_ENABLE_DEAL_RECYCLE_BIN_WHY');
	const note$w = '';
	const optionKey$w = 'enable_deal_recycle_bin';
	const description$w = why$w || note$w || optionKey$w;
	const metaText$w = ['', optionKey$w === description$w ? '' : optionKey$w].filter(text => text !== '').join(' - ');
	const badge$w = null;
	const CrmSettingsHubEnableDealRecycleBinSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableDealRecycleBinSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$w);
			return {
				badge: badge$w,
				description: description$w,
				metaText: metaText$w,
				title: title$w
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_deal_recycle_bin"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$w = {
		id: settingId$w,
		component: CrmSettingsHubEnableDealRecycleBinSetting,
		searchText: [title$w, why$w, optionKey$w]
	};

	function getMessage$C(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$v = 'enable_lead_recycle_bin';
	const title$v = getMessage$C('CRM_SETTINGS_HUB_SETTING_ENABLE_LEAD_RECYCLE_BIN_TITLE');
	const why$v = getMessage$C('CRM_SETTINGS_HUB_SETTING_ENABLE_LEAD_RECYCLE_BIN_WHY');
	const note$v = '';
	const optionKey$v = 'enable_lead_recycle_bin';
	const description$v = why$v || note$v || optionKey$v;
	const metaText$v = ['', optionKey$v === description$v ? '' : optionKey$v].filter(text => text !== '').join(' - ');
	const badge$v = null;
	const CrmSettingsHubEnableLeadRecycleBinSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableLeadRecycleBinSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$v);
			return {
				badge: badge$v,
				description: description$v,
				metaText: metaText$v,
				title: title$v
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_lead_recycle_bin"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$v = {
		id: settingId$v,
		component: CrmSettingsHubEnableLeadRecycleBinSetting,
		searchText: [title$v, why$v, optionKey$v]
	};

	function getMessage$B(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$u = 'enable_contact_recycle_bin';
	const title$u = getMessage$B('CRM_SETTINGS_HUB_SETTING_ENABLE_CONTACT_RECYCLE_BIN_TITLE');
	const why$u = getMessage$B('CRM_SETTINGS_HUB_SETTING_ENABLE_CONTACT_RECYCLE_BIN_WHY');
	const note$u = '';
	const optionKey$u = 'enable_contact_recycle_bin';
	const description$u = why$u || note$u || optionKey$u;
	const metaText$u = ['', optionKey$u === description$u ? '' : optionKey$u].filter(text => text !== '').join(' - ');
	const badge$u = null;
	const CrmSettingsHubEnableContactRecycleBinSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableContactRecycleBinSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$u);
			return {
				badge: badge$u,
				description: description$u,
				metaText: metaText$u,
				title: title$u
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_contact_recycle_bin"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$u = {
		id: settingId$u,
		component: CrmSettingsHubEnableContactRecycleBinSetting,
		searchText: [title$u, why$u, optionKey$u]
	};

	function getMessage$A(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$t = 'enable_company_recycle_bin';
	const title$t = getMessage$A('CRM_SETTINGS_HUB_SETTING_ENABLE_COMPANY_RECYCLE_BIN_TITLE');
	const why$t = getMessage$A('CRM_SETTINGS_HUB_SETTING_ENABLE_COMPANY_RECYCLE_BIN_WHY');
	const note$t = '';
	const optionKey$t = 'enable_company_recycle_bin';
	const description$t = why$t || note$t || optionKey$t;
	const metaText$t = ['', optionKey$t === description$t ? '' : optionKey$t].filter(text => text !== '').join(' - ');
	const badge$t = null;
	const CrmSettingsHubEnableCompanyRecycleBinSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableCompanyRecycleBinSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$t);
			return {
				badge: badge$t,
				description: description$t,
				metaText: metaText$t,
				title: title$t
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_company_recycle_bin"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$t = {
		id: settingId$t,
		component: CrmSettingsHubEnableCompanyRecycleBinSetting,
		searchText: [title$t, why$t, optionKey$t]
	};

	function getMessage$z(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$s = 'recyclebin_ttl';
	const title$s = getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_TITLE');
	const why$s = getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_WHY');
	const note$s = '';
	const optionKey$s = 'recyclebin_ttl';
	const description$s = why$s || note$s || optionKey$s;
	const metaText$s = ['', optionKey$s === description$s ? '' : optionKey$s].filter(text => text !== '').join(' - ');
	const options$b = [{
		value: '30',
		label: getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_OPTION_30')
	}, {
		value: '60',
		label: getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_OPTION_60')
	}, {
		value: '90',
		label: getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_OPTION_90')
	}, {
		value: '0',
		label: getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_OPTION_0')
	}];
	const badge$s = {
		text: getMessage$z('CRM_SETTINGS_HUB_SETTING_RECYCLEBIN_TTL_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubRecyclebinTtlSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRecyclebinTtlSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$s);
			return {
				badge: badge$s,
				description: description$s,
				metaText: metaText$s,
				options: options$b,
				title: title$s
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="recyclebin_ttl"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$s = {
		id: settingId$s,
		component: CrmSettingsHubRecyclebinTtlSetting,
		searchText: [title$s, why$s, optionKey$s, ...options$b.map(({
			label
		}) => label)]
	};

	function getMessage$y(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$r = 'volume';
	const title$r = getMessage$y('CRM_SETTINGS_HUB_SETTING_VOLUME_TITLE');
	const why$r = getMessage$y('CRM_SETTINGS_HUB_SETTING_VOLUME_WHY');
	const note$r = getMessage$y('CRM_SETTINGS_HUB_SETTING_VOLUME_NOTE');
	const optionKey$r = '';
	const description$r = why$r || note$r || optionKey$r;
	const metaText$r = [why$r !== '' && note$r !== '' ? note$r : '', optionKey$r === description$r ? '' : optionKey$r].filter(text => text !== '').join(' - ');
	const badge$r = {
		text: getMessage$y('CRM_SETTINGS_HUB_SETTING_VOLUME_BADGE'),
		design: 'outline-na'
	};
	const target$6 = {
		type: 'unavailable'
	};
	const CrmSettingsHubVolumeSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubVolumeSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$r);
			return {
				badge: badge$r,
				description: description$r,
				metaText: metaText$r,
				target: target$6,
				title: title$r
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="volume"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$r = {
		id: settingId$r,
		component: CrmSettingsHubVolumeSetting,
		searchText: [title$r, why$r, note$r]
	};

	function getMessage$x(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const historySection = {
		id: 'history',
		title: getMessage$x('CRM_SETTINGS_HUB_SECTION_HISTORY_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'events',
			title: getMessage$x('CRM_SETTINGS_HUB_BLOCK_EVENTS_TITLE'),
			icon: 'o-timeline',
			settings: [registration$E, registration$D, registration$C, registration$B, registration$A, registration$z, registration$y, registration$x]
		}, {
			id: 'recycle_bin',
			title: getMessage$x('CRM_SETTINGS_HUB_BLOCK_RECYCLE_BIN_TITLE'),
			icon: 'o-trashcan',
			settings: [registration$w, registration$v, registration$u, registration$t, registration$s]
		}, {
			id: 'disk_space',
			title: getMessage$x('CRM_SETTINGS_HUB_BLOCK_DISK_SPACE_TITLE'),
			icon: 'o-storage',
			settings: [registration$r]
		}]
	};

	function getMessage$w(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$q = 'external_sale';
	const title$q = getMessage$w('CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_TITLE');
	const why$q = getMessage$w('CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_WHY');
	const note$q = getMessage$w('CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_NOTE');
	const optionKey$q = '';
	const description$q = why$q || note$q || optionKey$q;
	const metaText$q = [why$q !== '' && note$q !== '' ? note$q : '', optionKey$q === description$q ? '' : optionKey$q].filter(text => text !== '').join(' - ');
	const badge$q = {
		text: getMessage$w('CRM_SETTINGS_HUB_SETTING_EXTERNAL_SALE_BADGE'),
		design: 'filled-warning'
	};
	const url$5 = buildPortalUrl('crm/configs/external_sale/');
	const options$a = {};
	const CrmSettingsHubExternalSaleLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubExternalSaleSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$q,
				description: description$q,
				metaText: metaText$q,
				options: options$a,
				settingId: settingId$q,
				title: title$q,
				url: url$5
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$q = {
		id: settingId$q,
		component: CrmSettingsHubExternalSaleLink,
		searchText: [title$q, why$q, note$q]
	};

	function getMessage$v(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$p = 'integrations_sms';
	const title$p = getMessage$v('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_SMS_TITLE');
	const why$p = getMessage$v('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_SMS_WHY');
	const note$p = getMessage$v('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_SMS_NOTE');
	const optionKey$p = '';
	const description$p = why$p || note$p || optionKey$p;
	const metaText$p = [why$p !== '' && note$p !== '' ? note$p : '', optionKey$p === description$p ? '' : optionKey$p].filter(text => text !== '').join(' - ');
	const badge$p = null;
	const url$4 = buildPortalUrl('crm/configs/sms/');
	const options$9 = {};
	const CrmSettingsHubIntegrationsSmsLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubIntegrationsSmsSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$p,
				description: description$p,
				metaText: metaText$p,
				options: options$9,
				settingId: settingId$p,
				title: title$p,
				url: url$4
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$p = {
		id: settingId$p,
		component: CrmSettingsHubIntegrationsSmsLink,
		searchText: [title$p, why$p, note$p]
	};

	function getMessage$u(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$o = 'integrations_1c';
	const title$o = getMessage$u('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_1C_TITLE');
	const why$o = getMessage$u('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_1C_WHY');
	const note$o = getMessage$u('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_1C_NOTE');
	const optionKey$o = '';
	const description$o = why$o || note$o || optionKey$o;
	const metaText$o = [why$o !== '' && note$o !== '' ? note$o : '', optionKey$o === description$o ? '' : optionKey$o].filter(text => text !== '').join(' - ');
	const badge$o = {
		text: getMessage$u('CRM_SETTINGS_HUB_SETTING_INTEGRATIONS_1C_BADGE'),
		design: 'outline-na'
	};
	const url$3 = buildPortalUrl('crm/configs/exch1c/');
	const options$8 = {};
	const CrmSettingsHubIntegrations1cLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubIntegrations1cSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$o,
				description: description$o,
				metaText: metaText$o,
				options: options$8,
				settingId: settingId$o,
				title: title$o,
				url: url$3
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$o = {
		id: settingId$o,
		component: CrmSettingsHubIntegrations1cLink,
		searchText: [title$o, why$o, note$o]
	};

	function getMessage$t(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$n = 'crm_migration';
	const title$n = getMessage$t('CRM_SETTINGS_HUB_SETTING_CRM_MIGRATION_TITLE');
	const why$n = getMessage$t('CRM_SETTINGS_HUB_SETTING_CRM_MIGRATION_WHY');
	const note$n = getMessage$t('CRM_SETTINGS_HUB_SETTING_CRM_MIGRATION_NOTE');
	const optionKey$n = '';
	const description$n = why$n || note$n || optionKey$n;
	const metaText$n = [why$n !== '' && note$n !== '' ? note$n : '', optionKey$n === description$n ? '' : optionKey$n].filter(text => text !== '').join(' - ');
	const badge$n = {
		text: getMessage$t('CRM_SETTINGS_HUB_SETTING_CRM_MIGRATION_BADGE'),
		design: 'outline-na'
	};
	const target$5 = {
		type: 'unavailable'
	};
	const CrmSettingsHubCrmMigrationSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCrmMigrationSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$n);
			return {
				badge: badge$n,
				description: description$n,
				metaText: metaText$n,
				target: target$5,
				title: title$n
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="crm_migration"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$n = {
		id: settingId$n,
		component: CrmSettingsHubCrmMigrationSetting,
		searchText: [title$n, why$n, note$n]
	};

	function getMessage$s(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const integrationsSection = {
		id: 'integrations',
		title: getMessage$s('CRM_SETTINGS_HUB_SECTION_INTEGRATIONS_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'external_systems',
			title: getMessage$s('CRM_SETTINGS_HUB_BLOCK_EXTERNAL_SYSTEMS_TITLE'),
			icon: 'o-connection',
			settings: [registration$q, registration$p, registration$o, registration$n]
		}]
	};

	function getMessage$r(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$m = 'lead_default_list_view';
	const title$m = getMessage$r('CRM_SETTINGS_HUB_SETTING_LEAD_DEFAULT_LIST_VIEW_TITLE');
	const why$m = getMessage$r('CRM_SETTINGS_HUB_SETTING_LEAD_DEFAULT_LIST_VIEW_WHY');
	const note$m = '';
	const optionKey$m = 'lead_default_list_view';
	const description$m = why$m || note$m || optionKey$m;
	const metaText$m = ['', optionKey$m === description$m ? '' : optionKey$m].filter(text => text !== '').join(' - ');
	const options$7 = [{
		value: '1',
		label: getMessage$r('CRM_SETTINGS_HUB_SETTING_LEAD_DEFAULT_LIST_VIEW_OPTION_1')
	}, {
		value: '3',
		label: getMessage$r('CRM_SETTINGS_HUB_SETTING_LEAD_DEFAULT_LIST_VIEW_OPTION_3')
	}];
	const badge$m = null;
	const CrmSettingsHubLeadDefaultListViewSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubLeadDefaultListViewSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$m);
			return {
				badge: badge$m,
				description: description$m,
				metaText: metaText$m,
				options: options$7,
				title: title$m
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="lead_default_list_view"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$m = {
		id: settingId$m,
		component: CrmSettingsHubLeadDefaultListViewSetting,
		searchText: [title$m, why$m, optionKey$m, ...options$7.map(({
			label
		}) => label)]
	};

	function getMessage$q(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$l = 'contact_default_list_view';
	const title$l = getMessage$q('CRM_SETTINGS_HUB_SETTING_CONTACT_DEFAULT_LIST_VIEW_TITLE');
	const why$l = getMessage$q('CRM_SETTINGS_HUB_SETTING_CONTACT_DEFAULT_LIST_VIEW_WHY');
	const note$l = getMessage$q('CRM_SETTINGS_HUB_SETTING_CONTACT_DEFAULT_LIST_VIEW_NOTE');
	const optionKey$l = 'contact_default_list_view';
	const description$l = why$l || note$l || optionKey$l;
	const metaText$l = [why$l !== '' && note$l !== '' ? note$l : '', optionKey$l === description$l ? '' : optionKey$l].filter(text => text !== '').join(' - ');
	const options$6 = [{
		value: '1',
		label: getMessage$q('CRM_SETTINGS_HUB_SETTING_CONTACT_DEFAULT_LIST_VIEW_OPTION_1')
	}];
	const badge$l = null;
	const CrmSettingsHubContactDefaultListViewSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubContactDefaultListViewSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$l);
			return {
				badge: badge$l,
				description: description$l,
				metaText: metaText$l,
				options: options$6,
				title: title$l
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="contact_default_list_view"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$l = {
		id: settingId$l,
		component: CrmSettingsHubContactDefaultListViewSetting,
		searchText: [title$l, why$l, note$l, optionKey$l, ...options$6.map(({
			label
		}) => label)]
	};

	function getMessage$p(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$k = 'company_default_list_view';
	const title$k = getMessage$p('CRM_SETTINGS_HUB_SETTING_COMPANY_DEFAULT_LIST_VIEW_TITLE');
	const why$k = getMessage$p('CRM_SETTINGS_HUB_SETTING_COMPANY_DEFAULT_LIST_VIEW_WHY');
	const note$k = getMessage$p('CRM_SETTINGS_HUB_SETTING_COMPANY_DEFAULT_LIST_VIEW_NOTE');
	const optionKey$k = 'company_default_list_view';
	const description$k = why$k || note$k || optionKey$k;
	const metaText$k = [why$k !== '' && note$k !== '' ? note$k : '', optionKey$k === description$k ? '' : optionKey$k].filter(text => text !== '').join(' - ');
	const options$5 = [{
		value: '1',
		label: getMessage$p('CRM_SETTINGS_HUB_SETTING_COMPANY_DEFAULT_LIST_VIEW_OPTION_1')
	}];
	const badge$k = null;
	const CrmSettingsHubCompanyDefaultListViewSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCompanyDefaultListViewSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$k);
			return {
				badge: badge$k,
				description: description$k,
				metaText: metaText$k,
				options: options$5,
				title: title$k
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="company_default_list_view"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$k = {
		id: settingId$k,
		component: CrmSettingsHubCompanyDefaultListViewSetting,
		searchText: [title$k, why$k, note$k, optionKey$k, ...options$5.map(({
			label
		}) => label)]
	};

	function getMessage$o(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$j = 'deal_default_list_view';
	const title$j = getMessage$o('CRM_SETTINGS_HUB_SETTING_DEAL_DEFAULT_LIST_VIEW_TITLE');
	const why$j = getMessage$o('CRM_SETTINGS_HUB_SETTING_DEAL_DEFAULT_LIST_VIEW_WHY');
	const note$j = '';
	const optionKey$j = 'deal_default_list_view';
	const description$j = why$j || note$j || optionKey$j;
	const metaText$j = ['', optionKey$j === description$j ? '' : optionKey$j].filter(text => text !== '').join(' - ');
	const options$4 = [{
		value: '1',
		label: getMessage$o('CRM_SETTINGS_HUB_SETTING_DEAL_DEFAULT_LIST_VIEW_OPTION_1')
	}, {
		value: '3',
		label: getMessage$o('CRM_SETTINGS_HUB_SETTING_DEAL_DEFAULT_LIST_VIEW_OPTION_3')
	}];
	const badge$j = null;
	const CrmSettingsHubDealDefaultListViewSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDealDefaultListViewSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$j);
			return {
				badge: badge$j,
				description: description$j,
				metaText: metaText$j,
				options: options$4,
				title: title$j
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="deal_default_list_view"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$j = {
		id: settingId$j,
		component: CrmSettingsHubDealDefaultListViewSetting,
		searchText: [title$j, why$j, optionKey$j, ...options$4.map(({
			label
		}) => label)]
	};

	function getMessage$n(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$i = 'invoice_default_list_view';
	const title$i = getMessage$n('CRM_SETTINGS_HUB_SETTING_INVOICE_DEFAULT_LIST_VIEW_TITLE');
	const why$i = getMessage$n('CRM_SETTINGS_HUB_SETTING_INVOICE_DEFAULT_LIST_VIEW_WHY');
	const note$i = '';
	const optionKey$i = 'invoice_default_list_view';
	const description$i = why$i || note$i || optionKey$i;
	const metaText$i = ['', optionKey$i === description$i ? '' : optionKey$i].filter(text => text !== '').join(' - ');
	const options$3 = [{
		value: '1',
		label: getMessage$n('CRM_SETTINGS_HUB_SETTING_INVOICE_DEFAULT_LIST_VIEW_OPTION_1')
	}, {
		value: '3',
		label: getMessage$n('CRM_SETTINGS_HUB_SETTING_INVOICE_DEFAULT_LIST_VIEW_OPTION_3')
	}];
	const badge$i = null;
	const CrmSettingsHubInvoiceDefaultListViewSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubInvoiceDefaultListViewSetting',
		components: {
			CrmSettingsHubSelectSettingView
		},
		setup() {
			useSettingState(settingId$i);
			return {
				badge: badge$i,
				description: description$i,
				metaText: metaText$i,
				options: options$3,
				title: title$i
			};
		},
		template: `
		<CrmSettingsHubSelectSettingView
			setting-id="invoice_default_list_view"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$i = {
		id: settingId$i,
		component: CrmSettingsHubInvoiceDefaultListViewSetting,
		searchText: [title$i, why$i, optionKey$i, ...options$3.map(({
			label
		}) => label)]
	};

	function getMessage$m(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$h = 'enable_user_name_sorting';
	const title$h = getMessage$m('CRM_SETTINGS_HUB_SETTING_ENABLE_USER_NAME_SORTING_TITLE');
	const why$h = getMessage$m('CRM_SETTINGS_HUB_SETTING_ENABLE_USER_NAME_SORTING_WHY');
	const note$h = '';
	const optionKey$h = 'enable_user_name_sorting';
	const description$h = why$h || note$h || optionKey$h;
	const metaText$h = ['', optionKey$h === description$h ? '' : optionKey$h].filter(text => text !== '').join(' - ');
	const badge$h = null;
	const CrmSettingsHubEnableUserNameSortingSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableUserNameSortingSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$h);
			return {
				badge: badge$h,
				description: description$h,
				metaText: metaText$h,
				title: title$h
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_user_name_sorting"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$h = {
		id: settingId$h,
		component: CrmSettingsHubEnableUserNameSortingSetting,
		searchText: [title$h, why$h, optionKey$h]
	};

	function getMessage$l(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$g = 'enable_simple_time_format';
	const title$g = getMessage$l('CRM_SETTINGS_HUB_SETTING_ENABLE_SIMPLE_TIME_FORMAT_TITLE');
	const why$g = getMessage$l('CRM_SETTINGS_HUB_SETTING_ENABLE_SIMPLE_TIME_FORMAT_WHY');
	const note$g = '';
	const optionKey$g = 'enable_simple_time_format';
	const description$g = why$g || note$g || optionKey$g;
	const metaText$g = ['', optionKey$g === description$g ? '' : optionKey$g].filter(text => text !== '').join(' - ');
	const badge$g = null;
	const CrmSettingsHubEnableSimpleTimeFormatSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableSimpleTimeFormatSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$g);
			return {
				badge: badge$g,
				description: description$g,
				metaText: metaText$g,
				title: title$g
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_simple_time_format"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$g = {
		id: settingId$g,
		component: CrmSettingsHubEnableSimpleTimeFormatSetting,
		searchText: [title$g, why$g, optionKey$g]
	};

	function getMessage$k(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const interfaceSection = {
		id: 'interface',
		title: getMessage$k('CRM_SETTINGS_HUB_SECTION_INTERFACE_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'list_views',
			title: getMessage$k('CRM_SETTINGS_HUB_BLOCK_LIST_VIEWS_TITLE'),
			icon: 'o-list-viewer',
			settings: [registration$m, registration$l, registration$k, registration$j, registration$i]
		}, {
			id: 'display',
			title: getMessage$k('CRM_SETTINGS_HUB_BLOCK_DISPLAY_TITLE'),
			icon: 'o-screen',
			settings: [registration$h, registration$g]
		}]
	};

	function getMessage$j(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$f = 'enable_slider';
	const title$f = getMessage$j('CRM_SETTINGS_HUB_SETTING_ENABLE_SLIDER_TITLE');
	const why$f = getMessage$j('CRM_SETTINGS_HUB_SETTING_ENABLE_SLIDER_WHY');
	const note$f = getMessage$j('CRM_SETTINGS_HUB_SETTING_ENABLE_SLIDER_NOTE');
	const optionKey$f = 'enable_slider';
	const description$f = why$f || note$f || optionKey$f;
	const metaText$f = [why$f !== '' && note$f !== '' ? note$f : '', optionKey$f === description$f ? '' : optionKey$f].filter(text => text !== '').join(' - ');
	const badge$f = {
		text: getMessage$j('CRM_SETTINGS_HUB_SETTING_ENABLE_SLIDER_BADGE'),
		design: 'outline-na'
	};
	const CrmSettingsHubEnableSliderSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableSliderSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$f);
			return {
				badge: badge$f,
				description: description$f,
				metaText: metaText$f,
				title: title$f
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_slider"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$f = {
		id: settingId$f,
		component: CrmSettingsHubEnableSliderSetting,
		searchText: [title$f, why$f, note$f, optionKey$f]
	};

	function getMessage$i(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$e = 'enable_depricated_statuses';
	const title$e = getMessage$i('CRM_SETTINGS_HUB_SETTING_ENABLE_DEPRICATED_STATUSES_TITLE');
	const why$e = getMessage$i('CRM_SETTINGS_HUB_SETTING_ENABLE_DEPRICATED_STATUSES_WHY');
	const note$e = '';
	const optionKey$e = 'enable_depricated_statuses';
	const description$e = why$e || note$e || optionKey$e;
	const metaText$e = ['', optionKey$e === description$e ? '' : optionKey$e].filter(text => text !== '').join(' - ');
	const badge$e = {
		text: getMessage$i('CRM_SETTINGS_HUB_SETTING_ENABLE_DEPRICATED_STATUSES_BADGE'),
		design: 'filled-warning'
	};
	const CrmSettingsHubEnableDepricatedStatusesSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableDepricatedStatusesSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$e);
			return {
				badge: badge$e,
				description: description$e,
				metaText: metaText$e,
				title: title$e
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_depricated_statuses"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$e = {
		id: settingId$e,
		component: CrmSettingsHubEnableDepricatedStatusesSetting,
		searchText: [title$e, why$e, optionKey$e]
	};

	function getMessage$h(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$d = 'enable_auto_using_finished_lead';
	const title$d = getMessage$h('CRM_SETTINGS_HUB_SETTING_ENABLE_AUTO_USING_FINISHED_LEAD_TITLE');
	const why$d = getMessage$h('CRM_SETTINGS_HUB_SETTING_ENABLE_AUTO_USING_FINISHED_LEAD_WHY');
	const note$d = '';
	const optionKey$d = 'enable_auto_using_finished_lead';
	const description$d = why$d || note$d || optionKey$d;
	const metaText$d = ['', optionKey$d === description$d ? '' : optionKey$d].filter(text => text !== '').join(' - ');
	const badge$d = {
		text: getMessage$h('CRM_SETTINGS_HUB_SETTING_ENABLE_AUTO_USING_FINISHED_LEAD_BADGE'),
		design: 'filled-warning'
	};
	const CrmSettingsHubEnableAutoUsingFinishedLeadSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableAutoUsingFinishedLeadSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$d);
			return {
				badge: badge$d,
				description: description$d,
				metaText: metaText$d,
				title: title$d
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_auto_using_finished_lead"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$d = {
		id: settingId$d,
		component: CrmSettingsHubEnableAutoUsingFinishedLeadSetting,
		searchText: [title$d, why$d, optionKey$d]
	};

	function getMessage$g(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const legacySection = {
		id: 'legacy',
		title: getMessage$g('CRM_SETTINGS_HUB_SECTION_LEGACY_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'compatibility',
			title: getMessage$g('CRM_SETTINGS_HUB_BLOCK_COMPATIBILITY_TITLE'),
			icon: 'o-alert',
			settings: [registration$f, registration$e, registration$d]
		}]
	};

	function getMessage$f(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$c = 'rest_enable_req_uf_check';
	const title$c = getMessage$f('CRM_SETTINGS_HUB_SETTING_REST_ENABLE_REQ_UF_CHECK_TITLE');
	const why$c = getMessage$f('CRM_SETTINGS_HUB_SETTING_REST_ENABLE_REQ_UF_CHECK_WHY');
	const note$c = getMessage$f('CRM_SETTINGS_HUB_SETTING_REST_ENABLE_REQ_UF_CHECK_NOTE');
	const optionKey$c = 'rest_enable_req_uf_check';
	const description$c = why$c || note$c || optionKey$c;
	const metaText$c = [why$c !== '' && note$c !== '' ? note$c : '', optionKey$c === description$c ? '' : optionKey$c].filter(text => text !== '').join(' - ');
	const badge$c = null;
	const CrmSettingsHubRestEnableReqUfCheckSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRestEnableReqUfCheckSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$c);
			return {
				badge: badge$c,
				description: description$c,
				metaText: metaText$c,
				title: title$c
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="rest_enable_req_uf_check"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$c = {
		id: settingId$c,
		component: CrmSettingsHubRestEnableReqUfCheckSetting,
		searchText: [title$c, why$c, note$c, optionKey$c]
	};

	function getMessage$e(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$b = 'marketplace';
	const title$b = getMessage$e('CRM_SETTINGS_HUB_SETTING_MARKETPLACE_TITLE');
	const why$b = getMessage$e('CRM_SETTINGS_HUB_SETTING_MARKETPLACE_WHY');
	const note$b = getMessage$e('CRM_SETTINGS_HUB_SETTING_MARKETPLACE_NOTE');
	const optionKey$b = '';
	const description$b = why$b || note$b || optionKey$b;
	const metaText$b = [why$b !== '' && note$b !== '' ? note$b : '', optionKey$b === description$b ? '' : optionKey$b].filter(text => text !== '').join(' - ');
	const badge$b = null;
	const target$4 = {
		type: 'unavailable'
	};
	const CrmSettingsHubMarketplaceSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMarketplaceSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$b);
			return {
				badge: badge$b,
				description: description$b,
				metaText: metaText$b,
				target: target$4,
				title: title$b
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="marketplace"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$b = {
		id: settingId$b,
		component: CrmSettingsHubMarketplaceSetting,
		searchText: [title$b, why$b, note$b]
	};

	function getMessage$d(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$a = 'app_configuration';
	const title$a = getMessage$d('CRM_SETTINGS_HUB_SETTING_APP_CONFIGURATION_TITLE');
	const why$a = getMessage$d('CRM_SETTINGS_HUB_SETTING_APP_CONFIGURATION_WHY');
	const note$a = getMessage$d('CRM_SETTINGS_HUB_SETTING_APP_CONFIGURATION_NOTE');
	const optionKey$a = '';
	const description$a = why$a || note$a || optionKey$a;
	const metaText$a = [why$a !== '' && note$a !== '' ? note$a : '', optionKey$a === description$a ? '' : optionKey$a].filter(text => text !== '').join(' - ');
	const badge$a = {
		text: getMessage$d('CRM_SETTINGS_HUB_SETTING_APP_CONFIGURATION_BADGE'),
		design: 'outline-na'
	};
	const target$3 = {
		type: 'unavailable'
	};
	const CrmSettingsHubAppConfigurationSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubAppConfigurationSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$a);
			return {
				badge: badge$a,
				description: description$a,
				metaText: metaText$a,
				target: target$3,
				title: title$a
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="app_configuration"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$a = {
		id: settingId$a,
		component: CrmSettingsHubAppConfigurationSetting,
		searchText: [title$a, why$a, note$a]
	};

	function getMessage$c(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const restSection = {
		id: 'rest',
		title: getMessage$c('CRM_SETTINGS_HUB_SECTION_REST_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'rest_api',
			title: getMessage$c('CRM_SETTINGS_HUB_BLOCK_REST_API_TITLE'),
			icon: 'o-developer-resources',
			settings: [registration$c]
		}, {
			id: 'applications',
			title: getMessage$c('CRM_SETTINGS_HUB_BLOCK_APPLICATIONS_TITLE'),
			icon: 'o-apps',
			settings: [registration$b, registration$a]
		}]
	};

	function getMessage$b(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$9 = 'pipelines';
	const title$9 = getMessage$b('CRM_SETTINGS_HUB_SETTING_PIPELINES_TITLE');
	const why$9 = getMessage$b('CRM_SETTINGS_HUB_SETTING_PIPELINES_WHY');
	const note$9 = getMessage$b('CRM_SETTINGS_HUB_SETTING_PIPELINES_NOTE');
	const optionKey$9 = '';
	const description$9 = why$9 || note$9 || optionKey$9;
	const metaText$9 = [why$9 !== '' && note$9 !== '' ? note$9 : '', optionKey$9 === description$9 ? '' : optionKey$9].filter(text => text !== '').join(' - ');
	const badge$9 = null;
	const url$2 = buildPortalUrl('crm/configs/deal_category/');
	const options$2 = {
		cacheable: false,
		customLeftBoundary: 40,
		allowChangeHistory: false
	};
	const CrmSettingsHubPipelinesLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPipelinesSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$9,
				description: description$9,
				metaText: metaText$9,
				options: options$2,
				settingId: settingId$9,
				title: title$9,
				url: url$2
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$9 = {
		id: settingId$9,
		component: CrmSettingsHubPipelinesLink,
		searchText: [title$9, why$9, note$9]
	};

	function getMessage$a(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$8 = 'user_fields';
	const title$8 = getMessage$a('CRM_SETTINGS_HUB_SETTING_USER_FIELDS_TITLE');
	const why$8 = getMessage$a('CRM_SETTINGS_HUB_SETTING_USER_FIELDS_WHY');
	const note$8 = getMessage$a('CRM_SETTINGS_HUB_SETTING_USER_FIELDS_NOTE');
	const optionKey$8 = '';
	const description$8 = why$8 || note$8 || optionKey$8;
	const metaText$8 = [why$8 !== '' && note$8 !== '' ? note$8 : '', optionKey$8 === description$8 ? '' : optionKey$8].filter(text => text !== '').join(' - ');
	const badge$8 = null;
	const url$1 = buildPortalUrl('crm/configs/fields/');
	const options$1 = {};
	const CrmSettingsHubUserFieldsLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubUserFieldsSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$8,
				description: description$8,
				metaText: metaText$8,
				options: options$1,
				settingId: settingId$8,
				title: title$8,
				url: url$1
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$8 = {
		id: settingId$8,
		component: CrmSettingsHubUserFieldsLink,
		searchText: [title$8, why$8, note$8]
	};

	function getMessage$9(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$7 = 'directories';
	const title$7 = getMessage$9('CRM_SETTINGS_HUB_SETTING_DIRECTORIES_TITLE');
	const why$7 = getMessage$9('CRM_SETTINGS_HUB_SETTING_DIRECTORIES_WHY');
	const note$7 = getMessage$9('CRM_SETTINGS_HUB_SETTING_DIRECTORIES_NOTE');
	const optionKey$7 = '';
	const description$7 = why$7 || note$7 || optionKey$7;
	const metaText$7 = [why$7 !== '' && note$7 !== '' ? note$7 : '', optionKey$7 === description$7 ? '' : optionKey$7].filter(text => text !== '').join(' - ');
	const badge$7 = null;
	const target$2 = {
		type: 'unavailable'
	};
	const CrmSettingsHubDirectoriesSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDirectoriesSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$7);
			return {
				badge: badge$7,
				description: description$7,
				metaText: metaText$7,
				target: target$2,
				title: title$7
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="directories"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$7 = {
		id: settingId$7,
		component: CrmSettingsHubDirectoriesSetting,
		searchText: [title$7, why$7, note$7]
	};

	function getMessage$8(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$6 = 'stop_list';
	const title$6 = getMessage$8('CRM_SETTINGS_HUB_SETTING_STOP_LIST_TITLE');
	const why$6 = getMessage$8('CRM_SETTINGS_HUB_SETTING_STOP_LIST_WHY');
	const note$6 = getMessage$8('CRM_SETTINGS_HUB_SETTING_STOP_LIST_NOTE');
	const optionKey$6 = '';
	const description$6 = why$6 || note$6 || optionKey$6;
	const metaText$6 = [why$6 !== '' && note$6 !== '' ? note$6 : '', optionKey$6 === description$6 ? '' : optionKey$6].filter(text => text !== '').join(' - ');
	const badge$6 = null;
	const url = buildPortalUrl('crm/configs/exclusion/');
	const options = {};
	const CrmSettingsHubStopListLink = ui_vue3.defineComponent({
		name: 'CrmSettingsHubStopListSetting',
		components: {
			CrmSettingsHubSidePanelLink
		},
		setup() {
			return {
				badge: badge$6,
				description: description$6,
				metaText: metaText$6,
				options,
				settingId: settingId$6,
				title: title$6,
				url
			};
		},
		template: `
		<CrmSettingsHubSidePanelLink
			:setting-id="settingId"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:options="options"
			:title="title"
			:url="url"
		/>
	`
	});
	const registration$6 = {
		id: settingId$6,
		component: CrmSettingsHubStopListLink,
		searchText: [title$6, why$6, note$6]
	};

	function getMessage$7(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$5 = 'analytics_reports';
	const title$5 = getMessage$7('CRM_SETTINGS_HUB_SETTING_ANALYTICS_REPORTS_TITLE');
	const why$5 = getMessage$7('CRM_SETTINGS_HUB_SETTING_ANALYTICS_REPORTS_WHY');
	const note$5 = getMessage$7('CRM_SETTINGS_HUB_SETTING_ANALYTICS_REPORTS_NOTE');
	const optionKey$5 = '';
	const description$5 = why$5 || note$5 || optionKey$5;
	const metaText$5 = [why$5 !== '' && note$5 !== '' ? note$5 : '', optionKey$5 === description$5 ? '' : optionKey$5].filter(text => text !== '').join(' - ');
	const badge$5 = null;
	const target$1 = {
		type: 'unavailable'
	};
	const CrmSettingsHubAnalyticsReportsSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubAnalyticsReportsSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$5);
			return {
				badge: badge$5,
				description: description$5,
				metaText: metaText$5,
				target: target$1,
				title: title$5
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="analytics_reports"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$5 = {
		id: settingId$5,
		component: CrmSettingsHubAnalyticsReportsSetting,
		searchText: [title$5, why$5, note$5]
	};

	function getMessage$6(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$4 = 'locations';
	const title$4 = getMessage$6('CRM_SETTINGS_HUB_SETTING_LOCATIONS_TITLE');
	const why$4 = getMessage$6('CRM_SETTINGS_HUB_SETTING_LOCATIONS_WHY');
	const note$4 = getMessage$6('CRM_SETTINGS_HUB_SETTING_LOCATIONS_NOTE');
	const optionKey$4 = '';
	const description$4 = why$4 || note$4 || optionKey$4;
	const metaText$4 = [why$4 !== '' && note$4 !== '' ? note$4 : '', optionKey$4 === description$4 ? '' : optionKey$4].filter(text => text !== '').join(' - ');
	const badge$4 = null;
	const target = {
		type: 'unavailable'
	};
	const CrmSettingsHubLocationsSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubLocationsSetting',
		components: {
			CrmSettingsHubConfigSettingView
		},
		emits: ['activate'],
		setup() {
			useSettingState(settingId$4);
			return {
				badge: badge$4,
				description: description$4,
				metaText: metaText$4,
				target,
				title: title$4
			};
		},
		template: `
		<CrmSettingsHubConfigSettingView
			setting-id="locations"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:target="target"
			:title="title"
			@activate="$emit('activate', $event)"
		/>
	`
	});
	const registration$4 = {
		id: settingId$4,
		component: CrmSettingsHubLocationsSetting,
		searchText: [title$4, why$4, note$4]
	};

	function getMessage$5(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$3 = 'conversion_enable_autocreate';
	const title$3 = getMessage$5('CRM_SETTINGS_HUB_SETTING_CONVERSION_ENABLE_AUTOCREATE_TITLE');
	const why$3 = getMessage$5('CRM_SETTINGS_HUB_SETTING_CONVERSION_ENABLE_AUTOCREATE_WHY');
	const note$3 = '';
	const optionKey$3 = 'conversion_enable_autocreate';
	const description$3 = why$3 || note$3 || optionKey$3;
	const metaText$3 = ['', optionKey$3 === description$3 ? '' : optionKey$3].filter(text => text !== '').join(' - ');
	const badge$3 = null;
	const CrmSettingsHubConversionEnableAutocreateSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubConversionEnableAutocreateSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$3);
			return {
				badge: badge$3,
				description: description$3,
				metaText: metaText$3,
				title: title$3
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="conversion_enable_autocreate"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$3 = {
		id: settingId$3,
		component: CrmSettingsHubConversionEnableAutocreateSetting,
		searchText: [title$3, why$3, optionKey$3]
	};

	function getMessage$4(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$2 = 'enable_auto_gen_rc';
	const title$2 = getMessage$4('CRM_SETTINGS_HUB_SETTING_ENABLE_AUTO_GEN_RC_TITLE');
	const why$2 = getMessage$4('CRM_SETTINGS_HUB_SETTING_ENABLE_AUTO_GEN_RC_WHY');
	const note$2 = '';
	const optionKey$2 = 'enable_auto_gen_rc';
	const description$2 = why$2 || note$2 || optionKey$2;
	const metaText$2 = ['', optionKey$2 === description$2 ? '' : optionKey$2].filter(text => text !== '').join(' - ');
	const badge$2 = null;
	const CrmSettingsHubEnableAutoGenRcSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableAutoGenRcSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$2);
			return {
				badge: badge$2,
				description: description$2,
				metaText: metaText$2,
				title: title$2
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_auto_gen_rc"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$2 = {
		id: settingId$2,
		component: CrmSettingsHubEnableAutoGenRcSetting,
		searchText: [title$2, why$2, optionKey$2]
	};

	function getMessage$3(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId$1 = 'enable_close_date_sync';
	const title$1 = getMessage$3('CRM_SETTINGS_HUB_SETTING_ENABLE_CLOSE_DATE_SYNC_TITLE');
	const why$1 = getMessage$3('CRM_SETTINGS_HUB_SETTING_ENABLE_CLOSE_DATE_SYNC_WHY');
	const note$1 = '';
	const optionKey$1 = 'enable_close_date_sync';
	const description$1 = why$1 || note$1 || optionKey$1;
	const metaText$1 = ['', optionKey$1 === description$1 ? '' : optionKey$1].filter(text => text !== '').join(' - ');
	const badge$1 = null;
	const CrmSettingsHubEnableCloseDateSyncSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubEnableCloseDateSyncSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId$1);
			return {
				badge: badge$1,
				description: description$1,
				metaText: metaText$1,
				title: title$1
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="enable_close_date_sync"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration$1 = {
		id: settingId$1,
		component: CrmSettingsHubEnableCloseDateSyncSetting,
		searchText: [title$1, why$1, optionKey$1]
	};

	function getMessage$2(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const settingId = 'act_task_keep_unbound';
	const title = getMessage$2('CRM_SETTINGS_HUB_SETTING_ACT_TASK_KEEP_UNBOUND_TITLE');
	const why = getMessage$2('CRM_SETTINGS_HUB_SETTING_ACT_TASK_KEEP_UNBOUND_WHY');
	const note = '';
	const optionKey = 'act_task_keep_unbound';
	const description = why || note || optionKey;
	const metaText = ['', optionKey === description ? '' : optionKey].filter(text => text !== '').join(' - ');
	const badge = null;
	const CrmSettingsHubActTaskKeepUnboundSetting = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActTaskKeepUnboundSetting',
		components: {
			CrmSettingsHubToggleSettingView
		},
		setup() {
			useSettingState(settingId);
			return {
				badge,
				description,
				metaText,
				title
			};
		},
		template: `
		<CrmSettingsHubToggleSettingView
			setting-id="act_task_keep_unbound"
			:badge="badge"
			:description="description"
			:meta-text="metaText"
			:title="title"
		/>
	`
	});
	const registration = {
		id: settingId,
		component: CrmSettingsHubActTaskKeepUnboundSetting,
		searchText: [title, why, optionKey]
	};

	function getMessage$1(key) {
		return main_core.Loc.getMessage(key) ?? '';
	}
	const salesSection = {
		id: 'sales',
		title: getMessage$1('CRM_SETTINGS_HUB_SECTION_SALES_TITLE'),
		type: 'settings-group',
		blocks: [{
			id: 'funnels',
			title: getMessage$1('CRM_SETTINGS_HUB_BLOCK_FUNNELS_TITLE'),
			icon: 'o-filter-funnel',
			settings: [registration$9]
		}, {
			id: 'fields_and_reports',
			title: getMessage$1('CRM_SETTINGS_HUB_BLOCK_FIELDS_AND_REPORTS_TITLE'),
			icon: 'o-table',
			settings: [registration$8, registration$7, registration$6, registration$5, registration$4]
		}, {
			id: 'deals',
			title: getMessage$1('CRM_SETTINGS_HUB_BLOCK_DEALS_TITLE'),
			icon: 'o-handshake',
			settings: [registration$3, registration$2, registration$1, registration]
		}]
	};

	const settingsSectionRegistry = [salesSection, clientsSection, activitiesSection, automationSection, copilotSection, commsSection, docsSection, catalogSection, accessSection, integrationsSection, interfaceSection, historySection, restSection, legacySection];

	const capabilityPackProps = {
		capability: {
			type: Object,
			required: true
		},
		activeCapabilityId: {
			type: String,
			default: null
		},
		selectedSectionId: {
			type: String,
			default: null
		},
		query: {
			type: String,
			required: true
		}
	};
	const capabilityPackEmits = {
		'select-capability': _capability => true,
		'content-sections-change': _payload => true,
		activate: _action => true
	};
	const registrationByComponent = new Map();
	const stateByInstance = new WeakMap();
	settingsSectionRegistry.forEach(section => {
		section.blocks.forEach(block => {
			block.settings.forEach(setting => {
				registrationByComponent.set(setting.component, {
					section,
					block,
					setting
				});
			});
		});
	});
	function getInstanceState(instance) {
		const currentState = stateByInstance.get(instance);
		if (currentState !== undefined) {
			return currentState;
		}
		const newState = {
			lastSignature: null,
			scheduledSignature: null,
			notificationVersion: 0
		};
		stateByInstance.set(instance, newState);
		return newState;
	}
	function flattenSlotChildren(children) {
		if (Array.isArray(children)) {
			return children.flatMap(child => flattenSlotChildren(child));
		}
		if (children === null || children === undefined || main_core.Type.isBoolean(children)) {
			return [];
		}
		if (main_core.Type.isString(children)) {
			if (children.trim() === '') {
				return [];
			}
			throw new TypeError('CrmSettingsHubCapabilityPack does not support text children');
		}
		if (!ui_vue3.isVNode(children)) {
			throw new TypeError('CrmSettingsHubCapabilityPack expects registered component VNodes');
		}
		if (children.type === ui_vue3.Fragment) {
			return flattenSlotChildren(children.children);
		}
		if (children.type === ui_vue3.Comment) {
			return [];
		}
		if (children.type === ui_vue3.Text) {
			return flattenSlotChildren(children.children);
		}
		if (main_core.Type.isString(children.type)) {
			throw new TypeError('CrmSettingsHubCapabilityPack does not support native HTML children');
		}
		return [children];
	}
	function registerSlotNodes(nodes) {
		return nodes.map(vnode => {
			const location = registrationByComponent.get(vnode.type);
			if (location === undefined) {
				throw new TypeError('CrmSettingsHubCapabilityPack child component must be registered');
			}
			return {
				vnode,
				location
			};
		});
	}
	function getVisibleSections(nodes, query) {
		const filter = new HubFilter();
		filter.setQuery(query);
		return settingsSectionRegistry.flatMap(section => {
			const blocks = section.blocks.flatMap(block => {
				const visibleSettingIds = new Set(filter.filterBlock(block.title, block.settings).map(setting => setting.id));
				const visibleNodes = nodes.filter(({
					location
				}) => location.section === section && location.block === block && visibleSettingIds.has(location.setting.id)).map(({
					vnode
				}) => vnode);
				return visibleNodes.length === 0 ? [] : [{
					registration: block,
					nodes: visibleNodes
				}];
			});
			return blocks.length === 0 ? [] : [{
				registration: section,
				blocks
			}];
		});
	}
	function getContentSections(sections) {
		return sections.map(({
			registration
		}) => ({
			id: registration.id,
			title: registration.title,
			type: registration.type
		}));
	}
	function getSectionsSignature(capabilityId, sections) {
		return JSON.stringify([capabilityId, ...sections.map(({
			id
		}) => id)]);
	}
	const CrmSettingsHubCapabilityPack = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCapabilityPack',
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		beforeUnmount() {
			this.invalidateSectionsChange();
			stateByInstance.delete(this);
		},
		methods: {
			handleSelectCapability() {
				this.$emit('select-capability', this.capability);
			},
			handleActivate(action) {
				this.$emit('activate', action);
			},
			invalidateSectionsChange() {
				const state = getInstanceState(this);
				state.notificationVersion += 1;
				state.lastSignature = null;
				state.scheduledSignature = null;
			},
			scheduleSectionsChange(sections) {
				const capabilityId = this.capability.id;
				const signature = getSectionsSignature(capabilityId, sections);
				const state = getInstanceState(this);
				if (signature === state.lastSignature || signature === state.scheduledSignature) {
					return;
				}
				state.notificationVersion += 1;
				state.scheduledSignature = signature;
				const notificationVersion = state.notificationVersion;
				void ui_vue3.nextTick(() => {
					if (state.notificationVersion !== notificationVersion || this.activeCapabilityId !== capabilityId || this.capability.id !== capabilityId) {
						return;
					}
					state.lastSignature = signature;
					state.scheduledSignature = null;
					this.$emit('content-sections-change', {
						capabilityId,
						sections
					});
				});
			}
		},
		render() {
			if (this.activeCapabilityId === null) {
				this.invalidateSectionsChange();
				return ui_vue3.h(CrmSettingsHubCapabilityCard, {
					capability: this.capability,
					interactive: true,
					onSelect: this.handleSelectCapability
				});
			}
			if (this.activeCapabilityId !== this.capability.id) {
				this.invalidateSectionsChange();
				return null;
			}
			const slotNodes = this.$slots.default?.() ?? [];
			const registeredNodes = registerSlotNodes(flattenSlotChildren(slotNodes));
			const visibleSections = getVisibleSections(registeredNodes, this.query);
			this.scheduleSectionsChange(getContentSections(visibleSections));
			const selectedSection = visibleSections.find(({
				registration
			}) => registration.id === this.selectedSectionId);
			if (selectedSection === undefined) {
				return ui_vue3.h(ui_vue3.Fragment);
			}
			return ui_vue3.h(ui_vue3.Fragment, null, selectedSection.blocks.map(({
				registration,
				nodes
			}) => ui_vue3.h(CrmSettingsHubSettingsBlock, {
				key: registration.id,
				id: registration.id,
				title: registration.title,
				icon: registration.icon,
				visible: true
			}, {
				default: () => nodes.map(vnode => ui_vue3.cloneVNode(vnode, {
					onActivate: this.handleActivate
				}))
			})));
		}
	});

	const CrmSettingsHubBitrixGptCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubBitrixGptCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubCopilotFillItemFromCallSetting,
			CrmSettingsHubCopilotCallAssessmentSetting,
			CrmSettingsHubCopilotAnalyzeCommunicationSetting,
			CrmSettingsHubCopilotSummarizeSetting,
			CrmSettingsHubCopilotRepeatSaleSetting,
			CrmSettingsHubCopilotFillCrmTextSetting,
			CrmSettingsHubCopilotMessageSenderEditorSetting,
			CrmSettingsHubAiCallProcessingAutoSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubCopilotFillItemFromCallSetting />
			<CrmSettingsHubCopilotCallAssessmentSetting />
			<CrmSettingsHubCopilotAnalyzeCommunicationSetting />
			<CrmSettingsHubCopilotSummarizeSetting />
			<CrmSettingsHubCopilotRepeatSaleSetting />
			<CrmSettingsHubCopilotFillCrmTextSetting />
			<CrmSettingsHubCopilotMessageSenderEditorSetting />
			<CrmSettingsHubAiCallProcessingAutoSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubCommunicationsCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCommunicationsCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubActivityEnableUnconnectedRecipientsSetting,
			CrmSettingsHubEnableB24EmailSignSetting,
			CrmSettingsHubCalltoFrmtSetting,
			CrmSettingsHubIntegrationsSetting,
			CrmSettingsHubSmsMarketplaceSetting,
			CrmSettingsHubCalltoUrlTemplateSetting,
			CrmSettingsHubCalltoClickHandlerSetting,
			CrmSettingsHubCalltoNormalizeNumberSetting,
			CrmSettingsHubSmsLimitsSetting,
			CrmSettingsHubIntegrationsSmsLink,
			CrmSettingsHubCrmSenderSetting,
			CrmSettingsHubAiCallProcessingAutoSetting,
			CrmSettingsHubCopilotFillItemFromCallSetting,
			CrmSettingsHubCopilotCallAssessmentSetting,
			CrmSettingsHubCopilotAnalyzeCommunicationSetting,
			CrmSettingsHubCopilotSummarizeSetting,
			CrmSettingsHubCopilotMessageSenderEditorSetting,
			CrmSettingsHubCopilotFillCrmTextSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubActivityEnableUnconnectedRecipientsSetting />
			<CrmSettingsHubEnableB24EmailSignSetting />
			<CrmSettingsHubCalltoFrmtSetting />
			<CrmSettingsHubIntegrationsSetting />
			<CrmSettingsHubSmsMarketplaceSetting />
			<CrmSettingsHubCalltoUrlTemplateSetting />
			<CrmSettingsHubCalltoClickHandlerSetting />
			<CrmSettingsHubCalltoNormalizeNumberSetting />
			<CrmSettingsHubSmsLimitsSetting />
			<CrmSettingsHubIntegrationsSmsLink />
			<CrmSettingsHubCrmSenderSetting />
			<CrmSettingsHubAiCallProcessingAutoSetting />
			<CrmSettingsHubCopilotFillItemFromCallSetting />
			<CrmSettingsHubCopilotCallAssessmentSetting />
			<CrmSettingsHubCopilotAnalyzeCommunicationSetting />
			<CrmSettingsHubCopilotSummarizeSetting />
			<CrmSettingsHubCopilotMessageSenderEditorSetting />
			<CrmSettingsHubCopilotFillCrmTextSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubCrmMailCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCrmMailCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubActMarkFwdEmaiOutgoingSetting,
			CrmSettingsHubActivityEnableUnconnectedRecipientsSetting,
			CrmSettingsHubEnableB24EmailSignSetting,
			CrmSettingsHubEmailServiceCodeAllocationSetting,
			CrmSettingsHubMailSendsaveLink,
			CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting,
			CrmSettingsHubMailTrackerSetting,
			CrmSettingsHubMailTemplatesLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubActMarkFwdEmaiOutgoingSetting />
			<CrmSettingsHubActivityEnableUnconnectedRecipientsSetting />
			<CrmSettingsHubEnableB24EmailSignSetting />
			<CrmSettingsHubEmailServiceCodeAllocationSetting />
			<CrmSettingsHubMailSendsaveLink />
			<CrmSettingsHubActivityOutgoingEmailOwnerTypeSetting />
			<CrmSettingsHubMailTrackerSetting />
			<CrmSettingsHubMailTemplatesLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubDupControlCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDupControlCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubDupCtrlLeadSetting,
			CrmSettingsHubDupCtrlContactSetting,
			CrmSettingsHubDupCtrlCompanySetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubDupCtrlLeadSetting />
			<CrmSettingsHubDupCtrlContactSetting />
			<CrmSettingsHubDupCtrlCompanySetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubStoplistCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubStoplistCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubStopListLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubStopListLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubCatalogCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubCatalogCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubCurrenciesLink,
			CrmSettingsHubTaxesLink,
			CrmSettingsHubMeasuresLink,
			CrmSettingsHubProductPropsLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubCurrenciesLink />
			<CrmSettingsHubTaxesLink />
			<CrmSettingsHubMeasuresLink />
			<CrmSettingsHubProductPropsLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubDocumentsCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDocumentsCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubDocNumeratorsLink,
			CrmSettingsHubNumeratorInvoicesSetting,
			CrmSettingsHubNumeratorInvoicesOldSetting,
			CrmSettingsHubNumeratorQuotesSetting,
			CrmSettingsHubRequisitesTemplatesLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubDocNumeratorsLink />
			<CrmSettingsHubNumeratorInvoicesSetting />
			<CrmSettingsHubNumeratorInvoicesOldSetting />
			<CrmSettingsHubNumeratorQuotesSetting />
			<CrmSettingsHubRequisitesTemplatesLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubPaymentsCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPaymentsCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubPaymentSystemsLink,
			CrmSettingsHubPaymentMarketplaceSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubPaymentSystemsLink />
			<CrmSettingsHubPaymentMarketplaceSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubRequisitesCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRequisitesCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubRequisitesTemplatesLink,
			CrmSettingsHubMyCompaniesRequisitesLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubRequisitesTemplatesLink />
			<CrmSettingsHubMyCompaniesRequisitesLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubUserFieldsCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubUserFieldsCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubUserFieldsLink,
			CrmSettingsHubRestEnableReqUfCheckSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubUserFieldsLink />
			<CrmSettingsHubRestEnableReqUfCheckSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubActivitiesCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubActivitiesCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubActCalShowComplCallSetting,
			CrmSettingsHubActCalShowComplMeetingSetting,
			CrmSettingsHubIsCountersUseActivityResponsibleSetting,
			CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting,
			CrmSettingsHubIsCreateCalendarEventForCallSetting,
			CrmSettingsHubActCalKeepReassignCallSetting,
			CrmSettingsHubActCalKeepReassignMeetingSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubActCalShowComplCallSetting />
			<CrmSettingsHubActCalShowComplMeetingSetting />
			<CrmSettingsHubIsCountersUseActivityResponsibleSetting />
			<CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting />
			<CrmSettingsHubIsCreateCalendarEventForCallSetting />
			<CrmSettingsHubActCalKeepReassignCallSetting />
			<CrmSettingsHubActCalKeepReassignMeetingSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubDistributionCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubDistributionCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubLeadAutomationLink,
			CrmSettingsHubDealAutomationLink,
			CrmSettingsHubOrderAutomationLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubLeadAutomationLink />
			<CrmSettingsHubDealAutomationLink />
			<CrmSettingsHubOrderAutomationLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubPermissionsCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPermissionsCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubLeadOpenedFlagSetting,
			CrmSettingsHubDealOpenedFlagSetting,
			CrmSettingsHubCompanyOpenedFlagSetting,
			CrmSettingsHubPermissionsSetting,
			CrmSettingsHubContactOpenedFlagSetting,
			CrmSettingsHubQuoteOpenedFlagSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubLeadOpenedFlagSetting />
			<CrmSettingsHubDealOpenedFlagSetting />
			<CrmSettingsHubCompanyOpenedFlagSetting />
			<CrmSettingsHubPermissionsSetting />
			<CrmSettingsHubContactOpenedFlagSetting />
			<CrmSettingsHubQuoteOpenedFlagSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubIntegrationsCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubIntegrationsCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubIntegrations1cLink,
			CrmSettingsHubExternalSaleLink,
			CrmSettingsHubIntegrationsSmsLink,
			CrmSettingsHubIntegrationsSetting,
			CrmSettingsHubSmsMarketplaceSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubIntegrations1cLink />
			<CrmSettingsHubExternalSaleLink />
			<CrmSettingsHubIntegrationsSmsLink />
			<CrmSettingsHubIntegrationsSetting />
			<CrmSettingsHubSmsMarketplaceSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubMarketplaceCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMarketplaceCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubMarketplaceSetting,
			CrmSettingsHubAppConfigurationSetting,
			CrmSettingsHubSmsMarketplaceSetting,
			CrmSettingsHubPaymentMarketplaceSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubMarketplaceSetting />
			<CrmSettingsHubAppConfigurationSetting />
			<CrmSettingsHubSmsMarketplaceSetting />
			<CrmSettingsHubPaymentMarketplaceSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubMigrationCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubMigrationCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubCrmMigrationSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubCrmMigrationSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubRestCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRestCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubRestEnableReqUfCheckSetting,
			CrmSettingsHubAppConfigurationSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubRestEnableReqUfCheckSetting />
			<CrmSettingsHubAppConfigurationSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubAutoActivitiesCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubAutoActivitiesCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubIsCountersUseActivityResponsibleSetting,
			CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting,
			CrmSettingsHubLeadActCompletionCfgSetting,
			CrmSettingsHubActTaskKeepUnboundSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubIsCountersUseActivityResponsibleSetting />
			<CrmSettingsHubActivityRemoveEntityBadgesIntervalDaysSetting />
			<CrmSettingsHubLeadActCompletionCfgSetting />
			<CrmSettingsHubActTaskKeepUnboundSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubAutomationCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubAutomationCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubLeadAutomationLink,
			CrmSettingsHubDealAutomationLink,
			CrmSettingsHubOrderAutomationLink,
			CrmSettingsHubBusinessProcessesLink,
			CrmSettingsHubAiCallProcessingAutoSetting,
			CrmSettingsHubCopilotFillItemFromCallSetting,
			CrmSettingsHubCopilotCallAssessmentSetting,
			CrmSettingsHubCopilotAnalyzeCommunicationSetting,
			CrmSettingsHubCopilotSummarizeSetting,
			CrmSettingsHubCopilotRepeatSaleSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubLeadAutomationLink />
			<CrmSettingsHubDealAutomationLink />
			<CrmSettingsHubOrderAutomationLink />
			<CrmSettingsHubBusinessProcessesLink />
			<CrmSettingsHubAiCallProcessingAutoSetting />
			<CrmSettingsHubCopilotFillItemFromCallSetting />
			<CrmSettingsHubCopilotCallAssessmentSetting />
			<CrmSettingsHubCopilotAnalyzeCommunicationSetting />
			<CrmSettingsHubCopilotSummarizeSetting />
			<CrmSettingsHubCopilotRepeatSaleSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubConversionCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubConversionCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubConversionEnableAutocreateSetting,
			CrmSettingsHubEnableAutoUsingFinishedLeadSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubConversionEnableAutocreateSetting />
			<CrmSettingsHubEnableAutoUsingFinishedLeadSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubPipelinesCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubPipelinesCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubEnableCloseDateSyncSetting,
			CrmSettingsHubPipelinesLink
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubEnableCloseDateSyncSetting />
			<CrmSettingsHubPipelinesLink />
		</CrmSettingsHubCapabilityPack>
	`
	});

	const CrmSettingsHubRepeatSalesCapability = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRepeatSalesCapability',
		components: {
			CrmSettingsHubCapabilityPack,
			CrmSettingsHubEnableAutoGenRcSetting,
			CrmSettingsHubConversionEnableAutocreateSetting,
			CrmSettingsHubEnableAutoUsingFinishedLeadSetting,
			CrmSettingsHubCopilotRepeatSaleSetting
		},
		props: capabilityPackProps,
		emits: capabilityPackEmits,
		template: `
		<CrmSettingsHubCapabilityPack
			:capability="capability"
			:active-capability-id="activeCapabilityId"
			:selected-section-id="selectedSectionId"
			:query="query"
			@select-capability="$emit('select-capability', $event)"
			@content-sections-change="$emit('content-sections-change', $event)"
			@activate="$emit('activate', $event)"
		>
			<CrmSettingsHubEnableAutoGenRcSetting />
			<CrmSettingsHubConversionEnableAutocreateSetting />
			<CrmSettingsHubEnableAutoUsingFinishedLeadSetting />
			<CrmSettingsHubCopilotRepeatSaleSetting />
		</CrmSettingsHubCapabilityPack>
	`
	});

	function getMessage(messageId) {
		return main_core.Loc.getMessage(messageId) ?? messageId;
	}
	const capabilityCatalog = {
		groups: [{
			id: 'sales',
			title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_GROUP_SALES_TITLE'),
			capabilities: [{
				id: 'repeat-sales',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_REPEAT_SALES_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_REPEAT_SALES_TASK'),
				state: 'off',
				icon: 'o-refresh',
				component: CrmSettingsHubRepeatSalesCapability
			}, {
				id: 'pipelines',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_PIPELINES_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_PIPELINES_TASK'),
				state: 'off',
				icon: 'o-handshake',
				component: CrmSettingsHubPipelinesCapability
			}, {
				id: 'conversion',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_CONVERSION_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_CONVERSION_TASK'),
				state: 'off',
				icon: 'o-lead',
				component: CrmSettingsHubConversionCapability
			}, {
				id: 'auto-activities',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_AUTO_ACTIVITIES_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_AUTO_ACTIVITIES_TASK'),
				state: 'neutral',
				icon: 'o-calendar',
				component: CrmSettingsHubAutoActivitiesCapability
			}, {
				id: 'automation',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_AUTOMATION_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_AUTOMATION_TASK'),
				state: 'neutral',
				icon: 'o-robot',
				component: CrmSettingsHubAutomationCapability
			}]
		}, {
			id: 'clients',
			title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_GROUP_CLIENTS_TITLE'),
			capabilities: [{
				id: 'communications',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_COMMUNICATIONS_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_COMMUNICATIONS_TASK'),
				state: 'partial',
				icon: 'o-phone-up',
				component: CrmSettingsHubCommunicationsCapability
			}, {
				id: 'stoplist',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_STOPLIST_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_STOPLIST_TASK'),
				state: 'neutral',
				icon: 'o-black-list',
				component: CrmSettingsHubStoplistCapability
			}, {
				id: 'dup-control',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_DUP_CONTROL_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_DUP_CONTROL_TASK'),
				state: 'off',
				icon: 'o-duplicate',
				component: CrmSettingsHubDupControlCapability
			}, {
				id: 'crm-mail',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_CRM_MAIL_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_CRM_MAIL_TASK'),
				state: 'partial',
				icon: 'o-mail',
				component: CrmSettingsHubCrmMailCapability
			}]
		}, {
			id: 'employees',
			title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_GROUP_EMPLOYEES_TITLE'),
			capabilities: [{
				id: 'permissions',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_PERMISSIONS_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_PERMISSIONS_TASK'),
				state: 'off',
				icon: 'o-key',
				component: CrmSettingsHubPermissionsCapability
			}, {
				id: 'activities',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_ACTIVITIES_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_ACTIVITIES_TASK'),
				state: 'off',
				icon: 'o-calendar',
				component: CrmSettingsHubActivitiesCapability
			}, {
				id: 'distribution',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_DISTRIBUTION_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_DISTRIBUTION_TASK'),
				state: 'neutral',
				icon: 'o-business-process',
				component: CrmSettingsHubDistributionCapability
			}]
		}, {
			id: 'data',
			title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_GROUP_DATA_TITLE'),
			capabilities: [{
				id: 'user-fields',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_USER_FIELDS_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_USER_FIELDS_TASK'),
				state: 'neutral',
				icon: 'o-form',
				component: CrmSettingsHubUserFieldsCapability
			}, {
				id: 'requisites',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_REQUISITES_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_REQUISITES_TASK'),
				state: 'neutral',
				icon: 'o-company',
				component: CrmSettingsHubRequisitesCapability
			}, {
				id: 'documents',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_DOCUMENTS_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_DOCUMENTS_TASK'),
				state: 'neutral',
				icon: 'o-file',
				component: CrmSettingsHubDocumentsCapability
			}, {
				id: 'payments',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_PAYMENTS_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_PAYMENTS_TASK'),
				state: 'neutral',
				icon: 'o-payment',
				component: CrmSettingsHubPaymentsCapability
			}, {
				id: 'catalog',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_CATALOG_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_CATALOG_TASK'),
				state: 'neutral',
				icon: 'o-box',
				component: CrmSettingsHubCatalogCapability
			}]
		}, {
			id: 'grow',
			title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_GROUP_GROW_TITLE'),
			capabilities: [{
				id: 'migration',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_MIGRATION_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_MIGRATION_TASK'),
				state: 'neutral',
				icon: 'o-refresh',
				component: CrmSettingsHubMigrationCapability
			}, {
				id: 'integrations',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_INTEGRATIONS_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_INTEGRATIONS_TASK'),
				state: 'neutral',
				icon: 'o-apps',
				component: CrmSettingsHubIntegrationsCapability
			}, {
				id: 'marketplace',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_MARKETPLACE_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_MARKETPLACE_TASK'),
				state: 'neutral',
				icon: 'o-market',
				component: CrmSettingsHubMarketplaceCapability
			}, {
				id: 'rest',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_REST_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_REST_TASK'),
				state: 'off',
				icon: 'o-settings',
				component: CrmSettingsHubRestCapability
			}]
		}, {
			id: 'ai',
			title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_GROUP_AI_TITLE'),
			capabilities: [{
				id: 'bitrix-gpt',
				title: getMessage('CRM_SETTINGS_HUB_CAPABILITY_BITRIX_GPT_TITLE'),
				task: getMessage('CRM_SETTINGS_HUB_CAPABILITY_BITRIX_GPT_TASK'),
				state: 'off',
				icon: 'o-copilot',
				component: CrmSettingsHubBitrixGptCapability
			}]
		}]
	};

	const ignoreUpdateError$1 = () => {};
	function isSettingObjectValue(value) {
		return main_core.Type.isPlainObject(value);
	}
	function createUpdateSetting(context, service, onError = ignoreUpdateError$1) {
		return async (id, projectedValue) => {
			const binding = settingBindingRegistry.get(id);
			const state = context.getHydrated(id);
			if (binding?.kind !== 'v2' || state === null || !state.canEdit || context.isCodePending(binding.code)) {
				return;
			}
			const snapshot = state.setting;
			let value = projectedValue;
			if (binding.valuePath !== undefined) {
				if (!isSettingObjectValue(snapshot.value)) {
					return;
				}
				value = {
					...snapshot.value,
					[binding.valuePath]: projectedValue
				};
			}
			try {
				context.applyOptimisticValue(binding.code, value);
			} catch {
				return;
			}
			context.setPending(binding.code, true);
			try {
				const presentation = await service.update(binding.code, value);
				context.replacePresentation(presentation);
			} catch {
				context.restoreSnapshot(snapshot);
				onError();
			} finally {
				context.setPending(binding.code, false);
			}
		};
	}

	const capabilitiesSection = {
		id: 'capabilities',
		title: main_core.Loc.getMessage('CRM_SETTINGS_HUB_SECTION_CAPABILITIES_TITLE') ?? '',
		type: 'capabilities-catalog',
		catalog: capabilityCatalog
	};
	const sectionRegistry = [capabilitiesSection, ...settingsSectionRegistry];

	const callToCode = 'crm.format.callto';
	const callToValuePaths = ['format', 'urlTemplate', 'clickHandler', 'normalizeNumber'];
	function validateBindingIds(registry, bindings) {
		for (const id of registry.keys()) {
			if (!bindings.has(id)) {
				throw new Error(`Missing setting binding: "${id}"`);
			}
		}
		for (const id of bindings.keys()) {
			if (!registry.has(id)) {
				throw new Error(`Unknown setting binding id: "${id}"`);
			}
		}
	}
	function validateValuePath(id, binding) {
		if (binding.valuePath === undefined) {
			if (binding.code === callToCode) {
				throw new Error(`Missing value path for setting binding: "${id}"`);
			}
			return;
		}
		if (binding.code !== callToCode || !callToValuePaths.includes(binding.valuePath)) {
			throw new Error(`Unknown setting binding value path: "${binding.valuePath}"`);
		}
	}
	function validateCodeCounts(codeCounts) {
		for (const [code, count] of codeCounts) {
			if (count > 1 && code !== callToCode) {
				throw new Error(`Duplicate setting binding code: "${code}"`);
			}
		}
	}
	function validateV2Bindings(bindings) {
		const codeCounts = new Map();
		const actualCallToPaths = new Set();
		for (const [id, binding] of bindings) {
			if (binding.kind !== 'v2') {
				continue;
			}
			validateValuePath(id, binding);
			codeCounts.set(binding.code, (codeCounts.get(binding.code) ?? 0) + 1);
			if (binding.valuePath !== undefined) {
				actualCallToPaths.add(binding.valuePath);
			}
		}
		validateCodeCounts(codeCounts);
		if (codeCounts.get(callToCode) !== callToValuePaths.length || actualCallToPaths.size !== callToValuePaths.length) {
			throw new Error(`Invalid repeated setting binding code: "${callToCode}"`);
		}
	}
	function validateSettingBindings(registry, bindings) {
		validateBindingIds(registry, bindings);
		validateV2Bindings(bindings);
	}
	function createSettingRegistry(sections) {
		const registry = new Map();
		for (const section of sections) {
			for (const block of section.blocks) {
				for (const setting of block.settings) {
					if (registry.has(setting.id)) {
						throw new Error(`Duplicate setting registration id: "${setting.id}"`);
					}
					registry.set(setting.id, setting);
				}
			}
		}
		validateSettingBindings(registry, settingBindingRegistry);
		return registry;
	}
	const settingRegistry = createSettingRegistry(settingsSectionRegistry);

	function findCapability(id) {
		for (const group of capabilityCatalog.groups) {
			const capability = group.capabilities.find(item => item.id === id);
			if (capability !== undefined) {
				return capability;
			}
		}
		return null;
	}
	function collectVisibleSettingIds(section, filter, settingsStateContext) {
		const ids = new Set();
		for (const block of section.blocks) {
			const availableSettings = block.settings.filter(setting => settingsStateContext.isVisible(setting.id)).map(setting => ({
				...setting,
				searchText: [...setting.searchText, ...settingsStateContext.getSearchText(setting.id)]
			}));
			for (const setting of filter.filterBlock(block.title, availableSettings)) {
				ids.add(setting.id);
			}
		}
		return ids;
	}
	function createRootState() {
		return {
			rootElement: ui_vue3.ref(null),
			contentElement: ui_vue3.ref(null),
			query: ui_vue3.ref(''),
			selectedSectionId: ui_vue3.ref('capabilities'),
			activeCapabilityId: ui_vue3.ref(null),
			activeCapabilitySectionIds: ui_vue3.shallowRef([]),
			activeMatrixSettingId: ui_vue3.ref(null)
		};
	}
	function createFilter(query) {
		const filter = new HubFilter();
		filter.setQuery(query);
		return filter;
	}
	function createRootDerived(state, settingsStateContext) {
		const capabilitiesSection = sectionRegistry.find(section => section.type === 'capabilities-catalog') ?? null;
		const activeMatrix = ui_vue3.computed(() => {
			const id = state.activeMatrixSettingId.value;
			return id === null ? null : settingsStateContext.get(id).matrix ?? null;
		});
		const activeCapability = ui_vue3.computed(() => state.activeCapabilityId.value === null ? null : findCapability(state.activeCapabilityId.value));
		const visibleSections = ui_vue3.computed(() => {
			if (activeCapability.value !== null) {
				return state.activeCapabilitySectionIds.value.flatMap(id => {
					const section = sectionRegistry.find(item => item.id === id);
					return section?.type === 'settings-group' ? [section] : [];
				});
			}
			const filter = createFilter(state.query.value);
			return sectionRegistry.filter(section => {
				if (section.type === 'capabilities-catalog') {
					return section.catalog.groups.some(group => group.capabilities.some(capability => filter.matchesCapability(capability)));
				}
				return section.type === 'settings-group' && collectVisibleSettingIds(section, filter, settingsStateContext).size > 0;
			});
		});
		const currentSection = ui_vue3.computed(() => sectionRegistry.find(section => section.id === state.selectedSectionId.value) ?? null);
		const visibleSettingIds = ui_vue3.computed(() => {
			if (currentSection.value?.type !== 'settings-group') {
				return new Set();
			}
			return collectVisibleSettingIds(currentSection.value, createFilter(state.query.value), settingsStateContext);
		});
		const isNarrowed = ui_vue3.computed(() => state.query.value !== '' || activeCapability.value !== null);
		const panelTitle = ui_vue3.computed(() => currentSection.value?.type === 'settings-group' ? currentSection.value.title : activeCapability.value?.title ?? '');
		const titleId = ui_vue3.computed(() => {
			if (activeCapability.value !== null) {
				return currentSection.value?.type === 'settings-group' ? `crm-settings-hub-settings-section-${currentSection.value.id}-title` : 'crm-settings-hub-application-active-capability-title';
			}
			if (currentSection.value?.type === 'capabilities-catalog') {
				return 'crm-settings-hub-application-capabilities-title';
			}
			return currentSection.value?.type === 'settings-group' ? `crm-settings-hub-settings-section-${currentSection.value.id}-title` : null;
		});
		return {
			activeMatrix,
			activeCapability,
			capabilitiesSection,
			currentSection,
			isNarrowed,
			panelTitle,
			titleId,
			visibleSections,
			visibleSettingIds
		};
	}
	function resetContentScroll(element) {
		const scrollContainer = element;
		if (scrollContainer !== null) {
			scrollContainer.scrollTop = 0;
		}
	}
	function focusWithin(root, selector) {
		root?.querySelector(selector)?.focus({
			preventScroll: true
		});
	}
	function createQueryCommands(state, derived) {
		const {
			contentElement,
			query,
			selectedSectionId
		} = state;
		let queryTimer = null;
		function cancelPendingQuery() {
			if (queryTimer !== null) {
				window.clearTimeout(queryTimer);
				queryTimer = null;
			}
		}
		function applyQuery(value) {
			query.value = createFilter(value).query;
			queryTimer = null;
			if (derived.visibleSections.value.some(section => section.id === selectedSectionId.value)) {
				return;
			}
			const [firstVisibleSection] = derived.visibleSections.value;
			if (firstVisibleSection !== undefined) {
				selectedSectionId.value = firstVisibleSection.id;
				ui_vue3.nextTick(() => resetContentScroll(contentElement.value));
			}
		}
		function updateQuery(value) {
			cancelPendingQuery();
			queryTimer = window.setTimeout(() => applyQuery(value), 150);
		}
		function resetQuery() {
			cancelPendingQuery();
			query.value = '';
		}
		return {
			cancelPendingQuery,
			resetQuery,
			updateQuery
		};
	}
	function createNavigationCommands(state, derived, cancelPendingQuery) {
		const {
			activeCapabilityId,
			activeCapabilitySectionIds,
			contentElement,
			query,
			rootElement,
			selectedSectionId
		} = state;
		function selectSection(id) {
			if (!derived.visibleSections.value.some(section => section.id === id)) {
				return;
			}
			selectedSectionId.value = id;
			ui_vue3.nextTick(() => {
				resetContentScroll(contentElement.value);
				focusWithin(rootElement.value, '.crm-settings-hub-application__menu-item[aria-current="page"]');
			});
		}
		function selectCapability(capability) {
			const registeredCapability = findCapability(capability.id);
			if (registeredCapability === null || registeredCapability.id.trim() === '') {
				return;
			}
			cancelPendingQuery();
			query.value = '';
			activeCapabilitySectionIds.value = [];
			activeCapabilityId.value = registeredCapability.id;
			selectedSectionId.value = null;
			ui_vue3.nextTick(() => {
				resetContentScroll(contentElement.value);
				focusWithin(rootElement.value, '.crm-settings-hub-application__active-clear');
			});
		}
		function updateContentSections(payload) {
			if (payload.capabilityId !== activeCapabilityId.value) {
				return;
			}
			const sectionIds = [];
			for (const {
				id
			} of payload.sections) {
				const section = sectionRegistry.find(item => item.id === id);
				if (section?.type === 'settings-group') {
					sectionIds.push(section.id);
				}
			}
			activeCapabilitySectionIds.value = sectionIds;
			if (selectedSectionId.value !== null && sectionIds.includes(selectedSectionId.value)) {
				return;
			}
			selectedSectionId.value = sectionIds[0] ?? null;
			ui_vue3.nextTick(() => resetContentScroll(contentElement.value));
		}
		function clearCapability() {
			activeCapabilitySectionIds.value = [];
			activeCapabilityId.value = null;
			if (query.value === '') {
				selectedSectionId.value = 'capabilities';
			}
			ui_vue3.nextTick(() => {
				resetContentScroll(contentElement.value);
				focusWithin(rootElement.value, '.crm-settings-hub-application__menu-item[aria-current="page"]');
			});
		}
		return {
			clearCapability,
			selectCapability,
			selectSection,
			updateContentSections
		};
	}
	function createSettingCommands(state, settingsStateContext) {
		const {
			activeMatrixSettingId
		} = state;
		function activate(action) {
			if (action.type === 'matrix') {
				const matrix = settingRegistry.has(action.settingId) ? settingsStateContext.get(action.settingId).matrix ?? null : null;
				activeMatrixSettingId.value = matrix === null ? null : action.settingId;
				return;
			}
			activateConfigTarget(action);
		}
		function closeMatrix() {
			activeMatrixSettingId.value = null;
		}
		return {
			activate,
			closeMatrix
		};
	}
	const ignoreUpdateError = () => {};
	const CrmSettingsHubRoot = ui_vue3.defineComponent({
		name: 'CrmSettingsHubRoot',
		components: {
			CrmSettingsHubActiveCapabilityChip,
			CrmSettingsHubCapabilitiesPanel,
			CrmSettingsHubEmptyState,
			CrmSettingsHubHubSidebar,
			CrmSettingsHubMatrixDialog,
			CrmSettingsHubSettingsGroupPanel
		},
		props: {
			settingsState: {
				type: Object,
				required: true
			},
			settingsService: {
				type: Object,
				default: null
			},
			onUpdateError: {
				type: Function,
				default: ignoreUpdateError
			},
			readOnly: {
				type: Boolean,
				default: true
			}
		},
		setup(props) {
			const {
				onUpdateError,
				settingsService,
				settingsState
			} = ui_vue3.toRefs(props);
			const settingsStateContext = provideSettingsState(settingsState.value);
			if (settingsService.value !== null) {
				settingsStateContext.setUpdateHandler(createUpdateSetting(settingsStateContext, settingsService.value, onUpdateError.value));
			}
			const state = createRootState();
			const derived = createRootDerived(state, settingsStateContext);
			const queryCommands = createQueryCommands(state, derived);
			const navigationCommands = createNavigationCommands(state, derived, queryCommands.cancelPendingQuery);
			const settingCommands = createSettingCommands(state, settingsStateContext);
			ui_vue3.onBeforeUnmount(() => {
				queryCommands.cancelPendingQuery();
				state.activeMatrixSettingId.value = null;
			});
			return {
				...state,
				...derived,
				activate: settingCommands.activate,
				clearCapability: navigationCommands.clearCapability,
				closeMatrix: settingCommands.closeMatrix,
				resetQuery: queryCommands.resetQuery,
				selectCapability: navigationCommands.selectCapability,
				selectSection: navigationCommands.selectSection,
				updateContentSections: navigationCommands.updateContentSections,
				updateQuery: queryCommands.updateQuery
			};
		},
		template: `
		<div
			ref="rootElement"
			class="crm-settings-hub-application"
			data-testid="crm-settings-hub-application-root"
		>
			<div
				class="crm-settings-hub-application__layout"
				data-testid="crm-settings-hub-application-layout"
			>
				<CrmSettingsHubHubSidebar
					:sections="visibleSections"
					:selected-id="selectedSectionId"
					:query="query"
					@select-section="selectSection"
					@update-query="updateQuery"
					@clear-query="resetQuery"
				/>
				<div
					ref="contentElement"
					class="crm-settings-hub-application__content"
					data-testid="crm-settings-hub-application-content"
				>
					<CrmSettingsHubActiveCapabilityChip
						v-if="activeCapability"
						:title="activeCapability.title"
						@clear="clearCapability"
					/>
					<section
						class="crm-settings-hub-application__panel"
						data-testid="crm-settings-hub-application-panel"
						:class="{ '--catalog': currentSection?.type === 'capabilities-catalog' }"
						role="region"
						tabindex="-1"
						:aria-labelledby="titleId"
					>
						<h1
							v-if="activeCapability"
							:id="titleId"
							class="crm-settings-hub-application__title crm-settings-hub-application__sr-only"
						>
							{{ panelTitle }}
						</h1>
						<CrmSettingsHubCapabilitiesPanel
							v-if="capabilitiesSection && (activeCapability || currentSection?.type === 'capabilities-catalog')"
							:section="capabilitiesSection"
							:query="query"
							:active-capability-id="activeCapabilityId"
							:selected-section-id="selectedSectionId"
							@select-capability="selectCapability"
							@content-sections-change="updateContentSections"
							@activate="activate"
							@reset-search="resetQuery"
						/>
						<CrmSettingsHubEmptyState
							v-if="activeCapability && query !== '' && visibleSections.length === 0"
							:narrowed="true"
							@reset="resetQuery"
						/>
						<CrmSettingsHubSettingsGroupPanel
							v-else-if="activeCapability === null && currentSection?.type === 'settings-group'"
							:section="currentSection"
							:visible-setting-ids="visibleSettingIds"
							:is-narrowed="isNarrowed"
							@reset-search="resetQuery"
							@activate="activate"
						/>
					</section>
				</div>
			</div>
			<CrmSettingsHubMatrixDialog
				:setting-id="activeMatrixSettingId"
				:matrix="activeMatrix"
				:open="activeMatrix !== null"
				@close="closeMatrix"
			/>
		</div>
	`
	});

	const UPDATE_ACTION = 'crm.v2.Settings.Update.update';
	class SettingsService {
		#ajaxClient;
		constructor(ajaxClient = main_core.ajax) {
			this.#ajaxClient = ajaxClient;
		}
		async update(code, value) {
			const response = await this.#ajaxClient.runAction(UPDATE_ACTION, {
				json: {
					code,
					value
				}
			});
			return parseSettingsPresentation(response.data.presentation);
		}
	}

	class App {
		static #application = null;
		static start(container, bootstrap) {
			if (!main_core.Type.isElementNode(container)) {
				throw new TypeError('App.start expects an existing DOM element');
			}
			const settingsState = hydrateSettingsPresentation(bootstrap);
			const settingsService = new SettingsService();
			this.stop();
			this.#application = ui_vue3.BitrixVue.createApp(CrmSettingsHubRoot, {
				settingsState,
				settingsService,
				onUpdateError: () => {
					ui_notification.Center.notify({
						content: main_core.Loc.getMessage('CRM_SETTINGS_HUB_SAVE_ERROR') ?? '',
						autoHideDelay: 5000
					});
				}
			});
			try {
				this.#application.mount(container);
			} catch (error) {
				this.stop();
				throw error;
			}
		}
		static stop() {
			try {
				this.#application?.unmount();
			} finally {
				this.#application = null;
			}
		}
	}

	exports.App = App;
	exports.CrmSettingsHubSidePanelLink = CrmSettingsHubSidePanelLink;

})(this.BX.Crm.SettingsHub.Application = this.BX.Crm.SettingsHub.Application || {}, BX, BX.UI.Notification, BX.Vue3, BX.Vue3.Mixins, BX.UI.IconSet, window, BX.UI, BX.UI.System.Input.Vue, BX.UI.Vue3.Components, BX.UI.System.Label, BX.UI.System.Label.Vue, BX.UI.Vue3.Components, BX.UI);
//# sourceMappingURL=application.bundle.js.map
