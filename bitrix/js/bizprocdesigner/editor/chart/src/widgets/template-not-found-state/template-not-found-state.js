import { Loc } from 'main.core';
import { HeadlineMd, TextLg } from 'ui.system.typography.vue';

import './style.css';

// @vue/component
export const TemplateNotFoundState = {
	name: 'TemplateNotFoundState',
	components: {
		HeadlineMd,
		TextLg,
	},
	computed: {
		title(): string
		{
			return Loc.getMessage('BIZPROCDESIGNER_EDITOR_TEMPLATE_NOT_FOUND_STATE_TITLE');
		},
		description(): string
		{
			return Loc.getMessage('BIZPROCDESIGNER_EDITOR_TEMPLATE_NOT_FOUND_STATE_DESCRIPTION');
		},
	},
	template: `
		<div class="bizprocdesigner-template-not-found-state">
			<div class="bizprocdesigner-template-not-found-state__content">
				<div class="bizprocdesigner-template-not-found-state__image"></div>
				<div class="bizprocdesigner-template-not-found-state__text">
					<HeadlineMd
						align="center"
						:className="'bizprocdesigner-template-not-found-state__title'"
					>
						{{ title }}
					</HeadlineMd>
					<TextLg
						align="center"
						:className="'bizprocdesigner-template-not-found-state__description'"
					>
						{{ description }}
					</TextLg>
				</div>
			</div>
		</div>
	`,
};
