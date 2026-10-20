<?php

namespace Bitrix\Mobile\Dto;

use Bitrix\Main\Engine\Response\Converter;

trait ImportsSnakeCase
{
	protected function transformKeysOnImport(array $fields): array
	{
		$converter = new Converter(
			Converter::KEYS
			| Converter::RECURSIVE
			| Converter::TO_CAMEL
			| Converter::LC_FIRST
		);
		$result = $converter->process($fields);

		return is_array($result) ? $result : $fields;
	}
}
