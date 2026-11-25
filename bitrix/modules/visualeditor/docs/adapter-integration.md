# Подключение visualeditor

`visualeditor` предоставляет HTML-редактор. Документы и права доступа остаются
в модуле-потребителе.

1. На фронте подключите экстеншн `visualeditor.editor` и вызовите публичный
   `VisualEditor.mount()`.
2. На бэке реализуйте адаптер по интерфейсу
   `Bitrix\VisualEditor\Public\Adapter\EditorAdapterInterface`.
3. Зарегистрируйте адаптер через событие `visualeditor:onRegisterEditorAdapters`
   в публичном `Bitrix\VisualEditor\Public\Adapter\AdapterRegistry`.

Рекомендуемый ID адаптера — `<module>.<resource>`, например `example.documents`.
Используйте один и тот же ID при регистрации и монтировании редактора.

Перед внедрением изучите публичные контракты и код текущей версии `visualeditor`:
этот документ описывает только общую схему подключения.

Подключение BitrixGPT описано в [README экстеншна](../install/js/visualeditor/integration/bitrixgpt/README.md).
