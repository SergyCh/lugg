<?
$MESS["SUBSCRIBE_CONFIRM_DESC"] = "#ID# - üyelik kimliği
#EMAIL# - üyelik e-postası
#CONFIRM_CODE# - doğrulama kodu
#SUBSCR_SECTION# - üyelik düzenleme sayfalı bölüm (ayarlarda belirtilen)
#USER_NAME# - üyenin adı (isteğe bağlı)
#DATE_SUBSCR# - adres ekleme/değiştirme tarihi
";
$MESS["SUBSCRIBE_CONFIRM_MESSAGE"] = "#SITE_NAME# sitesinden bilgi mesajı
---------------------------------------

Merhaba,

#SERVER_NAME# sunucusundan haberler için sizin adresinize bir üyelik isteği geldiğinden bu mesajı aldınız.
Üyeliğinizle ilgili ayrıntılı bilgi aşağıdadır:

Üyelik e-postası .............. #EMAIL#
E-posta ekleme/düzenleme tarihi .... #DATE_SUBSCR#

Doğrulama kodunuz: #CONFIRM_CODE#

Üyeliğinizin onaylanması için bu mesaj ile sağlanan bağlantıya tıklayın.
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#&CONFIRM_CODE=#CONFIRM_CODE#

Ya da şu sayfaya gidin ve onay kodunu elle girin:
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#

Onaylamanızı gönderene kadar bizden başka mesaj almayacaksınız.

---------------------------------------------------------------------
Lütfen bu mesajı saklayın çünkü yetkilendirme için bilgiler içeriyor. 
Onay kodunu kullanarak üyelik parametrelerini değiştirebilir ya da üyelikten çıkabilirsiniz.

Parametreleri değiştir:
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#&CONFIRM_CODE=#CONFIRM_CODE#

Üyelikten çık:
http://#SERVER_NAME##SUBSCR_SECTION#subscr_edit.php?ID=#ID#&CONFIRM_CODE=#CONFIRM_CODE#&action=unsubscribe
---------------------------------------------------------------------

Bu mesaj otomatik olarak üretilmiştir.";
$MESS["SUBSCRIBE_CONFIRM_NAME"] = "Başvurunun onayı";
$MESS["SUBSCRIBE_CONFIRM_SUBJECT"] = "#SITE_NAME#: Üyelik onayı
";
?>