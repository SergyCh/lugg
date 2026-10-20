<?
$MESS["VIRUS_DETECTED_DESC"] = "#EMAIL#- サイト管理者の電子メールアドレス(カーネルモジュールの設定から)";
$MESS["VIRUS_DETECTED_MESSAGE"] = "#SITE_NAME#の情報メッセージ

------------------------------------------

#SERVER_NAME#のプロアクティブな保護システムによって潜在的に危険なコードが検出されたため、このメッセージが届きました。

潜在的に危険なコードはhtmlから削除されています。
2.イベントログを確認し、コードが本当に有害であり、単なるカウンタまたはフレームワークでないことを確認します。
(リンク:http://#SERVER_NAME#/bitrix/admin/event_log.php?lang=en&set_filter=Y&find_type=audit_type_id&find_audit_type []=SECURITY_VIRUS)
3.コードが有害でない場合は、ウイルス対策設定ページの「例外」リストにコードを追加します。
(リンク:http://#SERVER_NAME#/bitrix/admin/security_antivirus.php?lang=ja&tabControl_active_tab =例外)
4.コードがウイルスの場合は、次の手順を実行します。

a)管理者およびその他の責任あるユーザーのログインパスワードをサイトに変更します。
b)sshとftpのログインパスワードを変更します。
c)sshまたはftpを使用してサイトにアクセスできる管理者のコンピュータからウイルスをテストして削除する。
d)sshまたはftpを使用してサイトにアクセスできるプログラムでパスワードを保存しないようにします。
e)感染ファイルから有害なコードを削除します。たとえば、最新のバックアップを使用して感染ファイルを再インストールします。

-------------------------------------------------- -------------------
このメッセージは自動的に生成されました。";
$MESS["VIRUS_DETECTED_NAME"] = "ウイルスが検出されました";
$MESS["VIRUS_DETECTED_SUBJECT"] = "#SITE_NAME#:ウイルスが検出されました";
?>