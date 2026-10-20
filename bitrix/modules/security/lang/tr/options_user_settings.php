<?
$MESS["SEC_OTP_CONNECTED"] = "Bağlı";
$MESS["SEC_OTP_CONNECT_DEVICE"] = "Güvenlik cihazına bağlan";
$MESS["SEC_OTP_CONNECT_DEVICE_TITLE"] = "Güvenlik cihazına bağlan";
$MESS["SEC_OTP_CONNECT_DONE"] = "Hazır";
$MESS["SEC_OTP_CONNECT_MOBILE"] = "Mobil cihaza bağlan";
$MESS["SEC_OTP_CONNECT_MOBILE_ENTER_CODE"] = "Kod gir";
$MESS["SEC_OTP_CONNECT_MOBILE_ENTER_NEXT_CODE"] = "Sonraki kodu gir";
$MESS["SEC_OTP_CONNECT_MOBILE_INPUT_DESCRIPTION"] = "Kod bir kez başarıyla tarandığında ya da elle girildiğinde, mobil cihazın aşağıya girmen gereken kodu gösterecek.";
$MESS["SEC_OTP_CONNECT_MOBILE_INPUT_NEXT_DESCRIPTION"] = "OTP algoritması yetkilendirme için iki kod gerektirir. Lütfen bir sonraki kodu üret ve aşağıya gir.";
$MESS["SEC_OTP_CONNECT_MOBILE_MANUAL_INPUT"] = "Veriyi elle girmek için, web sitesi adresini, e-postanı veya kullanıcı adını, resimdeki gizli kodu belirt ve anahtar türünü seç.";
$MESS["SEC_OTP_CONNECT_MOBILE_MANUAL_INPUT_HOTP"] = "Sayaç Bazlı";
$MESS["SEC_OTP_CONNECT_MOBILE_MANUAL_INPUT_TOTP"] = "Saat tabanlı";
$MESS["SEC_OTP_CONNECT_MOBILE_SCAN_QR"] = "Cep telefonunu monitöre tut ve uygulamanın kodu taramasını bekle.";
$MESS["SEC_OTP_CONNECT_MOBILE_STEP_1"] = "Bitrix OTP mobil uygulamasını <a href=\"https://itunes.apple.com/en/app/bitrix24-otp/id929604673?l=en\" target=\"_new\">AppStore</a> ya da <a href=\"https://play.google.com/store/apps/details?id=com.bitrixsoft.otp\" target=\"_new\">GooglePlay</a> uygulama mağazasından telefonuna indir.";
$MESS["SEC_OTP_CONNECT_MOBILE_STEP_2"] = "Uygulamayı çalıştır ve <b>Yapılandır</b>'a tıkla";
$MESS["SEC_OTP_CONNECT_MOBILE_STEP_3"] = "Veriyi nasıl gireceğini seç: QR kod kullanarak veya el ile";
$MESS["SEC_OTP_CONNECT_MOBILE_TITLE"] = "Mobil cihaza bağlan";
$MESS["SEC_OTP_CONNECT_NEW_DEVICE"] = "Yeni günenlik cihazına bağlan";
$MESS["SEC_OTP_CONNECT_NEW_MOBILE"] = "Yeni mobil cihaza bağlan";
$MESS["SEC_OTP_DEACTIVATE_UNTIL"] = "#DATE# tarihine kadar devredışı bırakıldı";
$MESS["SEC_OTP_DESCRIPTION_ABOUT"] = "Tek kullanımlık Şifre (One Time Password – OTP) OATH girişimin bir parçası olarak geliştirildi.<br /> 
OPT, HMAC ve SHA-1/SHA-256/SHA-512 tabanlıdır. Günümüzde kod üretmek için iki algoritma desteklenmektedir:
<ul><li>sayaç tabanlı (HMAC-Tabanlı Tek Kullanımlık Şifre, HOTP) <a href=\"https://tools.ietf.org/html/rfc4226\" target=\"_blank\">RFC4226</a> </li>
<li>süre tabanlı (Süre Tabanlı Tek Kullanımlık Şifre, TOTP) <a href=\"https://tools.ietf.org/html/rfc6238\" target=\"_blank\">RFC6238</a></li></ul>
OTP değerini hesaplamak için algoritma iki parametre alır: gizli bir anahtar (başlangıç değeri) ve o anki sayaç değeri (algoritmaya bağlı olarak, istenen döngü numarası ya da geçerli zaman). Başlangıç değeri web sitesinde tutulduğu gibi ilk kez çalıştırıldığında cihaza da kaydedilir. Eğer HOTP kullanılıyorsa, sunucu sayacı her başarılı OTP doğrulamasında değiştirilirken cihaz sayacı her OTP üretildiğinde arttırılır. Eğer TOTP kullanılıyorsa, cihazda hiçbir sayaç kaydedilmez, sunucu her başarılı OTP doğrulamasında olası zaman değişimlerinin izini tutar. <br>
Bir partideki her OTP cihazı, partideki her cihazın başlangıç değerlerini (gizli anahtarlar) barındıran şifreli bir dosya içerir. Dosya ancak cihazın üzerinde bulunabilecek olan cihaz seri numarasına bağlanmıştır. <br>
Eğer cihaz ve sunucu sayaçları senkronizasyonu dışına çıkarsa, sunucu değeri o cihazın değerine getirilerek kolayca yeniden senkronizasyon sağlanabilir. Bunun için yönetici (ya da gerekli izinlere sahip bir kullanıcı) iki ardışık OTP üretip web siteye girmelidir. <br>
Mobil uygulamalar AppStore ve GooglePlay’den kolayca bulunabilir.
";
$MESS["SEC_OTP_DESCRIPTION_ABOUT_TITLE"] = "Açıklama";
$MESS["SEC_OTP_DESCRIPTION_ACTIVATION"] = "İki aşamalı doğrulama için tek kullanımlık şifre özel bir cihaz (güvenlik cihazı) ya da her kullanıcının akıllı telefonuna kurması gereken ücretsiz bir mobil uygulama (Bitrix OTP)  aracılığı ile elde edilebilir.<br>
Bir güvenlik cihazını etkinleştirmek için yöneticinin kullanıcı profilini açması ve üretilen iki şifreyi girmesi gerekir. <br>
Mobil cihazdan tek kullanımlık şifre almak için, kullanıcı uygulamayı indirip çalıştırabilir ve kullanıcı profilindeki ayarlar sayfasında bulunan QR kodu okutabilir ya da hesap bilgilerini elle girebilir.";
$MESS["SEC_OTP_DESCRIPTION_ACTIVATION_TITLE"] = "Etkinleştirme";
$MESS["SEC_OTP_DESCRIPTION_INTRO_INTRANET"] = "Şu an bir kullanıcı Bitrix24 yetkilendirmesi için kullanıcı adı ve şifre kullanıyor.  Buna rağmen, kötü niyetli bir kişinin, bir bilgisayara girip verileri çalmasını sağlayacak araçlar mevcuttur, örneğin bir kullanıcı şifresini kaydediyorsa o şifreyi çalabilir.<br>
<b>İki aşamalı yetkilendirme</b> korsan yazılımlara karşı Bitrix24 platformunu koruman için önerilen bir seçenektir. Bir kullanıcı sisteme her giriş yaptığında, iki aşamalı bir doğrulamadan geçmesi gerekir. Önce kullanıcı adı ve şifre girilmesi. Sonra, mobil cihaza gelecek olan tek kullanımlık güvenlik kodunun girilmesi. Ana fikir saldırganın, güvenlik kodunu bilmediği için çaldığı veriyi kullanamaması.";
$MESS["SEC_OTP_DESCRIPTION_INTRO_SITE"] = "Şu an bir kullanıcı Bitrix24 yetkilendirmesi için kullanıcı adı ve şifre kullanıyor.  Buna rağmen, kötü niyetli bir kişinin, bir bilgisayara girip verileri çalmasını sağlayacak araçlar mevcuttur, örneğin bir kullanıcı şifresini kaydediyorsa o şifreyi çalabilir.<br>
<b>İki aşamalı yetkilendirme</b> korsan yazılımlara karşı Bitrix24 platformunu koruman için önerilen bir seçenektir. Bir kullanıcı sisteme her giriş yaptığında, iki aşamalı bir doğrulamadan geçmesi gerekir. Önce kullanıcı adı ve şifre girilmesi. Sonra, mobil cihaza gelecek olan tek kullanımlık güvenlik kodunun girilmesi. Ana fikir saldırganın, güvenlik kodunu bilmediği için çaldığı veriyi kullanamaması.";
$MESS["SEC_OTP_DESCRIPTION_INTRO_TITLE"] = "Tek Kullanımlık Şifre";
$MESS["SEC_OTP_DESCRIPTION_USING"] = "İki aşamalı doğrulama etkinleştirildiğinde bir kullanıcı, oturum açarken doğrulamanın iki seviyesini atlamak zorunda olacak. <br>
Öncelikle, kullanıcıların e-postalarını ve şifrelerini her zamanki gibi gir. <br>
Sonra, kullanıcıların mobil cihazına ya da güvenlik cihazına gönderilen özel atanmış tek kullanımlık güvenlik kodunu gir.";
$MESS["SEC_OTP_DESCRIPTION_USING_STEP_0"] = "Adım 1";
$MESS["SEC_OTP_DESCRIPTION_USING_STEP_1"] = "Adım 2";
$MESS["SEC_OTP_DESCRIPTION_USING_TITLE"] = "Tek Kullanımlı Şifre kullanıyor";
$MESS["SEC_OTP_DISABLE"] = "devredışı Bırak";
$MESS["SEC_OTP_ENABLE"] = "Etkinleştir";
$MESS["SEC_OTP_ERROR_TITLE"] = "Kaydedilemiyor çünkü bir hata oluştu.";
$MESS["SEC_OTP_INIT"] = "Başlatma";
$MESS["SEC_OTP_MANDATORY_ALMOST_EXPIRED"] = "Kullanıcının iki aşamalı doğrulama ayarlaması gereken zaman #DATE#'de sona erecek.";
$MESS["SEC_OTP_MANDATORY_DEFFER"] = "Genişlet";
$MESS["SEC_OTP_MANDATORY_DISABLED"] = "Zorunlu iki-adım onaylanma devredışı bırakıldı.";
$MESS["SEC_OTP_MANDATORY_ENABLE"] = "İki aşamalı yetkilendirmenin etkinleştirilmesini iste";
$MESS["SEC_OTP_MANDATORY_ENABLE_DEFAULT"] = "İki aşamalı yetkilendirmenin etkinleştirilmesini iste";
$MESS["SEC_OTP_MANDATORY_EXPIRED"] = "Kullanıcının iki aşamalı doğrulama ayarlaması gereken zaman sona erdi.";
$MESS["SEC_OTP_MOBILE_INPUT_METHODS_SEPARATOR"] = "VEYA";
$MESS["SEC_OTP_MOBILE_MANUAL_INPUT"] = "Kodu el ile gir";
$MESS["SEC_OTP_MOBILE_SCAN_QR"] = "QR kodunu tara";
$MESS["SEC_OTP_NEW_ACCESS_DENIED"] = "İki aşamalı kimlik doğrulama kontrolüne erişim reddedildi.";
$MESS["SEC_OTP_NEW_SWITCH_ON"] = "İki aşamalı kimlik doğrulamasını etkinleştir";
$MESS["SEC_OTP_NO_DAYS"] = "her zaman için";
$MESS["SEC_OTP_PASS1"] = "Birinci aygıt şifresi (tıkla ve yaz)";
$MESS["SEC_OTP_PASS2"] = "İkinci aygıt şifresi (tekrar tıklave yaz)";
$MESS["SEC_OTP_RECOVERY_CODES_BUTTON"] = "Kurtarma kodları";
$MESS["SEC_OTP_RECOVERY_CODES_DESCRIPTION"] = "Eğer mobil cihazını kaybettiysen ya da herhangi bir nedenle uygulama ile kod alamıyorsan ihtiyacın olabilecek kurtarma kodlarını kopyala.";
$MESS["SEC_OTP_RECOVERY_CODES_NOTE"] = "Bir kod yalnızca bir kez kullanılabilir. İpucu : kullanılan kodları listeden çıkar.";
$MESS["SEC_OTP_RECOVERY_CODES_PRINT"] = "Yazdır";
$MESS["SEC_OTP_RECOVERY_CODES_REGENERATE"] = "Yeni kodlar üret";
$MESS["SEC_OTP_RECOVERY_CODES_REGENERATE_DESCRIPTION"] = "Kısa kurtarma kodları?<br/>
Yenilerini oluştur. <br/><br/>
Yeni kurtarma kodları oluşturmak <br/>önceden oluşturulan kodları geçersiz kılar.";
$MESS["SEC_OTP_RECOVERY_CODES_SAVE_FILE"] = "Metin dosyasına kaydet";
$MESS["SEC_OTP_RECOVERY_CODES_TITLE"] = "Kurtarma kodları";
$MESS["SEC_OTP_RECOVERY_CODES_WARNING"] = "Cüzdan, çanta gibi kullanışlı bir yerde sakla. Her bir kod bir kez kullanılabilir.";
$MESS["SEC_OTP_SECRET_KEY"] = "Gizli Anahtar (aygıtla birlikte tedarik edilir)";
$MESS["SEC_OTP_STATUS"] = "Geçerli durum";
$MESS["SEC_OTP_STATUS_ON"] = "Etkin";
$MESS["SEC_OTP_SYNC_NOW"] = "Senkronize";
$MESS["SEC_OTP_TYPE"] = "Şifre üretme algoritması";
$MESS["SEC_OTP_UNKNOWN_ERROR"] = "Beklenmeyen hata. Lütfen daha sonra tekrar dene.";
$MESS["SEC_OTP_WARNING_RECOVERY_CODES"] = "İki aşamalı doğrulama etkinleştirildi ama kurtarma kodları oluşturmadın. Mobil cihazını kaybetmen veya başka bir sebepten dolayı uygulama aracılığıyla kod edinememen durumunda buna ihtiyaç duyabilirsin.";
$MESS["security_TAB"] = "Tek Kullanımlık Şifre";
$MESS["security_TAB_TITLE"] = "Tek Kullanımlık Şifre kimlik doğrulama ayarları";
?>