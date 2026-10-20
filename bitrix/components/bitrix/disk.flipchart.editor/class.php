<?php

use Bitrix\Disk\Document\Flipchart\BoardService;
use Bitrix\Disk\Document\Flipchart\Configuration;
use Bitrix\Disk\Document\Flipchart\DualMode\ConfigurationException;
use Bitrix\Disk\Document\Flipchart\DualMode\PilotLog;
use Bitrix\Disk\Document\Flipchart\DualMode\ServiceProfile;
use Bitrix\Disk\Document\Flipchart\DualMode\ServiceProfileResolver;
use Bitrix\Disk\Document\Flipchart\FramePolicy;
use Bitrix\Disk\Document\Flipchart\JwtService;
use Bitrix\Disk\Document\Models\DocumentSession;
use Bitrix\Disk\Document\Models\GuestUser;
use Bitrix\Disk\Driver;
use Bitrix\Disk\File;
use Bitrix\Disk\Internal\Service\DocumentHeader\HeaderCompositionService;
use Bitrix\Disk\User;
use Bitrix\Main\Analytics\AnalyticsEvent;
use Bitrix\Main\Application;
use Bitrix\Main\ArgumentException;
use Bitrix\Main\DI\ServiceLocator;
use Bitrix\Main\Engine\CurrentUser;
use Bitrix\Main\Engine\UrlManager;
use Bitrix\Main\Localization\Loc;
use Bitrix\Main\SystemException;
use Bitrix\Disk\Internals\DiskComponent;
use Bitrix\Main\ModuleManager;
use Bitrix\Main\Context;

if (!defined("B_PROLOG_INCLUDED") || B_PROLOG_INCLUDED!==true) die;

Loc::loadMessages(__FILE__);

class CDiskFlipchartViewerComponent extends DiskComponent
{

	const DISPLAY_VARIANTS = [
		'desktop',
		'mobile',
	];

	const DEFAULT_DISPLAY_VARIANT = 'desktop';

	const MOBILE_DISPLAY_VARIANT = 'mobile';

	private bool $isExternalLinkMode = false;
	private bool $isViewMode = false;
	private bool $isEditMode = false;
	private ?DocumentSession $session = null;

	private function convertDocumentId(int|string $documentId, $versionId = null): string
	{
		return BoardService::convertDocumentIdToExternal($documentId, $versionId);
	}

	private function generateToken(JwtService $jwt): ?string
	{
		$session = $this->session;

		if ($this->isNewElement())
		{
			$jwt->addWebhookGetParam('newBoard', '1');
		}

		if ($_GET['c_element'] ?? null)
		{
			$jwt->addWebhookGetParam('c_element', $_GET['c_element']);
		}

		return $jwt->generateToken(
			$this->isViewMode,
			[
				'user_id' => $this->arParams['USER_ID'],
				'username' => $this->arParams['USERNAME'],
				'avatar_url' => $this->arParams['AVATAR_URL'] ?? null,
				'fileUrl' => $this->arParams['DOCUMENT_URL'],
				'download_link' => $this->arParams['DOCUMENT_URL'],
				'document_id' => $this->convertDocumentId($session->getObject()->getId(), $session->getVersionId()),
				'session_id' => $session->getExternalHash(),
				'file_name' => $this->arParams['ORIGINAL_FILE']?->getNameWithoutExtension() ?? $session->getObject()->getNameWithoutExtension(),
				'salt' => crc32($session->getCreateTime()),
				'analytics' => [
					'action' => 'open',
					'value1' => $this->isNewElement() ? 'new_element' : 'old_element',
				],
			],
		);
	}

	private function getDisplayVariant()
	{
		$variant = $this->arParams['DISPLAY_VARIANT'] ?? $_GET['variant'] ?? null;
		if (!in_array($variant, self::DISPLAY_VARIANTS))
		{
			$variant = self::DEFAULT_DISPLAY_VARIANT;
		}

		return $variant;
	}

	private function prepareSdkParams(): void
	{
		$session = $this->session;
		$jwt = new JwtService($session->getUser());

		$profile = ServiceProfileResolver::createFromOptions()->resolveForEditor($session->getObject());
		if ($profile === null)
		{
			// null is a full outcome of the resolver, not an error: no instance may be contacted with this
			// object's id. Checking before the token is minted avoids a proxy round trip
			// (JwtService::generateToken() signs data on the proxy) for an object no instance may serve.
			PilotLog::error(
				'Board service profile is not resolved: {entryPoint}, object {objectId}',
				[
					'entryPoint' => 'prepareSdkParams',
					'objectId' => (int)$session->getObjectId(),
				],
			);

			throw new SystemException('Board service profile is not resolved.');
		}

		$token = $this->generateToken($jwt);

		if ($profile === ServiceProfile::New)
		{
			// The new instance is unknown to the cloud proxy, so this profile never goes through it.
			try
			{
				$appUrl = Configuration::getAppUrl(ServiceProfile::New);
			}
			catch (ConfigurationException $exception)
			{
				// executeComponent() swallows this on an ordinary request with debug off, so without an
				// unconditional record the user gets an empty slider and the portal logs hold nothing.
				PilotLog::error(
					'Board service app url is not configured: {entryPoint}, object {objectId}, {reason}',
					[
						'entryPoint' => 'prepareSdkParams',
						'objectId' => (int)$session->getObjectId(),
						'reason' => $exception->getMessage(),
					],
				);

				throw $exception;
			}
		}
		elseif (Configuration::isUsingDocumentProxy())
		{
			$appUrl = $jwt->getAppUrlFromProxy();
		}
		else
		{
			$appUrl = Configuration::getAppUrl();
		}

		if (!Configuration::isValidAppUrl($appUrl))
		{
			throw new SystemException('Flipchart app url is not a valid absolute url');
		}

		$this->arResult['DOCUMENT_SESSION'] = $session;
		$this->arResult['DOCUMENT_URL'] = $this->arParams['DOCUMENT_URL'];
		$this->arResult['DOCUMENT_ID'] = $this->convertDocumentId($session->getObject()->getId(), $session->getVersionId());
		$this->arResult['ORIGINAL_DOCUMENT_ID'] = $this->arParams['ORIGINAL_FILE']?->getId() ?? $session->getObject()->getId();
		$this->arResult['DOCUMENT_NAME'] = $this->arParams['ORIGINAL_FILE']?->getName() ?? $session->getObject()->getName();
		$this->arResult['DOCUMENT_NAME_WITHOUT_EXTENSION'] = $this->arParams['ORIGINAL_FILE']?->getNameWithoutExtension() ?? $this->arParams['DOCUMENT_NAME_WITHOUT_EXTENSION'] ?? $session->getObject()->getNameWithoutExtension();
		$this->arResult['SESSION_ID'] = $session->getExternalHash();
		$this->arResult['APP_URL'] = $appUrl;
		$this->arResult['TOKEN'] = $token;
		$this->arResult['ACCESS_LEVEL'] = $this->isViewMode ? 'readonly' : 'editable';
		$this->arResult['EDIT_BOARD'] = $this->isEditMode;
		$this->arResult['SHOW_TEMPLATES_MODAL'] = (bool)($this->arParams['SHOW_TEMPLATES_MODAL'] ?? false);
		$this->arResult['LANGUAGE'] = $this->getLanguage();
		$this->arResult['HEADER_LOGO_URL'] = $this->getHeaderLogoUrl();

		// Task wiring is only for boards served by the new service - the vendor app has no task
		// protocol, and emptying shareElementInBitrix there would strip its own create-task item.
		$this->arResult['TASKS_ENABLED'] = Configuration::isTasksEnabled() && $profile === ServiceProfile::New;
	}

	private function prepareOtherParams(): void
	{
		$displayVariant = $this->getDisplayVariant();

		$this->arResult['DISPLAY_VARIANT'] = $displayVariant;
		$this->arResult['HEADER_COMPOSITION'] = $displayVariant === self::MOBILE_DISPLAY_VARIANT
			? null
			: $this->buildHeaderComposition()
		;
	}

	/**
	 * The header is drawn from the description the page carries, so the page it belongs to computes it.
	 * An absent description is not an error of the page: the header then asks the controller for it.
	 *
	 * The mobile variant of the page renders no container for the header at all, so it is not described
	 * either: nothing there would read the answer (@see templates/.default/template.php).
	 */
	private function buildHeaderComposition(): ?array
	{
		return ServiceLocator::getInstance()
			->get(HeaderCompositionService::class)
			->composeForPage($this->session, (int)CurrentUser::get()->getId())
		;
	}

	protected function prepareParams(): void
	{
		parent::prepareParams();

		if ($this->arParams['DOCUMENT_SESSION'] instanceof DocumentSession)
		{
			$this->session = $this->arParams['DOCUMENT_SESSION'];
			$this->isExternalLinkMode = (bool)($this->arParams['EXTERNAL_LINK_MODE'] ?? false);
			$this->isViewMode = $this->session->getType() === DocumentSession::TYPE_VIEW;
			$this->isEditMode = $this->session->getType() === DocumentSession::TYPE_EDIT;
		}
		else
		{
			throw new ArgumentException('DOCUMENT_SESSION is a required parameter!');
		}
	}

	protected function processActionDefault(): void
	{
		if (!FramePolicy::emit())
		{
			throw new SystemException('Frame policy cannot be applied: headers are already sent');
		}

		$this->prepareSdkParams();
		$this->prepareOtherParams();
		$this->includeComponentTemplate();
		$this->sendAnalytics();
	}

	protected function isNewElement(): bool
	{
		/** @var ?File $originalFile */
		$originalFile = $this->arParams['ORIGINAL_FILE'];

		return $originalFile && time() - $originalFile->getCreateTime()->getTimestamp() < 30;
	}

	protected function sendAnalytics(): void
	{
		$isNewElement = $this->isNewElement();

		Application::getInstance()->addBackgroundJob(function () use ($isNewElement) {
			$event = new AnalyticsEvent('open', 'boards', 'boards');
			if ($_GET['c_element'] ?? null)
			{
				$event->setElement($_GET['c_element']);
			}
			$event
				->setSubSection($isNewElement ? 'new_element' : 'old_element')
				->send()
			;
		});
	}

	private function getLanguage(): string
	{
		return in_array(Context::getCurrent()?->getLanguage(), Configuration::getAllowedLanguages())
			? Context::getCurrent()?->getLanguage()
			: Configuration::getDefaultLanguage();
	}

	private function getHeaderLogoUrl(): string
	{
		if ($this->isExternalLinkMode && ModuleManager::isModuleInstalled('bitrix24'))
		{
			return 'https://bitrix24.com';
		}

		if ($this->isExternalLinkMode && !ModuleManager::isModuleInstalled('bitrix24'))
		{
			return UrlManager::getInstance()->getHostUrl();
		}

		$userId = $this->getCurrentUser()->getId();
		$proxyTypeUser = Driver::getInstance()->getStorageByUserId($userId)?->getProxyType();
		if ($proxyTypeUser instanceof \Bitrix\Disk\ProxyType\User)
		{
			return $proxyTypeUser->getBaseUrlBoardsList();
		}

		return '';
	}

	private function getCurrentUser(): User
	{
		if (CurrentUser::get()->getId())
		{
			return User::getById(CurrentUser::get()->getId());
		}

		return GuestUser::create();
	}

}
