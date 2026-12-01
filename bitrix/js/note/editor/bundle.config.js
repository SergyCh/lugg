const path = require('path');
const typescript = require('typescript');

const resolveTiptapPm = {
	name: 'resolve-tiptap-pm',
	resolveId(source)
	{
		if (!source.startsWith('@tiptap/pm/') || source.startsWith('@tiptap/pm/dist/'))
		{
			return null;
		}

		const moduleName = source.slice('@tiptap/pm/'.length);

		return path.resolve(__dirname, `node_modules/@tiptap/pm/dist/${moduleName}/index.js`);
	},
};

const resolveTiptapY = {
	name: 'resolve-tiptap-y',
	resolveId(source)
	{
		if (source === '@tiptap/y-tiptap')
		{
			return path.resolve(__dirname, 'node_modules/@tiptap/y-tiptap/dist/y-tiptap.js');
		}

		return null;
	},
};

const resolveMarked = {
	name: 'resolve-marked',
	resolveId(source)
	{
		if (source === 'marked')
		{
			return path.resolve(__dirname, 'node_modules/marked/lib/marked.esm.js');
		}

		return null;
	},
};

// Chef's JS entry mode does not transform imported TypeScript files.
const transformClipboardSerializer = {
	name: 'transform-clipboard-serializer',
	transform(source, id)
	{
		if (id !== path.resolve(__dirname, 'src/services/clipboard/plain-text-serializer.ts'))
		{
			return null;
		}

		const result = typescript.transpileModule(source, {
			fileName: id,
			reportDiagnostics: true,
			compilerOptions: {
				target: typescript.ScriptTarget.ES2017,
				module: typescript.ModuleKind.ESNext,
				sourceMap: true,
				inlineSources: true,
			},
		});
		for (const diagnostic of result.diagnostics ?? [])
		{
			if (diagnostic.category === typescript.DiagnosticCategory.Error)
			{
				this.error({
					message: `TS${diagnostic.code}: ${typescript.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`,
					id,
					pos: diagnostic.start,
				});
			}
		}

		return { code: result.outputText, map: JSON.parse(result.sourceMapText) };
	},
};

module.exports = {
	input: 'src/index.js',
	output: 'dist/editor.bundle.js',
	namespace: 'BX.Note.Editor',
	browserslist: true,
	plugins: {
		resolve: true,
		custom: [
			resolveTiptapPm,
			resolveTiptapY,
			resolveMarked,
			transformClipboardSerializer,
		],
	},
};
