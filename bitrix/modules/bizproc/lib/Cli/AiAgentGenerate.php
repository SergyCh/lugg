<?php

declare(strict_types=1);

namespace Bitrix\Bizproc\Cli;

use Bitrix\Bizproc\Internal\AI\Agent\Generator\AgentTemplateGenerator;
use Bitrix\Bizproc\Internal\AI\Agent\Generator\AgentTestSuiteResolver;
use Bitrix\Bizproc\Internal\AI\Agent\Generator\AgentTestSuiteRunner;
use Bitrix\Bizproc\Internal\AI\Agent\Generator\GeneratedFilesSnapshot;
use Bitrix\Main\IO\Directory;
use Bitrix\Main\IO\File;
use Bitrix\Main\Loader;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Generates template.json, installer.php, and lang skeleton from template.source.json.
 *
 * After generation the agent test suite (bizproc/tests/nodes/AI_AGENT/<name>) is
 * executed; when it does not pass, the generated files are rolled back so the
 * working copy is never left with an unvalidated agent template. Pass
 * --skip-tests to generate without this validation.
 *
 * Usage: php bitrix/cli.php bizproc:ai-agent-generate <agent_name>
 * Example: php bitrix/cli.php bizproc:ai-agent-generate bitrix_ai_day_planner
 */
final class AiAgentGenerate extends Command
{
	public function isEnabled(): bool
	{
		return Loader::includeModule('bizproc');
	}

	protected function configure(): void
	{
		$this
			->setName('bizproc:ai-agent-generate')
			->setDescription('Generate AI agent template from template.source.json')
			->addArgument('name', InputArgument::REQUIRED, 'Agent directory name (e.g. bitrix_ai_day_planner)')
			->addOption(
				'skip-tests',
				null,
				InputOption::VALUE_NONE,
				'Generate without running the agent test suite (no post-generation validation and no rollback)',
			)
		;
	}

	protected function execute(InputInterface $input, OutputInterface $output): int
	{
		$io = new SymfonyStyle($input, $output);

		$agentName = $input->getArgument('name');
		if (!preg_match('/^[a-z0-9_]+$/', $agentName))
		{
			$io->error("Invalid agent name: only lowercase letters, digits and underscores allowed");

			return self::FAILURE;
		}

		$nodesDir = $this->getNodesDir();
		$agentDir = $nodesDir . '/' . $agentName;
		if (!Directory::isDirectoryExists($agentDir))
		{
			$io->error("Agent directory not found: {$agentDir}");

			return self::FAILURE;
		}

		$configPath = $agentDir . '/template.source.json';
		if (!File::isFileExists($configPath))
		{
			$io->error("Config file not found: {$configPath}");

			return self::FAILURE;
		}

		$skipTests = (bool)$input->getOption('skip-tests');

		$resolver = new AgentTestSuiteResolver($nodesDir);
		$suite = $resolver->resolve($agentName);
		$runTests = !$skipTests && $suite->hasTests();

		// Snapshot generator outputs before generation so they can be rolled back
		// when the agent test suite does not pass.
		$snapshot = null;
		if ($runTests)
		{
			$snapshot = GeneratedFilesSnapshot::capture([
				$agentDir . '/template.json',
				$agentDir . '/installer.php',
			]);
		}

		try
		{
			$generator = new AgentTemplateGenerator($nodesDir);
			$generatedFiles = $generator->generate($agentName);
		}
		catch (\Throwable $e)
		{
			$io->error($e->getMessage());

			return self::FAILURE;
		}

		foreach ($generator->getPropertyWarnings() as $warning)
		{
			$io->warning($warning);
		}

		$testsSummaryLine = '  - no AI-agent tests found';
		if ($skipTests)
		{
			$testsSummaryLine = '  - tests skipped (--skip-tests)';
		}
		elseif ($runTests)
		{
			$io->writeln(sprintf(
				'Running %d AI-agent test file(s) for %s...',
				count($suite->testFiles),
				$agentName,
			));

			$testResult = null;
			try
			{
				$testResult = (new AgentTestSuiteRunner($resolver))->runSuite($suite, $this->getDocumentRoot());
			}
			catch (\Throwable $e)
			{
				// Being unable to run the suite is not a generation failure: keep the files, just warn.
				$io->warning("Agent '{$agentName}': test suite could not run and was skipped — " . $e->getMessage());
				$testsSummaryLine = '  - tests skipped (could not run)';
			}

			if ($testResult !== null && $testResult->skippedReason !== null)
			{
				// e.g. phpunit / bootstrap not available in this environment — skip, don't roll back.
				$io->warning("Agent '{$agentName}': test suite skipped — " . $testResult->skippedReason);
				$testsSummaryLine = '  - tests skipped (test runtime unavailable)';
			}
			elseif ($testResult !== null && !$testResult->isSuccessful())
			{
				$snapshot?->restore();

				$error = [
					sprintf(
						"Agent '%s' was generated, but %d of %d test file(s) failed — generated files were rolled back.",
						$agentName,
						count($testResult->failedLabels),
						count($suite->testFiles),
					),
				];

				if ($testResult->failedLabels !== [])
				{
					$error[] = 'Failed: ' . implode(', ', $testResult->failedLabels);
				}

				$stdout = trim($testResult->stdout);
				if ($stdout !== '')
				{
					$error[] = '--- failing output (tail per file) ---';
					$error[] = $stdout;
				}

				$stderr = trim($testResult->stderr);
				if ($stderr !== '')
				{
					$error[] = '--- stderr (tail per file) ---';
					$error[] = $stderr;
				}

				$error[] = 'Re-run the suite for full output, or pass --skip-tests to generate without it.';

				$io->error($error);

				return self::FAILURE;
			}
			elseif ($testResult !== null)
			{
				$testsSummaryLine = sprintf('  - validated %d AI-agent test file(s)', count($suite->testFiles));
			}
		}

		$message = ["Agent '{$agentName}' generated successfully:"];
		foreach ($generatedFiles as $file)
		{
			$message[] = "  - {$file}";
		}
		$message[] = $testsSummaryLine;

		$io->success($message);

		return self::SUCCESS;
	}

	private function getDocumentRoot(): string
	{
		return (string)\Bitrix\Main\Application::getInstance()
			->getContext()
			->getServer()
			->getDocumentRoot();
	}

	private function getNodesDir(): string
	{
		$documentRoot = $this->getDocumentRoot();

		return $documentRoot . '/bitrix/modules/bizproc/nodes/AI_AGENT';
	}
}
