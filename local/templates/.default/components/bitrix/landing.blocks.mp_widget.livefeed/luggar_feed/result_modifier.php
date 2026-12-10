<?php
/**
 * Свой шаблон системного компонента bitrix:landing.blocks.mp_widget.livefeed.
 *
 * Свой компонент вызвать из блока главной нельзя: landing пропускает в блоках только компоненты
 * из белого списка \Bitrix\Landing\Block\AllowedComponents. Поэтому берём разрешённый системный
 * компонент Ленты и подменяем данные и вёрстку своим шаблоном.
 *
 * Параметры, которые читаются здесь (передаются литералами из block.php):
 *   TITLE — заголовок, COUNT — количество сообщений, BUTTON — текст ссылки «Открыть».
 *
 * @var array $arParams
 * @var array $arResult
 * @var CBitrixComponentTemplate $this
 */

use Bitrix\Landing\Vibe\Vibe;
use Bitrix\Main\Localization\Loc;
use Luggar\MainPage\FeedPosts;

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

Loc::loadMessages(__FILE__);
require_once __DIR__ . '/lib/FeedPosts.php';

$collapsedCount = 3; // видно до «Развернуть»
$sidebarCount = 3;   // в узкой колонке

$count = (int)($arParams['COUNT'] ?? 0);
if ($count <= 0)
{
	$count = FeedPosts::DEFAULT_COUNT;
}
$count = min($count, FeedPosts::MAX_COUNT);

$isDemo = class_exists(Vibe::class) && Vibe::isUseDemoData();
$posts = $isDemo ? FeedPosts::getDemo() : FeedPosts::get($count);
$posts = array_slice($posts, 0, $count);

$title = trim((string)($arParams['TITLE'] ?? ''));
$button = trim((string)($arParams['BUTTON'] ?? ''));

// Всё, что положил системный компонент, нашему шаблону не нужно — собираем свой результат
$arResult = [
	'TITLE' => $title !== '' ? $title : Loc::getMessage('LUGGAR_MP_WIDGET_FEED_TITLE'),
	'BUTTON' => $button !== '' ? $button : Loc::getMessage('LUGGAR_MP_WIDGET_FEED_BUTTON'),
	'FEED_URL' => '/stream/',
	'POSTS' => $posts,
	'SIDEBAR_POSTS' => array_slice($posts, 0, $sidebarCount),
	'SHOW_EMPTY_STATE' => count($posts) === 0,
	'IS_SHOW_EXTEND_BUTTON' => count($posts) > $collapsedCount,
	'PHRASES' => [
		'NAVIGATOR_BUTTON' => [
			'EXTEND' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_EXTEND'),
			'VIEW_ALL' => Loc::getMessage('LUGGAR_MP_WIDGET_FEED_VIEW_ALL'),
		],
	],
];
