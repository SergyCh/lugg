<?
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR"] = "Geçici dosyalar proje kök dizininde tutuluyor";
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR_ADDITIONAL"] = "Geçerli dizin: #DIR#";
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR_DETAIL"] = "CTempFile tarafından oluşturulan geçici dosyaları root klasörüne kaydedilmesi önerilmez.";
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR_RECOMMENDATION"] = "\"bitrix/php_interface/dbconn.php\" içinde bir \"BX_TEMPORARY_FILES_DIRECTORY\" sabiti tanımla ve gerekli yolu gir.<br>

Aşağıdaki adımları izle:<br>

1. Geçici klasör için bir ad seç ve oluştur. Örneğin, \"/home/bitrix/tmp/www\":

<pre>

mkdir -p -m 700 /home/bitrix/tmp/www

</pre>

2. Sisteme geçici dosyalarını bu klasöre kaydetmek istediğini göstermek için sabit tanımla:

<pre>

define(\"BX_TEMPORARY_FILES_DIRECTORY\", \"/home/bitrix/tmp/www\");

</pre>";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION"] = "Oturum depolama dizini farklı projelerin oturumlarını barındırabilir.";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_ADDITIONAL_OWNER"] = "Sebep: mevcut kullanıcı dosya sahibi değil<br>
Dosya: #FILE#<br>
Dosya sahibinin UID: #FILE_ONWER#<br>
Mevcut kullanıcının UID: #CURRENT_OWNER#<br>";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_ADDITIONAL_SIGN"] = "Sebep: oturum dosyası geçerli sitenin imzası ile imzalanmamış.<br>
Dosya: #FILE#<br>
Geçerli sitenin imzası: #SIGN#<br>
Dosya içerikleri: <pre>#FILE_CONTENT#</pre>";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_DETAIL"] = "Bu komut dosyalarını kullanarak diğer sanal sunucularda okuma ve yazma oturumunda saldırgana yardımcı olabilir.";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_RECOMMENDATION"] = "Veri tabanında dizini ya da mağaza oturumularını değiştir: <a href=\"/bitrix/admin/security_session.php\">Oturum koruması</a>.";
$MESS["SECURITY_SITE_CHECKER_EnvironmentTest_NAME"] = "Ortam onay";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER"] = "PHP ayrıcalıklı kullanıcı olarak çalışıyor";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER_ADDITIONAL"] = "#UID#/#GID#";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER_DETAIL"] = "PHP kodu yetkili kullanıcı (ör: root) olarak çalıştırmak projende güvenlik açıklarına sebep olabilir";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER_RECOMMENDATION"] = "Sunucunu, PHP'nin ayrıcalıksız kullanıcı olarak çalışacağı şekilde yapılandır";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR"] = "Oturum dosyası depolama dizini tüm sistem kullanıcıları tarafından erişilebilir";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR_ADDITIONAL"] = "Oturum depolama dizini: #DIR#<br>
İzin: #PERMS#";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR_DETAIL"] = "Bu açık, diğer sanal sunucularda oturum verisini çalıştıran scriptleri okumak veya değiştirmek için kullanılabilir.";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR_RECOMMENDATION"] = "Configure erişim izinlerini düzgün yapılandır ya da dizini değiştir. Diğer bir seçenek veri tabanındaki mağaza oturumları: <a href=\"/bitrix/admin/security_session.php\">Oturum koruma</a>.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP"] = "PHP scriptleri karşıdan yüklenenler dizininde uygulandı.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DETAIL"] = "Bazen geliştiriciler uygun dosya ismi filtrelerine dikkat etmezler. Bazen kötü niyetli biri bu zaafiyetten yararlanıp projenizi tümüyle kontrol altına alabilir.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DOUBLE"] = "Çift uzantılı (örn: php.lala) PHP scriptleri karşıdan yüklenenler dizininde uygulandı.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DOUBLE_DETAIL"] = "Bazen geliştiriciler uygun dosya ismi filtrelerine dikkat etmezler. Bazen kötü niyetli biri bu zaafiyetten yararlanıp projenizi tümüyle kontrol altına alabilir.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DOUBLE_RECOMMENDATION"] = "Web sunucunu doğru şekilde yapılandır.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_RECOMMENDATION"] = "Web sunucunu doğru şekilde yapılandır.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PY"] = "Python script'leri, karşıdan yüklenen dosyalar dizininde çalıştırıldı.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PY_DETAIL"] = "Bazen geliştiriciler uygun dosya ismi filtrelerine dikkat etmezler. Bazen kötü niyetli biri bu zaafiyetten yararlanıp projenizi tümüyle kontrol altına alabilir.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PY_RECOMMENDATION"] = "Web sunucunu doğru şekilde yapılandır.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_HTACCESS"] = "Apache yüklenen dosyalar dizinindeki .htaccess dosyalarını işlememeli.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_HTACCESS_DETAIL"] = "Bazen geliştiriciler uygun dosya ismi filtrelerine dikkat etmezler. Bazen kötü niyetli biri bu zaafiyetten yararlanıp projenizi tümüyle kontrol altına alabilir.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_HTACCESS_RECOMMENDATION"] = "Web sunucunu doğru şekilde yapılandır.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_NEGOTIATION"] = "Dosya yükleme dizininde Apache Content Negotiation etkin.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_NEGOTIATION_DETAIL"] = "Apache Content Negotiation, XSS saldırılarına sebep olabileceğinden tavsiye edilmez.";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_NEGOTIATION_RECOMMENDATION"] = "Web sunucunu doğru şekilde yapılandır.";
?>