<?php
$MESS["SC_HELP_CHECK_MYSQL_MODE"] = "Parameter <i>sql_mode</i> menentukan mode operasi MySQL. Perhatikan bahwa itu mungkin menerima nilai-nilai yang tidak sesuai dengan solusi Bitrix. Tambahkan kode berikut ini pada <i>/bitrix/php_interface/after_connect_d7.php</I> untuk menetapkan mode default:
<code>\$connection = Bitrix\Main\Application::getConnection();
\$connection-&gt;queryExecute(&quot;SET sql_mode=''&quot;);
\$connection-&gt;queryExecute(&quot;SET innodb_strict_mode=0&quot;);</code>

Perhatikan bahwa mungkin Anda perlu memiliki privilese pengguna basis data SESSION_VARIABLES_ADMIN di MySQL 8.0.26 dan yang lebih baru. Jika privilese Anda saat ini tidak mencukupi, Anda harus menghubungi administrator basis data Anda atau mengedit file konfigurasi MySQL.";
