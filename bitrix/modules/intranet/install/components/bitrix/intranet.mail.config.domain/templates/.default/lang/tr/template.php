<?
$MESS["INTR_MAIL_AJAX_ERROR"] = "Sorgu yürütülürken hata oluştu";
$MESS["INTR_MAIL_CHECK_JUST_NOW"] = "saniye önce";
$MESS["INTR_MAIL_CHECK_TEXT"] = "Son kontrol tarihi: #DATE#";
$MESS["INTR_MAIL_CHECK_TEXT_NA"] = "Alan adı durumu için veri yok";
$MESS["INTR_MAIL_CHECK_TEXT_NEXT"] = "Bir sonraki posta kontrol zamanı #DATE#";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM"] = "Alan adının bağlantısını kesmek istiyor musunuz?";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM_TEXT"] = "Alan adını kaldırmak istiyor musunuz?<br>Portala eklenen tüm posta kutuları da kaldırılacak!";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME"] = "geçersiz ad";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME_HINT"] = "Alan adı, Latin karakterler, sayılar ve kısa çizgiler içerebilir; tire ile başlayamaz veya bitemez ya da 3 ve 4. basamaklarda art arda tire işareti kullaanılamaz. Alan adını <b>.com</b> ile bitirin.";
$MESS["INTR_MAIL_DOMAIN_CHECK"] = "Doğrula";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_HINT"] = ".ru etki alanından bir ad seçin";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_TITLE"] = "Alan adını seç";
$MESS["INTR_MAIL_DOMAIN_EMPTY_NAME"] = "adı girin";
$MESS["INTR_MAIL_DOMAIN_EULA_CONFIRM"] = "<a href=\"http://www.bitrix24.ru/about/domain.php\" target=\"_blank\">Lisans Sözleşmesi</a>'nin şartlarını kabul ediyorum";
$MESS["INTR_MAIL_DOMAIN_HELP"] = "Alan adınızın Yandex Barındırma E-postası ile kullanılmak üzere yapılandırılmamış olması durumunda şu işlemleri yapın:
<br/><br/>
- <a href=\"https://passport.yandex.com/registration/\" target=\"_blank\">Yandex Tarafından Barındırılan Bir E-Posta hesabı oluşturun</a> veya varolan bir posta kutusunu kullanın..<br/>
- Alan adınızı <a href=\"https://pdd.yandex.ru/domains_add/\" target=\"_blank\">Yandex Tarafından Barındırılan E-Posta'ya ekleyin<sup> (<a href=\"http://help.yandex.ru/pdd/add-domain/add-exist.xml\" target=\"_blank\" title=\"Nasıl Yaparım?\">?</a>)</sup><br/>
- Alan adı sahipliğinizi doğrulayın <sup>(<a href=\"http://help.yandex.ru/pdd/confirm-domain.xml\" target=\"_blank\" title=\"Nasıl Yaparım?\">?</a>)</sup><br/>
- MX kayıtlarını yapılandırın <sup>(<a href=\"http://help.yandex.ru/pdd/records.xml#mx\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup> veya alan adınızı Yandex'e dönüştürün<sup>(<a href=\"http://help.yandex.ru/pdd/hosting.xml#delegate\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup>
<br/><br/>
Yandex Tarafından Barındırılan E-Posta hesabınızı yapılandırdıktan sonra, alan adınızı Bitrix24'e ekleyin:
<br/><br/>
- <a href=\"https://pddimp.yandex.ru/api2/admin/get_token\" target=\"_blank\" onclick=\"window.open(this.href, '_blank', 'height=480,width=720,top='+parseInt(screen.height/2-240)+',left='+parseInt(screen.width/2-360)); return false; \">Anahtar alın</a> (form alanlarını doldurun ve \"Anahtar al&quot; düğmesini tıklayın. Oluşturulan Anahtarı Pano'ya kopyalayın)<br/>
- Alanı ve anahtarı parametrelere ekleyin.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1"] = "Adım&nbsp;1.&nbsp;&nbsp;Alan adının sahibi olduğunuzu onaylayın";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_A"] = "<b>#SECRET_N#.html</b> adlı bir dosyayı web sitenizin kök dizinine yükleyin. Dosya metin içermelidir: <b>#SECRET_C#</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B"] = "Bir CNAME kaydını yapılandırmak için, etki alanınızın DNS kayıtlarına, etki alanını kaydettiğiniz kayıt defterine veya ağ sağlayıcısına yazma erişiminizin olması gerekir. Bu ayarları hesabınızdan veya kontrol panelinden bulabilirsiniz.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAME"] = "Kayıt adı: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAMEV"] = "<b>yamail-#SECRET_N#</b> (veya <b>yamail-#SECRET_N#.#DOMAIN#.</b> arayüze bağlıdır. Lütfen, sondaki noktaya dikkat edin.)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_PROMPT"] = "Bu değerleri girin:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_TYPE"] = "Kayıt türü: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUE"] = "Değer: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUEV"] = "<b>mail.yandex.ru.</b> (hatırlatma: nokta işaretine dikkat edin)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C"] = "Alan adı kayıt bilgilerinizdeki iletişim e-posta adresini <b>#SECRET_N#@yandex.ru</b> olarak ayarlayın. E-posta adresini ayarlamak için alan adı kayıt düzenleyicinizdeki kontrol panelini kullanın.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C_HINT"] = "Alan adınız onaylandıktan sonra bu adresi gerçek e-posta adresinizle değiştirin.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_HINT"] = "Alan adı sahipliği doğrulama ile ilgili herhangi bir sorunuz varsa, lütfen <a href=\"https://helpdesk.bitrix24.com/\" target=\"_blank\">helpdesk.bitrix24.com</a> adresinden yardım masası ile iletişime geçin.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_OR"] = "veya";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_PROMPT"] = "Aşağıdaki yöntemlerden birini kullanarak belirtilen alan adının size ait olduğunu onaylamanız gerekiyor:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2"] = "Adım&nbsp;2.&nbsp;&nbsp;MC kayıtlarını yapılandırın";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_HINT"] = "Yandex ile ilgili olmayan diğer tüm MX ve TXT kayıtlarını silin. İnternet üzerinden MX kayıtlarında yapılan değişikliklerin güncellenmesi birkaç saat ile üç gün arasında sürebilir.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_MXPROMPT"] = "Aşağıdaki parametrelerle yeni bir MX kaydı oluşturun:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAME"] = "Kayıt adı:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAMEV"] = "<b>@</b> (veya <b>#DOMAIN#.</b> - gerekliyse. Lütfen, sondaki noktaya dikkat edin)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PRIORITY"] = "Öncelikli: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PROMPT"] = "Alan adı sahipliğinizi doğruladıktan sonra, web barındırma işleminizde ilgili MX kayıtlarını değiştirmeniz gerekecektir.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TITLE"] = "MX kayıtlarını yapılandır";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TYPE"] = "Kayıt türü:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUE"] = "Değer:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUEV"] = "<b>mx.yandex.net.</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_TITLE"] = "Alan adınızı, birkaç adımda Bitrix24'e bağlayın.";
$MESS["INTR_MAIL_DOMAIN_LONG_NAME"] = "'.ru' değerinden önce maksimum 63 karakter";
$MESS["INTR_MAIL_DOMAIN_NAME_FREE"] = "bu ad kullanılıyor";
$MESS["INTR_MAIL_DOMAIN_NAME_OCCUPIED"] = "bu ad uygun değil";
$MESS["INTR_MAIL_DOMAIN_NOCONFIRM"] = "Alan adı doğrulanmadı";
$MESS["INTR_MAIL_DOMAIN_NOMX"] = "MX kayıtları yapılandırılamadı";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TEXT"] = "Bağlandıktan sonra alan adını değiştiremezsiniz<br>veya başka bir alan adına sahip olamazsınız çünkü Bitrix24 hesabınız için<br>sadece bir tane alan adı kaydedebilirsiniz.<br><br>Adınızın <b>#DOMAIN#</b> olduğunu görüyorsanız doğrudur ve yeni alan adınızı onaylayın.



 doğruysa, yeni alan adınızı onaylayın.";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TITLE"] = "Lütfen alan adını doğru olarak girdiğinizden emin olun.";
$MESS["INTR_MAIL_DOMAIN_REMOVE"] = "Kaldır";
$MESS["INTR_MAIL_DOMAIN_SAVE"] = "Kaydet";
$MESS["INTR_MAIL_DOMAIN_SAVE2"] = "Ekle";
$MESS["INTR_MAIL_DOMAIN_SETUP_HINT"] = "Alan adının onaylanması 1 saat ile birkaç gün sürebilir.";
$MESS["INTR_MAIL_DOMAIN_SHORT_NAME"] = "'.ru' ekinden önce en az iki karakter";
$MESS["INTR_MAIL_DOMAIN_STATUS_CONFIRM"] = "Onaylandı";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOCONFIRM"] = "Onaylanmadı";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOMX"] = "MX kayıtları yapılandırılamadı";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE"] = "Alan adı bağlantı durumu";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE2"] = "Alan adı doğrulandı";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_MORE"] = "Diğer seçenekleri göster";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_TITLE"] = "Lütfen farklı bir adla devam edin veya bir ad seçin";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_WAIT"] = "Muhtemel adlar aranıyor...";
$MESS["INTR_MAIL_DOMAIN_TITLE"] = "Alan adınız, Yandex.Mail'de kullanılmak üzere yapılandırılmışsa, alan adınızı ve anahtarı aşağıdaki forma girin";
$MESS["INTR_MAIL_DOMAIN_TITLE2"] = "Alan adı artık portalınıza bağlandı";
$MESS["INTR_MAIL_DOMAIN_TITLE3"] = "E-postanız için alan adı";
$MESS["INTR_MAIL_DOMAIN_WAITCONFIRM"] = "Onay bekleniyor";
$MESS["INTR_MAIL_DOMAIN_WAITMX"] = "MX kayıtları yapılandırılamadı";
$MESS["INTR_MAIL_DOMAIN_WHOIS"] = "Kontrol et";
$MESS["INTR_MAIL_GET_TOKEN"] = "al";
$MESS["INTR_MAIL_INP_CANCEL"] = "İptal";
$MESS["INTR_MAIL_INP_DOMAIN"] = "Alan adı";
$MESS["INTR_MAIL_INP_PUBLIC_DOMAIN"] = "Kullanıcı bu alan adında posta kutuları kaydedebilir";
$MESS["INTR_MAIL_INP_TOKEN"] = "Anahtar";
$MESS["INTR_MAIL_MANAGE"] = "Kullanıcı posta kutularını yapılandır";
?>