<?php

namespace Bitrix\Mobile\Dto;

use Bitrix\Main\Engine\Response\Converter;

trait ExportsSnakeCase
{
	protected function transformKeysOnExport(array $fields): array
	{
		$converter = new Converter(
			Converter::KEYS
			| Converter::RECURSIVE
			| Converter::TO_SNAKE
			| Converter::TO_SNAKE_DIGIT
			| Converter::TO_LOWER
		);
		$result = $converter->process($fields);

		return is_array($result) ? $result : $fields;
	}
}
