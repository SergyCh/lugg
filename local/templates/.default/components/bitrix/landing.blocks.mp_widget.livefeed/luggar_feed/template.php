<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/** @var array $arParams */
/** @var array $arResult */

use Bitrix\Main\Localization\Loc;

Loc::loadMessages(__FILE__);

$id = 'widget-' . htmlspecialcharsbx(bin2hex(random_bytes(5)));
$title = htmlspecialcharsbx($arResult['TITLE']);
$buttonText = htmlspecialcharsbx($arResult['BUTTON']);
$feedUrl = htmlspecialcharsbx($arResult['FEED_URL']);
$isShowEmptyState = $arResult['SHOW_EMPTY_STATE'];
$emptyStateText = Loc::getMessage('LUGGAR_MP_WIDGET_FEED_EMPTY_STATE_TEXT');
$importantText = Loc::getMessage('LUGGAR_MP_WIDGET_FEED_IMPORTANT');

$renderPost = static function (array $post, bool $isSidebar) use ($buttonText, $importantText): void
{
	$author = htmlspecialcharsbx($post['AUTHOR']);
	$initials = htmlspecialcharsbx($post['INITIALS']);
	$avatar = htmlspecialcharsbx($post['AVATAR']);
	$postTitle = htmlspecialcharsbx($post['TITLE']);
	$text = htmlspecialcharsbx($post['TEXT']);
	$date = htmlspecialcharsbx($post['DATE']);
	$url = htmlspecialcharsbx($post['URL']);
	$comments = (int)$post['COMMENTS'];
	?>
	<div class="landing-widget-lfeed-item<?= $post['IMPORTANT'] ? ' --important' : '' ?>"
		<?php if ($url !== ''): ?>data-url="<?= $url ?>"<?php endif; ?>
	>
		<div class="landing-widget-lfeed-item-head">
			<?php if ($avatar !== ''): ?>
				<img class="landing-widget-lfeed-avatar" src="<?= $avatar ?>" alt="">
			<?php else: ?>
				<div class="landing-widget-lfeed-avatar --empty"><?= $initials ?></div>
			<?php endif; ?>
			<div class="landing-widget-lfeed-meta">
				<div class="landing-widget-lfeed-author" title="<?= $author ?>"><?= $author ?></div>
				<div class="landing-widget-lfeed-date"><?= $date ?></div>
			</div>
			<?php if ($post['IMPORTANT'] && !$isSidebar): ?>
				<div class="landing-widget-lfeed-badge"><?= $importantText ?></div>
			<?php endif; ?>
		</div>

		<?php if ($postTitle !== '' && !$isSidebar): ?>
			<div class="landing-widget-lfeed-title"><?= $postTitle ?></div>
		<?php endif; ?>
		<div class="landing-widget-lfeed-text"><?= $postTitle !== '' && $isSidebar ? $postTitle : $text ?></div>

		<div class="landing-widget-lfeed-footer">
			<div class="landing-widget-lfeed-comments">
				<?php if ($comments > 0): ?>
					<span class="landing-widget-lfeed-comments-icon"></span><?= $comments ?>
				<?php endif; ?>
			</div>
			<?php if (!$isSidebar): ?>
				<div class="landing-widget-lfeed-open"><?= $buttonText ?></div>
			<?php endif; ?>
		</div>
	</div>
	<?php
};
?>

<div class="landing-widget-lfeed" id="<?= $id ?>">
	<div class="landing-widget-view-main">
		<div class="landing-widget-lfeed-header">
			<div class="landing-widget-lfeed-header-title"><?= $title ?></div>
		</div>
		<?php if ($isShowEmptyState): ?>
			<div class="landing-widget-lfeed-empty-state">
				<div class="landing-widget-lfeed-empty-state-icon"></div>
				<div class="landing-widget-lfeed-empty-state-text"><?= $emptyStateText ?></div>
			</div>
		<?php else: ?>
			<div class="landing-widget-lfeed-content landing-widget-content-grid">
				<?php
				foreach ($arResult['POSTS'] as $post)
				{
					$renderPost($post, false);
				}
				?>
			</div>
			<div class="landing-widget-lfeed-button-box">
				<button class="landing-widget-button extend-list-button">
					<?= $arResult['PHRASES']['NAVIGATOR_BUTTON']['EXTEND'] ?>
				</button>
				<button class="landing-widget-button view-all-button hide">
					<a href="<?= $feedUrl ?>" target="_top">
						<?= $arResult['PHRASES']['NAVIGATOR_BUTTON']['VIEW_ALL'] ?>
					</a>
				</button>
			</div>
		<?php endif; ?>
	</div>

	<div class="landing-widget-view-sidebar">
		<div class="landing-widget-lfeed-header">
			<div class="landing-widget-lfeed-header-title"><?= $title ?></div>
		</div>
		<?php if ($isShowEmptyState): ?>
			<div class="landing-widget-lfeed-empty-state">
				<div class="landing-widget-lfeed-empty-state-icon"></div>
				<div class="landing-widget-lfeed-empty-state-text"><?= $emptyStateText ?></div>
			</div>
		<?php else: ?>
			<div class="landing-widget-lfeed-content landing-widget-content-grid">
				<?php
				foreach ($arResult['SIDEBAR_POSTS'] as $post)
				{
					$renderPost($post, true);
				}
				?>
			</div>
			<div class="landing-widget-lfeed-button-box">
				<button class="landing-widget-button view-all-button">
					<a href="<?= $feedUrl ?>" target="_top">
						<?= $arResult['PHRASES']['NAVIGATOR_BUTTON']['VIEW_ALL'] ?>
					</a>
				</button>
			</div>
		<?php endif; ?>
	</div>
</div>

<script>
	BX.ready(function() {
		const editModeElement = document.querySelector('main.landing-edit-mode');
		const widget = document.querySelector('#<?= $id ?>');
		if (widget && BX.Luggar && BX.Luggar.FeedWidget)
		{
			BX.Luggar.FeedWidget.init(widget, {
				isShowExtendButton: '<?= $arResult['IS_SHOW_EXTEND_BUTTON'] ? '1' : '' ?>',
				isEditMode: Boolean(editModeElement),
			});
		}
	});
</script>
