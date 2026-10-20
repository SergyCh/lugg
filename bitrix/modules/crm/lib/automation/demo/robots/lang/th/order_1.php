<?
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ALLOW_DELIVERY_TITLE"] = "อนุญาตการจัดส่ง";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_EMAIL_TITLE"] = "ส่งข้อความ";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_FOOTER"] = "ขอแสดงความนับถือ,<br> #A1#ร้านค้าออนไลน์#A2#";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
เรียน {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
คำสั่งซื้อของคุณ #{=Document:ACCOUNT_NUMBER} จาก {=Document:DATE_INSERT} ได้รับการยืนยันแล้ว<br>
<br>
คำสั่งซื้อรวมทั้งสิ้น: {=Document:PRICE_FORMATTED}<br>
<br>
คุณสามารถติดตามความคืบหน้าคำสั่งซื้อของคุณได้ ในบัญชีของคุณใน {=Document:SHOP_TITLE}<br>
<br>
โปรดทราบว่า คุณจะต้องใช้ชื่อเข้าสู่ระบบและรหัสผ่านที่คุณใช้ลงทะเบียนใน {=Document:SHOP_TITLE}<br>
<br>
หากคุณประสงค์ที่จะยกเลิกคำสั่งซื้อของคุณ คุณสามารถทำเช่นนั้นได้ ในบัญชีส่วนตัวของคุณ<br>
<br>
กรุณาตรวจสอบให้แน่ใจว่า คุณเอ่ยถึงคำสั่งซื้อของคุณ #{=Document:ACCOUNT_NUMBER} ทุกครั้งที่คุณติดต่อฝ่ายการจัดการของ {=Document:SHOP_TITLE}<br>
<br>
ขอบคุณสำหรับคำสั่งซื้อของคุณ!<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_1_TITLE"] = "คุณได้ส่งคำสั่งซื้อกับ {=Document:SHOP_TITLE}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
เรียน {=Document:CONTACT.NAME} {=Document:CONTACT.SECOND_NAME} {=Document:CONTACT.LAST_NAME},
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
คุณได้ส่งคำสั่งซื้อ #{=Document:ACCOUNT_NUMBER} ในวันที่ {=Document:DATE_INSERT} เป็นจำนวนเงิน {=Document:PRICE_FORMATTED}<br>
<br>
น่าเสียดายที่คุณยังไม่ได้ชำระเงิน<br>
<br>
คุณสามารถติดตามความคืบหน้าคำสั่งซื้อของคุณได้ ในบัญชีของคุณใน {=Document:SHOP_TITLE}<br>
<br>
โปรดทราบว่า คุณจะต้องใช้ชื่อเข้าสู่ระบบและรหัสผ่านที่คุณใช้ลงทะเบียนใน {=Document:SHOP_TITLE}<br>
<br>
หากคุณประสงค์ที่จะยกเลิกคำสั่งซื้อของคุณ คุณสามารถทำเช่นนั้นได้ ในบัญชีส่วนตัวของคุณ<br>
<br>
กรุณาตรวจสอบให้แน่ใจว่า คุณเอ่ยถึงคำสั่งซื้อของคุณ #{=Document:ACCOUNT_NUMBER} ทุกครั้งที่คุณติดต่อฝ่ายการจัดการของ {=Document:SHOP_TITLE}<br>
<br>
ขอบคุณสำหรับคำสั่งซื้อของคุณ!<br>
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_2_TITLE"] = "อย่าลืมชำระเงินคำสั่งซื้อกับ {=Document:SHOP_TITLE}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
คำสั่งซื้อ #{=Document:ACCOUNT_NUMBER} ของวันที่ {=Document:DATE_INSERT} ได้ชำระเงินแล้ว
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
ใช้ลิงก์นี้สำหรับข้อมูลเพิ่มเติม: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_3_TITLE"] = "การชำระเงินของคุณสำหรับคำสั่งซื้อกับ {=Document:SHOP_TITLE}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_BODY"] = "<p style=\"margin-top:30px; margin-bottom: 28px; font-weight: bold; font-size: 19px;\">
คำสั่งซื้อ #{=Document:ACCOUNT_NUMBER} ของวันที่ {=Document:DATE_INSERT} ได้ยกเลิกแล้ว
</p>
<p style=\"margin-top: 0; margin-bottom: 20px; line-height: 20px;\">
{=Document:REASON_CANCELED}<br>
<br>
ใช้ลิงก์นี้สำหรับข้อมูลเพิ่มเติม: {=Document:SHOP_PUBLIC_URL}
</p>";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_MAIL_4_TITLE"] = "{=Document:SHOP_TITLE}: ยกเลิกคำสั่งซื้อ #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_PAYMENT_TITLE"] = "{=Document:SHOP_TITLE}: ตัวย้ำเตือนการชำระเงินคำสั่งซื้อ #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_NEW_ORDER_TITLE"] = "{=Document:SHOP_TITLE}: คำสั่งซื้อใหม่ #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_CANCELED_TITLE"] = "{=Document:SHOP_TITLE}: ยกเลิกคำสั่งซื้อ #{=Document:ACCOUNT_NUMBER}";
$MESS["CRM_AUTOMATION_DEMO_ORDER_1_ORDER_PAYED_TITLE"] = "{=Document:SHOP_TITLE}: คำสั่งซื้อ #{=Document:ACCOUNT_NUMBER} ได้ชำระเงินแล้ว";
?>