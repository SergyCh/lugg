<?php
$MESS["SEC_SESSION_ADMIN_DB_BUTTON_OFF"] = "セキュリティモジュールデータベースにセッションデータを保存しない";
$MESS["SEC_SESSION_ADMIN_DB_BUTTON_ON"] = "セキュリティモジュールデータベースにセッションデータを格納する";
$MESS["SEC_SESSION_ADMIN_DB_NOTE"] = "<p>ほとんどのWeb攻撃は、承認されたユーザーセッションデータを盗みます。 <b>セッション保護</b>を有効にすると、セッションのハイジャックは無意味になります。</p>
<p>ユーザーグループの設定で設定できる標準的なセッション保護オプションに加えて、<b>予防的セッション保護</b>:
<ul style='font-size:100%'>
<li>セッションIDを定期的に変更し、頻度を設定できます。</li>
<li>モジュールテーブルにセッションデータを格納します。</li>
</ul>
<p>モジュールデータベースにセッションデータを格納すると、他の仮想サーバーでスクリプトを実行することでデータが盗まれるのを防ぐことができます。これにより、仮想ホストの構成エラー、一時的なフォルダのアクセス許可の設定が間違ったり、 また、データベースサーバーへの操作の負荷を軽減することで、ファイルシステムの負荷を軽減します。</p>
<p><i>高レベルにおすすめ</i></p>";
$MESS["SEC_SESSION_ADMIN_DB_OFF"] = "セッションデータはセキュリティモジュールデータベースに格納されません";
$MESS["SEC_SESSION_ADMIN_DB_ON"] = "セッションデータは、セキュリティモジュールデータベースに格納されます";
$MESS["SEC_SESSION_ADMIN_DB_WARNING"] = "注意! セッションモードをオンまたはオフに切り替えると、現在許可されているユーザーは認証を失います(セッションデータは破棄されます)";
$MESS["SEC_SESSION_ADMIN_SAVEDB_TAB"] = "データベースのセッション";
$MESS["SEC_SESSION_ADMIN_SESSID_BUTTON_OFF"] = "ID変更を無効にする";
$MESS["SEC_SESSION_ADMIN_SESSID_BUTTON_ON"] = "ID変更を有効にする";
$MESS["SEC_SESSION_ADMIN_SESSID_NOTE"] = "<p>この機能を有効にすると、指定した時間が経過するとセッションIDが変更されます。 これはサーバー負荷を増加させますが、瞬間的な使用なしでIDハイジャックを行うことは明らかです。</p>
<p><i>高レベルにおすすめ</i></p>";
$MESS["SEC_SESSION_ADMIN_SESSID_OFF"] = "セッションIDの変更は無効です";
$MESS["SEC_SESSION_ADMIN_SESSID_ON"] = "セッションIDの変更が有効になっています";
$MESS["SEC_SESSION_ADMIN_SESSID_TAB"] = "IDの変更";
$MESS["SEC_SESSION_ADMIN_SESSID_TAB_TITLE"] = "セッションIDの定期的な変更を構成する";
$MESS["SEC_SESSION_ADMIN_SESSID_TTL"] = "セッションID有効期間、秒";
$MESS["SEC_SESSION_ADMIN_SESSID_WARNING"] = "セッションIDはProactive Protectionモジュールと互換性がありません  session_id()関数で返される識別子は、32文字を超えてはいけません ラテン文字または数字のみを含む必要があります";
$MESS["SEC_SESSION_ADMIN_TITLE"] = "セッション保護";
