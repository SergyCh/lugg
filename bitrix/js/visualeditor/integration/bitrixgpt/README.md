# Подключение BitrixGPT

Страница подключает `visualeditor.editor` и `visualeditor.integration.bitrixgpt` в одном
браузерном контексте и сама выбирает обработчик запроса редактора.

```js
import { mount } from 'visualeditor.editor';
import { BitrixGptIntegration } from 'visualeditor.integration.bitrixgpt';

const integration = new BitrixGptIntegration({
	getChatIdForOpen: () => chatId,
	contextKey: { namespace: 'visualeditor', name: 'selection' },
});
const editor = mount(container, {
	adapterId,
	context,
	ai: { requestTimeoutMs: 30000, features: { selectionContext: true } },
	editorOptions: {
		siteUrl,
		features: { aiChat: true },
		onRequest: integration.onRequest,
	},
});
integration.setEditor(editor);
```

`getChatIdForOpen` возвращает положительный числовой ID выбранного или созданного чата.
Он нужен только при вызове `onRequest`: кнопка «Спросить ИИ» открывает чат и добавляет
запрос в черновик без отправки. Доступность кнопки определяет SDK через `editorOptions.features.aiChat`.

Перед отправкой сообщения в BitrixGPT интеграция всегда вызывает `editor.ai.prepare()`.
Подготовка сохраняет документ и начинает общий цикл ИИ. При отказе текст остаётся в черновике.
Интеграция публикует подготовленный `result.context`, удаляя `prompt` из копии снимка.
Ключ по умолчанию — `pageContext.custom.visualeditor.selection`; обе строки `contextKey` должны быть непустыми.
При `context: null` и уничтожении интеграции очищается только принадлежащая ей публикация.
Настройка выделения и общие параметры таймаута находятся в `MountOptions.ai`.

Интегратор сохраняет `editor.ai.activeCycleId` при запуске внешнего задания. После подтверждённого
окончания записи вызывает `editor.ai.finish(savedCycleId)` либо
`editor.ai.cancel(savedCycleId, { finished: true })`. Поздний ответ завершает только сохранённый ID
своего задания. Ответ чата, таймер и `integration.destroy()` сами цикл не завершают.
Если исход записи неизвестен, блокировка остаётся до явного восстановления.

После перезагрузки страницы интегратор сначала проверяет состояние внешнего задания.
Для продолжающегося задания `await editor.ai.resume({ requestTimeoutMs: remainingMs })`
восстанавливает блокировку и задаёт оставшееся время только текущему циклу.
При включённом `MountOptions.ai.features.requestTimeout` остаток должен быть конечным положительным числом;
обработчик `onTimeout` берётся из настроек подключения. Выключенный таймаут вызов `resume` не включает.
Без параметра используется `MountOptions.ai.requestTimeoutMs`; следующие циклы сохраняют это значение по умолчанию.

При закрытии вызовите `await integration.destroy()` перед `editor.destroy()`.
Общий `mount` и `editor.ai` могут использоваться без BitrixGPT.
