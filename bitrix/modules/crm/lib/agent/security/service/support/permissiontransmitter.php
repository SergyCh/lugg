<?php

namespace Bitrix\Crm\Agent\Security\Service\Support;

use Bitrix\Crm\Security\Role\Model\EO_Role;
use Bitrix\Crm\Security\Role\Model\EO_RolePermission;

final class PermissionTransmitter
{
	public function __construct(
		private readonly EO_Role $fromRole,
		private readonly EO_Role $targetRole,
	)
	{
	}

	public function transmit(EO_RolePermission $permission): bool
	{
		if ($this->fromRole->getPermissions()?->has($permission))
		{
			$this->fromRole->removeFromPermissions($permission);
			$this->targetRole->addToPermissions($permission);

			$permission
				->setRole($this->targetRole)
			;

			return true;
		}

		return false;
	}
}
