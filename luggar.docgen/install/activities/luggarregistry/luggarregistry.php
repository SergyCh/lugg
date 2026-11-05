<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

/**
 * Активити «Сформировать реестр оплат».
 * Тонкая обёртка над \Luggar\DocGen\Registry\RegistryBuilder::build().
 * Исключения наружу не выбрасываются: результат и текст ошибки идут в выходные свойства.
 * Подробный ход работы пишется в журнал модуля (путь к нему указан в логе БП).
 */
class CBPLuggarRegistry extends CBPActivity
{
    public function __construct($name)
    {
        parent::__construct($name);

        $this->arProperties = [
            // входные
            'JsonData' => '',
            'Format' => 'excel',
            'PeriodText' => '',
            'docDate' => '',
            'approvalText' => '',
            'docNumber' => '',
            'DiskFolderId' => '',
            // выходные
            'FileId' => 0,
            'ExcelFileId' => 0,
            'WordFileId' => 0,
            'RowsCount' => 0,
            'TotalAmount' => 0,
            'ErrorText' => '',
        ];

        $this->SetPropertiesTypes([
            'FileId' => ['Type' => 'int'],
            'ExcelFileId' => ['Type' => 'int'],
            'WordFileId' => ['Type' => 'int'],
            'RowsCount' => ['Type' => 'int'],
            'TotalAmount' => ['Type' => 'double'],
            'ErrorText' => ['Type' => 'string'],
        ]);
    }

    public function Execute()
    {
        $moduleLoaded = false;
        $logPath = '';
        $runId = '';

        try {
            $moduleLoaded = \Bitrix\Main\Loader::includeModule('luggar.docgen');
            if (!$moduleLoaded) {
                // Журнал модуля недоступен, оставляем след в логе БП и в error_log PHP
                $message = 'Модуль luggar.docgen не установлен или не подключается';
                $this->WriteToTrackingService($message);
                @error_log('luggar.docgen activity: ' . $message);
                throw new \RuntimeException($message);
            }

            $runId = \Luggar\DocGen\Support\Logger::newRunId();
            \Luggar\DocGen\Support\Logger::setRunId($runId);
            $logPath = \Luggar\DocGen\Support\Logger::path();

            $documentId = $this->GetDocumentId(); // [модуль, сущность, ID элемента]
            $registryElementId = (int)($documentId[2] ?? 0);

            $json = $this->JsonData;
            $folderRaw = $this->DiskFolderId;

            $this->docDate = substr($this->docDate, 0, 10);

            \Luggar\DocGen\Support\Logger::info([
                'workflow' => $this->GetWorkflowInstanceId(),
                'activity' => $this->GetName(),
                'document' => $documentId,
                'json_type' => gettype($json),
                'json_length' => is_string($json) ? strlen($json) : null,
                'format' => $this->Format,
                'period_text' => $this->PeriodText,
                'period_date' => $this->docDate,
                'disk_folder_id' => $folderRaw,
            ], 'activity start');

            // Поле с несколькими значениями приходит массивом
            if (is_array($json)) {
                $values = array_values(array_filter($json, static function ($value) {
                    return is_scalar($value) && trim((string)$value) !== '';
                }));
                if (count($values) !== 1) {
                    throw new \RuntimeException(
                        'Поле с JSON содержит несколько значений (' . count($values) . '). Передайте одно текстовое поле.'
                    );
                }
                $json = $values[0];
            }

            $folderId = (int)trim(is_array($folderRaw) ? (string)reset($folderRaw) : (string)$folderRaw);

            $result = \Luggar\DocGen\Registry\RegistryBuilder::build(
                (string)$json,
                (string)$this->Format,
                (string)$this->PeriodText,
                (string)$this->docNumber,
                (string)$this->docDate,
 				(string)$this->approvalText,
                $registryElementId,
                $folderId,
                $runId
            );
        } catch (\Throwable $e) {
            if ($moduleLoaded) {
                \Luggar\DocGen\Support\Logger::exception($e, 'activity failed');
            }
            $result = [
                'FileId' => 0, 'ExcelFileId' => 0, 'WordFileId' => 0,
                'RowsCount' => 0, 'TotalAmount' => 0,
                'ErrorText' => $e->getMessage() . ($runId !== '' ? ' [ID запуска: ' . $runId . ']' : ''),
            ];
        }

        $this->FileId = (int)$result['FileId'];
        $this->ExcelFileId = (int)$result['ExcelFileId'];
        $this->WordFileId = (int)$result['WordFileId'];
        $this->RowsCount = (int)$result['RowsCount'];
        $this->TotalAmount = (float)$result['TotalAmount'];
        $this->ErrorText = (string)$result['ErrorText'];

        $this->WriteToTrackingService(
            ($this->ErrorText === ''
                ? 'Реестр сформирован: файл ' . $this->FileId . ', процессов ' . $this->RowsCount
                : 'Реестр не сформирован: ' . $this->ErrorText)
            . ($logPath !== '' ? '. Журнал: ' . $logPath : '')
        );

        return CBPActivityExecutionStatus::Closed;
    }

    public static function ValidateProperties($arTestProperties = [], ?CBPWorkflowTemplateUser $user = null)
    {
        $arErrors = [];

        if (empty($arTestProperties['JsonData'])) {
            $arErrors[] = [
                'code' => 'NotExist',
                'parameter' => 'JsonData',
                'message' => 'Укажите поле с JSON-списком процессов.',
            ];
        }

        $format = (string)($arTestProperties['Format'] ?? '');
        if ($format !== '' && strpos($format, '{=') === false && !in_array($format, ['excel', 'word', 'both'], true)) {
            $arErrors[] = [
                'code' => 'NotValid',
                'parameter' => 'Format',
                'message' => 'Формат: excel, word или both.',
            ];
        }

        $folder = trim((string)($arTestProperties['DiskFolderId'] ?? ''));
        if ($folder !== '' && strpos($folder, '{=') === false && !ctype_digit($folder)) {
            $arErrors[] = [
                'code' => 'NotValid',
                'parameter' => 'DiskFolderId',
                'message' => 'ID папки на Диске должен быть числом (или оставьте пустым, тогда берётся папка из настроек модуля).',
            ];
        }

        return array_merge($arErrors, parent::ValidateProperties($arTestProperties, $user));
    }

    public static function GetPropertiesDialog(
        $documentType,
        $activityName,
        $arWorkflowTemplate,
        $arWorkflowParameters,
        $arWorkflowVariables,
        $arCurrentValues = null,
        $formName = ''
    ) {
        $runtime = CBPRuntime::GetRuntime();

        $arMap = [
            'JsonData' => 'json_data',
            'Format' => 'format',
            'PeriodText' => 'period_text',
            'docNumber' => 'doc_number',
            'docDate' => 'doc_date',
            'approvalText' => 'approval_text',
            'DiskFolderId' => 'disk_folder_id',
        ];

        if (!is_array($arWorkflowParameters)) {
            $arWorkflowParameters = [];
        }
        if (!is_array($arWorkflowVariables)) {
            $arWorkflowVariables = [];
        }

        if (!is_array($arCurrentValues)) {
            $arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
            $arCurrentValues = [];
            foreach ($arMap as $propertyKey => $formKey) {
                $arCurrentValues[$formKey] = (is_array($arCurrentActivity['Properties'] ?? null)
                    && array_key_exists($propertyKey, $arCurrentActivity['Properties']))
                    ? $arCurrentActivity['Properties'][$propertyKey]
                    : '';
            }
        }

        return $runtime->ExecuteResourceFile(
            __FILE__,
            'properties_dialog.php',
            [
                'arCurrentValues' => $arCurrentValues,
                'formName' => $formName,
            ]
        );
    }

    public static function GetPropertiesDialogValues(
        $documentType,
        $activityName,
        &$arWorkflowTemplate,
        &$arWorkflowParameters,
        &$arWorkflowVariables,
        $arCurrentValues,
        &$arErrors
    ) {
        $arErrors = [];

        $arMap = [
            'json_data' => 'JsonData',
            'format' => 'Format',
            'period_text' => 'PeriodText',
            'doc_number' => 'docNumber',
            'doc_date' => 'docDate',
            'approval_text' => 'approvalText',
            'disk_folder_id' => 'DiskFolderId',
        ];

        $arProperties = [];
        foreach ($arMap as $formKey => $propertyKey) {
            $arProperties[$propertyKey] = $arCurrentValues[$formKey] ?? '';
        }

        $arErrors = self::ValidateProperties(
            $arProperties,
            new CBPWorkflowTemplateUser(CBPWorkflowTemplateUser::CurrentUser)
        );
        if (count($arErrors) > 0) {
            return false;
        }

        $arCurrentActivity = &CBPWorkflowTemplateLoader::FindActivityByName($arWorkflowTemplate, $activityName);
        $arCurrentActivity['Properties'] = $arProperties;

        return true;
    }
}
