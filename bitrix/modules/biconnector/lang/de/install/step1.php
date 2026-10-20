<?php
$MESS["BICONNECTOR_CONNECTION_NOTE"] = "
<p>In der Datei bitrix/.settings.php wurden keine Datenbankverbindungen gefunden, die mit diesem Modul kompatibel sind.</p>
<p>Die Standardverbindung wird genutzt, was die Performance beeinflussen kann.<p>
<p>Sie müssen die Datei bitrix/.settings.php bearbeiten, um die optimale Performance zu erreichen.</p>
<ul>
<li>Unter dem Schlüssel 'Verbindungen' sollten Sie den 'Standard' Schlüssel zu einem neuen Schlüssel kopieren (z.B.: 'biconnector').
<li>Setzen Sie den Wert des Schlüssels 'className' auf '\Bitrix\BIConnector\DB\MysqliConnection'.
<li>Schließen Sie wenn erforderlich eine Datei ein, um zusätzliche Konfiguration in 'include_after_connected' anzugeben.
</ul>
<p>Ihr Ergebnis kann so aussehen:</p>
<pre>
  'connections' =>
  array (
    'value' =>
    array (
      'default' =>
      array (
        'className' => '\Bitrix\Main\DB\MysqliConnection',
        'host' => 'localhost',
        'database' => 'sitemanager',
        'login' => 'user',
        'password' => 'password',
        'options' => 2,
        'include_after_connected' => \$_SERVER['DOCUMENT_ROOT'] . '/bitrix/' . 'php_interface/after_connect.php',
      ),
      'biconnector' =>
      array (
        'className' => '\Bitrix\BIConnector\DB\MysqliConnection',
        'host' => 'localhost',
        'database' => 'sitemanager',
        'login' => 'user',
        'password' => 'password',
        'options' => 2,
        'include_after_connected' => \$_SERVER['DOCUMENT_ROOT'] . '/bitrix/' . 'php_interface/after_connect_bi.php',
      ),
    ),
    'readonly' => true,
  ),
</pre>
<p>So kann die Datei der zusätzlichen Konfuguration file after_connect_bi.php aussehen:</p>
<pre>
\$this->queryExecute(\"SET NAMES 'utf-8'\");
\$this->queryExecute(\"SET sql_mode=''\");
</pre>
<p>Nutzen Sie '\$this' zum Feintuning der Datenbankverbindung.</p>
<p>Seien Sie bitte sehr aufmerksam, wenn Sie diese Datei bearbeiten. Ein kleiner Fehler kann Ihre ganze Website stillegen.<p>
<p>Wir empfehlen Ihnen, diese Datei mit der SSH-Konsole über SFTP zu bearbeiten.<p>";
$MESS["BICONNECTOR_INSTALL"] = "Modul BI-Connector installieren";
