<?php
$MESS["SC_HELP_CHECK_MYSQL_MODE"] = "參數<i>sql_mode</i>指定MySQL 操作模式。請注意，它可能接受與Bitrix解決方案不相容的值。將下列代碼新增至<i>/bitrix/php_interface/after_connect_d7.php</I>，以設置預設模式：
<code>\$connection = Bitrix\Main\Application::getConnection();
\$connection-&gt;queryExecute(&quot;SET sql_mode=''&quot;);
\$connection-&gt;queryExecute(&quot;SET innodb_strict_mode=0&quot;);</code>

請注意，您可能需要在MySQL 8.0.26及更新版本上擁有資料庫使用者權限SESSION_VARIABLES_ADMIN。如果您目前的權限不足，您必須聯絡您的資料庫管理員，或編輯MySQL配置檔案。";
