<?php
use Bitrix\Main\Application;
use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;
use Bitrix\Main\UserTable;
use Luggar\DocGen\Settings\Settings;

/** @global CMain $APPLICATION */
/** @global CUser $USER */

$moduleId = 'luggar.docgen';

if (!$USER->IsAdmin()) {
    return;
}

Loader::includeModule($moduleId);
Loader::includeModule('iblock');

$definitions = Settings::definitions();
$request = Application::getInstance()->getContext()->getRequest();
$pageUrl = $APPLICATION->GetCurPage() . '?mid=' . urlencode($moduleId) . '&lang=' . LANGUAGE_ID;

if ($request->isPost() && $request->getPost('Update') !== null && check_bitrix_sessid()) {
    // --- Вкладка «Настройки» (реестр оплат) ---
    foreach ($definitions as $code => $definition) {
        $value = trim((string)$request->getPost($code));
        $isSecret = !empty($definition[2]);

        // Пустое секретное поле оставляет прежнее значение
        if ($isSecret && $value === '') {
            continue;
        }
        Option::set($moduleId, $code, $value);
    }

    // --- Вкладка «Увольнение» ---
    Option::set($moduleId, 'subst_iblock_id', (string)(int)$request->getPost('subst_iblock_id'));

    $notifyIds = array_unique(array_filter(array_map(
        'intval',
        preg_split('/[\s,;]+/', (string)$request->getPost('subst_notify_users'))
    )));
    Option::set($moduleId, 'subst_notify_users', implode(',', $notifyIds));

    foreach (['subst_notify_empty', 'subst_check_templates', 'subst_check_globals'] as $flag) {
        Option::set($moduleId, $flag, $request->getPost($flag) === 'Y' ? 'Y' : 'N');
    }

    // --- Вкладка «Чек-лист из поля задачи» ---
    $taskHtmlUf = trim((string)$request->getPost('task_html_uf'));
    Option::set($moduleId, 'task_html_uf', preg_match('/^UF_[A-Z0-9_]+$/', $taskHtmlUf) ? $taskHtmlUf : '');
    Option::set($moduleId, 'task_html_checklist_title', trim((string)$request->getPost('task_html_checklist_title')));

    // --- Вкладка «Совещания» ---
    Option::set($moduleId, 'mc_enabled', $request->getPost('mc_enabled') === 'Y' ? 'Y' : 'N');

    $mcSectionIds = array_unique(array_filter(array_map('intval', (array)$request->getPost('mc_section_ids'))));
    Option::set($moduleId, 'mc_section_ids', implode(',', $mcSectionIds));

    $mcOrganizerIds = array_unique(array_filter(array_map(
        'intval',
        preg_split('/[\s,;]+/', (string)$request->getPost('mc_organizer_ids'))
    )));
    Option::set($moduleId, 'mc_organizer_ids', implode(',', $mcOrganizerIds));

    Option::set($moduleId, 'mc_push_enabled', $request->getPost('mc_push_enabled') === 'Y' ? 'Y' : 'N');
    $mcPushTime = \Luggar\Docgen\MeetingConfirm\Settings::normalizeTime((string)$request->getPost('mc_push_time'));
    if ($mcPushTime !== null) {
        Option::set($moduleId, 'mc_push_time', $mcPushTime);
    }

    $mcLimits = [
        'mc_horizon_days' => [1, 30],
        'mc_snooze_minutes' => [0, 1440],
        'mc_recheck_minutes' => [1, 60],
    ];
    foreach ($mcLimits as $code => [$min, $max]) {
        $value = (int)$request->getPost($code);
        Option::set($moduleId, $code, (string)max($min, min($max, $value)));
    }

    $activeTab = (string)$request->getPost('luggarDocgenTabs_active_tab');
    LocalRedirect($pageUrl . '&saved=Y' . ($activeTab !== '' ? '&luggarDocgenTabs_active_tab=' . urlencode($activeTab) : ''));
}

if ($request->get('saved') === 'Y') {
    CAdminMessage::ShowNote('Настройки сохранены');
}

// --- Данные для вкладки «Увольнение» ---
$substIblockId = (int)Option::get($moduleId, 'subst_iblock_id', 49);
$substNotifyUsers = Option::get($moduleId, 'subst_notify_users', '1');
$substNotifyEmpty = Option::get($moduleId, 'subst_notify_empty', 'N');
$substCheckTemplates = Option::get($moduleId, 'subst_check_templates', 'Y');
$substCheckGlobals = Option::get($moduleId, 'subst_check_globals', 'Y');

$lists = [];
$res = CIBlock::GetList(['NAME' => 'ASC'], ['TYPE' => 'lists', 'CHECK_PERMISSIONS' => 'N']);
while ($ib = $res->Fetch()) {
    $lists[(int)$ib['ID']] = $ib['NAME'];
}

$notifyNames = [];
$ids = array_filter(array_map('intval', explode(',', $substNotifyUsers)));
if ($ids) {
    $uRes = UserTable::getList([
        'select' => ['ID', 'NAME', 'LAST_NAME', 'LOGIN', 'ACTIVE'],
        'filter' => ['@ID' => $ids],
    ]);
    while ($u = $uRes->fetch()) {
        $n = trim($u['LAST_NAME'] . ' ' . $u['NAME']);
        $notifyNames[] = ($n !== '' ? $n : $u['LOGIN']) . ' (' . $u['ID'] . ')'
            . ($u['ACTIVE'] !== 'Y' ? ' — неактивен!' : '');
    }
}

// --- Данные для вкладки «Чек-лист из поля задачи» ---
$taskHtmlUf = Option::get($moduleId, 'task_html_uf', '');
$taskChecklistTitle = Option::get($moduleId, 'task_html_checklist_title', 'Чек-лист из описания');

$taskUfOptions = [];
$ufRes = CUserTypeEntity::GetList(
    ['SORT' => 'ASC', 'FIELD_NAME' => 'ASC'],
    ['ENTITY_ID' => 'TASKS_TASK', 'LANG' => LANGUAGE_ID]
);
while ($uf = $ufRes->Fetch()) {
    if ($uf['MULTIPLE'] === 'Y') {
        continue; // множественные поля не подходят
    }
    $label = trim((string)($uf['EDIT_FORM_LABEL'] ?: $uf['LIST_COLUMN_LABEL']));
    $taskUfOptions[$uf['FIELD_NAME']] = ($label !== '' ? $label . ' ' : '')
        . '[' . $uf['FIELD_NAME'] . '] (' . $uf['USER_TYPE_ID'] . ')';
}

// --- Данные для вкладки «Совещания» ---
$mcEnabled = Option::get($moduleId, 'mc_enabled', 'Y');
$mcSectionIds = array_filter(array_map('intval', explode(',', Option::get($moduleId, 'mc_section_ids', ''))));
$mcOrganizerIdsRaw = Option::get($moduleId, 'mc_organizer_ids', '');
$mcHorizonDays = (int)Option::get($moduleId, 'mc_horizon_days', '3');
$mcSnoozeMinutes = (int)Option::get($moduleId, 'mc_snooze_minutes', '0');
$mcRecheckMinutes = (int)Option::get($moduleId, 'mc_recheck_minutes', '5');
$mcCalType = Option::get($moduleId, 'mc_cal_type', 'company_calendar') ?: 'company_calendar';
$mcPushEnabled = Option::get($moduleId, 'mc_push_enabled', 'Y');
$mcPushTime = Option::get($moduleId, 'mc_push_time', '08:30');
$mcPushLastDay = Option::get($moduleId, 'mc_push_last_day', '');

// Разделы (календари) компании
$mcSections = [];
if (Loader::includeModule('calendar')) {
    $sectRes = CCalendarSect::GetList([
        'arFilter' => ['CAL_TYPE' => $mcCalType, 'ACTIVE' => 'Y'],
        'checkPermissions' => false,
        'getPermissions' => false,
    ]);
    foreach ((array)$sectRes as $sect) {
        $mcSections[(int)$sect['ID']] = (string)$sect['NAME'];
    }
}

// Имена организаторов
$mcOrganizerNames = [];
$mcOrgIds = array_filter(array_map('intval', explode(',', $mcOrganizerIdsRaw)));
if ($mcOrgIds) {
    $uRes = UserTable::getList([
        'select' => ['ID', 'NAME', 'LAST_NAME', 'LOGIN', 'ACTIVE'],
        'filter' => ['@ID' => $mcOrgIds],
    ]);
    while ($u = $uRes->fetch()) {
        $n = trim($u['LAST_NAME'] . ' ' . $u['NAME']);
        $mcOrganizerNames[] = ($n !== '' ? $n : $u['LOGIN']) . ' (' . $u['ID'] . ')'
            . ($u['ACTIVE'] !== 'Y' ? ' — неактивен!' : '');
    }
}

$tabControl = new CAdminTabControl('luggarDocgenTabs', [
    ['DIV' => 'main', 'TAB' => 'Настройки', 'TITLE' => 'Настройки реестра оплат'],
    ['DIV' => 'dismissal', 'TAB' => 'Увольнение', 'TITLE' => 'Проверка списка «Замещение» при увольнении'],
    ['DIV' => 'tasks_checklist', 'TAB' => 'Чек-лист из поля задачи', 'TITLE' => 'Создание чек-листа задачи из HTML-поля'],
    ['DIV' => 'meeting_confirm', 'TAB' => 'Совещания', 'TITLE' => 'Окно подтверждения совещаний календаря компании'],
]);

$tabControl->Begin();
?>
<form method="post" action="<?= htmlspecialcharsbx($pageUrl) ?>">
    <?= bitrix_sessid_post() ?>

    <?php $tabControl->BeginNextTab(); ?>
    <?php foreach ($definitions as $code => $definition): ?>
        <?php
        $isSecret = !empty($definition[2]);
        $current = Settings::get($code);
        ?>
        <tr>
            <td width="40%">
                <?= htmlspecialcharsbx($definition[0]) ?>
                <br><small style="color:#777"><?= htmlspecialcharsbx($definition[1]) ?></small>
            </td>
            <td width="60%">
                <?php if ($isSecret): ?>
                    <input type="password" name="<?= htmlspecialcharsbx($code) ?>" value="" size="50"
                           autocomplete="new-password"
                           placeholder="<?= $current !== '' ? '(задано, оставьте пустым чтобы не менять)' : '' ?>">
                <?php else: ?>
                    <input type="text" name="<?= htmlspecialcharsbx($code) ?>"
                           value="<?= htmlspecialcharsbx($current) ?>" size="50">
                <?php endif; ?>
            </td>
        </tr>
    <?php endforeach; ?>

    <?php $tabControl->BeginNextTab(); ?>
    <tr>
        <td width="40%">
            Список «Замещение»
            <br><small style="color:#777">В каком списке искать уволенного сотрудника</small>
        </td>
        <td width="60%">
            <select name="subst_iblock_id">
                <option value="0">— не выбрано —</option>
                <?php foreach ($lists as $id => $name): ?>
                    <option value="<?= $id ?>"<?= $id === $substIblockId ? ' selected' : '' ?>>
                        [<?= $id ?>] <?= htmlspecialcharsbx($name) ?>
                    </option>
                <?php endforeach; ?>
            </select>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Кому отправлять уведомление
            <br><small style="color:#777">ID пользователей через запятую</small>
        </td>
        <td width="60%">
            <input type="text" name="subst_notify_users" value="<?= htmlspecialcharsbx($substNotifyUsers) ?>" size="50">
            <?php if ($notifyNames): ?>
                <br><small style="color:#777">Сейчас: <?= htmlspecialcharsbx(implode(', ', $notifyNames)) ?></small>
            <?php endif; ?>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Проверять шаблоны бизнес-процессов
            <br><small style="color:#777">Сотрудник указан прямо в шаблоне БП или робота: в действиях, параметрах, константах</small>
        </td>
        <td width="60%">
            <input type="checkbox" name="subst_check_templates" value="Y"<?= $substCheckTemplates === 'Y' ? ' checked' : '' ?>>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Проверять глобальные переменные и константы
        </td>
        <td width="60%">
            <input type="checkbox" name="subst_check_globals" value="Y"<?= $substCheckGlobals === 'Y' ? ' checked' : '' ?>>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Уведомлять, если ничего не найдено
            <br><small style="color:#777">Прислать сообщение, даже если сотрудника нет в списке</small>
        </td>
        <td width="60%">
            <input type="checkbox" name="subst_notify_empty" value="Y"<?= $substNotifyEmpty === 'Y' ? ' checked' : '' ?>>
        </td>
    </tr>

    <?php $tabControl->BeginNextTab(); ?>
    <tr>
        <td width="40%">
            Поле задачи с HTML
            <br><small style="color:#777">Из него берутся пункты чек-листа. Не выбрано — обработка выключена</small>
        </td>
        <td width="60%">
            <select name="task_html_uf">
                <option value="">— не выбрано —</option>
                <?php foreach ($taskUfOptions as $code => $name): ?>
                    <option value="<?= htmlspecialcharsbx($code) ?>"<?= $code === $taskHtmlUf ? ' selected' : '' ?>>
                        <?= htmlspecialcharsbx($name) ?>
                    </option>
                <?php endforeach; ?>
            </select>
            <?php if ($taskHtmlUf !== '' && !isset($taskUfOptions[$taskHtmlUf])): ?>
                <br><small style="color:#c00">Сохранённое поле <?= htmlspecialcharsbx($taskHtmlUf) ?> не найдено у задач</small>
            <?php endif; ?>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Название чек-листа
            <br><small style="color:#777">Под ним собираются пункты из поля; другие чек-листы задачи не затрагиваются</small>
        </td>
        <td width="60%">
            <input type="text" name="task_html_checklist_title" value="<?= htmlspecialcharsbx($taskChecklistTitle) ?>" size="50">
        </td>
    </tr>
    <tr>
        <td colspan="2">
            <?= BeginNote() ?>
            При создании задачи и при изменении выбранного поля пункты списков (&lt;li&gt;) или строки из поля
            переносятся в чек-лист. Отметки выполненных пунктов сохраняются, пункты, удалённые из поля, удаляются.
            <?= EndNote() ?>
        </td>
    </tr>

    <?php $tabControl->BeginNextTab(); ?>
    <tr>
        <td width="40%">
            Показывать окно
            <br><small style="color:#777">Окно со списком совещаний, на которые сотрудник не ответил</small>
        </td>
        <td width="60%">
            <input type="checkbox" name="mc_enabled" value="Y"<?= $mcEnabled === 'Y' ? ' checked' : '' ?>>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Календари компании
            <br><small style="color:#777">Ничего не выбрано — все календари компании. Несколько — с Ctrl</small>
        </td>
        <td width="60%">
            <?php if ($mcSections): ?>
                <select name="mc_section_ids[]" multiple size="<?= min(8, max(3, count($mcSections))) ?>">
                    <?php foreach ($mcSections as $id => $name): ?>
                        <option value="<?= $id ?>"<?= in_array($id, $mcSectionIds, true) ? ' selected' : '' ?>>
                            [<?= $id ?>] <?= htmlspecialcharsbx($name) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            <?php else: ?>
                <small style="color:#c00">Календари компании не найдены</small>
            <?php endif; ?>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Организаторы
            <br><small style="color:#777">ID пользователей через запятую. Пусто — события любого организатора</small>
        </td>
        <td width="60%">
            <input type="text" name="mc_organizer_ids" value="<?= htmlspecialcharsbx($mcOrganizerIdsRaw) ?>" size="50">
            <?php if ($mcOrganizerNames): ?>
                <br><small style="color:#777">Сейчас: <?= htmlspecialcharsbx(implode(', ', $mcOrganizerNames)) ?></small>
            <?php endif; ?>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Горизонт, рабочих дней
            <br><small style="color:#777">Совещания до конца N-го рабочего дня после сегодняшнего (1–30)</small>
        </td>
        <td width="60%">
            <input type="number" name="mc_horizon_days" value="<?= $mcHorizonDays ?>" min="1" max="30">
        </td>
    </tr>
    <tr>
        <td width="40%">
            Повторный показ после закрытия, минут
            <br><small style="color:#777">0 — при следующей загрузке страницы</small>
        </td>
        <td width="60%">
            <input type="number" name="mc_snooze_minutes" value="<?= $mcSnoozeMinutes ?>" min="0" max="1440">
        </td>
    </tr>
    <tr>
        <td width="40%">
            Проверка новых приглашений, минут
            <br><small style="color:#777">Как часто проверять сервер, если неотвеченных совещаний нет (1–60)</small>
        </td>
        <td width="60%">
            <input type="number" name="mc_recheck_minutes" value="<?= $mcRecheckMinutes ?>" min="1" max="60">
        </td>
    </tr>
    <tr class="heading">
        <td colspan="2">Утреннее уведомление в мобильное и десктоп-приложение</td>
    </tr>
    <tr>
        <td width="40%">
            Отправлять уведомление
            <br><small style="color:#777">Один раз в рабочий день: о сегодняшних совещаниях без ответа, с кнопками «Приду / Не приду»</small>
        </td>
        <td width="60%">
            <input type="checkbox" name="mc_push_enabled" value="Y"<?= $mcPushEnabled === 'Y' ? ' checked' : '' ?>>
        </td>
    </tr>
    <tr>
        <td width="40%">
            Время отправки
            <br><small style="color:#777">ЧЧ:ММ. Совещания, начавшиеся раньше, не попадают в рассылку</small>
        </td>
        <td width="60%">
            <input type="time" name="mc_push_time" value="<?= htmlspecialcharsbx($mcPushTime) ?>">
            <?php if ($mcPushLastDay !== ''): ?>
                <br><small style="color:#777">Последняя рассылка: <?= htmlspecialcharsbx(date('d.m.Y', strtotime($mcPushLastDay))) ?></small>
            <?php endif; ?>
        </td>
    </tr>
    <tr>
        <td colspan="2">
            <?= BeginNote() ?>
            В окно попадают совещания из календаря компании, куда сотрудник приглашён участником и ещё не ответил.
            Выходные и праздники берутся из настроек модуля «Календарь». Совещания на сегодня и ближайший рабочий день выделяются.
            <?= EndNote() ?>
        </td>
    </tr>

    <?php $tabControl->Buttons(); ?>
    <input type="submit" name="Update" value="Сохранить" class="adm-btn-save">
    <?php $tabControl->End(); ?>
</form>
