<?php

namespace Bitrix\Mobile\Dto;

trait StrictFields
{
	/**
	 * @param array $fields
	 * @param \ReflectionProperty[] $properties
	 * @return bool
	 */
	protected function validate(array $fields, array $properties): bool
	{
		foreach ($properties as $property)
		{
			$name = $property->getName();
			if (!array_key_exists($name, $fields))
			{
				return false;
			}
		}
		return true;
	}
}
