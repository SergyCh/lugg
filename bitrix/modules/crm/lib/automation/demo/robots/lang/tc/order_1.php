<?
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ALLOW_DELIVERY_TITLE"] = "允許交貨";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_EMAIL_TITLE"] = "傳送訊息";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_FOOTER"] = "Best regards,<br> #A1#線上商店#A2#";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
親愛的 {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME}，</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
您 {=Document:DATE_INSERT} 的訂單 #{=Document:ACCOUNT_NUMBER} 已經確認。<br>
<br>
訂單總計：{=Document:PRICE_FORMATTED}。<br>
<br>
您可以透過在 {=Document:SHOP_TITLE} 上的帳戶追蹤訂單進度。<br>
<br>
請注意，您需要在 {=Document:SHOP_TITLE} 上用於註冊的登入名稱和密碼。<br>
<br>
如果您希望取消訂單，可以在您的個人帳戶中進行。<br>
<br>
在與 {=Document:SHOP_TITLE} 管理部門聯繫時，請務必提及您的訂單 #{=Document:ACCOUNT_NUMBER}。<br>
<br>
感謝您的訂購！<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_TITLE"] = "您已經透過 {=Document:SHOP_TITLE} 下訂單";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
親愛的 {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME}，</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
您已下單 #{=Document:ACCOUNT_NUMBER}，訂單日期 {=Document:DATE_INSERT}，金額 {=Document:PRICE_FORMATTED}。<br>
<br>
很遺憾，您尚未完成付款。<br>
<br>
您可以透過在 {=Document:SHOP_TITLE} 上的帳戶追蹤訂單進度。<br>
<br>
請注意，您需要在 {=Document:SHOP_TITLE} 上用於註冊的登入名稱和密碼。<br>
<br>
如果您希望取消訂單，可以在您的個人帳戶中進行。<br>
<br>
在與 {=Document:SHOP_TITLE} 管理部門聯繫時，請務必提及您的訂單 #{=Document:ACCOUNT_NUMBER}。<br>
<br>
感謝您的訂購！<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_TITLE"] = "別忘了透過 {=Document:SHOP_TITLE} 支付您的訂單";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT} 的訂單 #{=Document:ACCOUNT_NUMBER} 已經支付。
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
請使用此連結取得更多資訊：{=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_TITLE"] = "您透過 {=Document:SHOP_TITLE} 支付的訂單款項";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT} 的訂單 #{=Document:ACCOUNT_NUMBER} 已經取消。
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:REASON_CANCELED}<br>
<br>
使用此連結取得更多資訊：{=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_TITLE"] = "{=Document:SHOP_TITLE}：取消訂單 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_PAYMENT_TITLE"] = "{=Document:SHOP_TITLE}：訂單付款提醒 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_TITLE"] = "{=Document:SHOP_TITLE}：新訂單 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_CANCELED_TITLE"] = "{=Document:SHOP_TITLE}：取消訂單 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_PAYED_TITLE"] = "{=Document:SHOP_TITLE}：訂單 #{=Document:ACCOUNT_NUMBER} 已經付款。";
?>