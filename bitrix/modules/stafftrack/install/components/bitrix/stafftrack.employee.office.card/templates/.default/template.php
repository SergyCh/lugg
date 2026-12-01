<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true)
{
	die();
}

use Bitrix\Main\Localization\Loc;
use Bitrix\Main\UI\Extension;
use Bitrix\StaffTrack\Dictionary\EmployeeLocationBlockMode;
use Bitrix\StaffTrack\Dictionary\OfficePresence;

/** @var array $arResult */

if (!$arResult['IS_VISIBLE'] && !$arResult['SHOULD_REQUEST_SNAPSHOT'])
{
	return;
}

Extension::load([
	'stafftrack.profile-office-card',
]);

if (!$arResult['IS_VISIBLE'])
{
	?>
	<script>
		BX.ready(() => {
			BX.Stafftrack.ProfileOfficeCard.requestSnapshot(<?= (int)$arResult['EMPLOYEE_ID'] ?>);
		});
	</script>
	<?php

	return;
}

$isRouteMode = $arResult['MODE'] === EmployeeLocationBlockMode::ROUTE->value;
$cardId = 'stafftrack-employee-office-card-' . (int)$arResult['EMPLOYEE_ID'];
$cardTitle = $isRouteMode
	? Loc::getMessage('STAFFTRACK_EMPLOYEE_OFFICE_CARD_TITLE_ROUTE')
	: Loc::getMessage('STAFFTRACK_EMPLOYEE_OFFICE_CARD_TITLE')
;
$presenceCaption = match ($arResult['PRESENCE'])
{
	OfficePresence::PRESENT->value => Loc::getMessage('STAFFTRACK_EMPLOYEE_OFFICE_CARD_PRESENCE_PRESENT'),
	OfficePresence::ABSENT->value => Loc::getMessage('STAFFTRACK_EMPLOYEE_OFFICE_CARD_PRESENCE_ABSENT'),
	OfficePresence::UNKNOWN->value => Loc::getMessage('STAFFTRACK_EMPLOYEE_OFFICE_CARD_PRESENCE_UNKNOWN'),
	default => null,
};
?>
<div
	class="intranet-user-profile-column-block stafftrack-employee-office-card --ui-context-content-light"
	id="<?= htmlspecialcharsbx($cardId) ?>"
	data-testid="stafftrack-employee-office-card"
	data-mode="<?= htmlspecialcharsbx((string)$arResult['MODE']) ?>"
	data-employee-id="<?= (int)$arResult['EMPLOYEE_ID'] ?>"
	data-office-id="<?= (int)$arResult['OFFICE_ID'] ?>"
	data-map-url="<?= htmlspecialcharsbx($arResult['MAP_URL']) ?>"
	data-avatar-url="<?= htmlspecialcharsbx((string)$arResult['AVATAR_URL']) ?>"
	role="button"
	tabindex="0"
>
	<div class="intranet-user-profile-column-block-title">
		<span class="intranet-user-profile-column-block-title-text">
			<?= htmlspecialcharsbx((string)$cardTitle) ?>
		</span>
	</div>
	<div
		class="stafftrack-employee-office-card__snapshot-frame"
		data-role="stafftrack-employee-office-snapshot-frame"
	>
		<?php if ($arResult['SNAPSHOT_URL'] !== null): ?>
			<img
				class="stafftrack-employee-office-card__snapshot"
				src="<?= htmlspecialcharsbx($arResult['SNAPSHOT_URL']) ?>"
				alt=""
				data-role="stafftrack-employee-office-snapshot"
			>
		<?php else: ?>
			<div
				class="stafftrack-employee-office-card__snapshot stafftrack-employee-office-card__snapshot--empty"
				data-role="stafftrack-employee-office-snapshot-placeholder"
			></div>
		<?php endif; ?>
	</div>
	<?php if ($arResult['TITLE'] !== null): ?>
		<div class="stafftrack-employee-office-card__title"><?= htmlspecialcharsbx($arResult['TITLE']) ?></div>
	<?php endif; ?>
	<?php if ($arResult['ADDRESS'] !== null): ?>
		<div class="stafftrack-employee-office-card__address"><?= htmlspecialcharsbx($arResult['ADDRESS']) ?></div>
	<?php endif; ?>
	<?php if ($arResult['TIME_LABEL'] !== null): ?>
		<div
			class="stafftrack-employee-office-card__time"
			data-role="stafftrack-employee-office-time"
		><?= htmlspecialcharsbx($arResult['TIME_LABEL']) ?></div>
	<?php endif; ?>
	<?php if ($presenceCaption !== null): ?>
		<div
			class="stafftrack-employee-office-card__presence"
			data-role="stafftrack-employee-office-presence"
			data-presence="<?= htmlspecialcharsbx($arResult['PRESENCE']) ?>"
		>
			<?php if ($arResult['PRESENCE'] === OfficePresence::PRESENT->value): ?>
				<div class="ui-icon-set --check-s stafftrack-employee-office-card__presence-icon" aria-hidden="true"></div>
			<?php endif; ?>
			<span><?= htmlspecialcharsbx($presenceCaption) ?></span>
		</div>
	<?php endif; ?>
</div>
<script>
	BX.ready(() => {
		BX.Stafftrack.ProfileOfficeCard.init(document.getElementById('<?= CUtil::JSEscape($cardId) ?>'));
		<?php if ($arResult['SHOULD_REQUEST_SNAPSHOT']): ?>
		BX.Stafftrack.ProfileOfficeCard.requestSnapshot(<?= (int)$arResult['EMPLOYEE_ID'] ?>);
		<?php endif; ?>
	});
</script>
