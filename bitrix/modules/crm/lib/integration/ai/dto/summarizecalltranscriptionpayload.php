<?php

namespace Bitrix\Crm\Integration\AI\Dto;

use Bitrix\Crm\Dto\Caster;
use Bitrix\Crm\Dto\Dto;

final class SummarizeCallTranscriptionPayload extends Dto
{
	public string $summary = '';
	public ?SummarizeCallTranscriptionData $data = null;

	public function getCastByPropertyName(string $propertyName): ?Caster
	{
		return match ($propertyName) {
			'data' => (new Caster\ObjectCaster(SummarizeCallTranscriptionData::class))->nullable(),
			default => null,
		};
	}
}
