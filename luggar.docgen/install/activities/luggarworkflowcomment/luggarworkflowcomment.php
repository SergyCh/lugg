<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Bizproc\FieldType;
use Bitrix\Main\Loader;

/**
 * Добавляет комментарий от имени сотрудника в запущенные БП другого документа
 * (по умолчанию элемента универсального списка). Комментарий появляется в карточке
 * процесса («Ход процесса» / слайдер задания), как если бы его написал сам сотрудник.
 *
 * @property-read int|string $ElementId
 * @property-read string $DocumentModule
 * @property-read string $DocumentEntity
 * @property-read string $TemplateId
 * @property-read mixed $AuthorId
 * @property-read string $Text
 */
class CBPLuggarWorkflowComment extends CBPActivity
{
	public function __construct($name)
	{
		parent::__construct($name);
		$this->arProperties = [
			'Title' => '',
			'ElementId' => null,
			'DocumentModule' => 'lists',
			'DocumentEntity' => 'BizprocDocument',
			'TemplateId' => '',
			'AuthorId' => null,
			'Text' => '',
			// return
			'CommentsAdded' => 0,
		];
		$this->SetPropertiesTypes([
			'CommentsAdded' => ['Type' => FieldType::INT],
		]);
	}

	public function Execute()
	{
		$this->CommentsAdded = 0;

		$elementId = (int)CBPHelper::flatten($this->ElementId)[0];
		$text = trim((string)$this->Text);
		$authorId = (int)CBPHelper::ExtractUsers($this->AuthorId, $this->GetDocumentId(), true);

		if ($elementId <= 0 || $text === '')
		{
			$this->WriteToTrackingService('Не указан элемент или пустой текст комментария', 0, CBPTrackingType::Error);
			return CBPActivityExecutionStatus::Closed;
		}
		if ($authorId <= 0)
		{
			$authorId = 1;
			$this->WriteToTrackingService('Автор не определён, комментарий будет от администратора (ID 1)');
		}
		if (!Loader::includeModule('forum'))
		{
			$this->WriteToTrackingService('Модуль forum не установлен', 0, CBPTrackingType::Error);
			return CBPActivityExecutionStatus::Closed;
		}

		$documentId = [
			$this->DocumentModule ?: 'lists',
			$this->DocumentEntity ?: 'BizprocDocument',
			$elementId,
		];
		$templateId = (int)$this->TemplateId;

		$states = CBPDocument::GetActiveStates($documentId);
		if (!$states)
		{
			$this->WriteToTrackingService("У элемента {$elementId} нет запущенных бизнес-процессов");
			return CBPActivityExecutionStatus::Closed;
		}

		$added = 0;
		foreach ($states as $workflowId => $state)
		{
			if ($templateId > 0 && (int)$state['TEMPLATE_ID'] !== $templateId)
			{
				continue;
			}
			try
			{
				if ($this->addComment((string)$workflowId, $authorId, $text))
				{
					$added++;
				}
			}
			catch (\Throwable $e)
			{
				// комментарий не должен ронять процесс реестра
				$this->WriteToTrackingService(
					"Процесс {$workflowId}: ошибка добавления комментария: " . $e->getMessage(),
					0,
					CBPTrackingType::Error
				);
			}
		}

		$this->CommentsAdded = $added;
		$this->WriteToTrackingService("Элемент {$elementId}: добавлено комментариев — {$added}");

		return CBPActivityExecutionStatus::Closed;
	}

	private function addComment(string $workflowId, int $authorId, string $text): bool
	{
		$forumId = self::getCommentsForumId();
		if ($forumId <= 0)
		{
			$this->WriteToTrackingService('Не найден форум для комментариев бизнес-процессов', 0, CBPTrackingType::Error);
			return false;
		}

		$entityId = self::getWorkflowIntId($workflowId);
		if ($entityId <= 0)
		{
			$this->WriteToTrackingService("Процесс {$workflowId}: не удалось получить числовой ID процесса для комментариев", 0, CBPTrackingType::Error);
			return false;
		}

		// Та же сущность, что использует карточка процесса (bizproc.workflow.info / задания)
		$feed = new \Bitrix\Forum\Comments\Feed(
			$forumId,
			[
				'type' => 'WF',
				'id' => $entityId,
				'xml_id' => 'WF_' . $workflowId,
			],
			$authorId
		);

		// Сотрудник может не быть участником процесса оплаты — разрешаем добавление явно
		if (method_exists($feed, 'setPermission'))
		{
			$feed->setPermission('M');
		}
		elseif (method_exists($feed->getEntity(), 'setPermission'))
		{
			$feed->getEntity()->setPermission($authorId, 'M');
		}

		$result = $feed->add([
			'POST_MESSAGE' => $text,
			'AUTHOR_ID' => $authorId,
		]);

		if (!$result)
		{
			$errors = [];
			foreach ($feed->getErrors() as $error)
			{
				$errors[] = $error->getMessage();
			}
			$this->WriteToTrackingService(
				"Процесс {$workflowId}: комментарий не добавлен. " . implode('; ', $errors),
				0,
				CBPTrackingType::Error
			);
			return false;
		}

		return true;
	}

	/** ID форума комментариев БП — в разных версиях bizproc API отличается. */
	private static function getCommentsForumId(): int
	{
		if (method_exists('CBPHelper', 'getForumId'))
		{
			return (int)CBPHelper::getForumId();
		}

		return (int)\Bitrix\Main\Config\Option::get('bizproc', 'forum_id', 0);
	}

	/** Числовой ID процесса (ENTITY_ID ветки комментариев) — в разных версиях bizproc API отличается. */
	private static function getWorkflowIntId(string $workflowId): int
	{
		if (method_exists('CBPStateService', 'getWorkflowIntegerId'))
		{
			return (int)CBPStateService::getWorkflowIntegerId($workflowId);
		}
		if (method_exists('CBPHelper', 'stringToInt'))
		{
			return (int)CBPHelper::stringToInt($workflowId);
		}

		return 0;
	}

	public static function ValidateProperties($arTestProperties = [], CBPWorkflowTemplateUser $user = null)
	{
		$errors = [];
		if (CBPHelper::isEmptyValue($arTestProperties['ElementId'] ?? null))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'ElementId', 'message' => 'Не указан ID элемента'];
		}
		if (CBPHelper::isEmptyValue($arTestProperties['Text'] ?? null))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'Text', 'message' => 'Не указан текст комментария'];
		}
		if (CBPHelper::isEmptyValue($arTestProperties['AuthorId'] ?? null))
		{
			$errors[] = ['code' => 'NotExist', 'parameter' => 'AuthorId', 'message' => 'Не указан автор комментария'];
		}

		return array_merge($errors, parent::ValidateProperties($arTestProperties, $user));
	}

	protected static function getPropertiesDialogMap(?array $documentType = null): array
	{
		return [
			'ElementId' => [
				'Name' => 'ID элемента',
				'FieldName' => 'element_id',
				'Type' => FieldType::INT,
				'Required' => true,
			],
			'AuthorId' => [
				'Name' => 'Автор комментария',
				'FieldName' => 'author_id',
				'Type' => FieldType::USER,
				'Required' => true,
				'Default' => '{=Document:CREATED_BY}',
			],
			'Text' => [
				'Name' => 'Текст комментария',
				'FieldName' => 'comment_text',
				'Type' => FieldType::TEXT,
				'Required' => true,
				'Description' => 'Поддерживается BB-код, например [URL=...]ссылка[/URL]',
			],
			'TemplateId' => [
				'Name' => 'ID шаблона БП (необязательно)',
				'FieldName' => 'template_id',
				'Type' => FieldType::INT,
				'Description' => 'Если пусто — комментарий во все запущенные процессы элемента',
			],
			'DocumentModule' => [
				'Name' => 'Модуль документа',
				'FieldName' => 'document_module',
				'Type' => FieldType::STRING,
				'Default' => 'lists',
			],
			'DocumentEntity' => [
				'Name' => 'Сущность документа',
				'FieldName' => 'document_entity',
				'Type' => FieldType::STRING,
				'Default' => 'BizprocDocument',
				'Description' => 'Для «Процессов в ленте новостей» — Bitrix\\Lists\\BizprocDocumentLists',
			],
		];
	}

	public static function GetPropertiesDialog($documentType, $activityName, $arWorkflowTemplate, $arWorkflowParameters, $arWorkflowVariables, $arCurrentValues = null, $formName = '', $popupWindow = null, $siteId = '')
	{
		$dialog = new \Bitrix\Bizproc\Activity\PropertiesDialog(__FILE__, [
			'documentType' => $documentType,
			'activityName' => $activityName,
			'workflowTemplate' => $arWorkflowTemplate,
			'workflowParameters' => $arWorkflowParameters,
			'workflowVariables' => $arWorkflowVariables,
			'currentValues' => $arCurrentValues,
			'formName' => $formName,
			'siteId' => $siteId,
		]);
		$dialog->setMap(static::getPropertiesDialogMap($documentType));

		return $dialog;
	}

	public static function GetPropertiesDialogValues($documentType, $activityName, &$arWorkflowTemplate, &$arWorkflowParameters, &$arWorkflowVariables, $arCurrentValues, &$errors)
	{
		$errors = [];
		$documentService = CBPRuntime::GetRuntime()->GetService('DocumentService');

		$properties = [];
		foreach (static::getPropertiesDialogMap($documentType) as $id => $field)
		{
			$properties[$id] = $documentService->GetFieldInputValue(
				$documentType,
				$field,
				$field['FieldName'],
				$arCurrentValues,
				$errors
			);
		}

		$errors = self::ValidateProperties($properties, new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser));
		if ($errors)
		{
			return false;
		}

		$activity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
		$activity['Properties'] = $properties;

		return true;
	}
}
