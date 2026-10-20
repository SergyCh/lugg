export default {
	input: './src/index.ts',
	output: {
		js: './dist/apache-superset-dashboard-demo.bundle.js',
		css: './dist/apache-superset-dashboard-demo.bundle.css',
	},
	namespace: 'BX.BIConnector.ApacheSuperset.Dashboard',
	minification: false,
	sourceMaps: false,
};
