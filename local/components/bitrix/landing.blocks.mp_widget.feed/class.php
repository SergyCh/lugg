<?php

use Bitrix\Landing\Vibe\Vibe;
use Bitrix\Main\Loader;
use Bitrix\Main\Localization\Loc;
use Bitrix\Main\Type\DateTime;
use Bitrix\Main\UserTable;

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

CBitrixComponent::includeComponentClass('bitrix:landing.blocks.mp_widget.base');

/**
 * Виджет главной страницы: последние сообщения Ленты новостей.
 * Сделан по образцу bitrix:landing.blocks.mp_widget.bp.
 */
class LuggarLandingBlocksMainpageWidgetFeed extends LandingBlocksMainpageWidgetBase
{
	private const DEFAULT_COUNT = 6;
	private const MAX_COUNT = 20;
	private const COLLAPSED_COUNT = 3;   // сколько видно до кнопки «Развернуть»
	private const SIDEBAR_COUNT = 3;     // сколько показывать в узкой колонке
	private const TEXT_LENGTH = 220;

	/** Записи Ленты, которые считаем «сообщениями» */
	private const EVENT_IDS = [
		'blog_post',
		'blog_post_important',
		'blog_post_grat',
		'blog_post_vote',
	];

	private const WIDGET_CSS_VAR_PROPERTIES = [
		'COLOR_BG' => '--widget-color-bg',
		'COLOR_ACCENT' => '--widget-lfeed-color-accent',
	];

	public function executeComponent(): void
	{
		$this->checkParam('COLOR_HEADERS', 'var(--primary)');
		$this->checkParam('COLOR_BG', '#f3fbfe');
		$this->checkParam('COLOR_ACCENT', 'var(--primary)');

		foreach (self::WIDGET_CSS_VAR_PROPERTIES as $property => $cssVar)
		{
			$this->addCssVarProperty($property, $cssVar);
		}

		$this->getData();

		parent::executeComponent();
	}

	protected function getData(): void
	{
		$this->checkParam('TITLE', Loc::getMessage('LUGGAR_MP_WIDGET_FEED_TITLE'));
		$this->checkParam('BUTTON', Loc::getMessage('LUGGAR_MP_WIDGET_FEED_BUTTON'));
		$this->checkParam('COUNT', (string)self::DEFAULT_COUNT);

		$count = (int)$this->arParams['COUNT'];
		if ($count <= 0)
		{
			$count = self::DEFAULT_COUNT;
		}
		$count = min($count, self::MAX_COUNT);

		$posts = Vibe::isUseDemoData()
			? $this->getDemoData()
			: $this->getRealData($count);

		$this->arResult['POSTS'] = array_slice($posts, 0, $count);
		$this->arResult['SIDEBAR_POSTS'] = array_slice($this->arResult['POSTS'], 0, self::SIDEBAR_COUNT);
		$this->arResult['SHOW_EMPTY_STATE'] = count($this->arResult['POSTS']) === 0;
		$this->arResult['IS_SHOW_EXTEND_BUTTON'] = count($this->arResult['POSTS']) > self::COLLAPSED_COUNT;

		$this->arResult['TITLE'] = $this->arParams['TITLE'];
		$this->arResult['BUTTON'] = $this->arParams['BUTTON'];
		$this->arResult['FEED_URL'] = '/stream/';

		$this->arResult['PHRASES'] = [];
		$this->arResult['PHRASES']['NAVIGATOR_BUTTON'] = $this->getNavigatorButtonPhrases();
	}

	/**
	 * Последние сообщения Ленты с учётом прав текущего пользователя.
	 */
	protected function getRealData(int $count): array
	{
		global $USER;

		if (
			!is_object($USER)
			|| !$USER->IsAuthorized()
			|| !Loader::includeModule('socialnetwork')
			|| !Loader::includeModule('blog')
		)
		{
			return [];
		}

		// 1. Записи Ленты, видимые пользователю
		$logItems = [];
		$res = CSocNetLog::GetList(
			['LOG_DATE' => 'DESC', 'ID' => 'DESC'],
			[
				'EVENT_ID' => self::EVENT_IDS,
				'<=LOG_DATE' => 'NOW',
			],
			false,
			['nTopCount' => $count],
			['ID', 'EVENT_ID', 'SOURCE_ID', 'USER_ID', 'LOG_DATE', 'COMMENTS_COUNT'],
			[
				'CHECK_RIGHTS' => 'Y',
				'USE_SUBSCRIBE' => 'N',
			]
		);
		while ($row = $res->Fetch())
		{
			$logItems[] = $row;
		}
		if (!$logItems)
		{
			return [];
		}

		// 2. Тексты постов
		$postIds = array_map(static fn($i) => (int)$i['SOURCE_ID'], $logItems);
		$blogPosts = [];
		$res = CBlogPost::GetList(
			[],
			['ID' => $postIds],
			false,
			false,
			['ID', 'TITLE', 'DETAIL_TEXT', 'MICRO', 'AUTHOR_ID', 'DATE_PUBLISH', 'NUM_COMMENTS']
		);
		while ($row = $res->Fetch())
		{
			$blogPosts[(int)$row['ID']] = $row;
		}

		// 3. Авторы
		$authorIds = array_unique(array_map(static fn($i) => (int)$i['USER_ID'], $logItems));
		$users = $this->getUsers($authorIds);

		// 4. Результат в порядке Ленты
		$posts = [];
		foreach ($logItems as $item)
		{
			$postId = (int)$item['SOURCE_ID'];
			$post = $blogPosts[$postId] ?? null;
			if (!$post)
			{
				continue;
			}

			$authorId = (int)$post['AUTHOR_ID'];
			$user = $users[$authorId] ?? ['NAME' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_NO_AUTHOR'), 'INITIALS' => '', 'AVATAR' => ''];

			$title = $post['MICRO'] === 'Y' ? '' : $this->cleanText((string)$post['TITLE'], 120);

			$posts[] = [
				'ID' => $postId,
				'AUTHOR' => $user['NAME'],
				'INITIALS' => $user['INITIALS'],
				'AVATAR' => $user['AVATAR'],
				'TITLE' => $title,
				'TEXT' => $this->cleanText((string)$post['DETAIL_TEXT'], self::TEXT_LENGTH),
				'DATE' => $this->formatDate($post['DATE_PUBLISH'] ?: $item['LOG_DATE']),
				'COMMENTS' => (int)($item['COMMENTS_COUNT'] ?? $post['NUM_COMMENTS'] ?? 0),
				'IMPORTANT' => $item['EVENT_ID'] === 'blog_post_important',
				'URL' => '/company/personal/user/' . $authorId . '/blog/' . $postId . '/',
			];
		}

		return $posts;
	}

	protected function getUsers(array $ids): array
	{
		$users = [];
		if (!$ids)
		{
			return $users;
		}

		$res = UserTable::getList([
			'select' => ['ID', 'NAME', 'LAST_NAME', 'LOGIN', 'PERSONAL_PHOTO'],
			'filter' => ['@ID' => $ids],
		]);
		while ($row = $res->fetch())
		{
			$name = trim($row['NAME'] . ' ' . $row['LAST_NAME']);
			$avatar = '';
			if ((int)$row['PERSONAL_PHOTO'] > 0)
			{
				$file = CFile::ResizeImageGet(
					(int)$row['PERSONAL_PHOTO'],
					['width' => 100, 'height' => 100],
					BX_RESIZE_IMAGE_EXACT
				);
				$avatar = $file['src'] ?? '';
			}

			$users[(int)$row['ID']] = [
				'NAME' => $name !== '' ? $name : $row['LOGIN'],
				'INITIALS' => mb_strtoupper(mb_substr((string)$row['NAME'], 0, 1) . mb_substr((string)$row['LAST_NAME'], 0, 1)),
				'AVATAR' => $avatar,
			];
		}

		return $users;
	}

	/**
	 * Убирает BB-коды и HTML, обрезает текст.
	 */
	protected function cleanText(string $text, int $length): string
	{
		$text = preg_replace('~\[(USER|URL|PROJECT|DEPARTMENT)=[^\]]*\](.*?)\[/\1\]~isu', '$2', $text);
		$text = preg_replace('~\[DISK FILE ID=[^\]]*\]~iu', '', $text);
		$text = preg_replace('~\[/?[A-Z*][^\]]*\]~iu', '', $text);
		$text = html_entity_decode(strip_tags($text), ENT_QUOTES, 'UTF-8');
		$text = trim(preg_replace('~\s+~u', ' ', $text));

		return mb_strlen($text) > $length ? rtrim(mb_substr($text, 0, $length)) . '…' : $text;
	}

	protected function formatDate($date): string
	{
		if ($date instanceof DateTime)
		{
			$timestamp = $date->getTimestamp();
		}
		else
		{
			$timestamp = MakeTimeStamp((string)$date);
		}
		if (!$timestamp)
		{
			return '';
		}

		$time = FormatDate('H:i', $timestamp);
		$day = date('Y-m-d', $timestamp);
		if ($day === date('Y-m-d'))
		{
			return Loc::getMessage('LUGGAR_MP_WIDGET_FEED_TODAY', ['#TIME#' => $time]);
		}
		if ($day === date('Y-m-d', strtotime('-1 day')))
		{
			return Loc::getMessage('LUGGAR_MP_WIDGET_FEED_YESTERDAY', ['#TIME#' => $time]);
		}

		// F — месяц в родительном падеже: «8 декабря»
		$format = date('Y', $timestamp) === date('Y') ? 'j F, H:i' : 'j F Y';

		return FormatDate($format, $timestamp);
	}

	protected function getDemoData(): array
	{
		$demo = [];
		for ($i = 1; $i <= 4; $i++)
		{
			$demo[] = [
				'ID' => $i,
				'AUTHOR' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_DEMO_AUTHOR_' . $i),
				'INITIALS' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_DEMO_INITIALS_' . $i),
				'AVATAR' => '',
				'TITLE' => '',
				'TEXT' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_DEMO_TEXT_' . $i),
				'DATE' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_DEMO_DATE_' . $i),
				'COMMENTS' => [3, 12, 0, 5][$i - 1],
				'IMPORTANT' => $i === 1,
				'URL' => '',
			];
		}

		return $demo;
	}
}
