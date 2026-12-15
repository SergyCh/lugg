<?php

namespace Luggar\Docgen\Controller;

use Bitrix\Main\Engine\ActionFilter;
use Bitrix\Main\Engine\Controller;
use Bitrix\Main\Error;
use Luggar\Docgen\MeetingConfirm\Finder;
use Luggar\Docgen\MeetingConfirm\Settings;

/**
 * AJAX-действия окна подтверждения:
 *   BX.ajax.runAction('luggar:docgen.meetingconfirm.list')
 *   BX.ajax.runAction('luggar:docgen.meetingconfirm.answer', {data: {eventId, status}})
 */
class MeetingConfirm extends Controller
{
    public function configureActions(): array
    {
        $filters = [
            'prefilters' => [
                new ActionFilter\Authentication(),
                new ActionFilter\HttpMethod([ActionFilter\HttpMethod::METHOD_POST]),
                new ActionFilter\Csrf(),
            ],
        ];

        return [
            'list' => $filters,
            'answer' => $filters,
        ];
    }

    public function listAction(): array
    {
        if (!Settings::isEnabled()) {
            return ['items' => []];
        }

        return ['items' => Finder::getPending($this->getUserId())];
    }

    public function answerAction(int $eventId, string $status): ?array
    {
        $userId = $this->getUserId();

        try {
            Finder::answer($userId, $eventId, $status);
        } catch (\Throwable $e) {
            $this->addError(new Error('Не удалось сохранить ответ: ' . $e->getMessage()));

            return null;
        }

        // Возвращаем свежий список: ответ на серию убирает все её строки.
        return ['items' => Finder::getPending($userId)];
    }

    private function getUserId(): int
    {
        return (int)$this->getCurrentUser()->getId();
    }
}
