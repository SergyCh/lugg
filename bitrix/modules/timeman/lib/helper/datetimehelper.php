<?php
namespace Bitrix\Timeman\Helper;

use Bitrix\Main\Type;

class DateTimeHelper
{
	public function formatDate($format, $timestamp)
	{
		if (is_object($timestamp))
		{
			if (!($timestamp instanceof Type\DateTime))
			{
				$timestamp = Type\DateTime::createFromPhp(\DateTime::createFromFormat('Y-m-d H:i:s', $timestamp->format('Y-m-d H:i:s')));
			}
		}

		return \FormatDate($format, $timestamp);
	}
}