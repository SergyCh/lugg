import {JNChatBaseClassInterface} from '../../../types/common';

declare class DialogAiTaskPanel {
	ui: JNChatAiTaskPanel;

	on<T extends keyof AiTaskPanelEvents>(eventName: T, handler: AiTaskPanelEvents[T]): void;
	off<T extends keyof AiTaskPanelEvents>(eventName: T, handler: AiTaskPanelEvents[T]): void;
	once<T extends keyof AiTaskPanelEvents>(eventName: T, handler: AiTaskPanelEvents[T]): void;

	show(params: AiTaskPanelShowParams, options?: AiTaskPanelOptions): Promise<void> | void;
	hide(options?: AiTaskPanelOptions): Promise<void> | void;
	update(params: AiTaskPanelUpdateParams): void;
}

declare interface JNChatAiTaskPanel extends JNChatBaseClassInterface<AiTaskPanelEvents>
{
	on<T extends keyof AiTaskPanelEvents>(eventName: T, handler: AiTaskPanelEvents[T]): void;
	off<T extends keyof AiTaskPanelEvents>(eventName: T, handler: AiTaskPanelEvents[T]): void;
	once<T extends keyof AiTaskPanelEvents>(eventName: T, handler: AiTaskPanelEvents[T]): void;

	show(params: AiTaskPanelShowParams, options?: AiTaskPanelOptions): Promise<void>;
	hide(options?: AiTaskPanelOptions): Promise<void>;
	update(params: AiTaskPanelUpdateParams): void;
}

export type AiTaskPanelShowParams = {
	text: string,
	isClosable?: boolean,
	// Operation anchor correlating this panel with the autoTaskStatus pull:
	// single message -> source messageId; multiselect -> max(messageId).
	anchor?: number,
}

export type AiTaskPanelUpdateParams = {
	text?: string,
	isClosable?: boolean,
}

export type AiTaskPanelOptions = {
	animated?: boolean,
}

declare type AiTaskPanelEvents = {
	closeTap: () => any,
	tap: () => any,
}
