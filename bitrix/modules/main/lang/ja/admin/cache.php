<?
$MESS["MAIN_OPTION_CACHE_BUTTON_OFF"] = "キャッシングを無効にする";
$MESS["MAIN_OPTION_CACHE_BUTTON_ON"] = "キャッシュを有効にする";
$MESS["MAIN_OPTION_CACHE_ERROR"] = "コンポーネントキャッシュのタイプは既にこの値に設定されています";
$MESS["MAIN_OPTION_CACHE_OFF"] = "コンポーネントキャッシュはデフォルトで無効になっています";
$MESS["MAIN_OPTION_CACHE_OK"] = "キャッシュファイルのクリーニング";
$MESS["MAIN_OPTION_CACHE_ON"] = "コンポーネントキャッシュはデフォルトで有効になっています";
$MESS["MAIN_OPTION_CACHE_SUCCESS"] = "キャッシングが正常に切り替えられたコンポーネントのタイプ";
$MESS["MAIN_OPTION_CLEAR_CACHE"] = "キャッシュファイルの削除";
$MESS["MAIN_OPTION_CLEAR_CACHE_ALL"] = "全て";
$MESS["MAIN_OPTION_CLEAR_CACHE_CLEAR"] = "クリア";
$MESS["MAIN_OPTION_CLEAR_CACHE_MANAGED"] = "すべての管理対象キャッシュ";
$MESS["MAIN_OPTION_CLEAR_CACHE_MENU"] = "メニュー";
$MESS["MAIN_OPTION_CLEAR_CACHE_OLD"] = "時代遅れの";
$MESS["MAIN_OPTION_CLEAR_CACHE_STATIC"] = "HTMLキャッシュ内のすべてのページ";
$MESS["MAIN_OPTION_PUBL"] = "コンポーネントのキャッシュ設定";
$MESS["MAIN_TAB_3"] = "キャッシュファイルの削除";
$MESS["MAIN_TAB_4"] = "コンポーネントキャッシング";
$MESS["MCACHE_TITLE"] = "キャッシュ設定";
$MESS["cache_admin_note1"] = "<p>オートキャストモードを使用すると、サイトが驚くほど速くなります!</p>
<p>オートキャッシュモードでは、コンポーネントによってレンダリングされる情報は、それらのコンポーネントの設定に従ってリフレッシュされます。</p>
<p>ページ上にキャッシュされたオブジェクトを更新するには、次の操作を実行できます:</p>
<p>1.必要なページを開き、管理ツールバーの特別な更新データボタンをクリックしてオブジェクトを更新します。</p>
<img src=\"/bitrix/images/main/page_cache_ja.png\" vspace=\"5\"/>
<p>2.サイト編集モードでは、特定のコンポーネントのキャッシュ消去ボタンをクリックできます。 </p>
<img src=\"/bitrix/images/main/comp_cache_ja.png\" vspace=\"5\"/>
<p>3.コンポーネントの設定に移動し、必要なコンポーネントをキャッシュされていないモードに切り替えます。</p>
<img src=\"/bitrix/images/main/spisok_ja.png\" vspace=\"5\"/>
<p>キャッシュモードを有効にすると、デフォルトで自動キャッシュ設定<i>\"自動\"</i>のすべてのコンポーネントがキャッシュを使用するように切り替わります。</p>
<p>キャッシュ設定<i>\"キャッシュ\"</i>でキャッシュ時間が0より大きいコンポーネントは、常にキャッシュモードで動作します。</p>
<p>キャッシュ設定<i>「キャッシュしない」</i>またはキャッシュ時間が0(ゼロ)のコンポーネントは、常にキャッシュなしで動作します。</p>";
$MESS["cache_admin_note2"] = "キャッシュファイルを削除すると、表示されたすべてのコンテンツが新しいデータに従って更新されます";
$MESS["cache_admin_note4"] = "<p>ほとんど変更されず、ほとんどが匿名ユーザーが訪問するサイトセクションにはHTMLキャッシュが推奨されています。 HTMLキャッシュを有効にすると、次のプロセスが実行されます。</p>
<ul style=\"font-size:100%\">
<li> HTMLキャッシュは、包含マスクにリストされ、除外マスクにリストされていないページのみを処理します; </li>
<li>許可されていない訪問者の場合、ページコピーのシステムチェックはHTMLキャッシュに保存されます。ページがキャッシュ内に見つかった場合は、システムモジュールを含めずにページが表示されます。統計は訪問者を追跡しません。広告、カーネル、その他のモジュールは含まれません; </li>
<li>キャッシュ生成時に圧縮モジュールがインストールされている場合、ページは圧縮されて送信されます。</li>
<li>ページにキャッシュが見つからない場合は、通常の方法で処理されます。ページの読み込みが完了すると、ページのコピーがHTMLキャッシュに保存されます。</li>
</ul>
<p>キャッシュクリーンアップ:</p>
<ul style=\"font-size:100%\">
<li>データを保存してディスククォータを超えた場合、キャッシュは完全にダンプされます。</li>
<li>キャッシュダンプの完了は、コントロールパネルからデータが変更された場合にも実行されます。</li>
<li>データがサイトの公開ページから投稿された場合(コメントや票を追加するなど)、キャッシュの関連部分のみがダンプされます。</li>
</ul>
<p>許可されていないユーザーがキャッシュされていないサイトのページにアクセスすると、セッションが開始され、HTMLキャッシュがアクティブにならなくなります。</p>
<p>重要なメモ:</p>
<ul style=\"font-size:100%\">
<li>統計情報は追跡されません。</li>
<li> Advertisingモジュールは、HTMLキャッシュの作成時にのみ機能します。外部広告モジュール(Google Ad Senseなど)には影響しないことに注意してください。</li>
<li>項目を比較した結果は、承認されていないユーザーには保存されません(セッションを開始する必要があります)。</li>
<li>ディスク容量に対するDOS攻撃を避けるためにディスククォータを指定する必要があります。</li>
<li> HTMLキャッシュを有効にした後、サイトセクションのすべての機能をチェックする必要があります(たとえば、ブログコメントは古いブログテンプレートなどでは機能しません)。</li>
</ul>";
$MESS["cache_admin_note5"] = "HTMLキャッシュはこのエディションでは常に有効です";
$MESS["main_cache_files_continue"] = "続行";
$MESS["main_cache_files_delete_errors"] = "削除エラー:#value#";
$MESS["main_cache_files_deleted_count"] = "削除済み:#value#";
$MESS["main_cache_files_deleted_size"] = "削除されたファイルのサイズ:#value#";
$MESS["main_cache_files_last_path"] = "現在のフォルダ:#value#";
$MESS["main_cache_files_scanned_count"] = "処理:#value#";
$MESS["main_cache_files_scanned_size"] = "処理されたファイルのサイズ:#value#";
$MESS["main_cache_files_start"] = "開始";
$MESS["main_cache_files_stop"] = "中止";
$MESS["main_cache_finished"] = "キャッシュファイルが削除されました";
$MESS["main_cache_in_progress"] = "キャッシュファイルの削除";
$MESS["main_cache_managed"] = "マネージド・キャッシュ";
$MESS["main_cache_managed_const"] = "BX_COMP_MANAGED_CACHE定数が定義されています  管理対象キャッシュは常に有効です";
$MESS["main_cache_managed_note"] = "<b>キャッシュの依存関係</b>技術は、データが変更されるたびにキャッシュを更新します。 この機能が有効になっている場合は、ニュースや製品の更新時に手動でキャッシュを更新する必要はありません。サイトの訪問者は常に最新の情報を参照します。

<br> <br>キャッシュの依存関係テクノロジについての詳細は、BitrixのWebサイトを参照してください。
<br> <span style=\"color:gray\">注:すべてのコンポーネントがこの機能をサポートするわけではありません。</span>";
$MESS["main_cache_managed_off"] = "管理対象キャッシュは無効です(推奨されません)";
$MESS["main_cache_managed_on"] = "管理対象キャッシュが有効になります";
$MESS["main_cache_managed_saved"] = "管理されたキャッシュ設定が保存されました";
$MESS["main_cache_managed_sett"] = "マネージド・キャッシュ・パラメータ";
$MESS["main_cache_managed_turn_off"] = "管理キャッシュを無効にする(推奨しない)";
$MESS["main_cache_managed_turn_on"] = "管理キャッシュを有効にする";
$MESS["main_cache_wrong_cache_path"] = "キャッシュファイルパスが無効です";
$MESS["main_cache_wrong_cache_type"] = "キャッシュタイプが無効です";
?>