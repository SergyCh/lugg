<?php

namespace Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Validator;

use Bitrix\BizprocDesigner\Internal\Entity\BlockTypeDetail;
use Bitrix\BizprocDesigner\Internal\Entity\DocumentDescription;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Cache\BlockDescriptionCache;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Entity\AgentBlock;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Result\BlockSettingsResult;
use Bitrix\BizprocDesigner\Internal\Integration\AiAssistant\Service\AgentBlockMetadataResolver;
use Bitrix\Main\DI\Exception\CircularDependencyException;
use Bitrix\Main\DI\Exception\ServiceNotFoundException;
use Bitrix\Main\Error;
use Bitrix\Main\ObjectNotFoundException;
use Bitrix\Main\Result;

final class AgentBlockValidator
{
	// Sanitary length caps, kept in sync with the tool input schema (SaveWorkflowTool::getInputSchema).
	private const TITLE_MAX_LENGTH = 255;
	private const DESCRIPTION_MAX_LENGTH = 1000;
	private const PRESET_ID_MAX_LENGTH = 255;

	private readonly BlockDescriptionCache $blockDescriptionCache;
	private readonly AgentBlockSettingsValidator $settingsValidator;
	private readonly AgentBlockMetadataResolver $metadataResolver;
	private readonly AgentComplexRulesValidator $complexRulesValidator;
	private ?AgentBlock $validBlock = null;
	private ?BlockTypeDetail $validBlockDetail = null;
	private ?string $id = null;

	public function __construct(
		BlockDescriptionCache $blockDescriptionCache,
		?AgentBlockSettingsValidator $settingsValidator = null,
		?AgentBlockMetadataResolver $metadataResolver = null,
		?AgentComplexRulesValidator $complexRulesValidator = null,
	) {
		$this->blockDescriptionCache = $blockDescriptionCache;
		$this->settingsValidator = $settingsValidator ?? new AgentBlockSettingsValidator();
		$this->metadataResolver = $metadataResolver ?? new AgentBlockMetadataResolver();
		$this->complexRulesValidator = $complexRulesValidator ?? new AgentComplexRulesValidator();
	}

	public function validate(
		mixed $block,
		DocumentDescription $documentType,
		array $blackListIds = [],
		string $path = '',
	): Result
	{
		if (!is_array($block))
		{
			return (new Result())->addError(new Error("$path should be object"));
		}
		$this->validBlock = null;
		$this->validBlockDetail = null;
		$this->id = null;

		$id = $block['id'] ?? null;
		$title = $block['title'] ?? null;
		$description = $block['description'] ?? null;
		$presetId = $block['presetId'] ?? null;
		$type = $block['type'] ?? null;
		$settings = $block['settings'] ?? null;

		$result = new Result();
		$result->addErrors($this->validateId($id, $path, $blackListIds)->getErrors());
		$result->addErrors($this->validateTitle($title, $path)->getErrors());
		$result->addErrors($this->validateDescription($description, $path)->getErrors());
		$result->addErrors($this->validatePresetId($presetId, $path)->getErrors());
		$typeValidationResult = $this->validateType($type, $path, $documentType);
		$blockDetail = $typeValidationResult instanceof BlockSettingsResult ? $typeValidationResult->blockDetail : null;
		$result->addErrors($typeValidationResult->getErrors());
		if ($blockDetail !== null)
		{
			try
			{
				$result->addErrors($this->validateSystemName($type, $presetId, $path)->getErrors());
				if (is_string($type) && is_string($presetId) && $presetId !== '' && !$this->metadataResolver->hasPreset($type, $presetId))
				{
					$result->addError(new Error("{$path}.presetId is not a valid preset for this block type"));
				}
			}
			catch (ServiceNotFoundException | CircularDependencyException | ObjectNotFoundException)
			{
				$result->addError(new Error("{$path}.type block system name cannot be resolved (catalog unavailable)"));
			}
		}
		$settingValidationResult = $this->settingsValidator->validate($settings, "$path.settings", $blockDetail);
		$result->addErrors($settingValidationResult->getErrors());

		$validRules = null;
		if ($blockDetail !== null)
		{
			if ($blockDetail->complexDetail !== null)
			{
				$rulesValidationResult = $this->complexRulesValidator->validate(
					$block['rules'] ?? null,
					$blockDetail->complexDetail,
					"$path.rules",
				);
				$result->addErrors($rulesValidationResult->getErrors());
				$validRules = $this->complexRulesValidator->getValidRules();
			}
			elseif (array_key_exists('rules', $block) && $block['rules'] !== null)
			{
				$result->addError(new Error("$path.rules is only allowed for complex nodes"));
			}
		}

		if ($result->isSuccess() && $this->settingsValidator->getValidSettings())
		{
			$this->validBlock = new AgentBlock(
				$type,
				$title ?? '',
				$id,
				$this->settingsValidator->getValidSettings(),
				$description,
				is_string($presetId) && $presetId !== '' ? $presetId : null,
				$validRules,
			);
			$this->validBlockDetail = $blockDetail;
		}

		$this->id = $id;

		return $result;
	}

	private function validateId(mixed $id, string $path, array $blackListIds): Result
	{
		if (!is_string($id) || $id === '')
		{
			return (new Result())->addError(new Error("{$path}.id should be not empty string"));
		}

		if (in_array($id, $blackListIds, true))
		{
			return (new Result())->addError(new Error("{$path}.id should be unique value"));
		}

		return new Result();
	}

	private function validateTitle(mixed $title, string $path): Result
	{
		return $this->validateOptionalText($title, "{$path}.title", self::TITLE_MAX_LENGTH);
	}

	private function validateDescription(mixed $description, string $path): Result
	{
		return $this->validateOptionalText($description, "{$path}.description", self::DESCRIPTION_MAX_LENGTH);
	}

	private function validatePresetId(mixed $presetId, string $path): Result
	{
		return $this->validateOptionalText($presetId, "{$path}.presetId", self::PRESET_ID_MAX_LENGTH);
	}

	private function validateOptionalText(mixed $value, string $path, int $maxLength): Result
	{
		if ($value === null)
		{
			return new Result();
		}

		if (!is_string($value))
		{
			return (new Result())->addError(new Error("{$path} should be string"));
		}

		if (mb_strlen($value) > $maxLength)
		{
			return (new Result())->addError(new Error("{$path} should be at most {$maxLength} characters"));
		}

		return new Result();
	}

	private function validateType(mixed $type, string $path, DocumentDescription $documentType): Result|BlockSettingsResult
	{
		if (!is_string($type) || $type === '')
		{
			return (new Result())->addError(new Error("{$path}.type should be not empty string"));
		}

		$blockDetail = $this->blockDescriptionCache->get($type, $documentType);

		if ($blockDetail === null)
		{
			return (new Result())->addError(new Error("{$path}.type is incorrect type"));
		}

		return new BlockSettingsResult($blockDetail);
	}

	/**
	 * Fail-closed guard: a block whose type validates must also have a resolvable, non-empty system name.
	 * That name becomes node.title in the draft converter (same source — ActivityDescription::getName()),
	 * so a nameless-but-otherwise-valid type must be rejected here instead of yielding an empty node title.
	 *
	 * Multi-preset activities carry their name on the preset, so the guard resolves with the supplied
	 * presetId: a preset block with a valid presetId passes, while the same type without a presetId (empty
	 * base name) is still rejected — the error hints that a presetId is required for such blocks.
	 */
	private function validateSystemName(mixed $type, mixed $presetId, string $path): Result
	{
		$normalizedPresetId = is_string($presetId) && $presetId !== '' ? $presetId : null;
		$systemName = is_string($type)
			? $this->metadataResolver->resolveSystemName($type, $normalizedPresetId)
			: '';
		if (trim($systemName) === '')
		{
			$message = "{$path}.type block system name is not defined";
			if ($normalizedPresetId === null)
			{
				// The presetId hint only helps when none was supplied; with a bad presetId the
				// "not a valid preset" error already explains the failure, so the hint would mislead.
				$message .= ' (specify presetId for multi-preset blocks)';
			}

			return (new Result())->addError(new Error($message));
		}

		return new Result();
	}

	public function getValidBlock(): ?AgentBlock
	{
		return $this->validBlock;
	}

	public function getValidBlockDetail(): ?BlockTypeDetail
	{
		return $this->validBlockDetail;
	}

	public function getId(): mixed
	{
		return $this->id;
	}
}