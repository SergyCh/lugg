<?php

declare(strict_types=1);

namespace Bitrix\Vibecodeconnector\Infrastructure\Controller;

use Bitrix\Main\Command\Exception\CommandException;
use Bitrix\Main\DI\ServiceLocator;
use Bitrix\Main\Engine\ActionFilter\Csrf;
use Bitrix\Main\Engine\ActionFilter\HttpMethod;
use Bitrix\Main\Engine\Controller;
use Bitrix\Main\Engine\Response;
use Bitrix\Main\Error;
use Bitrix\Main\Loader;
use Bitrix\Main;
use Bitrix\Main\Request;
use Bitrix\Vibecodeconnector\Infrastructure\Controller\ActionFilter\CheckIncomingJwt;
use Bitrix\Vibecodeconnector\Internal\Exception\ProvisioningFailedException;
use Bitrix\Vibecodeconnector\Internal\Integration\Rest\MarketSubscriptionGate;
use Bitrix\Vibecodeconnector\Internal\Integration\Socialservices\NetworkService;
use Bitrix\Vibecodeconnector\Internal\Repository\Pairing\PairingRepository;
use Bitrix\Vibecodeconnector\Internal\Service\Messenger\Message\UserListPullMessage;
use Bitrix\Vibecodeconnector\Internal\Service\Messenger\UserListPullQueueGuard;
use Bitrix\Vibecodeconnector\Internal\Service\DeveloperKeyService;
use Bitrix\Vibecodeconnector\Internal\Service\Provisioning\ApiKey;
use Bitrix\Vibecodeconnector\Internal\Service\Provisioning\ApplicationKey;
use Bitrix\Vibecodeconnector\Internal\Service\Provisioning\EntryPoint;
use Bitrix\Vibecodeconnector\Internal\Service\Provisioning\VibeCodeAccessGuard;

final class VibecodePort extends Controller implements IncomingServerAware
{
	private NetworkService $networkService;
	private ?string $incomingServerIss = null;
	private readonly ?UserListPullQueueGuard $userListPullQueueGuard;
	private MarketSubscriptionGate $subscriptionGate;
	private VibeCodeAccessGuard $accessGuard;

	public function __construct(?Request $request = null, ?UserListPullQueueGuard $userListPullQueueGuard = null)
	{
		$this->userListPullQueueGuard = $userListPullQueueGuard;
		parent::__construct($request);
	}

	public function init(): void
	{
		parent::init();
		$this->networkService = new NetworkService();
		$this->subscriptionGate = new MarketSubscriptionGate();
		$this->accessGuard = new VibeCodeAccessGuard();
	}

	public function setIncomingServerIss(?string $iss): void
	{
		$this->incomingServerIss = $iss;
	}

	public function setSubscriptionGate(MarketSubscriptionGate $gate): void
	{
		$this->subscriptionGate = $gate;
	}

	public function setAccessGuard(VibeCodeAccessGuard $accessGuard): void
	{
		$this->accessGuard = $accessGuard;
	}

	protected function getDefaultPreFilters()
	{
		return [
			new HttpMethod([HttpMethod::METHOD_POST]),
			new CheckIncomingJwt(),
			new Csrf(false),
		];
	}

	public function configureActions(): array
	{
		return [
			'ping' => [
				'-prefilters' => [
					CheckIncomingJwt::class,
				],
			],
			'getPortalNetworkId' => [
				'-prefilters' => [
					CheckIncomingJwt::class,
				],
			],
		];
	}

	public function getDeveloperKeyAction(int $userId): Response\AjaxJson
	{
		try
		{
			$developerKey = (new DeveloperKeyService(EntryPoint::vibecode($this->incomingServerIss)))->issueFor($userId);

			return Response\AjaxJson::createSuccess(
				['webhookUrl' => $developerKey->url],
			);
		}
		catch (ProvisioningFailedException $exception)
		{
			$this->addProvisioningError($exception, 'WEBHOOK_ISSUE_FAILED', userId: $userId);

			return Response\AjaxJson::createError($this->errorCollection);
		}
		catch (\Throwable $e)
		{
			$this->addError($this->classifyIssueError($e));

			return Response\AjaxJson::createError($this->errorCollection);
		}
	}

	public function getDeveloperKeyByNetworkUserIdAction(string $networkUserId): Response\AjaxJson
	{
		$userId = 0;
		try
		{
			$userId = $this->networkService->getUserIdByNetworkId($networkUserId);
			if ($userId === null)
			{
				$this->addError(new Error(
					'Portal user not found for the given network user id',
					'NETWORK_USER_NOT_FOUND',
				));

				return Response\AjaxJson::createError($this->errorCollection);
			}

			$developerKey = (new DeveloperKeyService(EntryPoint::vibecode($this->incomingServerIss)))->issueFor($userId);

			return Response\AjaxJson::createSuccess(
				['webhookUrl' => $developerKey->url],
			);
		}
		catch (ProvisioningFailedException $exception)
		{
			$this->addProvisioningError($exception, 'WEBHOOK_ISSUE_FAILED', userId: $userId);

			return Response\AjaxJson::createError($this->errorCollection);
		}
		catch (\Throwable $e)
		{
			$this->addError($this->classifyIssueError($e));

			return Response\AjaxJson::createError($this->errorCollection);
		}
	}

	/**
	 * Maps a developer-key issue failure to a specific machine-readable error code.
	 * Unlike the apiKey/appKey branches, a non-access CommandException is mapped to a
	 * code here instead of being rethrown, so every failure stays inside createError.
	 * Any unrecognized Throwable falls back to the stable WEBHOOK_ISSUE_FAILED code.
	 */
	private function classifyIssueError(\Throwable $e): Error
	{
		if ($e instanceof ProvisioningFailedException)
		{
			$code = $e->getErrorCode() ?? 'WEBHOOK_ISSUE_FAILED';
		}
		elseif ($e instanceof CommandException)
		{
			$previous = $e->getPrevious();
			$code = match (true)
			{
				$previous instanceof Main\AccessDeniedException => 'WEBHOOK_ISSUE_FORBIDDEN',
				$previous instanceof Main\ObjectNotFoundException => 'WEBHOOK_ISSUE_USER_NOT_FOUND',
				default => 'WEBHOOK_ISSUE_FAILED',
			};
		}
		else
		{
			$code = 'WEBHOOK_ISSUE_FAILED';
		}

		return new Error($e->getMessage(), $code);
	}

	/**
	 * @param string[] $scopes
	 */
	public function createApiKeyAction(int $userId, array $scopes, string $title): Response\AjaxJson
	{
		try
		{
			$webhookUrl = (new ApiKey\Issuer(
				EntryPoint::vibecode($this->incomingServerIss),
				subscriptionGate: $this->subscriptionGate,
				accessGuard: $this->accessGuard,
			))->issue($userId, $scopes, $title);

			return Response\AjaxJson::createSuccess(['webhookUrl' => $webhookUrl]);
		}
		catch (ProvisioningFailedException $exception)
		{
			$this->addProvisioningError($exception, 'APIKEY_ISSUE_ACCESS_FAILED', userId: $userId);
		}
		catch (CommandException $exception)
		{
			$previousException = $exception->getPrevious();

			if ($previousException instanceof Main\AccessDeniedException)
			{
				$this->addError(new Error($previousException->getMessage(), 'APIKEY_ISSUE_ACCESS_FAILED'));
			}
			else
			{
				throw $previousException ?? $exception;
			}
		}
		catch (\Throwable $e)
		{
			$this->addError(new Error($e->getMessage(), 'APIKEY_ISSUE_FAILED'));
		}

		return Response\AjaxJson::createError($this->errorCollection);
	}

	/**
	 * @param string[] $scopes
	 * @param array<string, string> $menuTitles
	 */
	public function createApplicationKeyAction(
		int $userId,
		string $handlerUrl,
		array $scopes,
		string $title,
		bool $onlyApi = true,
		bool $mobile = false,
		string $installUrl = '',
		array $menuTitles = [],
		?string $applicationToken = null,
	): Response\AjaxJson
	{
		try
		{
			$app = (new ApplicationKey\Issuer(
				EntryPoint::vibecode($this->incomingServerIss),
				subscriptionGate: $this->subscriptionGate,
				accessGuard: $this->accessGuard,
			))->issue(
				$userId,
				$handlerUrl,
				$scopes,
				$title,
				$onlyApi,
				$mobile,
				$installUrl,
				$menuTitles,
				$applicationToken,
			);

			return Response\AjaxJson::createSuccess([
				'clientId' => $app->getClientId(),
				'clientSecret' => $app->getClientSecret(),
				'applicationToken' => $app->getApplicationToken(),
				'appId' => (int)$app->getId(),
			]);
		}
		catch (ProvisioningFailedException $exception)
		{
			$this->addProvisioningError($exception, 'APPKEY_INSTALL_ACCESS_FAILED', userId: $userId);
		}
		catch (CommandException $exception)
		{
			$previousException = $exception->getPrevious();

			if ($previousException instanceof Main\AccessDeniedException)
			{
				$this->addError(new Error($previousException->getMessage(), 'APPKEY_INSTALL_ACCESS_FAILED'));
			}
			else
			{
				throw new $previousException();
			}
		}
		catch (\Throwable $e)
		{
			$this->addError(new Error($e->getMessage(), 'APPKEY_INSTALL_FAILED'));
		}

		return Response\AjaxJson::createError($this->errorCollection);
	}

	/**
	 * Cloud-shared sibling of createApiKey: identifies the portal user by their
	 * Bitrix24.Network global id (used on CLOUD portals where the caller has no
	 * portal-internal user id). Resolves to a local USER_ID, then issues exactly
	 * like createApiKey.
	 *
	 * @param string[] $scopes
	 */
	public function createApiKeyByNetworkUserIdAction(string $networkUserId, array $scopes, string $title): Response\AjaxJson
	{
		$userId = 0;
		try
		{
			$userId = $this->networkService->getUserIdByNetworkId($networkUserId);
			if ($userId === null)
			{
				$this->addError(new Error(
					'Portal user not found for the given network user id',
					'NETWORK_USER_NOT_FOUND',
				));

				return Response\AjaxJson::createError($this->errorCollection);
			}

			$webhookUrl = (new ApiKey\Issuer(
				EntryPoint::vibecode($this->incomingServerIss),
				subscriptionGate: $this->subscriptionGate,
				accessGuard: $this->accessGuard,
			))->issue($userId, $scopes, $title);

			return Response\AjaxJson::createSuccess(['webhookUrl' => $webhookUrl]);
		}
		catch (ProvisioningFailedException $exception)
		{
			$this->addProvisioningError($exception, 'APIKEY_ISSUE_ACCESS_FAILED', userId: $userId);
		}
		catch (CommandException $exception)
		{
			$previousException = $exception->getPrevious();

			if ($previousException instanceof Main\AccessDeniedException)
			{
				$this->addError(new Error($previousException->getMessage(), 'APIKEY_ISSUE_ACCESS_FAILED'));
			}
			else
			{
				throw new $previousException();
			}
		}
		catch (\Throwable $e)
		{
			$this->addError(new Error($e->getMessage(), 'APIKEY_ISSUE_FAILED'));
		}

		return Response\AjaxJson::createError($this->errorCollection);
	}

	/**
	 * Cloud-shared sibling of createApplicationKey (see createApiKeyByNetworkUserId).
	 *
	 * @param string[] $scopes
	 * @param array<string, string> $menuTitles
	 */
	public function createApplicationKeyByNetworkUserIdAction(
		string $networkUserId,
		string $handlerUrl,
		array $scopes,
		string $title,
		bool $onlyApi = true,
		bool $mobile = false,
		string $installUrl = '',
		array $menuTitles = [],
		?string $applicationToken = null,
	): Response\AjaxJson
	{
		$userId = 0;
		try
		{
			$userId = $this->networkService->getUserIdByNetworkId($networkUserId);
			if ($userId === null)
			{
				$this->addError(new Error(
					'Portal user not found for the given network user id',
					'NETWORK_USER_NOT_FOUND',
				));

				return Response\AjaxJson::createError($this->errorCollection);
			}

			$app = (new ApplicationKey\Issuer(
				EntryPoint::vibecode($this->incomingServerIss),
				subscriptionGate: $this->subscriptionGate,
				accessGuard: $this->accessGuard,
			))->issue(
				$userId,
				$handlerUrl,
				$scopes,
				$title,
				$onlyApi,
				$mobile,
				$installUrl,
				$menuTitles,
				$applicationToken,
			);

			return Response\AjaxJson::createSuccess([
				'clientId' => $app->getClientId(),
				'clientSecret' => $app->getClientSecret(),
				'applicationToken' => $app->getApplicationToken(),
				'appId' => (int)$app->getId(),
			]);
		}
		catch (ProvisioningFailedException $exception)
		{
			$this->addProvisioningError($exception, 'APPKEY_INSTALL_ACCESS_FAILED', userId: $userId);
		}
		catch (CommandException $exception)
		{
			$previousException = $exception->getPrevious();

			if ($previousException instanceof Main\AccessDeniedException)
			{
				$this->addError(new Error($previousException->getMessage(), 'APPKEY_INSTALL_ACCESS_FAILED'));
			}
			else
			{
				throw $previousException ?? $exception;
			}
		}
		catch (\Throwable $e)
		{
			$this->addError(new Error($e->getMessage(), 'APPKEY_INSTALL_FAILED'));
		}

		return Response\AjaxJson::createError($this->errorCollection);
	}

	public function checkConnectionAction(): Response\AjaxJson
	{
		return Response\AjaxJson::createSuccess(
			['OK'],
		);
	}

	public function userListChangedAction(int $version): Response\AjaxJson
	{
		$pairing = (new PairingRepository())->findByIss((string)$this->incomingServerIss);
		if ($pairing === null)
		{
			$this->addError(new Error('Pairing not found', 'PAIRING_NOT_FOUND'));

			return Response\AjaxJson::createError($this->errorCollection);
		}

		try
		{
			$message = new UserListPullMessage(
				pairingIss: $pairing->iss,
				endpointUrl: $pairing->endpointUrl,
				version: $version,
			);
			$userListPullQueueGuard = $this->userListPullQueueGuard ?? new UserListPullQueueGuard();
			if (!$userListPullQueueGuard->tryEnqueue($message))
			{
				throw new \RuntimeException('User list pull queue is unavailable');
			}
		}
		catch (\Throwable)
		{
			$this->addError(new Error('Unable to enqueue user list pull', 'USER_LIST_PULL_ENQUEUE_FAILED'));

			return Response\AjaxJson::createError($this->errorCollection);
		}

		return Response\AjaxJson::createSuccess();
	}

	public function pingAction(): Response\AjaxJson
	{
		return Response\AjaxJson::createSuccess(
			['OK'],
		);
	}

	public function getPortalNetworkIdAction(): Response\AjaxJson
	{
		if (!$this->networkService->isCloudPortal())
		{
			$this->addError(new Error(
				'Portal network id is available on cloud portals only',
				'NOT_CLOUD_PORTAL',
			));

			return Response\AjaxJson::createError($this->errorCollection);
		}

		$networkId = $this->networkService->getPortalNetworkId();
		if ($networkId === null)
		{
			$this->addError(new Error(
				'Portal network id is not configured on this cloud portal',
				'NETWORK_ID_UNAVAILABLE',
			));

			return Response\AjaxJson::createError($this->errorCollection);
		}

		return Response\AjaxJson::createSuccess(['networkId' => $networkId]);
	}

	private function addProvisioningError(
		ProvisioningFailedException $exception,
		string $fallbackCode,
		?\Closure $projectionResolver = null,
		int $userId = 0,
	): void
	{
		$errorCode = $exception->getErrorCode() ?? $fallbackCode;
		$customData = $errorCode === VibeCodeAccessGuard::ERROR_CODE
			? $this->getVibePlusUpsellPayload($projectionResolver, $userId)
			: null;

		$this->addError(new Error(
			$exception->getMessage(),
			$errorCode,
			$customData,
		));
	}

	private function getVibePlusUpsellPayload(
		?\Closure $projectionResolver = null,
		int $userId = 0,
	): ?array
	{
		try
		{
			if ($projectionResolver !== null)
			{
				return $projectionResolver($userId);
			}

			if (!Loader::includeModule('bitrix24'))
			{
				return null;
			}

			$serviceLocator = ServiceLocator::getInstance();
			if (!$serviceLocator->has(\Bitrix\Bitrix24\Public\Service\VibePlus\UpsellProjectionProvider::class))
			{
				return null;
			}

			return $serviceLocator
				->get(\Bitrix\Bitrix24\Public\Service\VibePlus\UpsellProjectionProvider::class)
				->getProjectionForUser($userId)
				?->toArray()
			;
		}
		catch (\Throwable)
		{
			return null;
		}
	}
}
