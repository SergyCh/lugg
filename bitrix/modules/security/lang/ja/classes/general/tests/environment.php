<?
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR"] = "一時ファイルはプロジェクトのルートディレクトリに保存されます";
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR_ADDITIONAL"] = "現在のディレクトリ:#DIR#";
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR_DETAIL"] = "CTempFileで作成した一時ファイルをルートフォルダに保存することはお勧めしません";
$MESS["SECURITY_SITE_CHECKER_BITRIX_TMP_DIR_RECOMMENDATION"] = "\"bitrix/php_interface/dbconn.php\"に定数 \"BX_TEMPORARY_FILES_DIRECTORY\"を定義し、必要なパスを指定します。<br>
次の手順を実行します。<br>
1.一時ディレクトリの名前を選択して作成します。 たとえば、 \"/home/bitrix/tmp/www\"と入力します。
<pre>
mkdir -p -m 700/home/bitrix/tmp/www
</pre>
2.一時ファイルをそのフォルダに保存することをシステムに知らせるために、定数を定義します。
<pre>
define( \"BX_TEMPORARY_FILES_DIRECTORY\"、 \"/home/bitrix/tmp/www\");
</pre>";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION"] = "セッション記憶ディレクトリは、異なるプロジェクトのセッションを含むことができる";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_ADDITIONAL_OWNER"] = "理由:ファイルの所有者が現在のユーザーではありません<br>
ファイル:#FILE#<br>
ファイル所有者のUID:#FILE_ONWER#<br>
現在のユーザーUID:#CURRENT_OWNER#<br>";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_ADDITIONAL_SIGN"] = "理由:セッションファイルが現在のサイトの署名で署名されていません<br>
ファイル:#FILE#<br>
現在のサイトの署名:#SIGN#<br>
ファイルの内容:<pre>#FILE_CONTENT#</pre>";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_DETAIL"] = "これは、攻撃者が他の仮想サーバー上のスクリプトを使用してセッションデータを読み書きするのに役立ちます。";
$MESS["SECURITY_SITE_CHECKER_COLLECTIVE_SESSION_RECOMMENDATION"] = "データベース内のディレクトリまたはストアセッションを変更します:<a href=\"/bitrix/admin/security_session.php\">セッション保護</a>";
$MESS["SECURITY_SITE_CHECKER_EnvironmentTest_NAME"] = "環境チェック";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER"] = "PHPが特権ユーザーとして実行されています";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER_ADDITIONAL"] = "#UID#/#GID#";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER_DETAIL"] = "権限のあるユーザー(rootなど)としてPHPを実行すると、プロジェクトのセキュリティが損なわれる可能性があります";
$MESS["SECURITY_SITE_CHECKER_PHP_PRIVILEGED_USER_RECOMMENDATION"] = "特権を持たないユーザとしてPHPを実行するようにサーバを設定する";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR"] = "セッションファイル格納ディレクトリはすべてのシステムユーザがアクセス可能";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR_ADDITIONAL"] = "セッション格納ディレクトリ:#DIR#<br>
許可:#PERMS#";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR_DETAIL"] = "この脆弱性は、他の仮想サーバー上のスクリプトを実行しているセッションデータの読み取りや変更に使用できます。";
$MESS["SECURITY_SITE_CHECKER_SESSION_DIR_RECOMMENDATION"] = "アクセス許可を正しく設定するか、ディレクトリを変更してください。もう一つの選択肢は、セッションをデータベースに保存することです:<a href=\"/bitrix/admin/security_session.php\">セッション保護</a>。";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP"] = "PHPスクリプトは、アップロードされたファイルディレクトリで実行されます";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DETAIL"] = "開発者は、適切なファイル名フィルタに十分な注意を払っていないことがあります  攻撃者は、この脆弱性を悪用してプロジェクトを完全に制御する可能性があります";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DOUBLE"] = "二重拡張子を持つPHPスクリプト(php.lalaなど)は、アップロードされたファイルディレクトリで実行されます";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DOUBLE_DETAIL"] = "開発者は、適切なファイル名フィルタに十分な注意を払っていないことがあります  攻撃者は、この脆弱性を悪用してプロジェクトを完全に制御する可能性があります";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_DOUBLE_RECOMMENDATION"] = "Webサーバーを正しく構成します";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PHP_RECOMMENDATION"] = "Webサーバーを正しく構成します";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PY"] = "Pythonスクリプトは、アップロードされたファイルディレクトリで実行されます";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PY_DETAIL"] = "開発者は、適切なファイル名フィルタに十分な注意を払っていないことがあります  攻撃者は、この脆弱性を悪用してプロジェクトを完全に制御する可能性があります";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_EXECUTABLE_PY_RECOMMENDATION"] = "Webサーバーを正しく構成します";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_HTACCESS"] = "Apacheはアップロードされたファイルディレクトリ内の.htaccessファイルを処理してはいけません";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_HTACCESS_DETAIL"] = "開発者は、適切なファイル名フィルタに十分な注意を払っていないことがあります  攻撃者は、この脆弱性を悪用してプロジェクトを完全に制御する可能性があります";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_HTACCESS_RECOMMENDATION"] = "Webサーバーを正しく構成します";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_NEGOTIATION"] = "Apacheコンテンツネゴシエーションはファイルアップロードディレクトリで有効になっています";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_NEGOTIATION_DETAIL"] = "XSS攻撃が発生する可能性があるため、Apache Content Negotiationはお勧めしません";
$MESS["SECURITY_SITE_CHECKER_UPLOAD_NEGOTIATION_RECOMMENDATION"] = "Webサーバーを正しく構成します";
?>