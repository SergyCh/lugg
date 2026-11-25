<?php

declare(strict_types=1);

namespace Bitrix\BizprocDesigner\Internal\Entity;

/**
 * Дефолтные id портов связи по конвенции нулевого индекса: первый выход блока — o0,
 * первый вход — i0. Применяются только как fallback к беспортовой связи (линейная цепочка,
 * где sourcePortId/targetPortId опущены). Число портов блока в общем случае НЕ ограничено
 * (например, динамические выходы SwitchNode), порты адресуются явным id из catalog.list —
 * эти константы не перечень портов, а лишь дефолт нулевого индекса, единый для прямого
 * (AiAssistantDraftConverterService) и обратного (AiAssistantWorkflowTemplateConverterService)
 * конвертеров.
 */
final class AgentPortDefault
{
	public const SOURCE_PORT_ID = 'o0';
	public const TARGET_PORT_ID = 'i0';
}
