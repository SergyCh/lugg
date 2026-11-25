<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Public\DataView\Interface;

use Bitrix\Bizproc\Public\DataView\Dto\SourceRef;

/**
 * Optional capability of a source to humanize its own dictionary/reference field values for display —
 * an extension of the {@see DataSourceProvider} SPI, not a replacement: a provider without this
 * interface contributes no labels and the raw extracted value is shown as-is.
 */
interface PresentableProvider
{
	/**
	 * Returns, per input row key (keys preserved), a map of source-field code to human-readable
	 * label for dictionary/reference fields only. Untouched fields are omitted; a row with nothing
	 * to format maps to an empty array. The join/id value is never rewritten here.
	 *
	 * @param iterable<int|string, array<string, mixed>> $rows keyed by source-field code
	 * @return iterable<int|string, array<string, string>>
	 */
	public function present(SourceRef $source, iterable $rows): iterable;
}
