<?
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_EMAIL_TITLE"] = "Nachricht senden";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_TITLE"] = "{=Document:SHOP_TITLE}: Neue Bestellung #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_PAYMENT_TITLE"] = "{=Document:SHOP_TITLE}: Zahlungserinnerung #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_PAYED_TITLE"] = "{=Document:SHOP_TITLE}: Bestellung #{=Document:ACCOUNT_NUMBER} wurde bezahlt";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_CANCELED_TITLE"] = "{=Document:SHOP_TITLE}: Bestellung stornieren #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ALLOW_DELIVERY_TITLE"] = "Lieferung freigeben";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_FOOTER"] = "Mit freundlichen Grüßen,<br> #A1#Onlineshop#A2#";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_TITLE"] = "Sie haben eine Bestellung in {=Document:SHOP_TITLE} aufgegeben";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
Hallo {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
Ihre Bestellung #{=Document:ACCOUNT_NUMBER} vom {=Document:DATE_INSERT} wurde bestätigt.<br>
<br>
Gesamtbetrag: {=Document:PRICE_FORMATTED}.<br>
<br>
Verfolgen Sie Ihre Bestellung in Ihrem Account in {=Document:SHOP_TITLE}.<br>
<br>
Sie werden dafür Ihre Login und Passwort benötigen, um sich in {=Document:SHOP_TITLE} zu registrieren.<br>
<br>
Möchten Sie Ihre Bestellung stornieren, können Sie das in Ihrem persönlichen Account machen.<br>
<br>
Geben Sie bitte Ihre Bestellnummer {=Document:ACCOUNT_NUMBER} an, wenn Sie sich an die Administration von {=Document:SHOP_TITLE} wenden.<br>
<br>
Danke für Ihre Bestellung!<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_TITLE"] = "Bitte vergessen Sie nicht, Ihre Bestellung in {=Document:SHOP_TITLE} zu bezahlen";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
Hallo {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
Sie haben eine Bestellung #{=Document:ACCOUNT_NUMBER} in {=Document:DATE_INSERT} for {=Document:PRICE_FORMATTED} aufgegeben.<br>
<br>
Leider haben Sie sie noch nicht bezahlt.<br>
<br>
Verfolgen Sie Ihre Bestellung in Ihrem Account in {=Document:SHOP_TITLE}.<br>
<br>
Sie werden dafür Ihre Login und Passwort benötigen, um sich in {=Document:SHOP_TITLE} zu registrieren.<br>
<br>
Möchten Sie Ihre Bestellung stornieren, können Sie das in Ihrem persönlichen Account machen.<br>
<br>
Geben Sie bitte Ihre Bestellnummer {=Document:ACCOUNT_NUMBER}an, wenn Sie sich an die Administration von {=Document:SHOP_TITLE} wenden.<br>
<br>
Danke für Ihre Bestellung!<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_TITLE"] = "Ihre Bezahlung der Bestellung in {=Document:SHOP_TITLE}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
Die Bestellung #{=Document:ACCOUNT_NUMBER} vom {=Document:DATE_INSERT} wurde bezahlt.
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
Nähere Informationen finden Sie hier: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_TITLE"] = "{=Document:SHOP_TITLE}: Bestellung #{=Document:ACCOUNT_NUMBER} stornieren";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
Die Bestellung #{=Document:ACCOUNT_NUMBER} vom {=Document:DATE_INSERT} wurde storniert.
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:REASON_CANCELED}<br>
<br>
Nähere Informationen finden Sie hier: {=Document:SHOP_PUBLIC_URL}
</p>";
?>