<?
$MESS["INTR_MAIL_AJAX_ERROR"] = "เกิดข้อผิดพลาดในการเรียกใช้คำค้นหา";
$MESS["INTR_MAIL_CHECK_JUST_NOW"] = "วินาทีที่ผ่านมา";
$MESS["INTR_MAIL_CHECK_TEXT"] = "ตรวจสอบครั้งล่าสุดเมื่อ #DATE#";
$MESS["INTR_MAIL_CHECK_TEXT_NA"] = "ไม่มีข้อมูลสำหรับสถานะโดเมน";
$MESS["INTR_MAIL_CHECK_TEXT_NEXT"] = "ตรวจสอบเมลครั้งถัดไปใน #DATE#";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM"] = "คุณต้องการตัดการเชื่อมต่อโดเมนหรือไม่?";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM_TEXT"] = "คุณต้องการปลดการเชื่อมต่อโดเมนหรือไม่?<br>กล่องจดหมายทั้งหมดที่เชื่อมต่อกับพอร์ทัล จะถูกปลดการเชื่อมต่อไปด้วย!";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME"] = "ชื่อไม่ถูกต้อง";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME_HINT"] = "ชื่อโดเมนสามารถที่จะประกอบด้วยตัวอักษรละติน ตัวเลขและขีดกลาง ไม่สามารถเริ่มต้นหรือลงท้ายด้วยขีดกลาง หรือมีขีดกลางซ้ำที่ตำแหน่งที่ 3 และ 4 ได้ ต้องลงท้ายชื่อด้วย <b>.ru</b>";
$MESS["INTR_MAIL_DOMAIN_CHECK"] = "ตรวจสอบยืนยัน";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_HINT"] = "เลือกชื่อในโดเมน .ru";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_TITLE"] = "เลือกโดเมน";
$MESS["INTR_MAIL_DOMAIN_EMPTY_NAME"] = "ใส่ชื่อ";
$MESS["INTR_MAIL_DOMAIN_EULA_CONFIRM"] = "ข้าพเจ้ายอมรับเงื่อนไขของ <a href=\"http://www.bitrix24.ru/about/domain.php\" target=\"_blank\">ข้อตกลงใบอนุญาต</a>";
$MESS["INTR_MAIL_DOMAIN_HELP"] = "หากคุณไม่มีโดเมนของคุณเองที่กำหนดค่าสำหรับการใช้งานกับอีเมลที่โฮสต์โดย Yandex ให้ทำเลยตอนนี้
<br/><br/>
- <a href=\"https://passport.yandex.com/registration/\" target=\"_blank\">สร้างบัญชีอีเมลที่โฮสต์โดย Yandex</a> หรือใช้กล่องจดหมายที่มีหากคุณมีอยู่แล้ว
- <a href=\"https://pdd.yandex.ru/domains_add/\" target=\"_blank\">เชื่อมต่อโดเมนของคุณ</a> กับอีเมลที่โฮสต์โดย Yandex<sup> (<a href=\"http://help.yandex.ru/pdd/add-domain/add-exist.xml\" target=\"_blank\" title=\"How do I do it?\">ใช่หรือไม่?</a>)</sup><br/>
- ตรวจสอบความเป็นเจ้าของโดเมนของคุณ <sup>(<a href=\"http://help.yandex.ru/pdd/confirm-domain.xml\" target=\"_blank\" title=\"How do I do it?\">ใช่หรือไม่?</a>)</sup><br/>
- กำหนดค่าเรคคอร์ด MX <sup>(<a href=\"http://help.yandex.ru/pdd/records.xml#mx\" target=\"_blank\" title=\"How do I do it?\">ใช่หรือไม่?</a>)</sup> หรือมอบหมายโดเมนของคุณให้กับ Yandex <sup>(<a href=\"http://help.yandex.ru/pdd/hosting.xml#delegate\" target=\"_blank\" title=\"How do I do it?\">ใช่หรือไม่?</a>)</sup>
<br/><br/>
เมื่อบัญชีอีเมลที่โฮสต์โดย Yandex ของคุณได้รับการกำหนดค่าแล้ว ให้เชื่อมต่อโดเมนกับ Bitrix24 ของคุณ:
<br/><br/>
- <a href=\"https://pddimp.yandex.ru/api2/admin/get_token\" target=\"_blank\" onclick=\"window.open(this.href, '_blank', 'height=480,width=720,top='+parseInt(screen.height/2-240)+',left='+parseInt(screen.width/2-360)); return false; \">รับโทเคน</a> (กรอกลงในแบบฟอร์ม แล้วคลิก \"รับโทเคน&quot; เมื่อโทเคนปรากฏขึ้น ให้คัดลอกไปยังคลิปบอร์ด)<br/>
- เพิ่มโดเมนกับโทเคนไปยังพารามิเตอร์";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1"] = "ขั้นที่&nbsp;1.&nbsp;&nbsp;ยืนยันความเป็นเจ้าของโดเมน";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_A"] = "อัปโหลดไฟล์ชื่อ <b>#SECRET_N#.html</b> ไปยังไดเรกทอรีรูทของเว็บไซต์คุณ ไฟล์ต้องมีข้อความ: <b>#SECRET_C#</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B"] = "ในการกำหนดค่าเรคคอร์ด CNAME คุณจำเป็นต้องมีสิทธิ์ในการเขียนเรคคอร์ด DNS ของโดเมนของคุณที่บริษัทจดทะเบียนหรือบริการเว็บโฮสต์ที่คุณลงทะเบียนโดเมนของคุณ คุณจะพบการตั้งค่าเหล่านี้ได้ในบัญชีหรือแผงควบคุมของคุณ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAME"] = "ชื่อเรคคอร์ด: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAMEV"] = "<b>yamail-#SECRET_N#</b> (หรือ <b>yamail-#SECRET_N#.#DOMAIN#.</b> ขึ้นอยู่กับอินเตอร์เฟซ โปรดสังเกตว่า มีจุดลงท้าย)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_PROMPT"] = "ระบุค่าเหล่านี้:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_TYPE"] = "ประเภทเรคคอร์ด: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUE"] = "ค่า: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUEV"] = "<b>mail.yandex.ru.</b> (อีกครั้งที่ควรสังเกตเครื่องหมายจุด)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C"] = "ตั้งค่าอีเมลติดต่อไว้ในข้อมูลการลงทะเบียนโดเมนของคุณเป็น <b>#SECRET_N#@yandex.ru</b> ใช้แผงควบคุมของบริษัทจดทะเบียนโดเมนของคุณ เพื่อตั้งค่าอีเมล";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C_HINT"] = "เปลี่ยนที่อยู่นี้ลงในอีเมลที่แท้จริงของคุณทันทีที่โดเมนได้รับการยืนยัน";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_HINT"] = "หากคุณมีคำถามใด ๆ เกี่ยวกับการตรวจสอบยืนยันความเป็นเจ้าของโดเมนของคุณ กรุณาติดต่อฝ่ายช่วยเหลือได้ที่ <a href=\"https://helpdesk.bitrix24.com/\" target=\"_blank\">helpdesk.bitrix24.com</a>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_OR"] = "หรือ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_PROMPT"] = "คุณจำเป็นต้องยืนยันว่า คุณเป็นเจ้าของชื่อโดเมนที่ระบุ โดยใช้หนึ่งในวิธีการดังต่อไปนี้:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2"] = "ขั้นที่&nbsp;2.&nbsp;&nbsp;กำหนดค่าเรคคอร์ด MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_HINT"] = "ลบเรคคอร์ด MX และ TXT อื่นทั้งหมดที่ไม่เกี่ยวข้องกับ Yandex การเปลี่ยนแปลงที่กระทำต่อเรคคอร์ด MX อาจใช้เวลาตั้งแต่ไม่กี่ชั่วโมงจนถึงสามวัน ในการอัปเดตผ่านอินเทอร์เน็ต";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_MXPROMPT"] = "สร้างเรคคอร์ด MX ใหม่โดยใช้พารามิเตอร์ดังต่อไปนี้:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAME"] = "ชื่อเรคคอร์ด:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAMEV"] = "<b>@</b> (หรือ <b>#DOMAIN#.</b> - หากจำเป็น โปรดสังเกตว่ามีจุดลงท้าย)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PRIORITY"] = "ลำดับความสำคัญ: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PROMPT"] = "เมื่อคุณยืนยันความเป็นเจ้าของโดเมนแล้ว คุณจะต้องเปลี่ยนเรคคอร์ด MX ที่ตรงกันในเว็บโฮสติ้งของคุณ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TITLE"] = "กำหนดค่าเรคคอร์ด MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TYPE"] = "ประเภทเรคคอร์ด:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUE"] = "ค่า:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUEV"] = "<b>mx.yandex.net.</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_TITLE"] = "ในการเชื่อมต่อโดเมนของคุณกับ Bitrix24 มีอยู่สองสามขั้นตอน ";
$MESS["INTR_MAIL_DOMAIN_LONG_NAME"] = "สูงสุด 63 ตัวอักษรก่อนหน้า .ru";
$MESS["INTR_MAIL_DOMAIN_NAME_FREE"] = "ชื่อนี้สามารถใช้ได้";
$MESS["INTR_MAIL_DOMAIN_NAME_OCCUPIED"] = "ชื่อนี้ไม่สามารถใช้ได้";
$MESS["INTR_MAIL_DOMAIN_NOCONFIRM"] = "โดเมนไม่ได้รับการยืนยัน";
$MESS["INTR_MAIL_DOMAIN_NOMX"] = "ไม่ได้กำหนดค่าเรคคอร์ด MX";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TEXT"] = "เมื่อเชื่อมต่อแล้ว คุณจะไม่สามาถเปลี่ยนชื่อโดเมน<br>หรือรับชื่อใหม่ได้ เนื่องจากคุณสามารถลงทะเบียน<br>ได้เพียงหนึ่งโดเมนสำหรับ Bitrix24 ของคุณ<br><br>หากคุณพบว่าชื่อ <b>#DOMAIN#</b> ถูกต้องแล้ว ให้ยืนยันโดเมนใหม่ของคุณ";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TITLE"] = "กรุณาตรวจสอบว่า คุณได้ใส่ชื่อโดเมนอย่างถูกต้องแล้ว";
$MESS["INTR_MAIL_DOMAIN_REMOVE"] = "ปลดการเชื่อมต่อ";
$MESS["INTR_MAIL_DOMAIN_SAVE"] = "บันทึก";
$MESS["INTR_MAIL_DOMAIN_SAVE2"] = "เชื่อมต่อ";
$MESS["INTR_MAIL_DOMAIN_SETUP_HINT"] = "ชื่อโดเมนอาจใช้เวลาตั้งแต่ 1 ชั่วโมงจนถึงหลายวันเพื่อยืนยัน";
$MESS["INTR_MAIL_DOMAIN_SHORT_NAME"] = "อย่างน้อยสองตัวอักษรก่อนหน้า .ru";
$MESS["INTR_MAIL_DOMAIN_STATUS_CONFIRM"] = "ยืนยันแล้ว";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOCONFIRM"] = "ไม่ได้รับการยืนยัน";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOMX"] = "ไม่ได้กำหนดค่าเรคคอร์ด MX";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE"] = "สถานะการลิงก์โดเมน";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE2"] = "ยืนยันโดเมนแล้ว";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_MORE"] = "แสดงตัวเลือกอื่น ๆ";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_TITLE"] = "กรุณาใช้ชื่ออื่นหรือเลือกชื่ออื่น";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_WAIT"] = "กำลังค้นหาชื่อที่เป็นไปได้...";
$MESS["INTR_MAIL_DOMAIN_TITLE"] = "หากโดเทนของคุณกำหนดค่าให้ทำงานใน Yandex.Mail สำหรับโดเมน ก็เพียงใส่ชื่อโดเมนกับโทเคนในแบบฟอร์มด้านล่าง";
$MESS["INTR_MAIL_DOMAIN_TITLE2"] = "ขณะนี้โดเมนเชื่อมโยงกับพอร์ทัลของคุณแล้ว";
$MESS["INTR_MAIL_DOMAIN_TITLE3"] = "โดเมนสำหรับอีเมลของคุณ";
$MESS["INTR_MAIL_DOMAIN_WAITCONFIRM"] = "กำลังรอการยืนยัน";
$MESS["INTR_MAIL_DOMAIN_WAITMX"] = "ไม่ได้กำหนดค่าเรคคอร์ด MX";
$MESS["INTR_MAIL_DOMAIN_WHOIS"] = "ตรวจสอบ";
$MESS["INTR_MAIL_GET_TOKEN"] = "รับ";
$MESS["INTR_MAIL_INP_CANCEL"] = "ยกเลิก";
$MESS["INTR_MAIL_INP_DOMAIN"] = "ชื่อโดเมน";
$MESS["INTR_MAIL_INP_PUBLIC_DOMAIN"] = "พนักงานสามารถลงทะเบียนกล่องจดหมายในโดเมนนี้ได้";
$MESS["INTR_MAIL_INP_TOKEN"] = "โทเคน";
$MESS["INTR_MAIL_MANAGE"] = "กำหนดค่ากล่องจดหมายของพนักงาน";
?>