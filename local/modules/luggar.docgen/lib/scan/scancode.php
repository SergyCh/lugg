<?php
namespace Luggar\DocGen\Scan;

/**
 * Содержимое QR-кода на распечатке: «LGR1|<ID процесса>|<метка документа>».
 * Метка отличает документы одного процесса (например, СЗ и приказ), по ней активность «Ожидание скана» берёт свой скан.
 */
final class ScanCode
{
	public const PREFIX = 'LGR1';

	public static function make(string $workflowId, string $tag = ''): string
	{
		$workflowId = trim($workflowId);
		if ($workflowId === '' || !self::validWorkflowId($workflowId))
		{
			throw new \InvalidArgumentException('Некорректный ID процесса для QR-кода');
		}

		return self::PREFIX . '|' . $workflowId . '|' . self::tag($tag);
	}

	/** @return array{workflow_id:string,tag:string}|null */
	public static function parse(string $text): ?array
	{
		$parts = explode('|', trim($text));
		if (count($parts) !== 3 || $parts[0] !== self::PREFIX || !self::validWorkflowId($parts[1]))
		{
			return null;
		}

		return ['workflow_id' => $parts[1], 'tag' => self::tag($parts[2])];
	}

	/** Метка: латиница, цифры, «_» и «-», до 20 символов, верхний регистр. */
	public static function tag(string $tag): string
	{
		return mb_substr(strtoupper(preg_replace('/[^A-Za-z0-9_\-]+/', '', $tag) ?? ''), 0, 20);
	}

	private static function validWorkflowId(string $id): bool
	{
		return (bool)preg_match('/^[A-Za-z0-9.\-_]{6,64}$/', $id);
	}
}
