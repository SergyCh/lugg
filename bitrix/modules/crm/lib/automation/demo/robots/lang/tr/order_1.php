<?
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ALLOW_DELIVERY_TITLE"] = "Teslimata izin ver";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_EMAIL_TITLE"] = "Mesaj gönder";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_FOOTER"] = "Saygılarımızla,<br> #A1#Online store#A2#";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
Sayın {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:DATE_INSERT} tarihinde verdiğiniz #{=Document:ACCOUNT_NUMBER} no'lu siparişiniz onaylandı.br>
<br>
Sipariş toplamı: {=Document:PRICE_FORMATTED}.<br>
<br>
Siparişinizin durumunu {=Document:SHOP_TITLE} hesabınız üzerinden takip edebilirsiniz.<br>
<br>
{=Document:SHOP_TITLE} hesabınıza giriş yapmak için kayıt sırasında kullandığınız kullanıcı adınıza ve şifrenize ihtiyacınız olacağını lütfen unutmayın<br>
<br>
Eğer isterseniz siparişinizi kişisel hesabınız üzerinden iptal edebilirsiniz.<br>
<br>
{=Document:SHOP_TITLE} yöneticisi ile iletişime geçtiğinizde #{=Document:ACCOUNT_NUMBER} numaranızı belirtmeyi unutmayın.<br>
<br>
Siparişiniz için teşekkür ederiz!<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_TITLE"] = "{=Document:SHOP_TITLE} ile bir sipariş verdiniz";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
Sayın {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:DATE_INSERT} tarihinde {=Document:PRICE_FORMATTED} tutarında {=Document:PRICE_FORMATTED} no'lu bir sipariş verdiniz.br>
<br>
Ne yazık ki, henüz siparişiniz için ödeme yapmadınız.<br>
<br>
Siparişinizin durumunu {=Document:SHOP_TITLE} hesabınız üzerinden takip edebilirsiniz.<br>
<br>
{=Document:SHOP_TITLE} hesabınıza giriş yapmak için kayıt sırasında kullandığınız kullanıcı adınıza ve şifrenize ihtiyacınız olacağını lütfen unutmayın<br>
<br>
Eğer isterseniz siparişinizi kişisel hesabınız üzerinden iptal edebilirsiniz.<br>
<br>
{=Document:SHOP_TITLE} yöneticisi ile iletişime geçtiğinizde #{=Document:ACCOUNT_NUMBER} numaranızı belirtmeyi unutmayın.<br>
<br>
Siparişiniz için teşekkür ederiz!<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_TITLE"] = "{=Document:SHOP_TITLE} ile verdiğiniz sipariş için ödeme yapmayı unutmayın";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT} tarihli #{=Document:ACCOUNT_NUMBER} no'lu sipariş için ödeme yapıldı.
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
Daha fazla bilgi için bu bağlantıyı kullanın: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_TITLE"] = "{=Document:SHOP_TITLE} siparişiniz için ödemeniz";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT} tarihli #{=Document:ACCOUNT_NUMBER} no'lu sipariş iptal edildi.
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:REASON_CANCELED}<br>
Daha fazla bilgi için bu bağlantıyı kullanın: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_TITLE"] = "{=Document:SHOP_TITLE}: Sipariş iptali #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_PAYMENT_TITLE"] = "{=Document:SHOP_TITLE}: Sipariş ödemesi hatırlatma #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_TITLE"] = "{=Document:SHOP_TITLE}: Yeni sipariş #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_CANCELED_TITLE"] = "{=Document:SHOP_TITLE}: Sipariş iptali #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_PAYED_TITLE"] = "{=Document:SHOP_TITLE}: Sipariş #{=Document:ACCOUNT_NUMBER} için ödeme yapıldı.";
?>