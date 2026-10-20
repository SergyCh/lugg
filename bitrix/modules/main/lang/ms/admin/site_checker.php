<?php
$MESS["SC_HELP_CHECK_MYSQL_MODE"] = "Parameter <i>sql_mode</i> menentukan mod operasi MySQL. Harap maklum bahawa ia mungkin menerima nilai yang tidak serasi dengan penyelesaian Bitrix. Tambah kod yang berikut kepada <i>/bitrix/php_interface/after_connect_d7.php</I> untuk menetapkan mod lalai:
<code>\$connection = Bitrix\Main\Application::getConnection();
\$connection-&gt;queryExecute(&quot;SET sql_mode=''&quot;);
\$connection-&gt;queryExecute(&quot;SET innodb_strict_mode=0&quot;);</code>

Harap maklum bahawa anda mungkin perlu mempunyai hak istimewa pengguna pangkalan data SESSION_VARIABLES_ADMIN on MySQL 8.0.26 dan yang lebih baharu. Sekiranya hak istimewa semasa anda tidak mencukupi, anda perlu menghubungi pentadbir pangkalan data atau sunting fail konfigurasi MySQL.";
