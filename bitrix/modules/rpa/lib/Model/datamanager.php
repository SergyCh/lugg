<?php

namespace Bitrix\Rpa\Model;

use Bitrix\Main;
use Bitrix\Main\DB\SqlExpression;
use Bitrix\Main\ORM;
use Bitrix\Main\ORM\Event;
use Bitrix\Main\ORM\Fields\Relations\Reference;
use Bitrix\Main\Result;
use Bitrix\Main\Type\DateTime;
use Bitrix\Main\UserField\Internal\UserFieldHelper;
use Bitrix\Rpa\Components\Base;
use Bitrix\Rpa\Driver;

abstract class DataManager extends Main\UserField\Internal\PrototypeItemDataManager
{
	const DEFAULT_SORT = 1000;

	/**
	 * Returns entity map definition.
	 *
	 * @return array
	 */
	public static function getMap(): array
	{
		Base::loadBaseLanguageMessages();

		return [
			(new ORM\Fields\IntegerField('ID'))
				->configurePrimary()
				->configureAutocomplete(),
			(new ORM\Fields\IntegerField('STAGE_ID'))
				->configureRequired()
				->configureDefaultValue([static::class, 'getDefaultStageId'])
				->configureTitle(Main\Localization\Loc::getMessage('RPA_COMMON_STAGE')),
			(new Reference(
				'STAGE',
				'Bitrix\Rpa\Model\Stage',
				['=this.STAGE_ID' => 'ref.ID']
			)),
			(new ORM\Fields\IntegerField('PREVIOUS_STAGE_ID')),
			(new Reference(
				'PREVIOUS_STAGE',
				'Bitrix\Rpa\Model\Stage',
				['=this.PREVIOUS_STAGE_ID' => 'ref.ID']
			)),
			(new ORM\Fields\StringField('XML_ID')),
			(new ORM\Fields\IntegerField('CREATED_BY'))
				->configureRequired()
				->configureDefaultValue(function()
				{
					return Driver::getInstance()->getUserId();
				})
				->configureTitle(Main\Localization\Loc::getMessage('RPA_ITEM_CREATED_BY')),
			(new ORM\Fields\IntegerField('UPDATED_BY'))
				->configureTitle(Main\Localization\Loc::getMessage('RPA_ITEM_UPDATED_BY')),
			(new ORM\Fields\IntegerField('MOVED_BY'))
				->configureTitle(Main\Localization\Loc::getMessage('RPA_ITEM_MOVED_BY')),
			(new ORM\Fields\DatetimeField('CREATED_TIME'))
				->configureRequired()
				->configureDefaultValue(function()
				{
					return new DateTime();
				})
				->configureTitle(Main\Localization\Loc::getMessage('RPA_ITEM_CREATED_TIME')),
			(new ORM\Fields\DatetimeField('UPDATED_TIME'))
				->configureTitle(Main\Localization\Loc::getMessage('RPA_ITEM_UPDATED_TIME')),
			(new ORM\Fields\DatetimeField('MOVED_TIME'))
				->configureTitle(Main\Localization\Loc::getMessage('RPA_ITEM_MOVED_TIME')),
		];
	}

	public static function updateUserFieldValues(int $id, array $fields): Result
	{
		/** @var Item $item */
		$item = static::getById($id)->fetchObject();
		foreach($fields as $name => $value)
		{
			$item->set($name, $value);
		}

		return Driver::getInstance()->getFactory()->getUpdateCommand($item)->run();
	}

	public static function deleteUserFieldValues(int $id): Main\Result
	{
		/** @var Item $item */
		$item = static::getById($id)->fetchObject();
		$userFields = UserFieldHelper::getInstance()->getManager()->GetUserFields(static::getItemUserFieldEntityId());
		foreach($userFields as $userField)
		{
			$item->set($userField['FIELD_NAME'], null);
		}

		return Driver::getInstance()->getFactory()->getUpdateCommand($item)->run();
	}

	public static function getDefaultStageId(): int
	{
		$type = static::getType();
		/** @var TypeTable $typeDataClass */
		$typeDataClass = Driver::getInstance()->getFactory()->getTypeDataClass();
		$type = $typeDataClass::getById($type['ID'])->fetchObject();
		return $type->getStages()->getAll()[0]->getId();
	}

	public static function onBeforeUpdate(Event $event): ORM\EventResult
	{
		/** @var Item $item */
		$item = $event->getParameter('object');
		if($item->isChanged('STAGE_ID'))
		{
			$item->setPreviousStageId($item->remindActual('STAGE_ID'));
		}
		return parent::onBeforeUpdate($event);
	}

	public static function onAfterDelete(Event $event): ORM\EventResult
	{
		$result = parent::onAfterDelete($event);

		$id = static::getTemporaryStorage()->getIdByPrimary($event->getParameter('id'));
		$type = static::getType();

		if($id > 0 && $type['ID'] > 0)
		{
			ItemSortTable::removeForItem($type['ID'], $id);
			TimelineTable::removeForItem($type['ID'], $id);
			ItemHistoryTable::removeForItem($type['ID'], $id);
		}

		return $result;
	}

	public static function getUserSortReferenceField(int $typeId, int $userId)
	{
		return new Reference('USER_SORT', 'Bitrix\Rpa\Model\ItemSort', [
			'=this.ID' => 'ref.ITEM_ID',
			'ref.TYPE_ID' => new SqlExpression('?i', $typeId),
			'ref.USER_ID' => new SqlExpression('?i', $userId),
		]);
	}
}