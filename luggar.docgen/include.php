<?php
// Классы из lib/ подключаются автозагрузчиком D7 по namespace Luggar\DocGen
// (путь = namespace в нижнем регистре, например Luggar\DocGen\Registry\RegistryBuilder -> lib/registry/registrybuilder.php).

// Для Excel нужна библиотека phpoffice/phpspreadsheet. Если вы ставите зависимости Composer в каталог модуля
// (composer install рядом с composer.json), автозагрузчик подключается здесь. Если библиотека подключена
// другим способом (общий Composer портала), этот файл ничего не меняет.
$luggarDocgenAutoload = __DIR__ . '/vendor/autoload.php';
if (is_file($luggarDocgenAutoload)) {
    require_once $luggarDocgenAutoload;
}
unset($luggarDocgenAutoload);
