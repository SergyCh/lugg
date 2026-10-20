<?
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ALLOW_DELIVERY_TITLE"] = "配送を許可";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_EMAIL_TITLE"] = "メッセージの送信";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_FOOTER"] = "よろしくお願いします。<br> #A1#オンラインショップ#A2#";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:CONTACT.LAST_NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.NAME}様
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:DATE_INSERT} のご注文 #{=Document:ACCOUNT_NUMBER} が確認されました。<br>
<br>
注文総額は、{=Document:PRICE_FORMATTED}。<br>
<br>
注文の進捗は{=Document:SHOP_TITLE}のアカウントで追跡できます。<br>
<br>
{=Document:SHOP_TITLE}でご登録の際に使用したログイン名とパスワードが必要になりますので、ご注意ください。<br>
<br>
ご注文のキャンセルをご希望の場合は、個人アカウントで実行できます。<br>
<br>
{=Document:SHOP_TITLE}の管理者にご連絡の際は、必ずご注文（#{=Document:ACCOUNT_NUMBER}）をお伝えください。<br>
<br>
ご注文いただきありがとうございます！<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_TITLE"] = "{=Document:SHOP_TITLE}で注文しました";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:CONTACT.LAST_NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.NAME}様
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:DATE_INSERT}に{=Document:PRICE_FORMATTED}でご注文（#{=Document:ACCOUNT_NUMBER}）いただきました。<br>
<br>
恐れ入りますが、現時点でご注文金額をお支払いいただいておりません。<br>
<br>
注文の進捗は{=Document:SHOP_TITLE}のアカウントで追跡できます。<br>
<br>
{=Document:SHOP_TITLE}でご登録の際に使用したログイン名とパスワードが必要になりますので、ご注意ください。<br>
<br>
ご注文のキャンセルをご希望の場合は、個人アカウントで実行できます。<br>
<br>
{=Document:SHOP_TITLE}の管理者にご連絡の際は、必ずご注文（#{=Document:ACCOUNT_NUMBER}）をお伝えください。<br>
<br>
ご注文いただきありがとうございます！<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_TITLE"] = "{=Document:SHOP_TITLE}にてご注文金額をお支払いください";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT}のご注文（#{=Document:ACCOUNT_NUMBER}）の支払いが完了しました。
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
詳細はこちらのリンクをご覧ください: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_TITLE"] = "{=Document:SHOP_TITLE}でのご注文のお支払い";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT}のご注文（#{=Document:ACCOUNT_NUMBER}）の支払いがキャンセルされました。
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:REASON_CANCELED}<br>
<br>
詳細はこちらのリンクをご覧ください: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_TITLE"] = "{=Document:SHOP_TITLE}: ご注文 #{=Document:ACCOUNT_NUMBER} のキャンセル";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_PAYMENT_TITLE"] = "{=Document:SHOP_TITLE}: ご注文の支払い通知 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_TITLE"] = "{=Document:SHOP_TITLE}: 新しい注文 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_CANCELED_TITLE"] = "{=Document:SHOP_TITLE}: ご注文 #{=Document:ACCOUNT_NUMBER} のキャンセル";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_PAYED_TITLE"] = "{=Document:SHOP_TITLE}: ご注文 #{=Document:ACCOUNT_NUMBER} の支払いが完了しました。";
?>