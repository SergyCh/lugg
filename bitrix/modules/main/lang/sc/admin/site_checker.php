<?php
$MESS["SC_HELP_CHECK_MYSQL_MODE"] = "参数<i>sql_mode</i>指定MySQL操作模式。请注意，它可能接受与Bitrix解决方案不兼容的值。将以下代码添加到<i>/bitrix/php_interface/after_connect_d7.php</I>以设置默认模式：
<code>\$connection = Bitrix\Main\Application::getConnection();
\$connection-&gt;queryExecute(&quot;SET sql_mode=''&quot;);
\$connection-&gt;queryExecute(&quot;SET innodb_strict_mode=0&quot;);</code>

注意，您可能需要在MySQL 8.0.26及更高版本上拥有数据库用户权限SESSION_VARIABLES_ADMIN。如果您当前的权限不足，您必须联系数据库管理员或编辑MySQL配置文件。";
