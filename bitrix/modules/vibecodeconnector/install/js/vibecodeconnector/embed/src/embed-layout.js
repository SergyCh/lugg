import { ajax, Type } from 'main.core';

export type EmbedLayout = { html: string, origin: string };

export function loadEmbedLayout(view: string): Promise<EmbedLayout>
{
	return Promise.resolve(ajax.runAction('vibecodeconnector.Embed.openLayout', { data: { view } }))
		.then((response) => {
			const html = response?.data?.html;
			if (!Type.isStringFilled(html))
			{
				throw new Error('Embed layout is empty');
			}

			const origin = response?.data?.origin;

			return { html, origin: Type.isStringFilled(origin) ? origin : '' };
		});
}
