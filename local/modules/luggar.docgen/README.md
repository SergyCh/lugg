# Патч luggar.docgen для BP-018 «Заявка на выдачу со склада»

Не проверялось на портале: PHP в среде разработки не запускался. Шаблон проверен рендером в LibreOffice.

## Что внутри
| Путь | Что это |
|---|---|
| `lib/positions/nomenclatureparser.php` | Разбор xlsx: Наименование / Единица / Количество (правила из плана) |
| `lib/positions/nomenclaturetable.php` | HTML, BB-код и текст списка номенклатуры |
| `lib/document/szvydachabuilder.php` | Сборка PDF СЗ на выдачу (SzBuilder НИОКР не затронут) |
| `templates/sz_vydacha.docx` | Бланк на основе sz_niokr.docx |
| `install/activities/luggarnomenclaturexlsx/` | Активити «Номенклатура из xlsx (склад)» |
| `install/activities/luggarszvydacha/` | Активити «СЗ на выдачу со склада (PDF)» |

## Установка
1. Скопировать `lib/`, `templates/` и `install/activities/` в каталог модуля `luggar.docgen` (с заменой структуры папок как есть).
2. Скопировать обе новые папки из `install/activities/` в `/local/activities/custom/`.
3. В `install/index.php` (блок удаления активити) добавить:
   `DeleteDirFilesEx('/local/activities/custom/luggarnomenclaturexlsx');`
   `DeleteDirFilesEx('/local/activities/custom/luggarszvydacha');`

## Метки шаблона sz_vydacha.docx
Дата, Номер, Кому_Должность, Кому_ФИО; таблица позиций: №, Наименование, Ед, Кол-во; лист согласования: Должность, ФИО, Статус.
