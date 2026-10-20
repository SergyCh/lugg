<?php

declare(strict_types=1);

namespace Bitrix\Crm\V2\Infrastructure\Rest\Documentation\Method;

use Bitrix\Crm\V2\Public\OwnerType;

final class DealUpdateMethodProvider extends AbstractItemWriteMethodProvider
{
	protected const ACTION_URI = 'crm.deal.update';
	protected const ENTITY_TYPE_ID = OwnerType::DEAL;
	protected const OPERATION = 'update';
}
