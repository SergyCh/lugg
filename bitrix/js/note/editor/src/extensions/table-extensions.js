import { TableKit, TableCell, TableHeader, Table } from '@tiptap/extension-table';
import { columnResizing, tableEditing } from 'prosemirror-tables';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { ySyncPluginKey } from '@tiptap/y-tiptap';
import { parseEnrichedAssetCell } from './attachments';
import { parseAllEnrichedAssets, parseAttrs, ASSET_TYPE_TO_NODE } from './attachments/enriched-asset-parser';
import { INLINE_ASSET_NODE_TYPES } from './attachments/note-asset-parser';

// prosemirror-tables sizes a table to the sum of its column widths ONLY when every
// column carries an explicit width (its `fixedWidth` path). Otherwise the table
// width is auto: a resize just redistributes space inside it (neighbours shrink)
// and cells stop wrapping. A fresh table has no widths, so we give each column an
// equal share of the current wrapper width once it is laid out. Because the widths
// then sum to the wrapper, widening one column pushes the total past the wrapper
// (which scrolls) instead of stealing from its neighbours, and cells keep wrapping.
const tableColwidthKey = new PluginKey('noteTableColwidthDefaults');
const MIN_COLUMN_WIDTH = 25;
// border-collapse paints the outer cell borders ~1px beyond the table box, so a
// column-width sum equal to the wrapper overflows it by a hairline. Reserve it.
const TABLE_BORDER_ALLOWANCE = 2;

// Per-column view of the first row (prosemirror-tables sizes columns from it):
// `known` holds every explicit width, `hasMissing` flags any column without one,
// `columns` is the expanded count (colspans unrolled).
function tableColumnState(tableNode)
{
	const firstRow = tableNode.firstChild;
	const known = [];
	let hasMissing = false;
	let columns = 0;

	if (firstRow)
	{
		firstRow.forEach((cell) => {
			const span = cell.attrs.colspan || 1;
			const colwidth = cell.attrs.colwidth;
			for (let i = 0; i < span; i++)
			{
				columns++;
				const width = Array.isArray(colwidth) ? colwidth[i] : 0;
				if (width)
				{
					known.push(width);
				}
				else
				{
					hasMissing = true;
				}
			}
		});
	}

	return { known, hasMissing, columns };
}

// Give only the columns that lack a width one, leaving sized columns untouched:
// - a brand-new table (nothing sized) is filled equally to the wrapper width, so it
//   fills the column with no hairline scroll;
// - a column inserted into an already-sized table gets a base width (the mean of the
//   existing ones) and the table grows by it — the set widths are preserved, not
//   rebuilt to 100%.
// Editable only — a read-only view fills via CSS and must not be mutated.
function applyMeasuredColwidths(view)
{
	if (!view.editable)
	{
		return;
	}

	const { state } = view;
	let tr = null;

	state.doc.descendants((node, pos) => {
		if (node.type.name !== 'table')
		{
			// Tables never live inside a textblock (paragraph/heading/code), so don't
			// walk their text — keeps this off the hot path on large documents.
			return !node.isTextblock;
		}

		const { known, hasMissing, columns } = tableColumnState(node);
		if (!hasMissing || !columns)
		{
			return false;
		}

		let fillWidth;
		if (known.length === 0)
		{
			const dom = view.nodeDOM(pos);
			const wrapper = dom instanceof HTMLElement
				? (dom.classList.contains('tableWrapper') ? dom : dom.closest('.tableWrapper'))
				: null;
			const available = (wrapper ? wrapper.clientWidth : 0) - TABLE_BORDER_ALLOWANCE;
			if (available <= 0)
			{
				return false;
			}

			fillWidth = Math.max(MIN_COLUMN_WIDTH, Math.floor(available / columns));
		}
		else
		{
			const mean = known.reduce((sum, width) => sum + width, 0) / known.length;
			fillWidth = Math.max(MIN_COLUMN_WIDTH, Math.round(mean));
		}

		tr = tr || state.tr;
		state.doc.nodesBetween(pos, pos + node.nodeSize, (cell, cellPos) => {
			if (cell.type.name === 'tableCell' || cell.type.name === 'tableHeader')
			{
				const span = cell.attrs.colspan || 1;
				const colwidth = cell.attrs.colwidth;
				// Preserve existing per-column entries; fill only the missing ones.
				let changed = false;
				const next = Array.from({ length: span }, (_, i) => {
					const width = Array.isArray(colwidth) ? colwidth[i] : 0;
					if (width)
					{
						return width;
					}

					changed = true;

					return fillWidth;
				});
				if (changed)
				{
					tr.setNodeAttribute(cellPos, 'colwidth', next);
				}
			}

			return true;
		});

		return false;
	});

	if (tr)
	{
		// Not an editing step — keep it out of the undo stack.
		tr.setMeta('addToHistory', false);
		view.dispatch(tr);
	}
}

function createTableColwidthPlugin()
{
	return new Plugin({
		key: tableColwidthKey,
		view: (editorView) => {
			const schedule = (targetView) => {
				requestAnimationFrame(() => applyMeasuredColwidths(targetView));
			};

			return {
				update: (updatedView, prevState) => {
					if (updatedView.state.doc === prevState.doc)
					{
						return;
					}

					// Only backfill on a local structural edit (table insert, column add,
					// resize of a legacy table). Skipping remote/initial-load changes keeps
					// this from silently writing width attrs into the shared Yjs document on
					// mere open and from baking one client's screen width into everyone's copy.
					// No ySync plugin (non-collaborative editor) → getState is undefined → local.
					const syncState = ySyncPluginKey.getState(updatedView.state);
					if (syncState?.isChangeOrigin)
					{
						return;
					}

					schedule(updatedView);
				},
			};
		},
	});
}

const tableTouchResizeKey = new PluginKey('noteTableTouchResize');
// Finger-friendly zone around a column border where a touch starts a resize.
const TOUCH_RESIZE_TOLERANCE = 24;

// prosemirror-tables' columnResizing listens to mouse events only, so a touch drag
// on the handle just scrolls the wrapper. This bridges touch → the exact mouse
// events the resize plugin expects: arm the handle at the border, start the drag,
// stream moves, and suppress wrapper scroll while dragging.
// Coupled to prosemirror-tables@1.8.5 internals: the `resize-cursor` class (arm
// signal), drag listeners on the doc's defaultView, and the legacy `!event.which`
// guard. Revisit this bridge if that dependency is bumped.
function createTableTouchResizePlugin()
{
	return new Plugin({
		key: tableTouchResizeKey,
		view: (editorView) => {
			let engaged = false;
			// Resolve against the editor's own document, not the top window — the plugin
			// dispatches its drag listeners on `view.dom.ownerDocument.defaultView`, so an
			// iframe/webview mount must target that window, not the global one.
			const ownerDoc = editorView.dom.ownerDocument;
			const win = ownerDoc.defaultView ?? window;

			const cellAt = (x, y) => {
				let node = ownerDoc.elementFromPoint(x, y);
				while (node && node.nodeName !== 'TD' && node.nodeName !== 'TH')
				{
					if (node.classList && node.classList.contains('ProseMirror'))
					{
						return null;
					}

					node = node.parentNode;
				}

				return node instanceof HTMLElement ? node : null;
			};

			const fireMouse = (target, type, x, y) => {
				const event = new MouseEvent(type, {
					bubbles: true,
					cancelable: true,
					view: win,
					clientX: x,
					clientY: y,
					button: 0,
					buttons: type === 'mouseup' ? 0 : 1,
				});
				// The resize plugin's move handler bails on `!event.which`, and the
				// constructor can't set it — pin it for the held-button events.
				Object.defineProperty(event, 'which', { value: type === 'mouseup' ? 0 : 1 });
				target.dispatchEvent(event);
			};

			const endDrag = (x, y) => {
				engaged = false;
				fireMouse(win, 'mouseup', x, y);
			};

			const onTouchStart = (event) => {
				if (!editorView.editable || event.touches.length !== 1)
				{
					return;
				}

				const touch = event.touches[0];
				const cell = cellAt(touch.clientX, touch.clientY);
				if (!cell)
				{
					return;
				}

				const rect = cell.getBoundingClientRect();
				const nearRight = rect.right - touch.clientX <= TOUCH_RESIZE_TOLERANCE;
				const nearLeft = touch.clientX - rect.left <= TOUCH_RESIZE_TOLERANCE;
				if (!nearRight && !nearLeft)
				{
					return;
				}

				// Snap the arming move to the exact border so the plugin's small
				// handleWidth still catches it regardless of the finger's offset.
				const edgeX = nearRight ? rect.right : rect.left;
				fireMouse(cell, 'mousemove', edgeX, touch.clientY);
				// resize-cursor confirms the plugin armed a handle (e.g. not the last,
				// non-resizable column). If it did not, leave the touch to scroll.
				if (!editorView.dom.classList.contains('resize-cursor'))
				{
					return;
				}

				fireMouse(cell, 'mousedown', edgeX, touch.clientY);
				engaged = true;
				event.preventDefault();
			};

			const onTouchMove = (event) => {
				if (!engaged)
				{
					return;
				}

				// A second finger during the drag: commit at the last point and release,
				// so the column never freezes with the wrapper free to scroll under it.
				if (event.touches.length !== 1)
				{
					const first = event.touches[0];
					endDrag(first ? first.clientX : 0, first ? first.clientY : 0);
					return;
				}

				const touch = event.touches[0];
				// Keep the wrapper from scrolling while a column is being dragged.
				event.preventDefault();
				fireMouse(win, 'mousemove', touch.clientX, touch.clientY);
			};

			const onTouchEnd = (event) => {
				if (!engaged)
				{
					return;
				}

				const touch = event.changedTouches[0];
				endDrag(touch ? touch.clientX : 0, touch ? touch.clientY : 0);
			};

			const { dom } = editorView;
			dom.addEventListener('touchstart', onTouchStart, { passive: false });
			dom.addEventListener('touchmove', onTouchMove, { passive: false });
			dom.addEventListener('touchend', onTouchEnd);
			dom.addEventListener('touchcancel', onTouchEnd);

			return {
				destroy: () => {
					dom.removeEventListener('touchstart', onTouchStart);
					dom.removeEventListener('touchmove', onTouchMove);
					dom.removeEventListener('touchend', onTouchEnd);
					dom.removeEventListener('touchcancel', onTouchEnd);
				},
			};
		},
	});
}
// A table cell holds block content, so an inline asset node (image) must be wrapped in a paragraph.
function wrapAssetForCell(node)
{
	return INLINE_ASSET_NODE_TYPES.has(node?.type) ? { type: 'paragraph', content: [node] } : node;
}

function buildCellChildren(cell, h, cellNodeType)
{
	// Defensive access: fall back gracefully if marked internal API changes
	const rawText = (cell && typeof cell === 'object' && 'text' in cell) ? cell.text : '';
	const tokens = (cell && typeof cell === 'object' && 'tokens' in cell) ? cell.tokens : [];

	// Fast path: entire cell is a single enriched asset (most common case)
	const singleAsset = parseEnrichedAssetCell(rawText);
	if (singleAsset)
	{
		return [wrapAssetForCell(singleAsset)];
	}

	// Mixed content: scan for enriched assets within the cell text
	const assets = parseAllEnrichedAssets(rawText);
	if (assets.length === 0)
	{
		// No enriched assets: use standard inline token parsing
		return [{ type: 'paragraph', content: h.parseInline(tokens) }];
	}

	// Build children array: interleave text segments with asset nodes.
	// NOTE: text segments are inserted as plain text without inline parsing
	// (bold/italic/links). We don't have marked tokens for individual text
	// fragments between assets, and re-lexing substrings is unreliable.
	// TODO: if mixed content with formatting becomes a real use case, switch
	// to full re-lex via sharedMarked.lexer() or remark preprocessor.
	const children = [];
	let lastEnd = 0;

	for (const { match, start, end } of assets)
	{
		if (start > lastEnd)
		{
			const textBefore = rawText.slice(lastEnd, start).trim();
			if (textBefore.length > 0)
			{
				children.push({ type: 'paragraph', content: [{ type: 'text', text: textBefore }] });
			}
		}

		const attrs = {
			...parseAttrs(match.attrsRaw),
			label: match.label,
			url: match.url,
			isImage: match.isImage,
		};
		const nodeType = ASSET_TYPE_TO_NODE[attrs.type];
		if (nodeType)
		{
			children.push(wrapAssetForCell({
				type: nodeType,
				attrs: {
					fileId: Number(attrs.fileId),
					documentId: Number(attrs.documentId),
					name: attrs.name ?? attrs.label,
					size: attrs.size ? Number(attrs.size) : null,
					mimeType: attrs.mimeType ?? null,
				},
			}));
		}

		lastEnd = end;
	}

	if (lastEnd < rawText.length)
	{
		const textAfter = rawText.slice(lastEnd).trim();
		if (textAfter.length > 0)
		{
			children.push({ type: 'paragraph', content: [{ type: 'text', text: textAfter }] });
		}
	}

	return children.length > 0 ? children : [{ type: 'paragraph', content: [] }];
}

const CustomTable = Table.extend({
	addNodeView()
	{
		return ({ node }) => {
			const View = this.options.View;
			const cellMinWidth = this.options.cellMinWidth;

			return new View(node, cellMinWidth);
		};
	},
	addProseMirrorPlugins()
	{
		const plugins = [];

		if (this.options.resizable)
		{
			plugins.push(columnResizing({
				handleWidth: this.options.handleWidth,
				cellMinWidth: this.options.cellMinWidth,
				defaultCellMinWidth: this.options.cellMinWidth,
				View: this.options.View,
				lastColumnResizable: this.options.lastColumnResizable,
			}));
			plugins.push(createTableColwidthPlugin());
			plugins.push(createTableTouchResizePlugin());
		}

		plugins.push(tableEditing({
			allowTableNodeSelection: this.options.allowTableNodeSelection,
		}));

		return plugins;
	},
	parseMarkdown(token, h)
	{
		const rows = [];

		if (token.header)
		{
			const headerCells = [];
			token.header.forEach((cell) => {
				headerCells.push(h.createNode('tableHeader', {}, buildCellChildren(cell, h, 'tableHeader')));
			});
			rows.push(h.createNode('tableRow', {}, headerCells));
		}

		if (token.rows)
		{
			token.rows.forEach((row) => {
				const bodyCells = [];
				row.forEach((cell) => {
					bodyCells.push(h.createNode('tableCell', {}, buildCellChildren(cell, h, 'tableCell')));
				});
				rows.push(h.createNode('tableRow', {}, bodyCells));
			});
		}

		return h.createNode('table', undefined, rows);
	},
});

const backgroundColorAttribute = {
	default: null,
	parseHTML: (element) => element.getAttribute('data-background-color') || null,
	renderHTML: (attrs) => {
		if (!attrs.backgroundColor)
		{
			return {};
		}

		return {
			'data-background-color': attrs.backgroundColor,
			style: `background-color: ${attrs.backgroundColor};`,
		};
	},
};

const CustomTableCell = TableCell.extend({
	addAttributes()
	{
		return {
			...this.parent?.(),
			backgroundColor: backgroundColorAttribute,
		};
	},
});

const CustomTableHeader = TableHeader.extend({
	addAttributes()
	{
		return {
			...this.parent?.(),
			backgroundColor: backgroundColorAttribute,
		};
	},
});

export function createTableExtensions(): Object[]
{
	return [
		TableKit.configure({
			table: false,
			tableCell: false,
			tableHeader: false,
		}),
		CustomTable.configure({ resizable: true }),
		CustomTableCell,
		CustomTableHeader,
	];
}
