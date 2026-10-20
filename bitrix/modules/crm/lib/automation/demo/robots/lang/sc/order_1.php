<?
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ALLOW_DELIVERY_TITLE"] = "允许交货";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_EMAIL_TITLE"] = "发送消息";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_FOOTER"] = "致礼，<br> #A1#在线商店#A2#";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
亲爱的 {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
您 {=Document:DATE_INSERT} 的订单 #{=Document:ACCOUNT_NUMBER} 已确认。<br>
<br>
订单总计：{=Document:PRICE_FORMATTED}。<br>
<br>
您可以通过在 {=Document:SHOP_TITLE} 上的账户追踪订单进展情况。<br>
<br>
注意，您需要在 {=Document:SHOP_TITLE} 上注册的用户名和密码。<br>
<br>
如果您希望取消订单，可以在您的个人账户中进行。<br>
<br>
请务必在与 {=Document:SHOP_TITLE} 管理部门联系时，始终提及您的订单#{=Document:ACCOUNT_NUMBER} 。<br>
<br>
感谢您的订购！<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_TITLE"] = "您已在 {=Document:SHOP_TITLE} 下订单";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
亲爱的 {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
您已下单 #{=Document:ACCOUNT_NUMBER}，订单日期 {=Document:DATE_INSERT}，金额 {=Document:PRICE_FORMATTED}。<br>
<br>
但您尚未完成付款。<br>
<br>
您可以通过在 {=Document:SHOP_TITLE} 上的账户追踪订单进展情况。<br>
<br>
注意，您需要在 {=Document:SHOP_TITLE} 上注册的用户名和密码。<br>
<br>
如果您希望取消订单，可以在您的个人账户中进行。<br>
<br>
请务必在与 {=Document:SHOP_TITLE} 管理部门联系时，始终提及您的订单#{=Document:ACCOUNT_NUMBER} 。<br>
<br>
感谢您的订购！<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_TITLE"] = "请勿忘记支付在 {=Document:SHOP_TITLE} 的订单";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT} 的订单 #{=Document:ACCOUNT_NUMBER} 已付。
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
请使用此链接获取更多信息：{=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_TITLE"] = "您在 {=Document:SHOP_TITLE} 的订单付款";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
{=Document:DATE_INSERT} 的订单 #{=Document:ACCOUNT_NUMBER} 已取消。
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:REASON_CANCELED}<br>
<br>
请使用此链接获取更多信息：{=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_TITLE"] = "{=Document:SHOP_TITLE}: 取消订单 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_PAYMENT_TITLE"] = "{=Document:SHOP_TITLE}: 订单付款提醒 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_TITLE"] = "{=Document:SHOP_TITLE}: 新订单 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_CANCELED_TITLE"] = "{=Document:SHOP_TITLE}: 取消订单 #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_PAYED_TITLE"] = "{=Document:SHOP_TITLE}: 订单 #{=Document:ACCOUNT_NUMBER} 已付。";
?>