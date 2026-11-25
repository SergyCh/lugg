<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Internal\Service\DataView;

use Bitrix\Bizproc\Public\DataView\Dto\SourceRef;
use Bitrix\Bizproc\Public\DataView\Interface\PresentableProvider;
use Bitrix\Bizproc\Public\DataView\Registry\DataSourceProviderRegistry;

final class ValuePresenter
{
	public function __construct(
		private readonly DataSourceProviderRegistry $registry,
	) {
	}

	/**
	 * @param array $definition definition with 'sources' and 'columns'
	 * @param array<int|string, array<string, mixed>> $rows keyed by column code
	 * @return array<int|string, array<string, string>> overlay of changed cells, keyed by column code
	 */
	public function present(array $definition, array $rows): array
	{
		if ($rows === [])
		{
			return [];
		}

		$sourceRefsByAlias = $this->indexSourceRefsByAlias($definition);
		$columnsByAlias = $this->groupColumnsByAlias($definition, $sourceRefsByAlias);

		$overlay = [];
		foreach ($columnsByAlias as $alias => $columnCodeToFieldCode)
		{
			$sourceRef = $sourceRefsByAlias[$alias];
			$provider = $this->registry->get($sourceRef->module);
			if (!$provider instanceof PresentableProvider)
			{
				continue;
			}

			foreach ($this->splitIntoUniqueFieldBatches($columnCodeToFieldCode) as $batch)
			{
				$this->applyPresenterOverlay($provider, $sourceRef, $rows, $batch, $overlay);
			}
		}

		return $overlay;
	}

	/**
	 * Provider rows are keyed by field code, so several result columns built on one source field
	 * (SUM and AVG over the same field) must be presented in separate calls to keep their identity.
	 *
	 * @param array<string, string> $columnCodeToFieldCode
	 * @return array<int, array<string, string>>
	 */
	private function splitIntoUniqueFieldBatches(array $columnCodeToFieldCode): array
	{
		$batches = [];
		foreach ($columnCodeToFieldCode as $columnCode => $fieldCode)
		{
			foreach ($batches as $index => $batch)
			{
				if (!in_array($fieldCode, $batch, true))
				{
					$batches[$index][$columnCode] = $fieldCode;

					continue 2;
				}
			}

			$batches[] = [$columnCode => $fieldCode];
		}

		return $batches;
	}

	/** @return array<string, SourceRef> */
	private function indexSourceRefsByAlias(array $definition): array
	{
		$result = [];
		foreach ((array)($definition['sources'] ?? []) as $source)
		{
			$source = (array)$source;
			$alias = (string)($source['alias'] ?? '');
			if ($alias !== '')
			{
				$result[$alias] = SourceRef::fromArray($source);
			}
		}

		return $result;
	}

	/**
	 * @param array<string, SourceRef> $sourceRefsByAlias
	 * @return array<string, array<string, string>> alias => [columnCode => fieldCode]
	 */
	private function groupColumnsByAlias(array $definition, array $sourceRefsByAlias): array
	{
		$countCodes = $this->countFunctionCodes($definition);

		$result = [];
		foreach ((array)($definition['columns'] ?? []) as $column)
		{
			$column = (array)$column;
			$columnCode = (string)($column['code'] ?? '');
			$sourceRef = (string)($column['source'] ?? '');
			$dot = strpos($sourceRef, '.');
			if ($columnCode === '' || isset($countCodes[$columnCode]) || $dot === false)
			{
				continue;
			}

			$alias = substr($sourceRef, 0, $dot);
			$fieldCode = substr($sourceRef, $dot + 1);
			if (!isset($sourceRefsByAlias[$alias]) || $fieldCode === '')
			{
				continue;
			}

			$result[$alias][$columnCode] = $fieldCode;
		}

		return $result;
	}

	/**
	 * Result codes of COUNT aggregate functions: a COUNT changes the value's meaning to a quantity, so
	 * it must not be presented as if it were a value of the field it counted over.
	 *
	 * @return array<string, true>
	 */
	private function countFunctionCodes(array $definition): array
	{
		if ((string)($definition['operation'] ?? '') !== 'aggregate')
		{
			return [];
		}

		$countCodes = [];
		foreach ((array)($definition['aggregate']['functions'] ?? []) as $function)
		{
			$function = (array)$function;
			$code = (string)($function['code'] ?? '');
			if ($code !== '' && strtoupper((string)($function['fn'] ?? '')) === 'COUNT')
			{
				$countCodes[$code] = true;
			}
		}

		return $countCodes;
	}

	/**
	 * @param array<string, string> $columnCodeToFieldCode
	 * @param array<int|string, array<string, mixed>> $rows
	 * @param array<int|string, array<string, string>> $overlay
	 */
	private function applyPresenterOverlay(
		PresentableProvider $provider,
		SourceRef $sourceRef,
		array $rows,
		array $columnCodeToFieldCode,
		array &$overlay,
	): void
	{
		$fieldRows = [];
		foreach ($rows as $rowKey => $row)
		{
			$fieldRow = [];
			foreach ($columnCodeToFieldCode as $columnCode => $fieldCode)
			{
				if (array_key_exists($columnCode, $row))
				{
					$fieldRow[$fieldCode] = $row[$columnCode];
				}
			}
			$fieldRows[$rowKey] = $fieldRow;
		}

		$presentedRows = $provider->present($sourceRef, $fieldRows);
		foreach ($presentedRows as $rowKey => $fieldLabels)
		{
			foreach ($columnCodeToFieldCode as $columnCode => $fieldCode)
			{
				if (is_array($fieldLabels) && array_key_exists($fieldCode, $fieldLabels))
				{
					$overlay[$rowKey][$columnCode] = (string)$fieldLabels[$fieldCode];
				}
			}
		}
	}
}
