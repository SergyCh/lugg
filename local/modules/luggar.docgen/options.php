<?php
use Bitrix\Main\Application;
use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;
use Luggar\DocGen\Settings\Settings;

/** @global CMain $APPLICATION */
/** @global CUser $USER */

$moduleId = 'luggar.docgen';

if (!$USER->IsAdmin()) {
    return;
}

Loader::includeModule($moduleId);

$definitions = Settings::definitions();
$request = Application::getInstance()->getContext()->getRequest();
$pageUrl = $APPLICATION->GetCurPage() . '?mid=' . urlencode($moduleId) . '&lang=' . LANGUAGE_ID;

if ($request->isPost() && $request->getPost('Update') !== null && check_bitrix_sessid()) {
    foreach ($definitions as $code => $definition) {
        $value = trim((string)$request->getPost($code));
        $isSecret = !empty($definition[2]);

        // Пустое секретное поле оставляет прежнее значение
        if ($isSecret && $value === '') {
            continue;
        }
        Option::set($moduleId, $code, $value);
    }
    LocalRedirect($pageUrl . '&saved=Y');
}

if ($request->get('saved') === 'Y') {
    CAdminMessage::ShowNote('Настройки сохранены');
}

$tabControl = new CAdminTabControl('luggarDocgenTabs', [
    ['DIV' => 'main', 'TAB' => 'Настройки', 'TITLE' => 'Настройки реестра оплат'],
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
    <?php $tabControl->Buttons(); ?>
    <input type="submit" name="Update" value="Сохранить" class="adm-btn-save">
    <?php $tabControl->End(); ?>
</form>
