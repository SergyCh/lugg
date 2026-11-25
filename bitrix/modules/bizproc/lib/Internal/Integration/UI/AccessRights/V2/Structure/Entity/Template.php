<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Structure\Entity;

use Bitrix\Bizproc\Internal\Access\Permission\PermissionDictionary;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\AccessRightsProvider;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Control\MultiVariables;
use Bitrix\Bizproc\Internal\Integration\UI\AccessRights\V2\Structure\Action\TemplateAction;
use Bitrix\Main\Localization\Loc;
use Bitrix\UI\AccessRights\V2\Contract\AccessRightsBuilder\Provider\Structure\Entity;
use Bitrix\UI\AccessRights\V2\Control\Toggler;
use Bitrix\UI\AccessRights\V2\Control\Value\MultiVariable;
use Bitrix\UI\AccessRights\V2\Dto\AccessRightsBuilder\PermissionDto;

/**
 * The single «workflow template» entity of the rights matrix: five permissions where CREATE and
 * CONFIGURE_RIGHTS are togglers and EDIT / PUBLISH / DELETE are multivariables over the template scope.
 */
final class Template implements Entity
{
	/**
	 * @param array<int, array<int, array{id: int, title: string}>> $variablesByPermission permission id => templates
	 * @param array<int, bool> $allSelectableByPermission permission id => configuring user may pick "all"
	 */
	public function __construct(
		private readonly array $variablesByPermission = [],
		private readonly array $allSelectableByPermission = [],
	)
	{
	}

	public function getId(): string
	{
		return AccessRightsProvider::ENTITY_ID;
	}

	public function getTitle(): string
	{
		return (string)Loc::getMessage('BIZPROC_ACCESS_ENTITY_TEMPLATE_TITLE');
	}

	/**
	 * @return PermissionDto[]
	 */
	public function getPermissions(): array
	{
		$permissions = [];
		foreach (array_keys(PermissionDictionary::getList()) as $permissionId)
		{
			$permissionId = (int)$permissionId;
			$descriptor = PermissionDictionary::getPermission((string)$permissionId);

			$action = new TemplateAction(
				(string)$permissionId,
				(string)($descriptor['title'] ?? ''),
				(string)($descriptor['hint'] ?? ''),
			);

			$permissions[] = new PermissionDto($action, $this->createControl($permissionId, $descriptor));
		}

		return $permissions;
	}

	private function createControl(int $permissionId, array $descriptor)
	{
		if (($descriptor['type'] ?? null) === PermissionDictionary::TYPE_TOGGLER)
		{
			return (new Toggler((string)PermissionDictionary::VALUE_YES, (string)PermissionDictionary::VALUE_NO))
				->default((string)PermissionDictionary::VALUE_NO)
				->nothingSelected((string)PermissionDictionary::VALUE_NO)
				->empty((string)PermissionDictionary::VALUE_NO)
			;
		}

		$variables = [];
		foreach ($this->variablesByPermission[$permissionId] ?? [] as $template)
		{
			$variables[] = new MultiVariable((string)$template['title'], (string)$template['id']);
		}

		$allSelectable = $this->allSelectableByPermission[$permissionId] ?? false;
		$control = (new MultiVariables())
			->variables($variables)
			->enableSearch(true)
		;

		if ($allSelectable)
		{
			$control->allSelectedCode((string)PermissionDictionary::VALUE_VARIATION_ALL);
		}

		return $control;
	}
}
