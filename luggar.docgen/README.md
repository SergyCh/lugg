# Активити «Печать PDF на принтере (CUPS)»

Не проверялось на портале: PHP в среде разработки не запускался.

## Установка
1. `lib/printing/cupsprinter.php` положить в модуль `luggar.docgen` в `lib/printing/`.
2. Папку `install/activities/luggarprintpdf` скопировать в `/local/activities/custom/`.
3. В `install/index.php` модуля в блок удаления добавить `DeleteDirFilesEx('/local/activities/custom/luggarprintpdf');`.

## Требования к серверу
- Установлен `cups-client` (утилиты `lp`, `lpstat`). Если они не в `/usr/bin`, задать каталог опцией
  `Option::set('luggar.docgen', 'cups_bin_dir', '/путь');`.
- Пользователь PHP (www-data, bitrix) может запускать `lp` и `lpstat` и видит очереди.
  Проверка: `sudo -u www-data lpstat -e` и `sudo -u www-data lp -d ИМЯ_ОЧЕРЕДИ файл.pdf`.
- В php.ini `proc_open` не должен быть в `disable_functions`; в `open_basedir` должны попадать каталоги upload.
- Если CUPS на другом хосте, задать `CUPS_SERVER` в окружении php-fpm.

## Результаты активити
Success (Да/Нет), JobId (например, `HP_LaserJet-123`), PrinterUsed, ErrorText.
