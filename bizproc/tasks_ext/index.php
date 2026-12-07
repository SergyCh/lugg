<?php
require($_SERVER['DOCUMENT_ROOT'] . '/bitrix/header.php');

$APPLICATION->SetTitle('Мои задания — расширенный фильтр');

$APPLICATION->IncludeComponent(
	'luggar:bizproc.task.list.ext',
	'',
	[
		// Адрес карточки задания (#ID# - ID задания)
		'TASK_URL' => '/company/personal/bizproc/#ID#/',
		'PAGE_SIZE' => 50,
		// ID групп, которые видят задания всех сотрудников (админы видят всегда)
		'MANAGER_GROUPS' => [],
	]
);

require($_SERVER['DOCUMENT_ROOT'] . '/bitrix/footer.php');
