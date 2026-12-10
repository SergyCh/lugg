<?php
namespace Luggar\DocGen\Dismissal;

use Bitrix\Main\Config\Option;
use Bitrix\Main\Loader;
use Bitrix\Main\UserTable;
use Bitrix\Iblock\PropertyTable;

/**
 * При увольнении сотрудника (ACTIVE: Y -> N) ищет его в списке «Замещение»
 * и присылает уведомление со ссылками на записи.
 *
 * Настройки модуля (b_option, module_id = luggar.docgen):
 *   subst_iblock_id     — ID списка «Замещение» (по умолчанию 49)
 *   subst_notify_users  — кому слать, ID через запятую (по умолчанию 1)
 *   subst_notify_empty  — Y: слать, даже если ничего не найдено
 *
 * Ручной запуск (Командная PHP-строка):
 *   \Bitrix\Main\Loader::includeModule('luggar.docgen');
 *   \Luggar\DocGen\Dismissal\SubstitutionChecker::run(123);
 */
class SubstitutionChecker
{
    const MODULE_ID = 'luggar.docgen';
    const USER_PROPERTY_TYPES = ['employee', 'UserID'];

    private static $wasActive = [];

    /* ---------- Настройки ---------- */

    public static function getIblockId()
    {
        return (int)Option::get(self::MODULE_ID, 'subst_iblock_id', 49);
    }

    public static function getNotifyUserIds()
    {
        $raw = Option::get(self::MODULE_ID, 'subst_notify_users', '1');
        return array_values(array_filter(array_map('intval', explode(',', $raw))));
    }

    public static function notifyIfEmpty()
    {
        return Option::get(self::MODULE_ID, 'subst_notify_empty', 'N') === 'Y';
    }

    /* ---------- Обработчики событий main ---------- */

    public static function onBeforeUserUpdate(&$fields)
    {
        if (!isset($fields['ID'], $fields['ACTIVE']) || $fields['ACTIVE'] !== 'N') {
            return;
        }
        $userId = (int)$fields['ID'];
        $row = UserTable::getRow([
            'select' => ['ACTIVE'],
            'filter' => ['=ID' => $userId],
        ]);
        if ($row && $row['ACTIVE'] === 'Y') {
            self::$wasActive[$userId] = true;
        }
    }

    public static function onAfterUserUpdate(&$fields)
    {
        $userId = (int)($fields['ID'] ?? 0);
        if (!$userId || empty(self::$wasActive[$userId])) {
            return;
        }
        unset(self::$wasActive[$userId]);

        if (empty($fields['RESULT'])) {
            return;
        }

        try {
            self::run($userId);
        } catch (\Throwable $e) {
            AddMessage2Log('SubstitutionChecker: ' . $e->getMessage(), self::MODULE_ID);
        }
    }

    /* ---------- Логика ---------- */

    public static function run($userId, array $notifyUserIds = null)
    {
        $userId = (int)$userId;
        $found = self::findElements($userId);

        if ($found || self::notifyIfEmpty()) {
            self::notify($userId, $found, $notifyUserIds ?: self::getNotifyUserIds());
        }
        return $found;
    }

    public static function findElements($userId)
    {
        Loader::includeModule('iblock');
        $iblockId = self::getIblockId();

        $props = PropertyTable::getList([
            'select' => ['ID', 'NAME'],
            'filter' => ['=IBLOCK_ID' => $iblockId, '@USER_TYPE' => self::USER_PROPERTY_TYPES],
        ])->fetchAll();
        if (!$props) {
            return [];
        }

        $propIds = [];
        $orFilter = ['LOGIC' => 'OR'];
        foreach ($props as $p) {
            $propIds[] = (int)$p['ID'];
            $orFilter[] = ['=PROPERTY_' . $p['ID'] => $userId];
        }

        $result = [];
        $res = \CIBlockElement::GetList(
            ['ID' => 'ASC'],
            ['IBLOCK_ID' => $iblockId, 'CHECK_PERMISSIONS' => 'N', $orFilter],
            false,
            false,
            ['ID', 'NAME', 'ACTIVE']
        );
        while ($el = $res->Fetch()) {
            $elId = (int)$el['ID'];
            if (isset($result[$elId])) {
                continue;
            }

            $fields = [];
            $pr = \CIBlockElement::GetProperty($iblockId, $elId, [], ['ID' => $propIds]);
            while ($pv = $pr->Fetch()) {
                $v = trim((string)$pv['VALUE']);
                if ($v === (string)$userId || $v === 'user_' . $userId || $v === 'U' . $userId) {
                    $fields[$pv['NAME']] = true;
                }
            }

            $result[$elId] = [
                'ID'     => $elId,
                'NAME'   => $el['NAME'],
                'ACTIVE' => $el['ACTIVE'],
                'FIELDS' => array_keys($fields),
            ];
        }

        return array_values($result);
    }

    private static function notify($userId, array $found, array $notifyUserIds)
    {
        if (!$notifyUserIds || !Loader::includeModule('im')) {
            return;
        }

        $user = UserTable::getRow([
            'select' => ['NAME', 'LAST_NAME', 'LOGIN'],
            'filter' => ['=ID' => $userId],
        ]);
        $name = $user ? trim($user['LAST_NAME'] . ' ' . $user['NAME']) : '';
        if ($name === '') {
            $name = $user['LOGIN'] ?? ('ID ' . $userId);
        }
        $who = "[USER={$userId}]{$name}[/USER]";

        if (!$found) {
            $text = "Уволен сотрудник {$who}. В списке «Замещение» не найден.";
        } else {
            $iblockId = self::getIblockId();
            $lines = [];
            foreach ($found as $i => $el) {
                $url = "/services/lists/{$iblockId}/element/0/{$el['ID']}/";
                $line = ($i + 1) . ". [URL={$url}]{$el['NAME']}[/URL]";
                if ($el['FIELDS']) {
                    $line .= ' — поле: ' . implode(', ', $el['FIELDS']);
                }
                if ($el['ACTIVE'] !== 'Y') {
                    $line .= ' (запись неактивна)';
                }
                $lines[] = $line;
            }
            $text = "Уволен сотрудник {$who}. Он указан в списке «Замещение» в процессах ("
                . count($found) . "):\n" . implode("\n", $lines);
        }

        foreach ($notifyUserIds as $toId) {
            \CIMNotify::Add([
                'TO_USER_ID'     => $toId,
                'FROM_USER_ID'   => 0,
                'NOTIFY_TYPE'    => IM_NOTIFY_SYSTEM,
                'NOTIFY_MODULE'  => 'im',
                'NOTIFY_EVENT'   => 'default',
                'NOTIFY_TAG'     => 'LUGGAR|DISMISSAL|' . $userId,
                'NOTIFY_MESSAGE' => $text,
            ]);
        }
    }
}
