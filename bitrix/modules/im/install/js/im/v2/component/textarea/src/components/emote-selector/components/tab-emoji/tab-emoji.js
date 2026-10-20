import { Extension, Loc, Type } from 'main.core';

import { EventType } from 'im.v2.const';
import { SmileManager } from 'im.v2.lib.smile-manager';

import { emoji } from './const/emoji';
import { normalizeRecentEmoji } from './helpers/helpers';

import './css/tab-emoji.css';

import type { JsonObject } from 'main.core';
import type { EventEmitter } from 'main.core.events';

// @vue/component
export const TabEmoji = {
	name: 'TabEmoji',
	props: {
		dialogId: {
			type: String,
			required: true,
		},
	},
	data(): JsonObject
	{
		return {
			excludedEmoji: new Set(),
			recentEmoji: new Set(),
			recentEmojiNeedsResave: false,
		};
	},
	computed: {
		categoryTitles(): {[key: string]: string}
		{
			const categoryTitles = emoji.reduce((acc, category) => {
				const prefix = 'IM_TEXTAREA_EMOJI_CATEGORY_';
				const title = Loc.getMessage(`${prefix}${category.code}`);

				return { ...acc, [category.code]: title };
			}, {});
			categoryTitles[this.frequentlyUsedLoc] = Loc.getMessage(this.frequentlyUsedLoc);

			return categoryTitles;
		},
		visibleEmoji(): Array<JsonObject>
		{
			return this.emoji.map((category) => {
				return {
					...category,
					emoji: category.emoji.filter((element) => !this.excludedEmoji.has(element.symbol)),
				};
			});
		},
		visibleRecentEmoji(): Array<string>
		{
			const visibleEmoji = [...this.recentEmoji]
				.filter((symbol) => !this.excludedEmoji.has(symbol))
			;

			return visibleEmoji.slice(0, this.maxRecentEmoji);
		},
	},
	created()
	{
		const settings = Extension.getSettings('im.v2.component.textarea');
		const excludedEmoji = settings.get('emojiPickerExcluded');
		if (Type.isArray(excludedEmoji) && excludedEmoji.every((symbol) => Type.isString(symbol)))
		{
			this.excludedEmoji = new Set(excludedEmoji);
		}

		const smileManager = SmileManager.getInstance();
		if (!smileManager.recentEmoji)
		{
			return;
		}

		this.emojiSetTitle = 'emoji';
		this.emoji = emoji;
		const { recentEmoji, changed } = normalizeRecentEmoji(smileManager.recentEmoji);
		this.recentEmoji = recentEmoji;
		this.recentEmojiNeedsResave = changed;
		this.maxRecentEmoji = 18;
		this.frequentlyUsedLoc = 'IM_TEXTAREA_EMOJI_CATEGORY_FREQUENTLY';
	},
	beforeUnmount()
	{
		const smileManager = SmileManager.getInstance();
		const hasNewEmoji = this.recentEmoji.size > smileManager.recentEmoji.size;

		if (this.recentEmojiNeedsResave || hasNewEmoji)
		{
			smileManager.updateRecentEmoji(new Set(this.recentEmoji));
		}
	},
	methods: {
		insertInTextarea(emojiText: string)
		{
			this.getEmitter().emit(EventType.textarea.insertText, {
				text: emojiText,
				dialogId: this.dialogId,
			});
		},
		onRecentEmojiClick(emojiText: string)
		{
			this.insertInTextarea(emojiText);
		},
		onEmojiClick(emojiText: string)
		{
			this.insertInTextarea(emojiText);
			this.addEmojiToRecent(emojiText);
		},
		addEmojiToRecent(symbol: string)
		{
			if (this.recentEmoji.size >= this.maxRecentEmoji)
			{
				return;
			}

			this.recentEmoji.add(symbol);
		},
		getEmitter(): EventEmitter
		{
			return this.$Bitrix.eventEmitter;
		},
	},
	template: `
		<div class="bx-im-emoji-content__scope">
			<div class="bx-im-emoji-content__box">
				<div
					v-if="visibleRecentEmoji.length > 0"
					class="bx-im-emoji-content__box_category"
					key="frequently-used"
				>
					<p class="bx-im-emoji-content__box_category-title">
						{{categoryTitles[frequentlyUsedLoc]}}
					</p>
					<span
						v-for="symbol in visibleRecentEmoji"
						class="bx-im-emoji-content__box_category-emoji"
						role="img"
						:key="'recent-'+ symbol"
						@click="onRecentEmojiClick(symbol)"
					>
						{{symbol}}
					</span>
				</div>
				<div
					v-for="category in visibleEmoji"
					:key="category.id"
					class="bx-im-emoji-content__box_category"
				>
					<template v-if="category.showForWindows ?? true">
						<p class="bx-im-emoji-content__box_category-title">
							{{categoryTitles[category.code]}}
						</p>
						<span
							v-for="element in category.emoji"
							:key="element.symbol"
							class="bx-im-emoji-content__box_category-emoji"
							role="img"
							@click="onEmojiClick(element.symbol)"
						>
							{{element.symbol}}
						</span>
					</template>
				</div>
			</div>
		</div>
	`,
};
