/** Normalized presentation of a field, `FieldType::normalizeProperty`: what `renderControl` is given. */
export type TestRunFieldProperty = {
	Id: string | null;
	Type: string | null;
	BaseType: string | null;
	Name: string | null;
	Description: string | null;
	Multiple: boolean;
	Required: boolean;
	Options: mixed;
	Settings: { [string]: mixed } | null;
	Default: mixed;
};

/** A node the field is referred to by, an entry of `FieldDescription::usedIn`. */
export type TestRunFieldUsage = {
	blockId: string;
	title: string;
};

/**
 * One field of the form, `Dto\FieldDescription`. `lastValue` and `usedIn` are declared by the server and
 * stay empty until the sources filling them are supported.
 */
export type TestRunField = {
	name: string;
	title: string;
	property: TestRunFieldProperty;
	lastValue: mixed;
	usedIn: TestRunFieldUsage[];
};

export type TestRunDocumentSource = 'create' | 'select' | 'none';

/**
 * Where the document of the run comes from, `RunForm::toArray()['document']`. `source` is the one offered by
 * default; `createFields` come only with `canCreate`, `selector` only with `canSelect`.
 */
export type TestRunDocument = {
	source: TestRunDocumentSource,
	canCreate: boolean,
	canSelect: boolean,
	createFields: TestRunField[],
	selector: { entityId: string } | null,
};

/** The form of a run, `Dto\RunForm::toArray()`. */
export type RunForm = {
	draftId: number;
	draftRevision: number;
	trigger: {
		blockId: string,
		title: string,
	};
	returnFields: TestRunField[];
	/** Document type of the trigger, three parts: the controls of the forms are rendered by it. */
	documentType: string[];
	document: TestRunDocument;
};

/**
 * The run the user has open on the template: `Dto\ActiveRun::toArray()` plus the `documentUrl` built by
 * the controller. `documentId` is the three parts of the identifier of bizproc, `startTime` is unix
 * seconds. The documentless type has no address of its own, so the url is shown nowhere.
 */
export type ActiveRun = {
	sessionId: number;
	workflowId: string | null;
	documentId: string[];
	blockId: string;
	draftId: number;
	startTime: number;
	documentUrl: string | null;
};

/** Answer of `TestRun.start`: the session to watch and the document the run went on. */
export type StartedRun = {
	sessionId: number;
	workflowId: string | null;
	documentId: string[];
	documentUrl: string | null;
};

/** The document of the run as `start` takes it: fields of a new one or the id of an existing one. */
export type TestRunDocumentPayload =
	| { source: 'create', fields: { [fieldName: string]: mixed } }
	| { source: 'select', documentId: string | number | null }
;

/**
 * What the dialog sends to start a run. Values are keyed by the name of the output and go as the control
 * of the field gave them: normalizing them is the business of the server. The document-less type sends
 * no document.
 */
export type StartTestRunPayload = {
	blockId: string;
	draftId: number;
	draftRevision: number;
	values: { [fieldName: string]: mixed };
	document?: TestRunDocumentPayload;
};
