<?
$MESS["DAV_HELP_NAME"] = "DAVモジュール";
$MESS["DAV_HELP_TEXT"] = "DAVモジュールは、ポータルと、iPhoneおよびiPadなどのCalDAVおよび/またはCardDAVプロトコルをサポートするすべてのソフトウェアおよびハードウェアとの間のカレンダーおよび連絡先の同期を提供します。ソフトウェアのサポートは、Mozilla Sunbird、eM Clientおよびその他のソフトウェアアプリケーションによって提供されています。<br><br>
<ul>
 <li><b><a href=\"#caldav\">CalDavを使用して接続する</a></b>
 <ul>
  <li><a href=\"#caldavipad\"> iPhoneに接続する</a></li>
  <li><a href=\"#carddavsunbird\"> Mozilla Sunbirdを接続する</a></li>
 </ul>
 </li>
 <li><b><a href=\"#carddav\">CardDavを使って接続する</a></b></li>
</ul>

<br><br>

<h3><a name=\"caldav\"></a>CalDavを使用して接続する</h3>

<h4><a name=\"caldavipad\"></a>iPhoneを接続する</h4>

CalDAVをサポートするようにAppleデバイスを設定するには:
<ol>
<li>Appleデバイスのメニューから[ <b>設定</b> ]を選択し、[ <b>アカウントとパスワード</b>]を選択します</li>
<li>アカウントリストの下の [<b>アカウントを追加</b>]をクリックします</li>
<li>アカウントの種類で<b>CalDAV</b>を選択する（ <b>[ その他 ]→CalDAVアカウント</b>）</li>
<li>このウェブサイトのアドレスをサーバー (#SERVER#)として指定します。あなたのログインとパスワードを使用してください</li>
<li>２段階認証を使用している場合は、ユーザープロフィールで指定したパスワードを使用します：アプリケーションのパスワード→カレンダー。</li>
<li> ポート番号を指定するには、アカウントを保存し、再度編集画面を開き、更に項目へ進みます。</li>
</ol>

あなたのカレンダーは、「カレンダー」アプリケーションに表示されます。<br>
他のユーザーのカレンダーに接続するには、〔更に〕→アカウントのリンクで以下のリンクを使用します:<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/</i><br>
と<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/</i><br>

<br><br>

<h4><a name=\"carddavsunbird\"></a>Mozilla Sunbirdと接続する</h4>

CalDAVでMozilla Sunbirdを使用するように設定するには:
<ol>
<li>Sunbirdを実行し [<b>ファイル→新しいカレンダー</b>]を選択します</li>
<li>[<b>ネットワーク上</b> ]を選択して[<b>次へ</b>]をクリックします</li>
<li>Select <b> CalDAV </b> 形式を選択します</li>
<li>[<b>場所</b>]フィールドに次のように入力します:<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/calendar_ID/</i><br>
または<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/calendar_ID/</i><br>
[ <b>次へ</b>]をクリックします</li>
<li>カレンダーに名前を付け、色を選択します</li>
<li>ユーザー名とパスワードを入力します</li>
<li>２段階認証を使用している場合は、ユーザープロフィールで指定したパスワードを使用します：アプリケーションのパスワード→カレンダー。</li>
</ol>

<br><br>

<h3><a name=\"carddav\"></a>CardDavを使用して接続する</h3>

CardDAVをサポートするようにAppleデバイスを設定するには:
<ol>
<li> [<b>設定</b>] から〔メール、連絡先、カレンダー〕をクリックし、[<b>アカウントとパスワード</b>]を選択します</li>
<li>[ <b>アカウントを追加</b>]をクリックします</li>
<li>[<b>その他</b>] から〔<b>CardDAVアカウントを追加</b>〕を選択します</li>
<li>このウェブサイトのアドレスをサーバー  (#SERVER#)として指定します。あなたのユーザー名とパスワードを使用してください。</li>
<li>2段階認証を使用している場合は、ユーザープロフィールで指定したパスワードを使用してください：〔アプリケーションのパスワード〕ー［<b>連絡先</b>］</li>
<li>ポート番号を指定するには、アカウントを保存し、再度編集画面を開き［<b>更に</b>］項目へ進みます</li>
</ol>

連絡先はすべて\"連絡先\"アプリケーションに表示されます。
<br>
選択した連絡先の同期を有効あるいは無効にするには、プロフィールを開きメニューの〔同期〕を開いてください。
<br>
";
?>