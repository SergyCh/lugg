/**
 * @module stafftrack/layout/check-in-v3/office-detail/src/description-text
 */
jn.define('stafftrack/layout/check-in-v3/office-detail/src/description-text', (require, exports, module) => {
	const { Linkify } = require('linkify');
	const { Type } = require('type');
	const { Text4 } = require('ui-system/typography/text');
	const { BBCodeText } = require('ui-system/typography/bbcodetext');
	const { Color } = require('tokens');

	const URL_TOKEN = 'url';
	const LINK_SCHEME = /^https?:\/\//i;
	// A real address carries these only encoded, so a typed markup around an address starts with them
	const LINK_BREAK = /["<>[\]]/;
	// Closing quotes and the punctuation of a sentence right after an address end the sentence, not the address
	const LINK_TRAIL = /[!,.:;?»’”…›]+$/;
	// The native BBCodeText decodes no entity, so `&#91;` would be shown as typed. A zero-width space after the
	// bracket keeps it a bracket on the screen and opens no tag, as the parser of the messenger does it.
	const INERT_BRACKET = '[\u200B';

	/**
	 * @param {{ t: string, toString(): string }} token
	 * @return {?string} the link the token starts with, or null when it stays text
	 */
	function readLink(token)
	{
		const value = token.toString();

		if (token.t !== URL_TOKEN || !LINK_SCHEME.test(value))
		{
			return null;
		}

		const breakAt = value.search(LINK_BREAK);

		if (breakAt === -1)
		{
			return value.replace(LINK_TRAIL, '');
		}

		// What stays before the markup may end with a dot or a bracket, or be no address at all
		const [head] = Linkify.tokenize(value.slice(0, breakAt));
		const headValue = head?.toString() ?? '';

		return head?.t === URL_TOKEN && LINK_SCHEME.test(headValue) ? headValue.replace(LINK_TRAIL, '') : null;
	}

	/**
	 * @param {Array<{ kind: string, text: string, href?: string }>} parts
	 * @param {string} text
	 */
	function pushText(parts, text)
	{
		if (text !== '')
		{
			parts.push({ kind: 'text', text });
		}
	}

	/**
	 * Only an address with an explicit http or https scheme becomes a link: `www.`, an email and other schemes
	 * stay text, as on the web.
	 *
	 * @param {string} text
	 * @return {Array<{ kind: 'text', text: string } | { kind: 'link', text: string, href: string }>}
	 */
	function splitDescription(text)
	{
		const parts = [];
		let cursor = 0;

		for (const token of Linkify.tokenize(text))
		{
			const link = readLink(token);

			if (link === null)
			{
				continue;
			}

			const start = token.startIndex();

			pushText(parts, text.slice(cursor, start));
			parts.push({ kind: 'link', text: link, href: link });
			cursor = start + link.length;
		}

		pushText(parts, text.slice(cursor));

		return parts;
	}

	/**
	 * Every bracket of the text of a person is made inert, so a bb-code typed by them is shown and never applied;
	 * a link holds no bracket, it is cut before one.
	 *
	 * @param {Array<{ kind: string, text: string, href?: string }>} parts
	 * @return {string}
	 */
	function buildDescriptionMarkup(parts)
	{
		return parts.map((part) => {
			if (part.kind === 'link')
			{
				return `[url=${part.href}]${part.text}[/url]`;
			}

			return part.text.replaceAll('[', INERT_BRACKET);
		}).join('');
	}

	// The native text hands back whatever its markup links to, and the browser gets an http or https address alone
	const openLink = ({ url }) => {
		if (Type.isString(url) && LINK_SCHEME.test(url))
		{
			Application.openUrl(url);
		}
	};

	/**
	 * @param {{
	 *     testId?: string,
	 *     text: string,
	 *     numberOfLines?: number,
	 *     ellipsize?: string,
	 *     onLayout?: function({ height: number }): void,
	 * }} props
	 * @return {object}
	 */
	function DescriptionText({ testId, text, numberOfLines, ellipsize, onLayout })
	{
		const parts = splitDescription(text);
		const textProps = {
			testId,
			color: Color.base1,
			numberOfLines,
			ellipsize,
			onLayout,
		};

		if (!parts.some((part) => part.kind === 'link'))
		{
			return Text4({ ...textProps, text });
		}

		return BBCodeText({
			...textProps,
			size: 4,
			value: buildDescriptionMarkup(parts),
			linksUnderline: false,
			onLinkClick: openLink,
		});
	}

	module.exports = { DescriptionText, splitDescription, buildDescriptionMarkup, openLink };
});
