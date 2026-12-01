export type FeatureCodeType =
	'aiAssistant'
	| 'complexNodeConnections'
	| 'debugBar'
	| 'dataTables'
	| 'externalAiAgent'
	| 'expressionBuilder'
	| 'readableExpressions'
	| 'lastRunValues'
	| 'versionHistory'
	| 'templateEditLock'
	| 'pilotPublication'
	| 'templateNotes'
	| 'rulesSummary'
	| 'nodeFilter'
	| 'processData'
	| 'testRun'
	| 'componentLibrary'
	| 'poolNode'
	| 'nodeErrorHandling'
	| 'fieldsFramework'
;

export const FeatureCode: Record<string, FeatureCodeType> = Object.freeze({
	aiAssistant: 'aiAssistant',
	complexNodeConnections: 'complexNodeConnections',
	debugBar: 'debugBar',
	dataTables: 'dataTables',
	externalAiAgent: 'externalAiAgent',
	expressionBuilder: 'expressionBuilder',
	readableExpressions: 'readableExpressions',
	lastRunValues: 'lastRunValues',
	versionHistory: 'versionHistory',
	templateEditLock: 'templateEditLock',
	pilotPublication: 'pilotPublication',
	templateNotes: 'templateNotes',
	rulesSummary: 'rulesSummary',
	nodeFilter: 'nodeFilter',
	processData: 'processData',
	testRun: 'testRun',
	componentLibrary: 'componentLibrary',
	poolNode: 'poolNode',
	nodeErrorHandling: 'nodeErrorHandling',
	fieldsFramework: 'fieldsFramework',
});
