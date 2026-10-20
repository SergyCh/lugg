<?
$MESS["SECURITY_SITE_CHECKER_ADMIN_SECURITY_LEVEL"] = "管理者のユーザーグループセキュリティレベルは引き上げられていません";
$MESS["SECURITY_SITE_CHECKER_ADMIN_SECURITY_LEVEL_DETAIL"] = "セキュリティレベルの低下は、攻撃者によって使用される可能性があります";
$MESS["SECURITY_SITE_CHECKER_ADMIN_SECURITY_LEVEL_RECOMMENDATION"] = "管理ユーザーグループのセキュリティレベルを上げる";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS"] = "潜在的に危険なファイル拡張子のリストは不完全です";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS_ADDITIONAL"] = "現在:#ACTUAL#<br>
推奨(サーバー側の設定を除く):#EXPECTED#<br>
行方不明:#MISSING#";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS_DETAIL"] = "潜在的に危険なファイル拡張子の現在のリストに推奨値のすべてが含まれているわけではありません  このリストを常に最新の状態に保つ";
$MESS["SECURITY_SITE_CHECKER_DANGER_EXTENSIONS_RECOMMENDATION"] = "ウェブサイトの設定ページでファイル拡張子リストを編集します:<a href=\"/bitrix/admin/settings.php?mid=fileman\" target=\"_blank\">サイトエクスプローラー</a>";
$MESS["SECURITY_SITE_CHECKER_DB_DEBUG"] = "SQLクエリのデバッグがオンになっている(\$ DBDebugがtrue)";
$MESS["SECURITY_SITE_CHECKER_DB_DEBUG_DETAIL"] = "SQLデバッグ情報が機密情報を開示することがあります";
$MESS["SECURITY_SITE_CHECKER_DB_DEBUG_RECOMMENDATION"] = "\$ DBDebugをfalseに設定して無効にします";
$MESS["SECURITY_SITE_CHECKER_DB_EMPTY_PASS"] = "データベースのパスワードが空です";
$MESS["SECURITY_SITE_CHECKER_DB_EMPTY_PASS_DETAIL"] = "空のデータベースパスワードは、データベースユーザーアカウントをハッキングする方法の1つです";
$MESS["SECURITY_SITE_CHECKER_DB_EMPTY_PASS_RECOMMENDATION"] = "パスワードを設定してください";
$MESS["SECURITY_SITE_CHECKER_DB_MIN_LEN_PASS"] = "データベースのパスワードは8文字未満です";
$MESS["SECURITY_SITE_CHECKER_DB_MIN_LEN_PASS_DETAIL"] = "パスワードが弱すぎます  あなたのデータベースユーザーアカウントは脆弱です";
$MESS["SECURITY_SITE_CHECKER_DB_MIN_LEN_PASS_RECOMMENDATION"] = "パスワードを長くする";
$MESS["SECURITY_SITE_CHECKER_DB_NO_DIT_PASS"] = "データベースのパスワードには数字は含まれていません";
$MESS["SECURITY_SITE_CHECKER_DB_NO_DIT_PASS_DETAIL"] = "パスワードが弱すぎます  あなたのデータベースユーザーアカウントは脆弱です";
$MESS["SECURITY_SITE_CHECKER_DB_NO_DIT_PASS_RECOMMENDATION"] = "パスワードに数字を追加します";
$MESS["SECURITY_SITE_CHECKER_DB_NO_SIGN_PASS"] = "データベースパスワードには句読文字は含まれません";
$MESS["SECURITY_SITE_CHECKER_DB_NO_SIGN_PASS_DETAIL"] = "パスワードが弱すぎます  あなたのデータベースユーザーアカウントは脆弱です";
$MESS["SECURITY_SITE_CHECKER_DB_NO_SIGN_PASS_RECOMMENDATION"] = "パスワードに句読点を追加します";
$MESS["SECURITY_SITE_CHECKER_DB_SAME_REGISTER_PASS"] = "データベースのパスワードには、大文字または小文字の文字のみが含まれます";
$MESS["SECURITY_SITE_CHECKER_DB_SAME_REGISTER_PASS_DETAIL"] = "パスワードが弱すぎます  あなたのデータベースユーザーアカウントは脆弱です";
$MESS["SECURITY_SITE_CHECKER_DB_SAME_REGISTER_PASS_RECOMMENDATION"] = "パスワードには下位および上位の文字を使用します";
$MESS["SECURITY_SITE_CHECKER_ERROR_REPORTING"] = "警告レベルは\"エラーのみ\"または\"なし\"に設定する必要があります";
$MESS["SECURITY_SITE_CHECKER_ERROR_REPORTING_DETAIL"] = "PHP警告は、Webプロジェクトへの完全な物理パスを表示することがあります";
$MESS["SECURITY_SITE_CHECKER_ERROR_REPORTING_RECOMMENDATION"] = "<a href=\"/bitrix/admin/settings.php?mid=main\" target=\"_blank\">カーネル設定</a>で警告レベルを\"なし\"に変更してください";
$MESS["SECURITY_SITE_CHECKER_EXCEPTION_DEBUG"] = "拡張エラー報告が有効になっている";
$MESS["SECURITY_SITE_CHECKER_EXCEPTION_DEBUG_DETAIL"] = "拡張エラー報告では、プロジェクトに関する個人情報が開示される場合があります";
$MESS["SECURITY_SITE_CHECKER_EXCEPTION_DEBUG_RECOMMENDATION"] = ".settings.phpで拡張レポーティングモードを無効にします";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION"] = "時代遅れのモジュールはまだ使用中です";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ARRITIONAL"] = "アップデートは以下の目的で利用できます:<br>#MODULES#";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_DETAIL"] = "新しいバージョンがあります";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ERROR"] = "プラットフォームの更新を確認できません";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ERROR_DETAIL"] = "SiteUpdateの更新が利用可能になっているか、更新期間が終了している可能性があります";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_ERROR_RECOMMENDATION"] = "詳しくは、<a href=\"/bitrix/admin/update_system.php\" target=\"_blank\">プラットフォームのアップデートページ</a>をご覧ください";
$MESS["SECURITY_SITE_CHECKER_MODULES_VERSION_RECOMMENDATION"] = "<a href=\"/bitrix/admin/update_system.php\" target=\"_blank\">プラットフォームのアップデート</a>新しいバージョンが利用可能になると、モジュールをアップデートすることをお勧めします";
$MESS["SECURITY_SITE_CHECKER_REDIRECT_OFF"] = "リダイレクト保護が無効";
$MESS["SECURITY_SITE_CHECKER_REDIRECT_OFF_DETAIL"] = "任意のサードパーティのウェブサイトへのリダイレクトは、さまざまな種類の攻撃を引き起こす可能性があります  リダイレクト保護を有効にして、ウェブサイトを安全にします(標準APIを使用する場合)";
$MESS["SECURITY_SITE_CHECKER_REDIRECT_OFF_RECOMMENDATION"] = "リダイレクト保護を有効にするには<a href=\"/bitrix/admin/security_redirect.php\" target=\"_blank\">こちら</a>をご覧ください";
$MESS["SECURITY_SITE_CHECKER_SiteConfigurationTest_NAME"] = "ウェブサイトの設定テスト";
$MESS["SECURITY_SITE_CHECKER_WAF_OFF"] = "プロアクティブフィルタが無効になっています";
$MESS["SECURITY_SITE_CHECKER_WAF_OFF_DETAIL"] = "Disabled Proactive Filterは、あなたのウェブサイトを助けるものではありません";
$MESS["SECURITY_SITE_CHECKER_WAF_OFF_RECOMMENDATION"] = "プロアクティブフィルタを有効にする:<a href=\"/bitrix/admin/security_filter.php\" target=\"_blank\">有効</a>";
?>