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

$tabControl = new CAdminTabControl('luggarDocgenTabs', [
    ['DIV' => 'main', 'TAB' => 'Настройки', 'TITLE' => 'Настройки реестра оплат'],
    ['DIV' => 'dismissal', 'TAB' => 'Увольнение', 'TITLE' => 'Проверка списка «Замещение» при увольнении'],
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

    <?php $tabControl->Buttons(); ?>
    <input type="submit" name="Update" value="Сохранить" class="adm-btn-save">
    <?php $tabControl->End(); ?>
</form>
