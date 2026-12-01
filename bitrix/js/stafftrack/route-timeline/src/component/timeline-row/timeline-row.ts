import { Loc, Runtime, Text, Type } from 'main.core';
import { defineComponent, type PropType } from 'ui.vue3';
import { Solid } from 'ui.icon-set.api.core';
import { BIcon } from 'ui.icon-set.api.vue';
import { BLine } from 'ui.system.skeleton.vue';
import { TextSm, TextXs } from 'ui.system.typography.vue';
import { AddressState, DotVariant, resolveAddressText, resolveDotVariant, type TimelineRow as Row } from 'stafftrack.route-view';

import './timeline-row.css';

type RowFile = {
	id: number,
	name?: string,
	type?: string,
	url?: string,
	previewUrl?: string,
};

type ViewerHost = {
	BX?: { UI?: { Viewer?: { Instance?: { openByNode: (node: HTMLElement) => void } } } },
};

type FileTile = {
	file: RowFile,
	isHidden: boolean,
	moreLabel: string | null,
	testId: string,
};

const END_GLYPH_SIZE = 16;
const END_GLYPH_COLOR = 'var(--ui-color-base-white-fixed)';

const END_GLYPH: Record<string, string> = Object.freeze({
	[DotVariant.START]: Solid.PLAY,
	[DotVariant.FINISH]: Solid.CHECK,
});

const VISIBLE_FILES = 3;
const ADDRESS_SKELETON_WIDTH = 150;
const ADDRESS_SKELETON_HEIGHT = 14;

const ADDRESS_PHRASE: Record<string, string> = Object.freeze({
	[AddressState.NOT_LOADED]: 'STAFFTRACK_ROUTE_TIMELINE_ADDRESS_NOT_LOADED',
	[AddressState.UNKNOWN]: 'STAFFTRACK_ROUTE_TIMELINE_ADDRESS_UNKNOWN',
});

export const TimelineRow = defineComponent({
	name: 'StafftrackRouteTimelineRow',
	components: { BIcon, BLine, TextSm, TextXs },
	props: {
		row: {
			type: Object as PropType<Row>,
			required: true,
		},
		selected: {
			type: Boolean,
			default: false,
		},
		dashedRailAfter: {
			type: Boolean,
			default: false,
		},
		pathColor: {
			type: String,
			default: null,
		},
		endColor: {
			type: String,
			default: null,
		},
		railColorBefore: {
			type: String,
			default: null,
		},
		railColorAfter: {
			type: String,
			default: null,
		},
	},
	emits: ['select'],
	setup(): Object
	{
		return { AddressState, ADDRESS_SKELETON_WIDTH, ADDRESS_SKELETON_HEIGHT, END_GLYPH_SIZE, END_GLYPH_COLOR };
	},
	computed: {
		addressText(): { state: string, text?: string }
		{
			return resolveAddressText(this.row);
		},
		addressLabel(): string
		{
			return this.addressText.text ?? Loc.getMessage(ADDRESS_PHRASE[this.addressText.state] ?? '') ?? '';
		},
		isAddressNamed(): boolean
		{
			return this.addressText.state === AddressState.READY;
		},
		isAddressLoading(): boolean
		{
			return this.addressText.state === AddressState.LOADING;
		},
		hasGap(): boolean
		{
			return Type.isStringFilled(this.row.gapDurationLabel);
		},
		hasTail(): boolean
		{
			return Type.isStringFilled(this.row.gapAfterDurationLabel);
		},
		dotVariant(): string
		{
			return resolveDotVariant(this.row);
		},
		endGlyph(): string | null
		{
			return END_GLYPH[this.dotVariant] ?? null;
		},
		colorStyle(): Record<string, string>
		{
			const dotColor = this.endGlyph === null ? this.pathColor : this.endColor;
			const style: Record<string, string> = {};

			if (Type.isStringFilled(dotColor))
			{
				style['--stafftrack-route-timeline-dot-color'] = dotColor;
			}

			if (Type.isStringFilled(this.railColorBefore))
			{
				style['--stafftrack-route-timeline-rail-before-color'] = this.railColorBefore;
			}

			if (Type.isStringFilled(this.railColorAfter))
			{
				style['--stafftrack-route-timeline-rail-after-color'] = this.railColorAfter;
			}

			return style;
		},
		durationLabel(): string | null
		{
			return this.row.durationLabel
				? Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_STOP_DURATION', { '#DURATION#': this.row.durationLabel }) ?? ''
				: null;
		},
		files(): RowFile[]
		{
			return (Type.isArray(this.row.files) ? this.row.files : []) as RowFile[];
		},
		autoCheckInCaption(): string | null
		{
			return this.row.isAutoStay ? Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_AUTO_CHECK_IN') ?? '' : null;
		},
		fileTiles(): FileTile[]
		{
			const overflow = this.files.length - VISIBLE_FILES;

			return this.files.map((file, index) => {
				const isMore = index === VISIBLE_FILES - 1 && overflow > 0;
				const isHidden = index >= VISIBLE_FILES;

				return {
					file,
					isHidden,
					moreLabel: isMore
						? Loc.getMessage('STAFFTRACK_ROUTE_TIMELINE_FILES_MORE', { '#COUNT#': String(overflow) }) ?? ''
						: null,
					testId: isHidden ? 'row-file-hidden' : 'row-file',
				};
			});
		},
		fileGroup(): string
		{
			return `stafftrack-route-timeline-${this.row.blockId}`;
		},
	},
	methods: {
		fileAttrs(file: RowFile): Record<string, string>
		{
			const attrs: Record<string, string> = {
				'data-viewer': '',
				'data-viewer-type': 'image',
				'data-viewer-group-by': this.fileGroup,
				'data-src': file.url ?? '',
				'data-title': file.name ?? '',
			};

			if (Type.isStringFilled(file.previewUrl))
			{
				attrs['data-viewer-preview'] = file.previewUrl as string;
			}

			return attrs;
		},
		previewStyle(file: RowFile): Record<string, string>
		{
			const preview = file.previewUrl ?? file.url ?? '';

			return { backgroundImage: `url("${Text.encode(preview)}")` };
		},
		handleSelect(): void
		{
			this.$emit('select', this.row);
		},
		handleFileOpen(event: Event): void
		{
			event.stopPropagation();

			const node = event.currentTarget as HTMLElement;

			void Runtime.loadExtension('ui.viewer').then(() => {
				const viewer = (globalThis as ViewerHost).BX?.UI?.Viewer;

				viewer?.Instance?.openByNode(node);
			});
		},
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
	`,
});
