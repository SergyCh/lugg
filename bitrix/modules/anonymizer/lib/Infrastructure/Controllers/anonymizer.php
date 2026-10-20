<?php

declare(strict_types=1);

namespace Bitrix\Anonymizer\Infrastructure\Controllers;

use Bitrix\Anonymizer\Internal\Integration\AnonymizerService\ProxyConfig;
use Bitrix\Anonymizer\Public\Commands\HandleProxyCallbackResult;
use Bitrix\Main\Engine\Controller;
use Bitrix\Main\Engine\JsonPayload;
use Bitrix\Main\Error;
use Bitrix\Main\Web\Json;
use Bitrix\Main\Web\JWT;

final class Anonymizer extends Controller
{
	private ?ProxyConfig $proxyConfig = null;

	private function getProxyConfig(): ProxyConfig
	{
		return $this->proxyConfig ??= new ProxyConfig();
	}

	/**
	 * Callback from anonymizerproxy: POST body { hash, statusCode, body } and header Authorization: Bearer <JWT>.
	 * JWT is signed with the client secretKey. On success/error delegates to HandleProxyCallbackResult.
	 */
	public function proxyCallbackAction(JsonPayload $payload): void
	{
		$secretKey = $this->getProxyConfig()->getProxySecretKey();
		if ($secretKey === null)
		{
			$this->addError(new Error('Proxy not configured'));

			return;
		}

		$request = $this->getRequest();
		$authHeader = $request->getHeader('Authorization') ?? '';
		if ($authHeader === '' || stripos($authHeader, 'Bearer ') !== 0)
		{
			$this->addError(new Error('Missing or invalid Authorization header', 401));

			return;
		}

		$token = trim(substr($authHeader, strlen('Bearer ')));
		try
		{
			JWT::decode($token, $secretKey);
		}
		catch (\Exception)
		{
			$this->addError(new Error('Invalid signature', 403));

			return;
		}

		$data = $payload->getData();
		$data = is_array($data) ? $data : [];
		if ($data === [])
		{
			$raw = $payload->getRaw();
			if (is_string($raw) && $raw !== '')
			{
				try
				{
					$decoded = Json::decode($raw);
					$data = is_array($decoded) ? $decoded : [];
				}
				catch (\Exception)
				{
					$this->addError(new Error('Invalid JSON'));

					return;
				}
			}
		}

		$result = (new HandleProxyCallbackResult())->handle($data);
		if (!$result->isSuccess())
		{
			$this->addErrors($result->getErrors());
		}
	}
}