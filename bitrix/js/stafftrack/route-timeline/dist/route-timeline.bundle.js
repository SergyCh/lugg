/* eslint-disable */
this.BX = this.BX || {};
(function (exports, main_core, ui_vue3, ui_iconSet_api_core, ui_iconSet_api_vue, ui_iconSet_outline, stafftrack_routeView, ui_vue3_components_avatar, ui_system_typography_vue, ui_system_skeleton_vue, ui_vue3_components_button) {
	'use strict';

	const AVATAR_SIZE$1 = 42;
	const SUMMARY_SEPARATOR$1 = ' · ';
	const TimelineHeader = ui_vue3.defineComponent({
		name: 'StafftrackRouteTimelineHeader',
		components: {
			Avatar: ui_vue3_components_avatar.Avatar,
			HeadlineXs: ui_system_typography_vue.HeadlineXs,
			TextXs: ui_system_typography_vue.TextXs
		},
		props: {
			employee: {
				type: Object,
				default: null
			},
			summary: {
				type: Object,
				default: null
			}
		},
		computed: {
			avatarOptions() {
				return {
					size: AVATAR_SIZE$1,
					userName: this.employee?.name ?? '',
					userpicPath: this.employee?.avatar ?? ''
				};
			},
			summaryLine() {
				return [this.summary?.dateLabel, this.summary?.checkInsLabel, this.summary?.distanceLabel].filter(part => main_core.Type.isStringFilled(part)).join(SUMMARY_SEPARATOR$1);
			}
		},
		template: `
		<div class="stafftrack-route-timeline-header" data-testid="route-timeline-header">
			<Avatar class="stafftrack-route-timeline-header__avatar" :options="avatarOptions"/>
			<div class="stafftrack-route-timeline-header__text">
				<HeadlineXs wrap="truncate" data-testid="route-timeline-employee-name">
					{{ employee?.name }}
				</HeadlineXs>
				<TextXs
					v-if="employee?.workPosition"
					class="stafftrack-route-timeline-header__position"
					wrap="truncate"
					data-testid="route-timeline-employee-position"
				>{{ employee.workPosition }}</TextXs>
				<TextXs
					v-if="summaryLine"
					class="stafftrack-route-timeline-header__summary"
					data-testid="route-timeline-summary"
				>{{ summaryLine }}</TextXs>
			</div>
		</div>
	`
	});

	const SKELETON_TITLE_HEIGHT = 14;
	const SKELETON_NOTE_WIDTH = 96;
	const SKELETON_NOTE_HEIGHT = 10;

	const RouteTimelineState = Object.freeze({
		LOADING: 'loading',
		READY: 'ready',
		EMPTY: 'empty',
		ERROR: 'error'
	});

	const AVATAR_SIZE = 32;
	const ICON_SIZE = 20;
	const SUMMARY_SEPARATOR = ' · ';
	const ACCESSIBLE_NAME_SEPARATOR = ', ';
	const SKELETON_NAME_WIDTH = 120;
	const TimelineMini = ui_vue3.defineComponent({
		name: 'StafftrackRouteTimelineMini',
		components: {
			Avatar: ui_vue3_components_avatar.Avatar,
			BCircle: ui_system_skeleton_vue.BCircle,
			BIcon: ui_iconSet_api_vue.BIcon,
			BLine: ui_system_skeleton_vue.BLine,
			HeadlineXs: ui_system_typography_vue.HeadlineXs,
			TextXs: ui_system_typography_vue.TextXs
		},
		props: {
			state: {
				type: String,
				default: RouteTimelineState.READY
			},
			employee: {
				type: Object,
				default: null
			},
			summary: {
				type: Object,
				default: null
			},
			controls: {
				type: String,
				default: ''
			}
		},
		emits: ['expand'],
		setup() {
			return {
				Outline: ui_iconSet_api_core.Outline,
				ICON_SIZE,
				AVATAR_SIZE,
				SKELETON_NAME_WIDTH,
				SKELETON_TITLE_HEIGHT,
				SKELETON_NOTE_WIDTH,
				SKELETON_NOTE_HEIGHT
			};
		},
		computed: {
			isLoading() {
				return this.state === RouteTimelineState.LOADING;
			},
			isError() {
				return this.state === RouteTimelineState.ERROR;
			},
			avatarOptions() {
				return {
					size: AVATAR_SIZE,
					userName: this.employee?.name ?? '',
					userpicPath: this.employee?.avatar ?? ''
				};
			},
			summaryLine() {
				return [this.summary?.checkInsLabel, this.summary?.distanceLabel].filter(part => main_core.Type.isStringFilled(part)).join(SUMMARY_SEPARATOR);
			},
			errorText() {
				return main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_LOAD_ERROR') ?? '';
			},
			statusLine() {
				return this.isError ? this.errorText : this.summaryLine;
			},
			expandLabel() {
				return main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_EXPAND') ?? '';
			},
			accessibleName() {
				if (this.isLoading) {
					return this.expandLabel;
				}
				return [this.expandLabel, this.employee?.name, this.statusLine].filter(part => main_core.Type.isStringFilled(part)).join(ACCESSIBLE_NAME_SEPARATOR);
			}
		},
		template: `
		<button
			type="button"
			class="stafftrack-route-timeline-mini"
			data-testid="route-timeline-mini"
			:aria-label="accessibleName"
			:title="expandLabel"
			aria-expanded="false"
			:aria-controls="controls || null"
			:aria-busy="isLoading ? 'true' : null"
			@click="$emit('expand')"
		>
			<template v-if="isLoading">
				<span class="stafftrack-route-timeline-mini__avatar" data-testid="route-timeline-mini-skeleton">
					<BCircle :size="AVATAR_SIZE"/>
				</span>
				<span class="stafftrack-route-timeline-mini__text">
					<BLine :width="SKELETON_NAME_WIDTH" :height="SKELETON_TITLE_HEIGHT"/>
					<BLine :width="SKELETON_NOTE_WIDTH" :height="SKELETON_NOTE_HEIGHT"/>
				</span>
			</template>
			<template v-else>
				<Avatar v-if="employee" class="stafftrack-route-timeline-mini__avatar" :options="avatarOptions"/>
				<span class="stafftrack-route-timeline-mini__text">
					<HeadlineXs v-if="employee" tag="span" wrap="truncate" data-testid="route-timeline-mini-name">
						{{ employee.name }}
					</HeadlineXs>
					<TextXs
						v-if="isError"
						class="stafftrack-route-timeline-mini__summary"
						wrap="truncate"
						data-testid="route-timeline-mini-error"
					>{{ errorText }}</TextXs>
					<TextXs
						v-else-if="summaryLine"
						class="stafftrack-route-timeline-mini__summary"
						wrap="truncate"
						data-testid="route-timeline-mini-summary"
					>{{ summaryLine }}</TextXs>
				</span>
			</template>
			<BIcon class="stafftrack-route-timeline-mini__icon" :name="Outline.EXPAND_M" :size="ICON_SIZE"/>
		</button>
	`
	});

	const END_GLYPH_SIZE = 16;
	const END_GLYPH_COLOR = 'var(--ui-color-base-white-fixed)';
	const END_GLYPH = Object.freeze({
		[stafftrack_routeView.DotVariant.START]: ui_iconSet_api_core.Solid.PLAY,
		[stafftrack_routeView.DotVariant.FINISH]: ui_iconSet_api_core.Solid.CHECK
	});
	const VISIBLE_FILES = 3;
	const ADDRESS_SKELETON_WIDTH = 150;
	const ADDRESS_SKELETON_HEIGHT = 14;
	const ADDRESS_PHRASE = Object.freeze({
		[stafftrack_routeView.AddressState.NOT_LOADED]: 'STAFFTRACK_ROUTE_TIMELINE_ADDRESS_NOT_LOADED',
		[stafftrack_routeView.AddressState.UNKNOWN]: 'STAFFTRACK_ROUTE_TIMELINE_ADDRESS_UNKNOWN'
	});
	const TimelineRow = ui_vue3.defineComponent({
		name: 'StafftrackRouteTimelineRow',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			BLine: ui_system_skeleton_vue.BLine,
			TextSm: ui_system_typography_vue.TextSm,
			TextXs: ui_system_typography_vue.TextXs
		},
		props: {
			row: {
				type: Object,
				required: true
			},
			selected: {
				type: Boolean,
				default: false
			},
			dashedRailAfter: {
				type: Boolean,
				default: false
			},
			pathColor: {
				type: String,
				default: null
			},
			endColor: {
				type: String,
				default: null
			},
			railColorBefore: {
				type: String,
				default: null
			},
			railColorAfter: {
				type: String,
				default: null
			}
		},
		emits: ['select'],
		setup() {
			return {
				AddressState: stafftrack_routeView.AddressState,
				ADDRESS_SKELETON_WIDTH,
				ADDRESS_SKELETON_HEIGHT,
				END_GLYPH_SIZE,
				END_GLYPH_COLOR
			};
		},
		computed: {
			addressText() {
				return stafftrack_routeView.resolveAddressText(this.row);
			},
			addressLabel() {
				return this.addressText.text ?? main_core.Loc.getMessage(ADDRESS_PHRASE[this.addressText.state] ?? '') ?? '';
			},
			isAddressNamed() {
				return this.addressText.state === stafftrack_routeView.AddressState.READY;
			},
			isAddressLoading() {
				return this.addressText.state === stafftrack_routeView.AddressState.LOADING;
			},
			hasGap() {
				return main_core.Type.isStringFilled(this.row.gapDurationLabel);
			},
			hasTail() {
				return main_core.Type.isStringFilled(this.row.gapAfterDurationLabel);
			},
			dotVariant() {
				return stafftrack_routeView.resolveDotVariant(this.row);
			},
			endGlyph() {
				return END_GLYPH[this.dotVariant] ?? null;
			},
			colorStyle() {
				const dotColor = this.endGlyph === null ? this.pathColor : this.endColor;
				const style = {};
				if (main_core.Type.isStringFilled(dotColor)) {
					style['--stafftrack-route-timeline-dot-color'] = dotColor;
				}
				if (main_core.Type.isStringFilled(this.railColorBefore)) {
					style['--stafftrack-route-timeline-rail-before-color'] = this.railColorBefore;
				}
				if (main_core.Type.isStringFilled(this.railColorAfter)) {
					style['--stafftrack-route-timeline-rail-after-color'] = this.railColorAfter;
				}
				return style;
			},
			durationLabel() {
				return this.row.durationLabel ? main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_STOP_DURATION', {
					'#DURATION#': this.row.durationLabel
				}) ?? '' : null;
			},
			files() {
				return main_core.Type.isArray(this.row.files) ? this.row.files : [];
			},
			autoCheckInCaption() {
				return this.row.isAutoStay ? main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_AUTO_CHECK_IN') ?? '' : null;
			},
			fileTiles() {
				const overflow = this.files.length - VISIBLE_FILES;
				return this.files.map((file, index) => {
					const isMore = index === VISIBLE_FILES - 1 && overflow > 0;
					const isHidden = index >= VISIBLE_FILES;
					return {
						file,
						isHidden,
						moreLabel: isMore ? main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_FILES_MORE', {
							'#COUNT#': String(overflow)
						}) ?? '' : null,
						testId: isHidden ? 'row-file-hidden' : 'row-file'
					};
				});
			},
			fileGroup() {
				return `stafftrack-route-timeline-${this.row.blockId}`;
			}
		},
		methods: {
			fileAttrs(file) {
				const attrs = {
					'data-viewer': '',
					'data-viewer-type': 'image',
					'data-viewer-group-by': this.fileGroup,
					'data-src': file.url ?? '',
					'data-title': file.name ?? ''
				};
				if (main_core.Type.isStringFilled(file.previewUrl)) {
					attrs['data-viewer-preview'] = file.previewUrl;
				}
				return attrs;
			},
			previewStyle(file) {
				const preview = file.previewUrl ?? file.url ?? '';
				return {
					backgroundImage: `url("${main_core.Text.encode(preview)}")`
				};
			},
			handleSelect() {
				this.$emit('select', this.row);
			},
			handleFileOpen(event) {
				event.stopPropagation();
				const node = event.currentTarget;
				void main_core.Runtime.loadExtension('ui.viewer').then(() => {
					const viewer = globalThis.BX?.UI?.Viewer;
					viewer?.Instance?.openByNode(node);
				});
			}
		},
		template: `
		<div
			class="stafftrack-route-timeline-row"
			:class="{ '--selected': selected, '--with-gap': hasGap }"
			:style="colorStyle"
			:data-block-id="row.blockId"
			data-testid="timeline-row"
		>
			<div
				v-if="!row.isFirst"
				class="stafftrack-route-timeline-row__rail-line --before"
				:class="{ '--dashed': row.dashedRailBefore }"
			></div>
			<div
				v-if="!row.isLast || hasTail"
				class="stafftrack-route-timeline-row__rail-line --after"
				:class="{ '--dashed': dashedRailAfter || row.isLast, '--tail': row.isLast }"
			></div>
			<div v-if="hasGap" class="stafftrack-route-timeline-row__gap" data-testid="row-gap">
				<TextXs class="stafftrack-route-timeline-row__gap-pill" data-testid="row-gap-duration">
					{{ row.gapDurationLabel }}
				</TextXs>
				<TextXs
					v-if="row.gapNote"
					class="stafftrack-route-timeline-row__gap-note"
					data-testid="row-gap-note"
				>{{ row.gapNote }}</TextXs>
			</div>
			<div
				class="stafftrack-route-timeline-row__body"
				role="button"
				tabindex="0"
				data-testid="row-body"
				@click="handleSelect"
				@keydown.enter.prevent="handleSelect"
				@keydown.space.prevent="handleSelect"
			>
				<div class="stafftrack-route-timeline-row__rail">
					<div
						class="stafftrack-route-timeline-row__dot"
						:class="'--' + dotVariant"
						data-testid="row-dot"
					>
						<BIcon
							v-if="endGlyph"
							:name="endGlyph"
							:size="END_GLYPH_SIZE"
							:color="END_GLYPH_COLOR"
							:data-testid="'row-dot-glyph-' + dotVariant"
						/>
					</div>
				</div>
				<div class="stafftrack-route-timeline-row__card">
					<TextXs
						v-if="autoCheckInCaption !== null"
						class="stafftrack-route-timeline-row__caption"
						data-testid="row-auto-caption"
					>{{ autoCheckInCaption }}</TextXs>
					<div class="stafftrack-route-timeline-row__head">
						<BLine
							v-if="isAddressLoading"
							:width="ADDRESS_SKELETON_WIDTH"
							:height="ADDRESS_SKELETON_HEIGHT"
							data-testid="row-address-skeleton"
						/>
						<TextSm
							v-else
							class="stafftrack-route-timeline-row__address"
							:class="{ '--muted': !isAddressNamed }"
							:accent="isAddressNamed"
							data-testid="row-address"
						>{{ addressLabel }}</TextSm>
						<TextXs
							v-if="row.timeLabel"
							class="stafftrack-route-timeline-row__time"
							data-testid="row-time"
						>{{ row.timeLabel }}</TextXs>
					</div>
					<TextXs
						v-if="durationLabel"
						class="stafftrack-route-timeline-row__duration"
						data-testid="row-duration"
					>{{ durationLabel }}</TextXs>
					<TextXs
						v-if="row.note"
						class="stafftrack-route-timeline-row__description"
						data-testid="row-description"
					>{{ row.note }}</TextXs>
					<div v-if="fileTiles.length > 0" class="stafftrack-route-timeline-row__files" data-testid="row-files">
						<div
							v-for="tile in fileTiles"
							:key="tile.file.id"
							class="stafftrack-route-timeline-row__file"
							:class="{ '--hidden': tile.isHidden, '--more': tile.moreLabel !== null }"
							:style="previewStyle(tile.file)"
							v-bind="fileAttrs(tile.file)"
							role="button"
							tabindex="0"
							:data-testid="tile.testId"
							@click="handleFileOpen"
							@keydown.enter.prevent="handleFileOpen"
						>
							<span
								v-if="tile.moreLabel !== null"
								class="stafftrack-route-timeline-row__file-label"
								data-testid="row-files-more"
							>{{ tile.moreLabel }}</span>
						</div>
					</div>
				</div>
			</div>
			<div
				v-if="hasTail"
				class="stafftrack-route-timeline-row__gap --after"
				data-testid="row-gap-after"
			>
				<TextXs class="stafftrack-route-timeline-row__gap-pill" data-testid="row-gap-after-duration">
					{{ row.gapAfterDurationLabel }}
				</TextXs>
				<TextXs
					v-if="row.gapAfterNote"
					class="stafftrack-route-timeline-row__gap-note"
					data-testid="row-gap-after-note"
				>{{ row.gapAfterNote }}</TextXs>
			</div>
		</div>
	`
	});

	const SKELETON_ROWS = [1, 2, 3, 4];
	const SKELETON_END_DOT_SIZE = 28;
	const SKELETON_DOT_SIZE = 14;
	const SKELETON_TITLE_WIDTH = 180;
	const TimelineState = ui_vue3.defineComponent({
		name: 'StafftrackRouteTimelineState',
		components: {
			BCircle: ui_system_skeleton_vue.BCircle,
			BLine: ui_system_skeleton_vue.BLine,
			TextSm: ui_system_typography_vue.TextSm,
			UiButton: ui_vue3_components_button.Button
		},
		props: {
			state: {
				type: String,
				required: true
			}
		},
		emits: ['retry'],
		setup() {
			return {
				RouteTimelineState,
				SKELETON_ROWS,
				SKELETON_TITLE_WIDTH,
				SKELETON_TITLE_HEIGHT,
				SKELETON_NOTE_WIDTH,
				SKELETON_NOTE_HEIGHT,
				SKELETON_END_DOT_SIZE,
				SKELETON_DOT_SIZE,
				AirButtonStyle: ui_vue3_components_button.AirButtonStyle,
				ButtonSize: ui_vue3_components_button.ButtonSize
			};
		},
		computed: {
			emptyText() {
				return main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_EMPTY_DAY') ?? '';
			},
			errorText() {
				return main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_LOAD_ERROR') ?? '';
			},
			retryText() {
				return main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_RETRY') ?? '';
			}
		},
		methods: {
			handleRetry() {
				this.$emit('retry');
			}
		},
		template: `
		<div class="stafftrack-route-timeline-state">
			<div v-if="state === RouteTimelineState.LOADING" class="stafftrack-route-timeline-state__skeleton">
				<div
					v-for="row in SKELETON_ROWS"
					:key="row"
					class="stafftrack-route-timeline-state__skeleton-row"
					data-testid="route-timeline-skeleton-row"
				>
					<div class="stafftrack-route-timeline-state__skeleton-rail">
						<div class="stafftrack-route-timeline-state__skeleton-dot" data-testid="route-timeline-skeleton-dot">
							<BCircle :size="row === 1 ? SKELETON_END_DOT_SIZE : SKELETON_DOT_SIZE"/>
						</div>
					</div>
					<div class="stafftrack-route-timeline-state__skeleton-card">
						<BLine :width="SKELETON_TITLE_WIDTH" :height="SKELETON_TITLE_HEIGHT"/>
						<BLine :width="SKELETON_NOTE_WIDTH" :height="SKELETON_NOTE_HEIGHT"/>
					</div>
				</div>
			</div>
			<TextSm
				v-else-if="state === RouteTimelineState.EMPTY"
				class="stafftrack-route-timeline-state__text"
				data-testid="route-timeline-empty"
			>{{ emptyText }}</TextSm>
			<div v-else-if="state === RouteTimelineState.ERROR" class="stafftrack-route-timeline-state__error">
				<TextSm class="stafftrack-route-timeline-state__text" data-testid="route-timeline-error">
					{{ errorText }}
				</TextSm>
				<div data-testid="route-timeline-retry">
					<UiButton
						:text="retryText"
						:size="ButtonSize.SMALL"
						:style="AirButtonStyle.OUTLINE"
						@click="handleRetry"
					/>
				</div>
			</div>
		</div>
	`
	});

	const TOGGLE_ICON_SIZE = 20;
	const LIGHT_DAY_COLORS = Object.freeze({
		from: stafftrack_routeView.LIGHT_MAP_PALETTE.success,
		to: stafftrack_routeView.LIGHT_MAP_PALETTE.primary,
		closed: stafftrack_routeView.LIGHT_MAP_PALETTE.success
	});
	const Panel = ui_vue3.defineComponent({
		name: 'StafftrackRouteTimelinePanel',
		components: {
			BIcon: ui_iconSet_api_vue.BIcon,
			TimelineHeader,
			TimelineMini,
			TimelineRowComponent: TimelineRow,
			TimelineState
		},
		props: {
			onRowSelect: {
				type: Function,
				default: null
			},
			onRetry: {
				type: Function,
				default: null
			},
			onCollapsedChange: {
				type: Function,
				default: null
			}
		},
		setup() {
			return {
				Outline: ui_iconSet_api_core.Outline,
				TOGGLE_ICON_SIZE
			};
		},
		data() {
			return {
				state: RouteTimelineState.LOADING,
				rows: [],
				summary: null,
				employee: null,
				selectedRowId: null,
				colors: {
					...LIGHT_DAY_COLORS
				},
				isDayClosedOverride: null,
				isCollapsed: false,
				panelId: `stafftrack-route-timeline-${main_core.Text.getRandom()}`
			};
		},
		computed: {
			hasHeader() {
				return this.employee !== null && this.state !== RouteTimelineState.LOADING;
			},
			isReady() {
				return this.state === RouteTimelineState.READY;
			},
			isDayClosed() {
				return this.isDayClosedOverride ?? this.rows[0]?.isDayClosed === true;
			},
			collapseLabel() {
				return main_core.Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_COLLAPSE') ?? '';
			},
			railColors() {
				return stafftrack_routeView.railShares(this.rows).map(share => this.colorOfShare(share));
			}
		},
		methods: {
			setDay(rows, summary, employee, options = {}) {
				this.rows = main_core.Type.isArray(rows) ? rows : [];
				this.summary = summary ?? null;
				this.employee = employee ?? null;
				this.colors = options.colors ? {
					...options.colors
				} : {
					...LIGHT_DAY_COLORS
				};
				this.isDayClosedOverride = main_core.Type.isBoolean(options.isDayClosed) ? options.isDayClosed : null;
			},
			setState(state) {
				this.state = state;
			},
			selectRow(checkInId) {
				this.selectedRowId = checkInId === null ? null : this.rows.find(row => row.checkInId === checkInId)?.id ?? null;
				void this.$nextTick(() => this.scrollToSelectedRow());
			},
			colorOfShare(share) {
				if (this.isDayClosed) {
					return this.colors.closed;
				}
				const {
					from,
					to
				} = this.colors;
				return share === null ? to : stafftrack_routeView.mixHexColors(from, to, share) ?? to;
			},
			isRailDashedAfter(index) {
				return this.rows[index + 1]?.dashedRailBefore === true;
			},
			scrollToSelectedRow() {
				const list = this.$refs.list;
				const row = this.rows.find(item => item.id === this.selectedRowId);
				list?.querySelector(`[data-block-id="${row?.blockId ?? ''}"]`)?.scrollIntoView({
					block: 'center',
					behavior: 'smooth'
				});
			},
			handleRowSelect(row) {
				this.selectedRowId = row.id;
				this.onRowSelect?.(row.checkInId, row);
			},
			handleRetry() {
				this.onRetry?.();
			},
			handleCollapse() {
				this.setCollapsed(true);
				void this.$nextTick(() => this.$refs.mini?.$el.focus());
			},
			handleExpand() {
				this.setCollapsed(false);
				void this.$nextTick(() => {
					this.$refs.collapse?.focus();
					this.scrollToSelectedRow();
				});
			},
			setCollapsed(isCollapsed) {
				this.isCollapsed = isCollapsed;
				this.onCollapsedChange?.(isCollapsed);
			}
		},
		template: `
		<div
			:id="panelId"
			class="stafftrack-route-timeline --ui-context-content-light"
			:class="{ '--collapsed': isCollapsed }"
			data-testid="route-timeline"
		>
			<TimelineMini
				v-if="isCollapsed"
				ref="mini"
				:state="state"
				:employee="employee"
				:summary="summary"
				:controls="panelId"
				@expand="handleExpand"
			/>
			<template v-else>
				<button
					ref="collapse"
					type="button"
					class="stafftrack-route-timeline__collapse"
					data-testid="route-timeline-collapse"
					:aria-label="collapseLabel"
					:title="collapseLabel"
					aria-expanded="true"
					:aria-controls="panelId"
					@click="handleCollapse"
				>
					<BIcon :name="Outline.COLLAPSE_M" :size="TOGGLE_ICON_SIZE"/>
				</button>
				<TimelineHeader v-if="hasHeader" :employee="employee" :summary="summary"/>
				<div v-if="isReady" ref="list" class="stafftrack-route-timeline__list" data-testid="route-timeline-list">
					<TimelineRowComponent
						v-for="(row, index) in rows"
						:key="row.id"
						:row="row"
						:selected="row.id === selectedRowId"
						:dashed-rail-after="isRailDashedAfter(index)"
						:path-color="colorOfShare(row.pathShare)"
						:end-color="colors.from"
						:rail-color-before="railColors[index - 1] ?? null"
						:rail-color-after="railColors[index] ?? null"
						@select="handleRowSelect"
					/>
				</div>
				<TimelineState v-else :state="state" @retry="handleRetry"/>
			</template>
		</div>
	`
	});
	class RouteTimeline {
		#app = null;
		#panel = null;
		constructor(container, options = {}) {
			this.#app = ui_vue3.BitrixVue.createApp(Panel, {
				onRowSelect: options.onRowSelect ?? null,
				onRetry: options.onRetry ?? null,
				onCollapsedChange: options.onCollapsedChange ?? null
			});
			this.#panel = this.#app.mount(container);
		}
		setDay(rows, summary, employee, options = {}) {
			this.#panel?.setDay(rows, summary, employee, options);
		}
		setState(state) {
			this.#panel?.setState(state);
		}
		selectRow(checkInId) {
			this.#panel?.selectRow(checkInId);
		}
		destroy() {
			this.#app?.unmount();
			this.#app = null;
			this.#panel = null;
		}
	}

	exports.RouteTimeline = RouteTimeline;
	exports.RouteTimelineState = RouteTimelineState;

})(this.BX.Stafftrack = this.BX.Stafftrack || {}, BX, BX.Vue3, BX.UI.IconSet, BX.UI.IconSet, window, BX.Stafftrack.RouteView, BX.UI.Vue3.Components, BX.UI.System.Typography.Vue, BX.UI.System.Skeleton.Vue, BX.Vue3.Components);
//# sourceMappingURL=route-timeline.bundle.js.map
