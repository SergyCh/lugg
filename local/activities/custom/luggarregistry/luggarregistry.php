<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

/**
 * Активити «Сформировать реестр оплат».
 * Тонкая обёртка над \Luggar\DocGen\Registry\RegistryBuilder::build().
 * Исключения наружу не выбрасываются: результат и текст ошибки идут в выходные свойства.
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
            'DiskFolderId' => ['Type' => 'string'],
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
        try {
            if (!\Bitrix\Main\Loader::includeModule('luggar.docgen')) {
                throw new \RuntimeException('Модуль luggar.docgen не установлен');
            }

            $documentId = $this->GetDocumentId(); // [модуль, сущность, ID элемента]
            $registryElementId = (int)($documentId[2] ?? 0);

            $result = \Luggar\DocGen\Registry\RegistryBuilder::build(
                (string)$this->JsonData,
                (string)$this->Format,
                (string)$this->PeriodText,
                $registryElementId,
                (string)$this->DiskFolderId
            );
        } catch (\Throwable $e) {
            $result = [
                'FileId' => 0, 'ExcelFileId' => 0, 'WordFileId' => 0,
                'RowsCount' => 0, 'TotalAmount' => 0, 'ErrorText' => $e->getMessage(),
            ];
        }

        $this->FileId = (int)$result['FileId'];
        $this->ExcelFileId = (int)$result['ExcelFileId'];
        $this->WordFileId = (int)$result['WordFileId'];
        $this->RowsCount = (int)$result['RowsCount'];
        $this->TotalAmount = (float)$result['TotalAmount'];
        $this->ErrorText = (string)$result['ErrorText'];

        $this->WriteToTrackingService(
            $this->ErrorText === ''
                ? 'Реестр сформирован: файл ' . $this->FileId . ', процессов ' . $this->RowsCount
                : 'Реестр не сформирован: ' . $this->ErrorText
        );

        return CBPActivityExecutionStatus::Closed;
    }

    public static function ValidateProperties($arTestProperties = [], CBPWorkflowTemplateUser $user = null)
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

        $diskFolderId = (string)($arTestProperties['DiskFolderId'] ?? '');
        if ($diskFolderId !== '' && strpos($diskFolderId, '{=') === false && !ctype_digit($diskFolderId)) {
            $arErrors[] = [
                'code' => 'NotValid',
                'parameter' => 'DiskFolderId',
                'message' => 'ID папки на Диске должен быть числом.',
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