<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2;

use Bitrix\Bizproc\Internal\Access\AccessController;
use Bitrix\Bizproc\Internal\Access\Permission\PermissionDictionary;
use Bitrix\Bizproc\Internal\Container;
use Bitrix\Bizproc\Internal\Service\DelegationScopeValidator;
use Bitrix\Bizproc\Api\Enum\Template\WorkflowTemplateType;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Models\RightId;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Models\RightIdConverter;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Models\RightModel;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Structure\Entity\Template;
use Bitrix\Bizproc\Workflow\Template\Entity\WorkflowTemplateTable;
use Bitrix\UI\AccessRights\V2\Contract\AccessRightsBuilder\Provider;
use Bitrix\UI\AccessRights\V2\Dto\AccessRightsBuilder\UserGroupModelDto;

/**
 * ui.accessrights.v2 provider for the bizproc template ACL matrix. Pure UI layer: it never
 * persists (the write path is {@see \Bitrix\Bizproc\Public\Command\SaveRolePermissionsCommand}); it only
 * exposes the single template entity with its five rights and the roles with their matrix and access codes.
 *
 * Template variables are loaded only for the display path; the save/decode path does not query templates.
 */
final class AccessRightsProvider implements Provider
{
	public const ENTITY_ID = 'bizproc-template';

	private ?array $entities = null;
	private ?array $variablesMap = null;

	public function __construct(
		private readonly ?int $userId = null,
		private readonly bool $withVariables = true,
		private readonly DelegationScopeValidator $scopeValidator = new DelegationScopeValidator(),
	)
	{
	}

	public function loadEntities(): array
	{
		return $this->entities ??= [
			new Template($this->getVariablesMap(), $this->getAllSelectableByPermission()),
		];
	}

	/**
	 * @return UserGroupModelDto[]
	 */
	public function loadUserGroupModels(): array
	{
		$roles = Container::getAccessRepository()->getAllRoles();

		if ($roles->isEmpty())
		{
			return [];
		}

		// A configuring user sees every role; all other users see none.
		$roleIds = $this->scopeValidator->filterTouchableRoleIds($this->resolveUserId(), $roles->getEntityIds());
		if (empty($roleIds))
		{
			return [];
		}

		$touchable = array_fill_keys(array_map('intval', $roleIds), true);
		$permissionsByRole = $this->loadPermissionsByRole($roleIds);
		$accessCodesByRole = Container::getAccessRepository()->getAccessCodesByRoleIds($roleIds);

		$models = [];
		foreach ($roles as $role)
		{
			$roleId = (int)$role->getId();
			if (!isset($touchable[$roleId]))
			{
				continue;
			}

			$model = new UserGroupModelDto($roleId, (string)$role->getName());

			foreach ($accessCodesByRole[$roleId] ?? [] as $accessCode)
			{
				$model->addAccessCode($accessCode);
			}

			foreach ($permissionsByRole[$roleId] ?? [] as $permission)
			{
				$model->addAccessRightModel(
					new RightModel(self::ENTITY_ID, (string)$permission['id'], $permission['value']),
				);
			}

			$models[] = $model;
		}

		return $models;
	}

	private function resolveUserId(): int
	{
		return $this->userId ?? AccessController::getCurrent()->getUser()->getUserId();
	}

	public function getRightIdConverter(): RightIdConverter
	{
		return new RightIdConverter();
	}

	public function createRightModelByRightId(Provider\Models\RightId|RightId $id, mixed $value): ?RightModel
	{
		return new RightModel($id->entityId, $id->actionId, $value);
	}

	/**
	 * @param int[] $roleIds
	 * @return array<int, array<int, array{id: int, value: string}>> role id => permission cells
	 */
	private function loadPermissionsByRole(array $roleIds): array
	{
		$result = [];
		foreach (Container::getAccessRepository()->getPermissionsByRoleIds($roleIds) as $permission)
		{
			// The control layer speaks strings (template id, the "all" sentinel, toggler value);
			// the save path converts them back to int for the ORM.
			$result[(int)$permission->getRoleId()][] = [
				'id' => (int)$permission->getPermissionId(),
				'value' => (string)$permission->getValue(),
			];
		}

		return $result;
	}

	/**
	 * Per-multivariables-right flag whether the configuring user may pick "all".
	 *
	 * @return array<int, bool> permission id => user may pick "all"
	 */
	private function getAllSelectableByPermission(): array
	{
		if (!$this->withVariables || !$this->scopeValidator->canConfigure($this->resolveUserId()))
		{
			return [];
		}

		$map = [];
		foreach (array_keys(PermissionDictionary::getList()) as $permissionId)
		{
			$permissionId = (int)$permissionId;
			$descriptor = PermissionDictionary::getPermission((string)$permissionId);
			if (($descriptor['type'] ?? null) === PermissionDictionary::TYPE_MULTIVARIABLES)
			{
				$map[$permissionId] = true;
			}
		}

		return $map;
	}

	/**
	 * @return array<int, array<int, array{id: int, title: string}>>
	 */
	private function getVariablesMap(): array
	{
		if ($this->variablesMap !== null)
		{
			return $this->variablesMap;
		}

		$this->variablesMap = [];
		if (!$this->withVariables || !$this->scopeValidator->canConfigure($this->resolveUserId()))
		{
			return $this->variablesMap;
		}

		$templates = array_map(
			static fn (array $row): array => ['id' => (int)$row['ID'], 'title' => (string)$row['NAME']],
			WorkflowTemplateTable::getList([
				'select' => ['ID', 'NAME'],
				'filter' => [
					'=TYPE' => WorkflowTemplateType::Nodes->value,
					'=SYSTEM_CODE' => null,
				],
				'order' => ['ID' => 'ASC'],
			])->fetchAll(),
		);

		foreach (array_keys(PermissionDictionary::getList()) as $permissionId)
		{
			$descriptor = PermissionDictionary::getPermission((string)$permissionId);
			if (($descriptor['type'] ?? null) === PermissionDictionary::TYPE_MULTIVARIABLES)
			{
				$this->variablesMap[(int)$permissionId] = $templates;
			}
		}

		return $this->variablesMap;
	}
}
