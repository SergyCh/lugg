export type FeatureCodeType =
	'aiAssistant' | 'complexNodeConnections' | 'debugBar' | 'dataTables' | 'externalAiAgent' | 'expressionBuilder'
;

export const FeatureCode: Record<string, FeatureCodeType> = Object.freeze({
	aiAssistant: 'aiAssistant',
	complexNodeConnections: 'complexNodeConnections',
	debugBar: 'debugBar',
	dataTables: 'dataTables',
	externalAiAgent: 'externalAiAgent',
	expressionBuilder: 'expressionBuilder',
});
