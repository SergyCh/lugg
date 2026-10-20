<?
$MESS["SECURITY_SITE_CHECKER_ADMIN_SECURITY_LEVEL"] = "Yönetici kullanıcı grubu güvenlik seviyesi yükseltilmedi.";
$MESS["SECURITY_SITE_CHECKER_ADMIN_SECURITY_LEVEL_DETAIL"] = "Düşürülmüş güvenlik seviyesi bir saldırgan tarafından kullanılmış olabilir.";
$MESS["SECURITY_SITE_CHECKER_ADMIN_SECURITY_LEVEL_RECOMMENDATION"] = "Admin kullanıcı grubunun güvenlik seviyesini yükselt";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS"] = "Potansiyel tehlikeli uzantıların listesi tamamlanmış değil.";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS_ADDITIONAL"] = "Mevcut: #ACTUAL#<br>
Önerilen (sunucu tarafı tercihleri): #EXPECTED#<br>
Eksik: #MISSING#";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS_DETAIL"] = "Potansiyel tehlikeli dosya uzantılarının eldeki listesi önerilen değerlerin tümünü içermiyor. Bu listeyi her zaman güncel tut.";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS_RECOMMENDATION"] = "Web sitesi ayarları sayfasında dosya uzantısı listesini düzenle: <a href=\"/bitrix/admin/settings.php?mid=fileman\" target=\"_blank\">Site Kaşifi</a>.";
$MESS["SECURITY_SITE_CHECKER_DB_DEBUG"] = "SQL sorgu hata ayıklama açık (\$DBDebug true)";
$MESS["SECURITY_SITE_CHECKER_DB_DEBUG_DETAIL"] = "SQL hata ayıklama bilgisi hassas bilgileri ifşa edebilir.";
$MESS["SECURITY_SITE_CHECKER_DB_DEBUG_RECOMMENDATION"] = "\$DBDebug değişkeninin False yapılması ile devre dışı bırak.";
$MESS["SECURITY_SITE_CHECKER_DB_EMPTY_PASS"] = "Veritabanı şifresi boş";
$MESS["SECURITY_SITE_CHECKER_DB_EMPTY_PASS_DETAIL"] = "Boş bir veritabanı şifresi bir veritabanı kullanıcı hesabını ele geçirme yollarından biridir.";
$MESS["SECURITY_SITE_CHECKER_DB_EMPTY_PASS_RECOMMENDATION"] = "Şifre ayarla";
$MESS["SECURITY_SITE_CHECKER_DB_MIN_LEN_PASS"] = "Veritabanı şifresi 8 karakterden kısa.";
$MESS["SECURITY_SITE_CHECKER_DB_MIN_LEN_PASS_DETAIL"] = "Şifre çok zayıf. Veritabanı kullanıcı hesabın korumasız.";
$MESS["SECURITY_SITE_CHECKER_DB_MIN_LEN_PASS_RECOMMENDATION"] = "Şifreyi daha uzun yap.";
$MESS["SECURITY_SITE_CHECKER_DB_NO_DIT_PASS"] = "Veritabanı şifresi sayı içermiyor";
$MESS["SECURITY_SITE_CHECKER_DB_NO_DIT_PASS_DETAIL"] = "Şifre çok zayıf. Veritabanı kullanıcı hesabın korumasız.";
$MESS["SECURITY_SITE_CHECKER_DB_NO_DIT_PASS_RECOMMENDATION"] = "Şifreye sayı ekle";
$MESS["SECURITY_SITE_CHECKER_DB_NO_SIGN_PASS"] = "Veritabanı şifresi noktalama işaretleri içermiyor.";
$MESS["SECURITY_SITE_CHECKER_DB_NO_SIGN_PASS_DETAIL"] = "Şifre çok zayıf. Veritabanı kullanıcı hesabın korumasız.";
$MESS["SECURITY_SITE_CHECKER_DB_NO_SIGN_PASS_RECOMMENDATION"] = "Şifreye noktalama işaretleri ekle";
$MESS["SECURITY_SITE_CHECKER_DB_SAME_REGISTER_PASS"] = "Veritabanı şifresi sadece küçük veya büçük harfler içerir.";
$MESS["SECURITY_SITE_CHECKER_DB_SAME_REGISTER_PASS_DETAIL"] = "Şifre çok zayıf. Veritabanı kullanıcı hesabın korumasız.";
$MESS["SECURITY_SITE_CHECKER_DB_SAME_REGISTER_PASS_RECOMMENDATION"] = "Şifrede küçük ve büyük harfleri kullan";
$MESS["SECURITY_SITE_CHECKER_ERROR_REPORTING"] = "Uyarı seviyesi \"sadece hatalar\" veya \"hiçbiri\" olarak belirlenmeli";
$MESS["SECURITY_SITE_CHECKER_ERROR_REPORTING_DETAIL"] = "PHP uyarıları web projene tam fiziksel yolu gösterebilir.";
$MESS["SECURITY_SITE_CHECKER_ERROR_REPORTING_RECOMMENDATION"] = "<a href=\"/bitrix/admin/settings.php?mid=main\" target=\"_blank\">Çekirdek ayarlarında</a> uyarı düzeyini \"hiçbiri\" olarak değiştir.";
$MESS["SECURITY_SITE_CHECKER_EXCEPTION_DEBUG"] = "Genişletilmiş hata bildirimi etkin";
$MESS["SECURITY_SITE_CHECKER_EXCEPTION_DEBUG_DETAIL"] = "Genişletilmiş hata bildirimi projeniz hakkındaki özel bilgileri ifşa edebilir.";
$MESS["SECURITY_SITE_CHECKER_EXCEPTION_DEBUG_RECOMMENDATION"] = ".settings.php içerisindeki genişletilmiş raporlama modunu devredışı bırak.";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION"] = "Tarihi geçmiş modüller hala kullanımda";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ARRITIONAL"] = "Şunun için güncellemeler var:<br>#MODULES#";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_DETAIL"] = "Yeni sürümler var";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ERROR"] = "Platform güncellemeleri kontrol edilemiyor";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ERROR_DETAIL"] = "SiteUpdate için bir güncelleme olabilir ya da güncelleme süren dolmuş.";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ERROR_RECOMMENDATION"] = "Detayları <a href=\"/bitrix/admin/update_system.php\" target=\"_blank\">platform update page</a> adresinde incele.";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_RECOMMENDATION"] = "Yeni sürüm hazır olduğunda modülleri güncellemen önerilir: <a href=\"/bitrix/admin/update_system.php\" target=\"_blank\">Platform Güncellemesi</a>";
$MESS["SECURITY_SITE_CHECKER_REDIRECT_OFF"] = "Yönlendirme koruması devredışı";
$MESS["SECURITY_SITE_CHECKER_REDIRECT_OFF_DETAIL"] = "İsteğe bağlı bir üçüncü parti web sitesine yönlendirme değişik türde saldırılara sebep olabilir. (Standard API kullanırken) web sitenin güvende olması için yönlendirme korumasını etkin hale getir.";
$MESS["SECURITY_SITE_CHECKER_REDIRECT_OFF_RECOMMENDATION"] = "Yönlendirme korumayı <a href=\"/bitrix/admin/security_redirect.php\" target=\"_blank\">buradan</a> etkinleştir.";
$MESS["SECURITY_SITE_CHECKER_SiteConfigurationTest_NAME"] = "Web sitesi yapılandırma sınaması";
$MESS["SECURITY_SITE_CHECKER_WAF_OFF"] = "Proaktif Filtre devredışı bırakıldı.";
$MESS["SECURITY_SITE_CHECKER_WAF_OFF_DETAIL"] = "devredışı bırakılmış Proaktif Koruma web sitene kesin olarak yardımcı olmayacak.";
$MESS["SECURITY_SITE_CHECKER_WAF_OFF_RECOMMENDATION"] = "Proaktif filtresini etkinleştir: <a href=\"/bitrix/admin/security_filter.php\" target=\"_blank\">Etkinleştir</a>";
?>