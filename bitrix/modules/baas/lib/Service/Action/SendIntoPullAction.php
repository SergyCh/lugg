<?php

namespace Bitrix\Baas\Service\Action;

use \Bitrix\Baas;
use \Bitrix\Main;
use \Bitrix\Pull;

class SendIntoPullAction extends ServiceAction
{
	public const PULL_CHANNEL = 'baas_services';
	private bool $inAQueue = false;
	/*@var Functions[] $queue */
	private static $queue = [];

	public function run(): Main\Result
	{
		$result = new Main\Result;
		if (Main\Loader::includeModule('pull') && \CPullOptions::GetNginxStatus())
		{
			$callback = function() {
				\CPullWatch::AddToStack(self::PULL_CHANNEL, [
					'module_id' => 'baas',
					'command' => 'updateService',
					'params' => [
						'service' => $this->service->jsonSerialize(),
						'packages' => (new PackPurchaseInfoAction($this->service))->run()->getData(),
						'purchaseCount'=> count(Baas\Baas::getInstance()->getPurchases())
					]
				]);
			};

			if (!$this->inAQueue)
			{
				Main\Application::getInstance()->addBackgroundJob($callback);
			}
			else
			{
				if (empty(self::$queue))
				{
					Main\Application::getInstance()->addBackgroundJob([self::class, 'releaseQueue']);
				}

				self::$queue[] = $callback;
			}
		}

		return $result;
	}

	public static function releaseQueue()
	{
		if (!empty(self::$queue))
		{
			\CPullWatch::AddToStack(self::PULL_CHANNEL, [
				'module_id' => 'baas',
				'command' => 'queueServices',
				'params' => [
					'status'=> 'start'
				]
			]);

			while (($callback = array_shift(self::$queue)) && is_callable($callback))
			{
				$callback();
			}

			\CPullWatch::AddToStack(self::PULL_CHANNEL, [
				'module_id' => 'baas',
				'command' => 'queueServices',
				'params' => [
					'status'=> 'finish'
				]
			]);
		}
	}

	public function putInAQueue(): static
	{
		$this->inAQueue = true;

		return $this;
	}
}
