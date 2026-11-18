<?php

declare(strict_types=1);

namespace Bitrix\Note\Internal\Model;

use Bitrix\Main\Web\Json;

class Document extends EO_Document
{
	/**
	 * Raw stored MARKDOWN column value, without the CONTENT_FORMAT interpretation getMarkdown()
	 * applies. Used to compare against a client-supplied markdown string (e.g. the compact no-op
	 * guard), where the raw snapshot — not a decoded tree — is the right baseline.
	 */
	public function getMarkdownRaw(): string
	{
		return (string)$this->sysGetValue('MARKDOWN');
	}

	public function getMarkdown(): array|string
	{
		$value = $this->sysGetValue('MARKDOWN');
		if (is_array($value))
		{
			return $value;
		}
		if ($value === null || $value === '')
		{
			return [];
		}

		if ($this->getContentFormat() === 'md')
		{
			return (string)$value;
		}

		try
		{
			$decoded = Json::decode($value);
		}
		catch (\Bitrix\Main\ArgumentException)
		{
			return [];
		}

		return is_array($decoded) ? $decoded : [];
	}

	public function setMarkdown($value): self
	{
		if (is_array($value))
		{
			$value = Json::encode($value);
		}

		$this->sysSetValue('MARKDOWN', $value);

		return $this;
	}
}
