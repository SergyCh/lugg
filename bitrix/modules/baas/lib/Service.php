<?php

namespace Bitrix\Baas;

use Bitrix\Main;
use Bitrix\Baas;

class Service implements \JsonSerializable
{
	public const CODE_ALL_PACKAGES = 'all_packages';
	private string $code;
	private ?Baas\Model\Service $data;
	private Main\Type\Date $expirationDate;
	private string $languageId;
	private Baas\Baas $baasService;

	public function __construct(
		string $code,
		?Baas\Model\Service $data = null,
		Baas\Baas $baasService = null,
	)
	{
		$this->code = $code;
		$this->data = $data;
		$this->baasService = $baasService ?? Baas\Baas::getInstance();

		$this->init();
	}

	protected function init(): void
	{
		$this->expirationDate = $this->data?->getExpirationDate() ?? Main\Type\Date::createFromTimestamp(0);
		$this->languageId = defined('LANGUAGE_ID') ? constant('LANGUAGE_ID') : 'en';
	}

	public function getCode(): string
	{
		return $this->code;
	}

	public function setLanguage(string $languageId): static
	{
		$this->languageId = substr($languageId, 0, 2);

		return $this;
	}

	public function __call($name, $arguments)
	{
		if (substr($name, 0, 3) == 'get')
		{
			return $this->data?->{$name}();
		}

		throw new Main\SystemException(sprintf(
			'Unknown method `%s` for object `%s`', $name, get_called_class()
		));
	}

	public function getTitle(): string
	{
		return $this->data?->getLanguageInfo()[$this->languageId]['TITLE']
			?? $this->data?->getLanguageInfo()[$this->languageId]['title']
			?? $this->data?->getTitle()
			?? $this->code
		;
	}

	public function getActiveSubtitle(): string
	{
		return $this->data?->getLanguageInfo()[$this->languageId]['activeSubtitle']
			?? $this->data?->getLanguageInfo()[$this->languageId]['ACTIVE_SUBTITLE']
			?? $this->data?->getActiveSubtitle()
			?? ''
		;
	}

	public function getInactiveSubtitle(): string
	{
		return $this->data?->getLanguageInfo()[$this->languageId]['inactiveSubtitle']
			?? $this->data?->getLanguageInfo()[$this->languageId]['INACTIVE_SUBTITLE']
			?? $this->data?->getInactiveSubtitle()
			?? ''
		;
	}

	public function x(): string
	{
		if ($this->isEnabled())
		{
			return $this->getActiveSubtitle();
		}

		return $this->getInactiveSubtitle();
	}

	public function getDescription(): string
	{
		return $this->data?->getLanguageInfo()[$this->languageId]['description']
			?? $this->data?->getLanguageInfo()[$this->languageId]['DESCRIPTION']
			?? $this->data?->getDescription()
			?? ''
		;
	}

	public function getExpirationDate(): Main\Type\Date
	{
		return $this->expirationDate;
	}

	public function getData(): ?Baas\Model\Service
	{
		return $this->data;
	}

	/**
	 * This service can bew bought in this region in general.
	 */
	public function isAvailable(): bool
	{
		return $this->baasService->isAvailable() && !empty($this->data);
	}

	/**
	 * This service has actual packages.
	 */
	public function isActual(): bool
	{
		return $this->expirationDate >= (new Main\Type\Date());
	}

	/**
	 * This portal has the boost.
	 * This service is available in this region and this service has active packages.
	 */
	public function isEnabled(): bool
	{
		return $this->isAvailable()
			&& $this->isActual()
		;
	}

	/**
	 * This portal has the boost service and can use it.
	 * The service has active values, there are actual packages,
	 * the service can be purchased in this region,
	 * the portal license is active and paid.
	 * Ex. If License is not paid, the service can not be used, and this method will return false.
	 */
	public function isActive(): bool
	{
		return $this->baasService->isActive()
			&& $this->isEnabled()
			&& $this->getValue() > $this->data?->getMinimalValue()
		;
	}

	public function isRefundable(): bool
	{
		return true;
	}

	public function isRenewable(): bool
	{
		return $this->data?->getRenewable() === 'Y';
	}

	public function getValue(): ?int
	{
		return $this->data?->getCurrentValue();
	}

	public function canConsume(int $units = 1): bool
	{
		return ($this->data->getCurrentValue() - $units) >= $this->data->getMinimalValue();
	}

	public function consume(int $units = 1): Main\Result
	{
		$result = (new Baas\Service\Action\ConsumeAction($this, $units))->run();
		if ($result->isSuccess())
		{
			$this->pull();
		}

		return $result;
	}

	public function forceConsume(int $units = 1): Main\Result
	{
		$result = (new Baas\Service\Action\ForceConsumeAction($this, $units))->run();
		if ($result->isSuccess())
		{
			$this->pull();
		}

		return $result;
	}

	public function canRefund(): bool
	{
		return $this->isRefundable();
	}

	/**
	 * @deprecated
	 */
	public function release(string $consumptionId): Main\Result
	{
		return $this->refund($consumptionId);
	}

	public function refund(string $consumptionId): Main\Result
	{
		$result = (new Baas\Service\Action\RefundAction($this, $consumptionId))->run();
		if ($result->isSuccess())
		{
			$this->pull();
		}

		return $result;
	}

	public function pull($inAQueue = false): Main\Result
	{
		$pullAction = new Baas\Service\Action\SendIntoPullAction($this);
		if ($inAQueue)
		{
			$pullAction->putInAQueue();
		}

		return $pullAction->run();
	}

	public function jsonSerialize(): array
	{
		return [
			'code' => $this->data?->getCode(),
			'value' => $this->getValue(),
			'isAvailable' => $this->isAvailable(),
			'isEnabled' => $this->isEnabled(),
			'isActual' => $this->isActual(),
			'isActive' => $this->isActive(),
			'title' => $this->getTitle(),
			'activeSubtitle' => $this->getActiveSubtitle(),
			'inactiveSubtitle' => $this->getInactiveSubtitle(),
			'description' => $this->getDescription(),
			'featurePromotionCode' => $this->data?->getFeaturePromotionCode(),
			'helperCode' => $this->data?->getHelperCode(),
			'icon' => [
				'className' => $this->data?->getIconClass(),
				'color' => $this->data?->getIconColor(),
				'style' => $this->data?->getIconStyle(),
			],
		];
	}

	public function __serialize(): array
	{
		return $this->jsonSerialize();
	}
}
