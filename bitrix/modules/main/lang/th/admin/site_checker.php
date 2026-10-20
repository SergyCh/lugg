<?php
$MESS["SC_HELP_CHECK_MYSQL_MODE"] = "พารามิเตอร์ <i>sql_mode</i> ระบุโหมดการทำงานของ MySQL โปรดทราบว่า อาจมีการยอมรับค่าที่เข้ากันไม่ได้กับชุดแก้ปัญหาของ Bitrix ให้เพิ่มโค้ดดังต่อไปนี้ลงใน <i>/bitrix/php_interface/after_connect_d7.php</I> เพื่อตั้งค่าโหมดเริ่มต้น:
<code>\$connection = Bitrix\Main\Application::getConnection();
\$connection-&gt;queryExecute(&quot;SET sql_mode=''&quot;);
\$connection-&gt;queryExecute(&quot;SET innodb_strict_mode=0&quot;);</code>

โปรดทราบว่า คุณอาจต้องมีสิทธิ์ผู้ใช้งานฐานข้อมูล SESSION_VARIABLES_ADMIN บน MySQL 8.0.26 ขึ้นไป หากสิทธิ์ปัจจุบันของคุณไม่เพียงพอ คุณต้องติดต่อผู้ดูแลระบบฐานข้อมูล หรือแก้ไขไฟล์การกำหนดค่า MySQL";
