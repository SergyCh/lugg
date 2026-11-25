<?php

declare(strict_types=1);

namespace Bitrix\Crm\Integration\Imbot;

use Bitrix\Crm\Copilot\CallAssessment\BiReportButton;
use Bitrix\Crm\Copilot\CallAssessment\Summary\SettingsRepository;
use Bitrix\Crm\Integration\AI\AIManager;
use Bitrix\Crm\Security\Role\Model\RolePermissionTable;
use Bitrix\Crm\Security\Role\Model\RoleRelationTable;
use Bitrix\Crm\Security\Role\RoleRelationHelper;
use Bitrix\Crm\Service\UserPermissions;
use Bitrix\Im\Bot;
use Bitrix\Im\Bot\Keyboard;
use Bitrix\ImBot\Bot\Base;
use Bitrix\Main\Loader;
use Bitrix\Main\Localization\Loc;
use Bitrix\Main\UserAccessTable;
use Bitrix\Main\UserTable;

final class CallScoringV2SummaryBot extends Base
{
	public const BOT_CODE = 'crm_call_scoring_v2_summary';
	public const MODULE_ID = 'crm';

	public static function register(array $params = []): int
	{
		if (!Loader::includeModule('im') || !Loader::includeModule('imbot'))
		{
			return 0;
		}

		$botId = self::getBotId();
		if ($botId > 0)
		{
			return $botId;
		}

		$registered = Bot::register([
			'CODE' => self::BOT_CODE,
			'TYPE' => Bot::TYPE_BOT,
			'MODULE_ID' => self::MODULE_ID,
			'CLASS' => self::class,
			'HIDDEN' => 'Y',
			'INSTALL_TYPE' => Bot::INSTALL_TYPE_SILENT,
			'METHOD_MESSAGE_ADD' => 'onMessageAdd',
			'METHOD_WELCOME_MESSAGE' => 'onChatStart',
			'METHOD_BOT_DELETE' => 'onBotDelete',
			'PROPERTIES' => [
				'NAME' => Loc::getMessage('CRM_CALL_SCORING_V2_SUMMARY_BOT_NAME'),
				'WORK_POSITION' => Loc::getMessage('CRM_CALL_SCORING_V2_SUMMARY_BOT_WORK_POSITION'),
				'COLOR' => 'AZURE',
			],
		]);

		if ($registered > 0)
		{
			self::setBotId($registered);
			(new self())->seedRecipientsIfEmpty();

			return $registered;
		}

		return 0;
	}

	public static function unRegister(): bool
	{
		if (!Loader::includeModule('im'))
		{
			return false;
		}

		$botId = self::getBotId();
		if ($botId <= 0)
		{
			return true;
		}

		return Bot::unRegister([
			'BOT_ID'    => $botId,
			'MODULE_ID' => self::MODULE_ID,
		]);
	}

	public static function onChatStart($dialogId, $joinFields): bool
	{
		return true;
	}

	public static function onMessageAdd($messageId, $messageFields): bool
	{
		return true;
	}

	/** @var int[]|null memoized per instance to avoid re-reading the option in tight loops */
	private ?array $allowedUserIdsCache = null;

	/**
	 * @return int[]
	 */
	public function getAllowedUserIds(): array
	{
		return $this->allowedUserIdsCache ??= (new SettingsRepository())->load()->recipientUserIds;
	}

	public function isAllowedUserId(int $userId): bool
	{
		return in_array($userId, $this->getAllowedUserIds(), true);
	}

	/**
	 * Contract: after ensureRegistered() > 0 the `im` module is guaranteed loaded.
	 */
	public function ensureRegistered(): int
	{
		if (!AIManager::isCallScoringV2Enabled())
		{
			return 0;
		}

		if (!Loader::includeModule('im'))
		{
			return 0;
		}

		$botId = self::getBotId();
		if ($botId > 0)
		{
			return $botId;
		}

		return self::register();
	}

	public function notify(int $userId, string $message, ?Keyboard $keyboard = null): ?int
	{
		if ($userId <= 0 || $message === '')
		{
			return null;
		}

		$botId = $this->ensureRegistered();
		if ($botId <= 0)
		{
			return null;
		}

		if (!$this->isAllowedUserId($userId))
		{
			return null;
		}

		return $this->sendOne($botId, $userId, $message, $keyboard);
	}

	public function notifyManager(int $managerUserId, string $message, ?Keyboard $keyboard = null): ?int
	{
		if ($managerUserId <= 0 || $message === '')
		{
			return null;
		}

		$botId = $this->ensureRegistered();
		if ($botId <= 0)
		{
			return null;
		}

		return $this->sendOne($botId, $managerUserId, $message, $keyboard);
	}

	/**
	 * @param int[] $excludeUserIds recipients to skip; values coerced to int, duplicates and order ignored
	 */
	public function broadcast(string $message, ?Keyboard $keyboard = null, array $excludeUserIds = []): int
	{
		$botId = $this->ensureRegistered();
		if ($botId <= 0)
		{
			return 0;
		}

		$allowedUserIds = $this->getAllowedUserIds();
		if (empty($allowedUserIds) || $message === '')
		{
			return 0;
		}

		$recipients = self::filterRecipients($allowedUserIds, $excludeUserIds);

		$sent = 0;
		foreach ($recipients as $userId)
		{
			if ($this->sendOne($botId, $userId, $message, $keyboard) !== null)
			{
				$sent++;
			}
		}

		return $sent;
	}

	/**
	 * @param int[] $allowedUserIds
	 * @param int[] $excludeUserIds recipients to skip; values coerced to int, duplicates and order ignored
	 * @return int[] allowed recipients without the excluded ones, keys reset to a plain list
	 */
	private static function filterRecipients(array $allowedUserIds, array $excludeUserIds): array
	{
		$excluded = array_flip(array_map('intval', $excludeUserIds));

		return array_values(array_filter(
			$allowedUserIds,
			static fn(int $userId) => !isset($excluded[$userId]),
		));
	}

	private function sendOne(int $botId, int $userId, string $message, ?Keyboard $keyboard): ?int
	{
		$fields = [
			'DIALOG_ID' => (string)$userId,
			'MESSAGE'   => $message,
		];
		if ($keyboard !== null)
		{
			$fields['KEYBOARD'] = $keyboard;
		}

		$result = Bot::addMessage(
			['BOT_ID' => $botId, 'MODULE_ID' => self::MODULE_ID],
			$fields,
		);

		return is_int($result) && $result > 0 ? $result : null;
	}

	public function buildDefaultKeyboard(): ?Keyboard
	{
		$botId = $this->ensureRegistered();
		if ($botId <= 0)
		{
			return null;
		}

		$keyboard = new Keyboard($botId);

		$dashboardUrl = BiReportButton::getInstance()->getUrl('menu_crm');
		if ($dashboardUrl !== null)
		{
			self::addLineButton($keyboard, 'CRM_CALL_SCORING_V2_SUMMARY_BOT_BTN_OPEN_DASHBOARD', $dashboardUrl);
		}

		self::addLineButton($keyboard, 'CRM_CALL_SCORING_V2_SUMMARY_BOT_BTN_CONFIGURE', '/crm/copilot-call-assessment/summary/');

		return $keyboard;
	}

	/**
	 * @todo set correct actions
	 */
	public function buildSituationKeyboard(int $managerUserId): ?Keyboard
	{
		$botId = $this->ensureRegistered();
		if ($botId <= 0)
		{
			return null;
		}

		$keyboard = new Keyboard($botId);

		self::addLineButton($keyboard, 'CRM_CALL_SCORING_V2_SUMMARY_BOT_BTN_SITUATION_OPEN_CALLS', '/crm/copilot-call-assessment/');
		self::addLineButton($keyboard, 'CRM_CALL_SCORING_V2_SUMMARY_BOT_BTN_SITUATION_MANAGER_SUMMARY', '/crm/copilot-call-assessment/summary/');

		if ($managerUserId > 0)
		{
			self::addLineButton($keyboard, 'CRM_CALL_SCORING_V2_SUMMARY_BOT_BTN_SITUATION_OPEN_CHAT', '/online/?IM_DIALOG=' . $managerUserId);
		}

		return $keyboard;
	}

	private static function addLineButton(Keyboard $keyboard, string $textKey, string $link): void
	{
		$keyboard->addButton([
			'TEXT' => Loc::getMessage($textKey),
			'LINK' => $link,
			'DISPLAY' => 'LINE',
			'BG_COLOR_TOKEN' => 'ai-assistant',
		]);
	}

	private function seedRecipientsIfEmpty(): void
	{
		$repo = new SettingsRepository();
		if ($repo->isInitialized())
		{
			return;
		}

		$settings = $repo->load()->withRecipientUserIds($this->resolveCrmAdminUserIds());
		$repo->save($settings);
	}

	/**
	 * @return int[]
	 */
	private function resolveCrmAdminUserIds(): array
	{
		$roleIds = array_unique(array_column(
			RolePermissionTable::getList([
				'select' => ['ROLE_ID'],
				'filter' => [
					'=ENTITY' => 'CONFIG',
					'=PERM_TYPE' => UserPermissions::OPERATION_UPDATE,
					'=ATTR' => UserPermissions::PERMISSION_CONFIG,
				],
				'cache' => ['ttl' => 86400 /* 1d */],
			])->fetchAll(),
			'ROLE_ID',
		));

		$codes = [];
		if (!empty($roleIds))
		{
			$codes = array_unique(array_column(
				RoleRelationTable::query()
					->setSelect(['RELATION'])
					->whereIn('ROLE_ID', $roleIds)
					->setCacheTtl(86400 /* 1d */)
					->fetchAll(),
				'RELATION',
			));
		}

		$adminGroupCode = (new RoleRelationHelper())->getAdminGroupRelationAccessCode();
		if ($adminGroupCode !== '')
		{
			$codes[] = $adminGroupCode;
		}

		$codes = array_values(array_unique(array_filter($codes)));
		if (empty($codes))
		{
			return [];
		}

		$userIds = array_values(array_filter(array_unique(array_map(
			static fn(array $r) => (int)$r['USER_ID'],
			UserAccessTable::query()
				->setSelect(['USER_ID'])
				->whereIn('ACCESS_CODE', $codes)
				->whereNot('PROVIDER_ID', 'imchat')
				->setGroup(['USER_ID'])
				->fetchAll(),
		)), static fn(int $v) => $v > 0));

		if ($userIds === [])
		{
			return [];
		}

		return array_values(array_map(
			static fn(array $r) => (int)$r['ID'],
			UserTable::query()
				->setSelect(['ID'])
				->whereIn('ID', $userIds)
				->where('ACTIVE', 'Y')
				->fetchAll(),
		));
	}
}
