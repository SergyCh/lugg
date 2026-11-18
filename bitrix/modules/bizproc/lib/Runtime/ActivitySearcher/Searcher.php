<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Runtime\ActivitySearcher;

use Bitrix\Bizproc\Activity\ActivityDescription;
use Bitrix\Bizproc\Internal\Service\Container;
use Bitrix\Bizproc\RestActivityTable;
use Bitrix\Bizproc\Activity\Enum\ActivityType;
use Bitrix\Bizproc\Activity\Mixins\ActivityDescriptionBuilder;
use Bitrix\Main\Diag\LoggerFactory;
use Bitrix\Main\IO;
use Bitrix\Main\Loader;
use CBPRuntime;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

class Searcher
{
	use ActivityDescriptionBuilder;

	private const DESCRIPTION_FILE_NAME = '.description.php';
	private const AI_DESCRIPTION_FILE_NAME = '.ai.php';
	private const LOGGER_ID = 'bizproc.runtime.activity_searcher';

	private readonly array $folders;

	private array $loadedActivities = [];

	private array $includedAiDescriptionFiles = [];

	private ?LoggerInterface $logger = null;

	public function __construct()
	{
		$root = $_SERVER['DOCUMENT_ROOT'];
		$this->folders = [
			$root . '/local/activities',
			$root . '/local/activities/custom',
			$root . BX_ROOT . '/activities/custom',
			$root . BX_ROOT . '/activities/bitrix',
			$root . BX_ROOT . '/modules/bizproc/activities',
		];

		Loader::requireModule('ui');
	}

	private function getLogger(): LoggerInterface
	{
		return $this->logger ??= (new LoggerFactory())->createById(self::LOGGER_ID) ?? new NullLogger();
	}

	private function addLoadedActivity(string $code): void
	{
		$this->loadedActivities[$code] = true;
	}

	private function isLoadedActivity(string $code): bool
	{
		return isset($this->loadedActivities[$code]);
	}

	public function getLoadedActivities(): array
	{
		return array_keys($this->loadedActivities);
	}

	public function searchByType(string|array $type, ?array $documentType = null): Activities
	{
		$targetTypes = array_map(
			static fn($t) => mb_strtolower(trim((string)$t)),
			\CBPHelper::flatten($type),
		);

		$activities = new Activities();
		foreach ($this->folders as $folder)
		{
			$directory = new IO\Directory($folder);
			if ($directory->isExists())
			{
				foreach ($directory->getChildren() as $dir)
				{
					if (!$dir->isDirectory())
					{
						continue;
					}

					$dirName = $dir->getName();
					$key = mb_strtolower($dirName);
					if ($activities->has($key))
					{
						continue;
					}

					if (!IO\File::isFileExists($dir->getPath() . '/' . self::DESCRIPTION_FILE_NAME))
					{
						continue;
					}

					$activityDescription = $this->includeActivityDescription($folder, $dirName, $documentType);
					if (!$activityDescription)
					{
						continue;
					}

					$activityType = $activityDescription->getType();
					foreach ($activityType as $i => $singleType)
					{
						$activityType[$i] = mb_strtolower(trim($singleType));
					}

					if (count(array_intersect($targetTypes, $activityType)) > 0)
					{
						$activityDescription->setPathToActivity($folder . '/' . $dirName);
						$activities->add($key, $activityDescription);
					}
				}
			}
		}

		$restTypes = [];
		if (in_array(ActivityType::ACTIVITY->value, $targetTypes, true))
		{
			$restTypes[] = ActivityType::ACTIVITY;
			$restTypes[] = ActivityType::ROBOT;
		}
		if (in_array(ActivityType::ROBOT->value, $targetTypes, true))
		{
			$restTypes[] = ActivityType::ROBOT;
		}
		if ($restTypes)
		{
			$activities->addCollection($this->searchRestByType($restTypes));
		}

		return $activities;
	}

	public function searchByCode(string $code, ?string $lang = null): ?ActivityDescription
	{
		if (!$this->isCorrectActivityCode($code))
		{
			return null;
		}

		$normalizedCode = $this->normalizeActivityCode($code);
		if (!$normalizedCode)
		{
			return null;
		}

		if ($this->isRestActivityCode($normalizedCode))
		{
			$activity = $this->findRestActivityByInternalCode($this->extractRestInternalCode($normalizedCode), ['*']);
			if (!$activity)
			{
				return null;
			}

			return $this->buildRestActivityDescription($activity, $lang);
		}

		[, $dirPath] = $this->findActivityFile($normalizedCode);
		if (empty($dirPath))
		{
			return null;
		}

		$activityDescription = $this->includeActivityDescriptionByDirectoryPath($dirPath);

		return $activityDescription?->setPathToActivity($dirPath);

	}

	/**
	 * @param ActivityType|ActivityType[] $type
	 * @param string|null $lang
	 *
	 * @return Activities
	 */
	public function searchRestByType(ActivityType | array $type, ?string $lang = null): Activities
	{
		$targetTypes = array_filter(
			array_map(
				static fn($t) => $t instanceof ActivityType ? $t : null,
				\CBPHelper::flatten($type),
			),
		);

		$activities = [];

		if (in_array(ActivityType::ACTIVITY, $targetTypes, true))
		{
			$iterator = RestActivityTable::getList(['filter' => ['=IS_ROBOT' => 'N'], 'cache' => ['ttl' => 3600]]);
			while ($activity = $iterator->fetch())
			{
				$key = CBPRuntime::REST_ACTIVITY_PREFIX . $activity['INTERNAL_CODE'];
				$activities[$key] = $this->buildRestActivityDescription($activity, $lang);
			}
		}

		if (in_array(ActivityType::ROBOT, $targetTypes, true))
		{
			$iterator = RestActivityTable::getList(['filter' => ['=IS_ROBOT' => 'Y'], 'cache' => ['ttl' => 3600]]);
			while ($activity = $iterator->fetch())
			{
				$key = CBPRuntime::REST_ACTIVITY_PREFIX . $activity['INTERNAL_CODE'];
				$activities[$key] = $this->buildRestRobotDescription($activity, $lang);
			}
		}

		return new Activities($activities);
	}

	public function isActivityExists(string $code): bool
	{
		if (!$this->isCorrectActivityCode($code))
		{
			return false;
		}

		$normalizedCode = $this->normalizeActivityCode($code);
		if (!$normalizedCode)
		{
			return false;
		}

		if ($this->isRestActivityCode($normalizedCode))
		{
			return (bool)$this->findRestActivityByInternalCode($this->extractRestInternalCode($normalizedCode));
		}

		[$fileName] = $this->findActivityFile($normalizedCode);

		return $fileName !== null;
	}

	public function includeActivityFile(string $code): bool | string
	{
		$normalizedCode = $this->normalizeActivityCode($code);
		if ($this->isLoadedActivity($normalizedCode))
		{
			return $normalizedCode;
		}


		if ($this->isRestActivityCode($normalizedCode))
		{
			$internalCode = $this->extractRestInternalCode($normalizedCode);
			$activity = $this->findRestActivityByInternalCode($internalCode);

			$restLoadedActivityCode =
				Container::instance()
					->getEvalService()
					->defineRestActivityClass($internalCode, $activity ? (int)$activity['ID'] : 0);
			if ($restLoadedActivityCode)
			{
				$this->addLoadedActivity($restLoadedActivityCode);

				return $restLoadedActivityCode;
			}
		}

		if (
			!$this->isCorrectActivityCode($normalizedCode)
			|| !$this->isActivityExists($normalizedCode)
		)
		{
			return false;
		}

		[$filePath, $dirPath] = $this->findActivityFile($normalizedCode);
		if ($filePath === null)
		{
			return false;
		}

		// Cheap guard: if the expected main activity class is not yet declared by any already-loaded
		// file there is no conflict possible - skip the expensive file-read+regex scan entirely.
		// PHP class_exists() without autoload is case-insensitive; $normalizedCode is already
		// lower-cased by normalizeActivityCode(), so 'CBP' . $normalizedCode correctly matches
		// both CBPSetField and CBPsetfield naming conventions.
		// Only when the class IS already declared do we pay for the full content scan.
		$expectedClass = 'CBP' . $normalizedCode;
		if (class_exists($expectedClass, false) && $this->hasConflictingClassDeclaration($filePath))
		{
			// Including would trigger a non-catchable class-redeclaration fatal.
			// Treat the activity as already loaded so callers can fail on the expected
			// class-exists check rather than breaking the whole request.
			$this->addLoadedActivity($normalizedCode);

			return $normalizedCode;
		}

		$this->loadLocalization($dirPath, $normalizedCode . '.php');
		include_once($filePath);

		$this->addLoadedActivity($normalizedCode);

		return $normalizedCode;
	}

	public function includeActivityAiDescriptionFile(string $code): bool
	{
		$normalizedCode = $this->normalizeActivityCode($code);
		if (!$this->isCorrectActivityCode($normalizedCode))
		{
			return false;
		}

		[$filePath, $dirPath] = $this->findActivityAiDescriptionFile($normalizedCode);
		if (!$filePath)
		{
			return false;
		}

		if (isset($this->includedAiDescriptionFiles[$filePath]))
		{
			return true;
		}

		$this->includedAiDescriptionFiles[$filePath] = true;
		if ($this->hasConflictingClassDeclaration($filePath))
		{
			// including the file would be a non-catchable fatal class redeclaration; the file is reported
			// as present, so the caller fails on the expected class check instead of breaking the whole request
			return true;
		}

		$this->loadLocalization($dirPath, static::AI_DESCRIPTION_FILE_NAME);
		include_once($filePath);

		return true;
	}

	private function hasConflictingClassDeclaration(string $filePath): bool
	{
		$content = IO\File::getFileContents($filePath);
		if (!is_string($content))
		{
			return false;
		}

		// Strip block comments (/* ... */) and line comments (// ...) to avoid false positives
		// from class-like tokens appearing inside comment blocks.
		$stripped = preg_replace('/\/\*.*?\*\//s', '', $content);
		$stripped = preg_replace('/\/\/[^\n]*/m', '', (string)$stripped);
		$stripped = (string)$stripped;

		// Extract the namespace declared in the file (first `namespace` statement).
		// PHP allows only one namespace per file in the common single-namespace pattern.
		$namespace = '';
		if (preg_match('/^\s*namespace\s+([\\\\\w]+)\s*[;{]/m', $stripped, $nsMatch))
		{
			$namespace = trim($nsMatch[1]);
		}

		preg_match_all(
			'/^\s*(?:final\s+|abstract\s+|readonly\s+)*class\s+([A-Za-z_][A-Za-z0-9_]*)/mi',
			$stripped,
			$matches
		);
		foreach ($matches[1] as $className)
		{
			if ($namespace !== '')
			{
				// Namespaced declaration: FQN is `Namespace\ClassName`.
				// Only check the FQN to avoid false positives against unrelated global classes.
				if (class_exists($namespace . '\\' . $className, false))
				{
					return true;
				}
			}
			else
			{
				// Global namespace: bare class name IS the FQN.
				if (class_exists($className, false))
				{
					return true;
				}
			}
		}

		return false;
	}

	/**
	 * @param string $code
	 * @return array{0: string|null, 1: string|null}
	 */
	private function findActivityFile(string $code): array
	{
		foreach ($this->folders as $folder)
		{
			$fileName = $folder . '/' . $code . '/' . $code . '.php';
			if (IO\File::isFileExists($fileName))
			{
				return [$fileName, $folder . '/' . $code];
			}
		}

		return [null, null];
	}

	/**
	 * @param string $code
	 *
	 * * @return array{0: string|null, 1: string|null}
	 */
	private function findActivityAiDescriptionFile(string $code): array
	{
		foreach ($this->folders as $folder)
		{
			$fileName = $folder . '/' . $code . '/' . static::AI_DESCRIPTION_FILE_NAME;
			if (IO\File::isFileExists($fileName))
			{
				return [$fileName, $folder . '/' . $code];
			}
		}

		return [null, null];
	}

	public function normalizeActivityCode(string $code): string
	{
		$lowerCode = mb_strtolower($code);
		if (str_starts_with($lowerCode, 'cbp'))
		{
			$lowerCode = mb_substr($lowerCode, 3);
		}

		return $lowerCode;
	}

	private function isRestActivityCode(string $code): bool
	{
		return str_starts_with($code, CBPRuntime::REST_ACTIVITY_PREFIX);
	}

	private function isCorrectActivityCode(string $code): bool
	{
		return !(empty($code) || preg_match("#\W#", $code));
	}

	private function extractRestInternalCode(string $code): string
	{
		return mb_substr($code, mb_strlen(CBPRuntime::REST_ACTIVITY_PREFIX));
	}

	private function findRestActivityByInternalCode(string $internalCode, array $fieldsToSelect = ['ID']): ?array
	{
		$activity = RestActivityTable::getList([
			'select' => $fieldsToSelect,
			'filter' => ['=INTERNAL_CODE' => $internalCode],
			'cache' => ['ttl' => 3600],
			'limit' => 1,
		])->fetch();

		return is_array($activity) ? $activity : null;
	}

	private function includeActivityDescription(string $folder, string $dir, ?array $documentType): ?ActivityDescription
	{
		$arActivityDescription = []; // forbidden to rename
		$this->loadLocalization($folder . '/' . $dir, self::DESCRIPTION_FILE_NAME);

		try
		{
			$result = include($folder . '/' . $dir . '/' . self::DESCRIPTION_FILE_NAME);
		}
		catch (\Throwable $e)
		{
			// A broken .description.php must not crash the whole catalog traversal - skip this activity.
			$this->getLogger()->warning(
				'Skipping activity due to broken .description.php: {path} — {error}',
				['path' => $folder . '/' . $dir . '/' . self::DESCRIPTION_FILE_NAME, 'error' => $e->getMessage()],
			);

			return null;
		}

		if ($result instanceof \Bitrix\Bizproc\Activity\ActivityDescription)
		{
			return $result;
		}

		if (is_array($arActivityDescription) && !empty($arActivityDescription))
		{
			return $this->buildActivityDescription($arActivityDescription);
		}

		return null;
	}

	private function includeActivityDescriptionByDirectoryPath(string $dirPath): ?ActivityDescription
	{
		$arActivityDescription = []; // forbidden to rename
		$this->loadLocalization($dirPath, self::DESCRIPTION_FILE_NAME);

		try
		{
			$result = include($dirPath . '/' . self::DESCRIPTION_FILE_NAME);
		}
		catch (\Throwable $e)
		{
			// A broken .description.php must not crash the whole catalog traversal - skip this activity.
			$this->getLogger()->warning(
				'Skipping activity due to broken .description.php: {path} — {error}',
				['path' => $dirPath . '/' . self::DESCRIPTION_FILE_NAME, 'error' => $e->getMessage()],
			);

			return null;
		}

		if ($result instanceof \Bitrix\Bizproc\Activity\ActivityDescription)
		{
			return $result;
		}

		if (is_array($arActivityDescription) && !empty($arActivityDescription))
		{
			return $this->buildActivityDescription($arActivityDescription);
		}

		return null;
	}

	private function loadLocalization(string $path, string $filename): void
	{
		\Bitrix\Main\Localization\Loc::loadLanguageFile($path . '/' . $filename);
	}
}
