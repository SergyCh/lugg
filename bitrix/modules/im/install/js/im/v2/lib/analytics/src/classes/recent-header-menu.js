import { sendData } from 'ui.analytics';

import { Core } from 'im.v2.application.core';
import { ChatType, type ChatTypeItem } from 'im.v2.const';

import { AnalyticsCategory, AnalyticsTool, AnalyticsEvent, AnalyticsSection } from '../const';
import { getLayoutName } from '../helpers/get-layout-name';

type AnalyticsEventItem = $Values<typeof AnalyticsEvent>;

export class RecentHeaderMenu
{
	onOpenUnreadMode(): void
	{
		this.#sendListData(ChatType.chat, AnalyticsEvent.openUnreadMode);
	}

	onReadAllChats(): void
	{
		this.#sendListData(ChatType.chat, AnalyticsEvent.readAllChats);
	}

	onOpenTasksUnreadMode(): void
	{
		this.#sendListData(ChatType.tasks, AnalyticsEvent.openUnreadMode);
	}

	onReadAllTaskChats(): void
	{
		this.#sendListData(ChatType.tasks, AnalyticsEvent.readAllChats);
	}

	onOpenProjectUnreadMode(): void
	{
		this.#sendSectionData(AnalyticsEvent.openUnreadMode, AnalyticsSection.project);
	}

	onReadAllProjectChats(): void
	{
		this.#sendSectionData(AnalyticsEvent.readAllChats, AnalyticsSection.project);
	}

	onOpenProjectTabUnreadMode(): void
	{
		this.#sendSectionData(AnalyticsEvent.openUnreadMode, AnalyticsSection.projectTab);
	}

	onReadAllProjectTabChats(): void
	{
		this.#sendSectionData(AnalyticsEvent.readAllChats, AnalyticsSection.projectTab);
	}

	#sendListData(type: ChatTypeItem, event: AnalyticsEventItem): void
	{
		const currentLayout = getLayoutName(Core.getStore().getters['application/getLayout'].name);

		this.#sendData({
			type,
			c_section: `${currentLayout}_tab`,
			event,
		});
	}

	#sendSectionData(event: AnalyticsEventItem, section: string): void
	{
		this.#sendData({
			c_section: section,
			event,
		});
	}

	#sendData(params: { event: AnalyticsEventItem, c_section: string, type?: ChatTypeItem }): void
	{
		sendData({
			tool: AnalyticsTool.im,
			category: AnalyticsCategory.messenger,
			...params,
		});
	}
}
