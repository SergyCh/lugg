<?php
if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

/**
 * @var \CMain $APPLICATION
 */
?>

<section
	class="landing-block g-bg"
	style="--bg: #ffffff;"
>
<?php
$APPLICATION->IncludeComponent(
	'luggar:landing.blocks.mp_widget.feed',
	'',
	[

	],
);
?>
</section>
