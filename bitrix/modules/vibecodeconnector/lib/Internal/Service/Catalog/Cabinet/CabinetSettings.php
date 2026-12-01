<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Internal\Service\Catalog\Cabinet;

use Bitrix\Vibecodeconnector\Internal\Config\ModuleOptions;

final class CabinetSettings
{
	private const OPTION_CABINET_SEAMLESS_ENTRY = 'cabinet_seamless_entry';

	public function __construct(private readonly ModuleOptions $options = new ModuleOptions())
	{
	}

	public function isSeamlessEntryEnabled(): bool
	{
		return $this->options->get(self::OPTION_CABINET_SEAMLESS_ENTRY, 'N') === 'Y';
	}

	public function setSeamlessEntryEnabled(bool $value): void
	{
		$this->options->set(self::OPTION_CABINET_SEAMLESS_ENTRY, $value ? 'Y' : 'N');
	}
}
