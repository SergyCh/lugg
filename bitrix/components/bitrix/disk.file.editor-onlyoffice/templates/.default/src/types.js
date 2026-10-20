import type OnlyOffice from "./onlyoffice";
import type { PresenceConfig } from 'disk.document-header';

export type WaitingOptions = {
	targetNode: HTMLElement,
	documentSession: DocumentSession,
	object: BaseObject,
	unifiedLinkMode: boolean,
};

export type CommonWarningOptions = {
	container: HTMLElement,
	targetNode: HTMLElement,
	title: string,
	fileName: string,
	description: string,
	linkToDownload: string,
	downloadSizeValue: string;
};

export type EditorOptions = {
	targetNode: HTMLElement,
	saveButtonNode: HTMLElement,
	cancelButtonNode: HTMLElement,
	editorNode: HTMLElement,
	headerContainerNode: ?HTMLElement,
	currentUser: User,
	editorWrapper: HTMLElement,
	documentSession: DocumentSession,
	linkToEdit: string,
	linkToView: string,
	linkToDownload: string,
	object: BaseObject,
	attachedObject: AttachedObject,
	editorJson: any,
	pullConfig: any,
	logoUrl: ?string,
	// the composition of the header, described by the server together with this page
	headerComposition: ?Object,
	sessionBoostOptions: ?SessionBoostOptions,
	promoShowImmediately: ?boolean,
	// the live roster of the header, as the server described it for this opening
	presenceConfig: ?PresenceConfig,
};

// The one-time automatic show of the widget of the boosts, as the component counts it.
export type SessionBoostOptions = {
	shouldShowButtonWidgetInstantly: boolean,
	optionParamsToControlButtonWidgetDisplay: {
		category: string,
		name: string,
	},
};

export type Context = {
	currentUser: User,
	documentSession: DocumentSession,
	object: BaseObject,
	attachedObject: AttachedObject,
}

export type DocumentSession = {
	id: number,
	hash: string,
}

export type DocumentSessionInfo = {
	contentStatus: ?number,
	wasFinallySaved: boolean,
}

export type BaseObject = {
	id: number,
	name: string,
	size: ?number,
	updatedBy: ?number,
	uniqueCode: ?string,
	docType: ?string,
}

export type AttachedObject = {
	id: ?number,
}

export type CommandOptions = {
	context: Context,
	onlyOffice: OnlyOffice,
}

export type User = {
	id: number,
	name: string,
	avatar: string,
	infoToken: string,
	onlineAt: ?number,
}

export type DocumentSavedMessage = {
	documentSession: DocumentSession,
	documentSessionInfo: DocumentSessionInfo,
	event: string,
}

export type ContentUpdatedMessage = {
	object: BaseObject,
	updatedBy: {
		infoToken: string,
	},
}